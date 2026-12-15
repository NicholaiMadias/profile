import Link from "next/link";
import { pageMetadata } from "../../../lib/page-metadata";
import styles from "../arcade.module.css";

export const metadata = pageMetadata("/arcade/nation-builder", {
  title: "Nation Builder | Nicholai.online",
  description:
    "An educational nation-building sim for learning management, science and development skills; no ads, no paid advantages.",
});

export default function NationBuilderPage() {
  return (
    <section>
      <div className="container">
        <Link className={styles.gameLink} href="/arcade">
          ← All games
        </Link>
        <h1>Nation Builder</h1>
        <p>
          An educational nation-building sim for learning management, science
          and development skills. No ads and no paid advantages. The game is
          Apache-2.0. <a href="/arcade/nation-builder-game/LICENSE">License</a>
          {" · "}
          <a href="/arcade/nation-builder-game/NOTICE">Notice</a>
        </p>
      </div>
      <iframe
        title="Nation Builder"
        src="/arcade/nation-builder-game/index.html"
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
