// Monthly spending cap for Claude (Anthropic API) calls from the Nexus sidebar and browser agent.
// Every Claude request reserves its largest possible cost in a ledger on this computer before it
// is sent, and is refused if that would pass the cap. After the reply, the reservation is replaced
// by the cost the API reports. If anything is unknown (model price, ledger file), the call is refused.
// The owner's Anthropic Console spend limit is separate and stays the hard backstop.
import {randomBytes} from 'node:crypto';
import {readFile,writeFile,mkdir,rename,chmod,lstat} from 'node:fs/promises';
import {homedir} from 'node:os';
import {resolve,dirname} from 'node:path';

// Owner-approved Dec 17, 2026: Claude API $10 per calendar month (America/New_York months).
export const CLAUDE_MONTHLY_CAP_DOLLARS = 10;

// US dollars per million tokens, standard first-party API rates (checked Dec 18, 2026).
// Claude Haiku 5.5's rate is for prompts up to 100K tokens; sidebar prompts stay far below that.
// A model that is not listed here is refused, so its cost is never guessed.
export const CLAUDE_RATES = Object.freeze({
  'claude-opus-5-5': {input: 4, output: 20, fallbacks: true},
  'claude-sonnet-5-5': {input: 2, output: 10, fallbacks: true},
  'claude-haiku-5-5': {input: 0.1, output: 0.5, fallbacks: false},
  'claude-opus-5': {input: 5, output: 25, fallbacks: true},
  'claude-sonnet-5': {input: 2, output: 10, fallbacks: false},
  'claude-opus-4-8': {input: 5, output: 25, fallbacks: false},
  'claude-fable-5-2': {input: 8, output: 40, fallbacks: true}
});

// When Claude declines a request, the API can re-run it on another model in the same call
// (server-side fallbacks). That second run is billed too, so the reservation also covers it
// at the highest non-Fable rate in the table.
const FALLBACK_RATE = {input: 5, output: 25};

export function easternMonth(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-CA', {timeZone: 'America/New_York', year: 'numeric', month: '2-digit'}).format(date);
}

// NEXUS_CLAUDE_MONTHLY_CAP_USD can lower the cap on this computer. It cannot raise it.
export function capDollars(env = process.env) {
  const raw = env.NEXUS_CLAUDE_MONTHLY_CAP_USD;
  if (raw === undefined || raw === '') return CLAUDE_MONTHLY_CAP_DOLLARS;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) throw new Error('NEXUS_CLAUDE_MONTHLY_CAP_USD must be a number of dollars, 0 or more.');
  return Math.min(value, CLAUDE_MONTHLY_CAP_DOLLARS);
}

export function rateFor(model) {
  const rate = CLAUDE_RATES[typeof model === 'string' ? model.trim() : ''];
  if (!rate) {
    throw new Error(`No price on file for Claude model "${String(model).slice(0, 80)}". Use one of: ${Object.keys(CLAUDE_RATES).join(', ')}.`);
  }
  return rate;
}

// Upper bound: every request byte counted as a token, plus the whole output limit (thinking included).
export function reservationFor({model, requestBytes, maxOutputTokens}) {
  const rate = rateFor(model);
  if (!Number.isInteger(requestBytes) || requestBytes < 0) throw new Error('Request size is unknown.');
  if (!Number.isInteger(maxOutputTokens) || maxOutputTokens <= 0) throw new Error('Output limit is unknown.');
  const one = r => ((requestBytes + 512) * r.input + maxOutputTokens * r.output) / 1e6;
  const primary = one(rate);
  const fallback = rate.fallbacks ? one(FALLBACK_RATE) : 0;
  return {primary, fallback, total: primary + fallback};
}

// Cost from the usage the API reported. Returns null when the usage is missing or malformed.
export function usageCost(model, usage) {
  const rate = CLAUDE_RATES[model];
  if (!rate || !usage || typeof usage !== 'object') return null;
  const n = v => (v === undefined || v === null ? 0 : v);
  const input = n(usage.input_tokens), output = n(usage.output_tokens);
  const written = n(usage.cache_creation_input_tokens), read = n(usage.cache_read_input_tokens);
  if (![input, output, written, read].every(v => Number.isInteger(v) && v >= 0)) return null;
  if (usage.input_tokens === undefined || usage.output_tokens === undefined) return null;
  return ((input + written * 1.25 + read * 0.1) * rate.input + output * rate.output) / 1e6;
}

