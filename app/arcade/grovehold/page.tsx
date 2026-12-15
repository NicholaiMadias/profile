import Link from "next/link";
import { pageMetadata } from "../../../lib/page-metadata";
import styles from "../arcade.module.css";

export const metadata = pageMetadata("/arcade/grovehold", {
  title: "Grovehold | Nicholai.online",
  description:
    "Build a settlement with AI teammates and raise towers against rival factions. Co-op projects or wave defense; no ads and no paid advantages.",
});

export default function GroveholdPage() {
  return (
    <section>
      <div className="container">
        <Link className={styles.gameLink} href="/arcade">
          ← All games
        </Link>
        <h1>Grovehold</h1>
        <p>
          Build a settlement with AI teammates — a builder, a defender, and a
          scout — then hold it against rival factions. Co-op is a shared project
          with no enemies. Defense is five waves. Teammates remember what you
          accept or turn down during the visit. No ads and no paid advantages.
          The game is Apache-2.0.{" "}
          <a href="/arcade/grovehold-game/LICENSE">License</a>
          {" · "}
          <a href="/arcade/grovehold-game/NOTICE">Notice</a>
        </p>
      </div>
      <iframe
        title="Grovehold"
        src="/arcade/grovehold-game"
        allowFullScreen
        style={{
          display: "block",
          width: "100%",
          height: "90dvh",
          minHeight: "38rem",
          border: 0,
        }}
      />
    </section>
  );
}
