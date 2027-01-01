import { pageMetadata } from "../../lib/page-metadata";
import Link from "next/link";
import styles from "./arcade.module.css";

export const metadata = pageMetadata("/arcade", {
  title: "Arcade | Nicholai.Online",
  description:
    "Play strategy games, classic campaigns, Match-3, and quick skill challenges.",
});

const games = [
  {
    title: "LOCKDOWN: Signal Lost",
    type: "Cooperative Escape",
    copy: "Trade resources with Terra, Luna and Nexus, rebuild a computer, restore power, and escape together across two levels.",
    href: "/arcade/lockdown",
  },
  {
    title: "Grovehold",
    type: "Co-op Strategy",
    copy: "Build a settlement with AI teammates and raise towers against rival factions. Co-op projects or wave defense; no ads and no paid advantages.",
    href: "/arcade/grovehold",
  },
  {
    title: "Nation Builder",
    type: "Learning Sim",
    copy: "An educational nation-building sim for learning management, science and development skills; no ads, no paid advantages.",
    href: "/arcade/nation-builder",
  },
  {
    title: "Vault Case Files",
    type: "Google Vault Challenge",
    copy: "Solve eDiscovery scenarios and practice holds, retention, search, and exports.",
    href: "/arcade/vault-casefiles",
  },
  {
    title: "Seven Stars",
    type: "Puzzles & Learning",
    copy: "Explore seven challenges, earn points, and unlock collectibles.",
    href: "/seven-stars",
  },
  {
    title: "Nexus Defense",
    type: "Tower Defense",
    copy: "Place turrets and defend the Core across all three tactical stages.",
    href: "/arcade/tower-defense",
  },
  {
    title: "Code Matrix",
    type: "Puzzle & Typing",
    copy: "Play a 7×7 match-3 board in Classic, Signal Blitz, or Tile Mission, or type through a warm-up, a 30-second race, and Signal Drill.",
    href: "/arcade/code-matrix",
  },
  {
    title: "Relay Protocol",
    type: "Arcade Shooter",
    copy: "Defend the relay or warm up with a 20-second Quick Click round.",
    href: "/arcade/relay-protocol",
  },
  {
    title: "Noah & Norea: Cleansing the Gloom",
    type: "Standalone Game",
    copy: "Play the original Cleansing the Gloom.",
    href: "/arcade/classics/noah-and-norea",
  },
];

export default function ArcadePage() {
  return (
    <section className={styles.arcade}>
      <h1>Arcade</h1>
      <p>Choose a game and play—all stages unlocked with no quiz gates.</p>
      <p>
        <Link href="/arcade/store" className={styles.gameLink}>
          Arcade store
        </Link>
        {" · "}
        Points are earned by playing and cannot be bought. Certificates are
        play-only and listed on the store.
      </p>
      <ul className={styles.games}>
        {games.map((game) => (
          <li key={game.title}>
            <p className={styles.category}>{game.type}</p>
            <h2>{game.title}</h2>
            <p>{game.copy}</p>
            <Link href={game.href} className={styles.gameLink}>
              Play {game.title}
            </Link>
          </li>
        ))}
        <li>
          <h2>Matrix of Conscience</h2>
          <ul className={styles.matrixLinks}>
            <li>
              <Link
                href="/nexus-os/matrix-of-conscience"
                className={styles.gameLink}
              >
                Strategy Campaign
              </Link>
              <p>
                Explore ten sectors and unlock Afterlight by clearing them all.
                Then try Signal Blackout, a 16-move perfect-route challenge.
              </p>
            </li>
            <li>
              <Link
                href="/arcade/classics/multiverse"
                className={styles.gameLink}
              >
                Standalone Game: Multiverse Arcade
              </Link>
              <p>Play six levels and save your best score on this device.</p>
            </li>
            <li>
              <Link
                href="/arcade/classics/matrix-lore"
                className={styles.gameLink}
              >
                Story Archive: Matrix Lore Expanded
              </Link>
              <p>Read the original story archive.</p>
            </li>
          </ul>
        </li>
      </ul>
      <nav className={styles.quizzes} aria-label="Optional arcade quizzes">
        <Link href="/arcade/bible-quiz">Bible quiz</Link>
        <Link href="/arcade/cert-arena">CompTIA quiz</Link>
      </nav>
    </section>
  );
}