export function defaultLedgerPath(env = process.env) {
  return env.NEXUS_CLAUDE_LEDGER ? resolve(env.NEXUS_CLAUDE_LEDGER) : resolve(homedir(), '.nexus-assist', 'claude-ledger.json');
}

const round = value => Math.round(value * 1e6) / 1e6;

// HTTP statuses where the API rejected the request before running the model, so nothing was billed.
const NOT_BILLED = new Set([400, 401, 403, 404, 413, 422, 429]);

export function createClaudeLedger({path = defaultLedgerPath(), now = () => new Date(), env = process.env} = {}) {
  let queue = Promise.resolve();
  const locked = fn => {
    const run = queue.then(fn, fn);
    queue = run.catch(() => {});
    return run;
  };

  async function read() {
    const month = easternMonth(now());
    if (!month) throw new Error('The computer clock is invalid, so Claude spending cannot be checked.');
    let data;
    try {
      const info = await lstat(path);
      if (info.isSymbolicLink() || !info.isFile() || info.size > 65536) throw new Error('invalid');
      data = JSON.parse(await readFile(path, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return {version: 1, month, spentDollars: 0, calls: 0};
      throw new Error(`The Claude spending ledger at ${path} can't be read, so Claude is paused. Fix or remove that file.`);
    }
    if (data?.version !== 1 || typeof data.month !== 'string' || !Number.isFinite(data.spentDollars)
        || data.spentDollars < 0 || !Number.isInteger(data.calls) || data.calls < 0) {
      throw new Error(`The Claude spending ledger at ${path} is not valid, so Claude is paused. Fix or remove that file.`);
    }
    if (data.month !== month) return {version: 1, month, spentDollars: 0, calls: 0};
    return data;
  }

  async function write(data) {
    const dir = dirname(path);
    await mkdir(dir, {recursive: true, mode: 0o700});
    if (process.platform !== 'win32') await chmod(dir, 0o700);
    const temp = `${path}.${randomBytes(6).toString('hex')}.tmp`;
    await writeFile(temp, JSON.stringify({...data, spentDollars: round(data.spentDollars)}), {mode: 0o600, flag: 'wx'});
    await rename(temp, path);
  }

  async function status() {
    const data = await locked(read);
    const cap = capDollars(env);
    return {month: data.month, spentDollars: round(data.spentDollars), capDollars: cap,
      remainingDollars: round(Math.max(0, cap - data.spentDollars)), calls: data.calls};
  }

  // Reserve, send, then settle. `send` must return {result, cost} where cost is the reported cost
  // (or null if unknown, in which case the reservation stays as the charge).
  async function spend(reservation, send) {
    if (!Number.isFinite(reservation) || reservation < 0) throw new Error('Claude request cost is unknown.');
    const cap = capDollars(env);
    let month;
    await locked(async () => {
      const data = await read();
      if (data.spentDollars + reservation > cap) {
        throw new Error(`Claude's $${cap} monthly cap would be passed: $${round(data.spentDollars).toFixed(2)} used this month, `
          + `this request could cost up to $${reservation.toFixed(4)}. Use a local model, lower the output limit, or wait for next month.`);
      }
      month = data.month;
      await write({...data, spentDollars: data.spentDollars + reservation, calls: data.calls + 1});
    });
    const settle = charge => locked(async () => {
      const data = await read();
      if (data.month !== month) return; // Month rolled over mid-call; the old month's record is gone.
      await write({...data, spentDollars: Math.max(0, data.spentDollars - reservation + charge)});
    });
    let outcome;
    try {
      outcome = await send();
    } catch (error) {
      if (NOT_BILLED.has(error?.providerStatus)) await settle(0);
      throw error;
    }
    const charge = Number.isFinite(outcome?.cost) && outcome.cost >= 0 ? outcome.cost : reservation;
    await settle(charge);
    return {...outcome.result, costDollars: round(charge)};
  }

  return {path, status, spend};
}
