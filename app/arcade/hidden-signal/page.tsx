import Link from "next/link";
import { HiddenSignalGate } from "../../../components/HiddenSignalGate";
import { pageMetadata } from "../../../lib/page-metadata";
import styles from "../arcade.module.css";

export const metadata = pageMetadata("/arcade/hidden-signal", {
  title: "Signal Chamber | Nicholai.online",
  description: "A hidden arcade level with no scoring advantage.",
});

export default function HiddenSignalPage() {
  return (
    <section className={`${styles.arcade} container page`}>
      <p>
        <Link className={styles.gameLink} href="/arcade/store">
          Arcade store
        </Link>
      </p>
      <h1>Signal Chamber</h1>
      <p>
        This hidden level is a quiet puzzle room. It does not change scores,
        leaderboards, or multiplayer power. Unlock it with points from play, or
        with early access from the store.
      </p>
      <p>
        Three lamps sit on the wall: low, mid, and high. Light the mid lamp
        first, then the low lamp, then the high lamp. The chamber answers with a
        single original tone pattern in the page text: mid, low, high.
      </p>
      <HiddenSignalGate />
    </section>
  );
}
