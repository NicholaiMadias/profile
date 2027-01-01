'use client';

import { useEffect, useRef, useState } from 'react';
import { reportArcadePoints } from '../../../components/ArcadePoints';
import styles from './vault-game.module.css';

const questions = [
  { topic: 'PRESERVATION', q: 'Legal asks you to preserve a custodian’s Gmail for an investigation. What should you create?', choices: ['A hold in a matter', 'A saved search', 'A Drive folder', 'A user password reset'], correct: 0, why: 'A hold preserves matching data for an investigation and takes precedence over retention rules.' },
  { topic: 'HOLDS', q: 'A retention rule expires while matching data is on hold. What happens?', choices: ['The hold expires too', 'The data remains preserved by the hold', 'The data is immediately purged', 'The matter closes'], correct: 1, why: 'Holds take precedence over retention rules. Once a hold is removed, applicable retention rules take effect.' },
  { topic: 'RETENTION', q: 'Which tool proactively controls how long Workspace data is kept?', choices: ['A saved query', 'An export', 'A retention rule', 'A matter title'], correct: 2, why: 'Retention rules govern how long data is retained and may govern its eventual deletion.' },
  { topic: 'MATTERS', q: 'What is a matter in Google Vault?', choices: ['A container for an eDiscovery project', 'A copy of every mailbox', 'A replacement for Google Drive', 'A user license'], correct: 0, why: 'A matter organizes eDiscovery work such as holds, searches, and exports.' },
  { topic: 'SEARCH', q: 'You save a Vault search query. What exactly is saved?', choices: ['A frozen copy of every result', 'The search parameters', 'A backup of the entire account', 'The user’s password'], correct: 1, why: 'Vault saves the query parameters, not a snapshot of the results. Running it later can return different results.' },
  { topic: 'EXPORT', q: 'You need a downloadable copy of matching search results for review. What is the next step?', choices: ['Rename the matter', 'Create an export', 'Delete the retention rule', 'Turn off the hold'], correct: 1, why: 'Export the search results, then download the completed export. Export privileges and possibly approval are required.' },
  { topic: 'METADATA', q: 'What can an export’s metadata help an investigator do?', choices: ['Correlate exported data with associated accounts', 'Change a user’s password', 'Prevent users from editing files', 'Extend all retention rules automatically'], correct: 0, why: 'The export includes metadata that helps correlate the data with associated accounts.' },
  { topic: 'ACCESS', q: 'A colleague can open a matter but cannot export. What should you check?', choices: ['Their Vault export privilege', 'Their desktop wallpaper', 'Their browser bookmarks', 'Their Gmail signature'], correct: 0, why: 'Exporting requires the relevant Vault privilege. Matter access alone does not grant every Vault action.' },
  { topic: 'DRIVE HOLDS', q: 'A Google Drive file is on hold. Can its user still edit it?', choices: ['No, holds lock all editing', 'Yes, a hold does not prevent editing', 'Only after the matter is deleted', 'Only if the retention rule is deleted'], correct: 1, why: 'A Drive hold does not prevent edits. Vault preserves versions of supported Google files while they are on hold.' },
  { topic: 'RELEASE', q: 'Before removing a hold at the end of a case, what is the safest action?', choices: ['Remove it immediately without review', 'Confirm authorization and review applicable preservation obligations', 'Delete the custodian account first', 'Assume the hold will expire tomorrow'], correct: 1, why: 'Coordinate release with the appropriate legal team. Once a hold is removed, data can become subject to retention rules and may be purged.' },
  { topic: 'LICENSES', q: 'A custodian on hold is moving to a Workspace edition without Vault. What should you verify before the change?', choices: ['That their Vault entitlement remains in place', 'That the matter has a shorter name', 'That their browser history is cleared', 'That the search query is deleted'], correct: 0, why: 'Held data needs an appropriate Vault entitlement. Losing it can end hold protection and allow data to be purged.' },
  { topic: 'OVERLAPPING HOLDS', q: 'A message matches two holds. One hold is released. What happens to the message?', choices: ['The remaining hold can still preserve it', 'Both holds are removed', 'The message is automatically exported', 'All retention rules stop'], correct: 0, why: 'Holds are additive. Removing one does not remove another hold that also matches the data.' },
  { topic: 'PURGED DATA', q: 'Can Vault search data that has already been purged from Google production systems?', choices: ['Yes, every deleted item is kept forever', 'No, purged data cannot be returned by a Vault search', 'Only by renaming the matter', 'Only by saving the search twice'], correct: 1, why: 'Vault can search data that has not been purged. Set up appropriate holds or retention before data is purged.' },
  { topic: 'RETENTION SCOPE', q: 'When does a default retention rule generally apply?', choices: ['Only after an export is downloaded', 'When no custom rule or hold applies to the data', 'Only to an individual chosen by email address', 'Only while a matter is open'], correct: 1, why: 'Default retention rules apply to data when no custom retention rule or hold applies. Service-specific behavior matters.' },
];

type Session = { index: number; answers: number[] };
const storageKey = 'vault-case-files-session-v2';

function readSession(): Session | null {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return null;
    const { index, answers } = value as Record<string, unknown>;
    if (!Number.isInteger(index) || typeof index !== 'number' || index < 0 || index > questions.length || !Array.isArray(answers)) return null;
    if (answers.length > questions.length || (answers.length !== index && !(index < questions.length && answers.length === index + 1))) return null;
    if (!answers.every((answer, i) => Number.isInteger(answer) && answer >= 0 && answer < questions[i].choices.length)) return null;
    return { index, answers };
  } catch { return null; }
}

