import Link from "next/link";
import { pageMetadata } from "../../../lib/page-metadata";
import styles from "../arcade.module.css";

export const metadata = pageMetadata("/arcade/lockdown", {
  title: "LOCKDOWN: Signal Lost | Nicholai.Online",
  description: "A cooperative human and AI escape game.",
});

export default function LockdownPage() {
  return (
    <section>
      <div className="container">
        <Link className={styles.gameLink} href="/arcade">All games</Link>
        <h1>LOCKDOWN: Signal Lost</h1>
        <p>Team up with three simulated AI teammates and escape the shelter together.</p>
        <a href="/arcade/lockdown-game">Open full-screen game</a>
      </div>
      <iframe title="LOCKDOWN: Signal Lost" src="/arcade/lockdown-game" allowFullScreen style={{ display: "block", width: "100%", height: "90dvh", minHeight: "38rem", border: 0 }} />
    </section>
  );
}
