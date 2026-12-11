import Link from 'next/link';
import { WordSprint } from '../../../components/WordSprint';
import Match3 from '../../../lib/games/match3/Match3';
import { pageMetadata } from '../../../lib/page-metadata';
import styles from '../arcade.module.css';

export const metadata = pageMetadata('/arcade/code-matrix', {
  title: 'Code Matrix | Nicholai.online',
  description: 'Play Code Matrix match-3 in Classic, Signal Blitz, or Tile Mission, or type from a 15-second warm-up through Signal Drill.',
});

export default function CodeMatrixPage() {
  return (
    <section className="container page narrow">
      <Link className={styles.gameLink} href="/arcade">All games</Link>
      <h1>Code Matrix</h1>
      <p><a className={styles.gameLink} href="#typing-challenge">Jump to Typing Challenge</a></p>
      <section aria-labelledby="match-three">
        <h2 id="match-three">Match-3 Puzzle</h2>
        <Match3 />
      </section>
      <section className={styles.sideGame} aria-labelledby="typing-challenge">
        <h2 id="typing-challenge">Typing Challenge</h2>
        <WordSprint />
      </section>
    </section>
  );
}
