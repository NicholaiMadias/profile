'use client';

import { useState } from 'react';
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
];

export default function VaultGame() {
  const [index, setIndex] = useState(-1);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const done = index >= questions.length;
  function answer(choice: number) {
    if (selected !== null) return;
    setSelected(choice);
    if (choice === questions[index].correct) { setScore(score + 1); setStreak(streak + 1); setBest(Math.max(best, streak + 1)); }
    else setStreak(0);
  }
  function restart() { setScore(0); setStreak(0); setBest(0); setSelected(null); setIndex(0); }
  return <div className={styles.game}>
    <p className={styles.eyebrow}>THE EDISCOVERY CHALLENGE</p><h1>Vault Case Files</h1>
    <p className={styles.intro}>Think like a Vault analyst. Work through ten case decisions and learn as you play.</p>
    {index < 0 ? <div className={styles.panel}><h2>Your assignment</h2><p>Handle holds, retention, searches and exports. Earn one point for each correct answer and build your streak.</p><button className={styles.primary} onClick={restart}>Open case file →</button></div> : done ? <div className={styles.panel} aria-live="polite"><p className={styles.eyebrow}>CASE COMPLETE</p><h2>{score} / {questions.length} correct</h2><p>Best streak: {best}. {score === questions.length ? 'Excellent work, analyst!' : 'Every case is a chance to sharpen your skills.'}</p><button className={styles.primary} onClick={restart}>Play again</button></div> : <div className={styles.panel}>
      <div className={styles.stats}><span>CASE {index + 1} / {questions.length}</span><span>SCORE {score}</span><span>STREAK {streak}</span></div>
      <div className={styles.progress} role="progressbar" aria-label="Case progress" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={index}><span style={{ width: `${index / questions.length * 100}%` }} /></div>
      <p className={styles.eyebrow}>{questions[index].topic}</p><h2>{questions[index].q}</h2>
      <div className={styles.choices}>{questions[index].choices.map((choice, i) => <button key={choice} disabled={selected !== null} className={`${styles.choice} ${selected !== null && i === questions[index].correct ? styles.correct : ''} ${selected === i && i !== questions[index].correct ? styles.wrong : ''}`} onClick={() => answer(i)}><span>{String.fromCharCode(65 + i)}</span>{choice}</button>)}</div>
      {selected !== null && <div className={styles.feedback} role="status"><strong>{selected === questions[index].correct ? 'Correct!' : 'Not quite.'}</strong> {questions[index].why}<div><button className={styles.primary} onClick={() => { setSelected(null); setIndex(index + 1); }}>{index === questions.length - 1 ? 'See results' : 'Next case →'}</button></div></div>}
    </div>}
    <p className={styles.sources}>Unofficial practice. Learn more: <a href="https://knowledge.workspace.google.com/vault/holds/get-started-with-holds-in-google-vault">holds</a> · <a href="https://knowledge.workspace.google.com/vault/retention/how-retention-works">retention</a> · <a href="https://knowledge.workspace.google.com/vault/getting-started/get-started-with-vault-search-and-export">search & export</a></p>
  </div>;
}
