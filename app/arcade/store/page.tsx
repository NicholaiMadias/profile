import Link from "next/link";
import { ArcadeStoreLoader } from "../../../components/ArcadeStoreLoader";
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
        and clans. Hidden levels have no gameplay power. There are no ads, no
        paid advantages, and no premium currency. Games use original audio only.
        Certificates are earned by play and can never be bought, including with
        donor discounts.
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
      <form id="store-profile">
        <label htmlFor="store-display-name">Display name on certificates</label>{" "}
        <input id="store-display-name" name="displayName" maxLength={40} autoComplete="nickname" />{" "}
        <button type="submit">Save display name</button>
      </form>
      <section id="store-certificates" aria-labelledby="my-certificates-title">
        <h2 id="my-certificates-title">My certificates</h2>
        <p id="store-certificate-help">
          Sign in to see certificates earned by play.{" "}
          <Link href="/arcade/certificates">Look up a verification code</Link>.
        </p>
        <div id="store-certificate-list" />
      </section>
      <div id="store-catalog" className={styles.games} />
      <section id="store-social" aria-label="Social feature flags" />
      <p>
        <Link href="/terms">Terms</Link>
        {" · "}
        <Link href="/privacy">Privacy</Link>
      </p>
      <ArcadeStoreLoader />
    </section>
  );
}
