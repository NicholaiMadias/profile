import Link from "next/link";
import { pageMetadata } from "../../../lib/page-metadata";
import styles from "../arcade.module.css";

export const metadata = pageMetadata("/arcade/store", {
  title: "Arcade store | Nicholai.online",
  description:
    "Spend points earned by playing. Cash and donor discounts unlock only non-competitive items.",
});

export default function ArcadeStorePage() {
  return (
    <section className={styles.arcade}>
      <p>
        <Link className={styles.gameLink} href="/arcade">
          Arcade
        </Link>
      </p>
      <h1>Arcade store</h1>
      <p>
        Points come only from playing. They cannot be bought or gifted for
        money. Cash and ministry donor discounts apply only to non-competitive
        unlocks: cosmetics, the assistant, tools, beta access, blogging, chat,
        and clans. Hidden levels have no gameplay power.
      </p>
      <p>
        Donate on the{" "}
        <Link href="/pdf-signer/pricing">PDF Signer pricing page</Link>. The same
        donor credit applies here: $100+ for 50% off up to $50, or $150+ for 75%
        off up to $75. Each donation over $1 also adds $1 of store unlock credit
        for that month.
      </p>
      <form id="store-signin">
        <label htmlFor="store-email">Email</label>{" "}
        <input id="store-email" name="email" type="email" required autoComplete="email" />{" "}
        <button type="submit">Save session</button>
      </form>
      <p id="store-status" role="status">
        Loading the store…
      </p>
      <div id="store-catalog" className={styles.games} />
      <section id="store-social" aria-label="Social feature flags" />
      <p>
        <Link href="/terms">Terms</Link>
        {" · "}
        <Link href="/privacy">Privacy</Link>
      </p>
      <script src="/arcade/store.js" defer />
    </section>
  );
}