export default function VaultGame() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const previousRef = useRef<string | null>(null);

  useEffect(() => { setSession(readSession()); setReady(true); }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      if (session) window.localStorage.setItem(storageKey, JSON.stringify(session));
      else window.localStorage.removeItem(storageKey);
    } catch { /* Play remains available if storage is blocked. */ }
  }, [ready, session]);

  const index = session?.index ?? -1;
  const answers = session?.answers ?? [];
  const selected = index >= 0 && index < questions.length ? answers[index] : undefined;
  const done = index === questions.length;
  const score = answers.reduce((total, answer, i) => total + Number(answer === questions[i].correct), 0);
  const startedAt = useRef(Date.now());
  useEffect(() => {
    if (done) reportArcadePoints('vault', score, Math.max(12_000, Date.now() - startedAt.current));
  }, [done, score]);
  let streak = 0;
  let best = 0;
  answers.forEach((answer, i) => { streak = answer === questions[i].correct ? streak + 1 : 0; best = Math.max(best, streak); });
  const screen = index < 0 ? 'intro' : done ? 'results' : selected === undefined ? `question-${index}` : `feedback-${index}`;
  useEffect(() => {
    if (!ready) return;
    if (previousRef.current !== null && previousRef.current !== screen) {
      if (screen.startsWith('feedback-')) feedbackRef.current?.focus();
      else headingRef.current?.focus();
    }
    previousRef.current = screen;
  }, [ready, screen]);

  function answer(choice: number) {
    setSession(current => {
      if (!current || current.index >= questions.length || current.answers.length !== current.index) return current;
      return { ...current, answers: [...current.answers, choice] };
    });
  }
  function next() {
    setSession(current => current && current.index < questions.length && current.answers.length === current.index + 1
      ? { ...current, index: current.index + 1 } : current);
  }
  function restart() { setSession({ index: 0, answers: [] }); }

  return <div className={styles.game}>
    <p className={styles.eyebrow}>THE EDISCOVERY CHALLENGE</p><h1>Vault Case Files</h1>
    <p className={styles.intro}>Think like a Vault analyst. Work through {questions.length} case decisions and learn as you play.</p>
    {!ready ? <p>Loading your case…</p> : !session ? <div className={styles.panel}>
      <h2 ref={headingRef} tabIndex={-1}>Your assignment</h2><p>Handle holds, retention, searches and exports. Earn one point for each correct answer and build your streak. Progress is saved in this browser when storage is available.</p><button className={styles.primary} onClick={restart}>Open case file →</button>
    </div> : done ? <div className={styles.panel} aria-live="polite">
      <p className={styles.eyebrow}>CASE COMPLETE</p><h2 ref={headingRef} tabIndex={-1}>{score} / {questions.length} correct</h2><p>Best streak: {best}. {score === questions.length ? 'Excellent work, analyst!' : 'Review each decision below, then try again.'}</p>
      <h3>Case review</h3><ol className={styles.review}>{questions.map((question, i) => <li key={question.topic}><strong>{question.topic}: {answers[i] === question.correct ? 'Correct' : 'Review'}</strong><p>{question.q}</p><p>Your answer: {question.choices[answers[i]]}</p>{answers[i] !== question.correct && <p>Correct answer: {question.choices[question.correct]}</p>}<p>{question.why}</p></li>)}</ol>
      <button className={styles.primary} onClick={restart}>Play again</button>
    </div> : <div className={styles.panel}>
      <div className={styles.stats}><span>CASE {index + 1} / {questions.length}</span><span>SCORE {score}</span><span>STREAK {streak}</span></div>
      <div className={styles.progress} role="progressbar" aria-label="Cases answered" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={answers.length}><span style={{ width: `${answers.length / questions.length * 100}%` }} /></div>
      <p className={styles.eyebrow}>{questions[index].topic}</p><h2 ref={headingRef} tabIndex={-1}>{questions[index].q}</h2>
      <div className={styles.choices}>{questions[index].choices.map((choice, i) => <button key={choice} disabled={selected !== undefined} className={`${styles.choice} ${selected !== undefined && i === questions[index].correct ? styles.correct : ''} ${selected === i && i !== questions[index].correct ? styles.wrong : ''}`} onClick={() => answer(i)}><span aria-hidden="true">{String.fromCharCode(65 + i)}</span>{choice}</button>)}</div>
      {selected !== undefined && <div ref={feedbackRef} tabIndex={-1} className={styles.feedback} role="status"><strong>{selected === questions[index].correct ? 'Correct!' : 'Not quite.'}</strong> {selected !== questions[index].correct && <>Correct answer: {questions[index].choices[questions[index].correct]}. </>}{questions[index].why}<div><button className={styles.primary} onClick={next}>{index === questions.length - 1 ? 'See results' : 'Next case →'}</button></div></div>}
    </div>}
    <p className={styles.sources}>Unofficial practice. Learn more: <a href="https://knowledge.workspace.google.com/vault/holds/get-started-with-holds-in-google-vault">holds</a> · <a href="https://knowledge.workspace.google.com/vault/retention/how-retention-works">retention</a> · <a href="https://knowledge.workspace.google.com/vault/getting-started/get-started-with-vault-search-and-export">search & export</a></p>
  </div>;
}
