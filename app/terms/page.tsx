import Link from "next/link";
import { pageMetadata } from "../../lib/page-metadata";

export const metadata = pageMetadata("/terms", {
  title: "Terms | Nicholai.online",
  description: "Terms for accounts, arcade points, and user-generated posts.",
});

export default function TermsPage() {
  return (
    <div className="container page narrow prose">
      <p className="eyebrow">TERMS</p>
      <h1>Using this site</h1>
      <p>
        Public pages stay available without an account. Arcade points, store
        unlocks, and optional posts use an email session. Points are earned only
        by playing. They cannot be bought, sold, or gifted for money.
      </p>
      <h2>Arcade store</h2>
      <p>
        Cash and Voice of Jesus Ministry donor discounts apply only to
        non-competitive unlocks. They never buy a scoring, leaderboard, or
        multiplayer advantage. Hidden levels have no gameplay power.
      </p>
      <h2>User posts</h2>
      <p>
        If chat, blogging, or clans are turned on, you are responsible for what
        you post. Do not post illegal content, harassment, or other people’s
        private information. Posts may be filtered, reported, blocked, or
        removed by an admin.
      </p>
      <h2>Donations</h2>
      <p>
        Donations go to Voice of Jesus Ministry. A receipt shows the good-faith
        value of any discount, extra signature request, or store credit. See{" "}
        <Link href="/privacy">Privacy</Link> for what is stored.
      </p>
    </div>
  );
}
