import { useEffect, useRef, useState } from 'react';
import {
  AFTERLIGHT_BLACKOUT_CHARGE, AFTERLIGHT_CHARGE, AFTERLIGHT_ENDINGS, AFTERLIGHT_MAP, RELAYS,
  moveCourier, startAfterlight,
  type AfterlightEnding, type Direction,
} from './afterlight';
import styles from './afterlight.module.css';

const arrowKeys: Record<string, Direction> = {
  ArrowUp: 'North', ArrowLeft: 'West', ArrowDown: 'South', ArrowRight: 'East',
};

export default function AfterlightMission({
  onBack, onVictory,
}: {
  onBack: () => void;
  onVictory: (ending: AfterlightEnding) => void;
}) {
  const [challenge, setChallenge] = useState(false);
  const chargeLimit = challenge ? AFTERLIGHT_BLACKOUT_CHARGE : AFTERLIGHT_CHARGE;
  const [courier, setCourier] = useState(() => startAfterlight());
  const [history, setHistory] = useState<ReturnType<typeof startAfterlight>[]>([]);
  const [message, setMessage] = useState('');
  const [ending, setEnding] = useState<AfterlightEnding>();
  const title = useRef<HTMLHeadingElement>(null);
  const broadcast = useRef<HTMLHeadingElement>(null);
  const epilogue = useRef<HTMLHeadingElement>(null);

  useEffect(() => { title.current?.focus(); }, []);
  useEffect(() => { if (courier.arrived) broadcast.current?.focus(); }, [courier.arrived]);
  useEffect(() => { if (ending) epilogue.current?.focus(); }, [ending]);

  function move(direction: Direction) {
    const next = moveCourier(courier, direction);
    if (next.courier !== courier) {
      setHistory([...history, courier]);
      setCourier(next.courier);
    }
    setMessage(next.message);
  }

  function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    setCourier(previous);
    setHistory(history.slice(0, -1));
    setMessage(`Move undone. Row ${previous.row + 1}, column ${previous.col + 1}. ${previous.charge} charge left.`);
  }

  function restart() {
    setCourier(startAfterlight(chargeLimit));
    setHistory([]);
    setMessage('New route started at row 3, column 1.');
  }

  return (
    <section className={styles.mission} aria-labelledby="afterlight-title">
      <button type="button" className="button secondary" onClick={onBack}>← Sector map</button>
      <p className="eyebrow">Campaign epilogue</p>
      <h1 id="afterlight-title" tabIndex={-1} ref={title}>Afterlight</h1>
      {ending ? (
        <>
          <h2 tabIndex={-1} ref={epilogue}>Afterlight cleared</h2>
          <p>{AFTERLIGHT_ENDINGS[ending].story}</p>
          <button type="button" className="button" onClick={onBack}>Return to the campaign journal</button>
        </>
      ) : (
        <>
          <p>With the ten sectors reconnected, a distress call arrives from beyond the restored grid. A wrecked relay station holds the only beacon that can answer. Take a courier into the wreckage and recover what the three factions heard.</p>
          <div className="actions" role="group" aria-label="Afterlight difficulty">
            <button type="button" className="button secondary" aria-pressed={!challenge} onClick={() => {
              setChallenge(false); setCourier(startAfterlight()); setHistory([]); setMessage('Standard route selected.');
            }}>Standard route · 18 charge</button>
            <button type="button" className="button secondary" aria-pressed={challenge} onClick={() => {
              setChallenge(true); setCourier(startAfterlight(AFTERLIGHT_BLACKOUT_CHARGE)); setHistory([]); setMessage('Signal Blackout selected. Every move counts.');
            }}>Signal Blackout · 16 charge</button>
          </div>
          <p id="afterlight-controls">Recover Faith, Reason, and Instinct, then reach the beacon. You have {chargeLimit} moves. Signal Blackout is a perfect-route challenge: its 16-charge limit matches the shortest route. Use the direction buttons or focus the board and press the arrow keys. Walls and a locked beacon cost no charge.</p>
          <p><strong>{courier.charge} charge left</strong> · {courier.relays.length} of 3 relays recovered</p>
          <table className={styles.board} tabIndex={0} aria-describedby="afterlight-controls" onKeyDown={event => {
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            const direction = arrowKeys[event.key];
            if (!direction || courier.arrived || !courier.charge) return;
            event.preventDefault();
            move(direction);
          }}>
            <caption>Relay station map. Row {courier.row + 1}, column {courier.col + 1}.</caption>
            <tbody>
              {AFTERLIGHT_MAP.map((row, r) => (
                <tr key={r}>
                  {[...row].map((tile, c) => {
                    const player = r === courier.row && c === courier.col;
                    const relay = tile === 'F' || tile === 'R' || tile === 'I' ? RELAYS[tile].name : null;
                    const recovered = tile === 'F' || tile === 'R' || tile === 'I' ? courier.relays.includes(tile) : false;
                    const name = relay ? `${relay}${recovered ? ' recovered' : ''}`
                      : tile === '#' ? 'Wall' : tile === 'G' ? 'Beacon' : tile === 'S' ? 'Start' : 'Path';
                    return (
                      <td key={c} data-wall={tile === '#'} data-courier={player}>
                        <span aria-hidden="true">{player ? '●' : recovered ? '✓' : tile === '.' ? '·' : tile === 'G' ? 'B' : tile}</span>
                        <span className={styles.visuallyHidden}>{player ? `Courier on ${name}` : name}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className={styles.legend}>● Courier · # Wall · B Beacon · F Faith · R Reason · I Instinct · ✓ Recovered</p>
          <div className="actions" role="group" aria-label="Courier controls">
            {(Object.values(arrowKeys)).map(direction => (
              <button key={direction} type="button" className="button secondary"
                disabled={courier.arrived || courier.charge === 0} onClick={() => move(direction)}>
                {direction}
              </button>
            ))}
            <button type="button" className="button secondary" onClick={undo} disabled={!history.length}>Undo move</button>
            <button type="button" className="button secondary" onClick={restart}>Restart route</button>
          </div>
          <p role="status">{message}</p>
          {courier.relays.length > 0 && (
            <section aria-labelledby="afterlight-transmissions">
              <h2 id="afterlight-transmissions">Recovered transmissions</h2>
              <ul>{courier.relays.map(relay => (
                <li key={relay}><strong>{RELAYS[relay].name}</strong> {RELAYS[relay].transmission}</li>
              ))}</ul>
            </section>
          )}
          {courier.arrived && (
            <section aria-labelledby="afterlight-broadcast">
              <h2 id="afterlight-broadcast" tabIndex={-1} ref={broadcast}>Choose the broadcast</h2>
              <p>The beacon has power for one strong transmission. The convoy needs a route, and the stations need to hear why the calls went unanswered.</p>
              <div className="actions">
                {(['rescue', 'archive'] as const).map(choice => (
                  <button key={choice} type="button" className="button" onClick={() => {
                    onVictory(choice);
                    setEnding(choice);
                  }}>
                    {AFTERLIGHT_ENDINGS[choice].label}
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </section>
  );
}
