import Link from "next/link";
import { pageMetadata } from "../../../lib/page-metadata";

export const metadata = pageMetadata("/arcade/beta", {
  title: "Arcade beta | Nicholai.online",
  description: "Early access notes for arcade games still in development.",
});

export default function ArcadeBetaPage() {
  return (
    <div className="container page narrow prose">
      <p>
        <Link href="/arcade/store">Arcade store</Link>
      </p>
      <h1>Beta games</h1>
      <p>
        Early access is for unfinished games. Nothing here adds score, continues,
        or multiplayer power. The first beta room is the hidden Signal Chamber
        notes and later game builds listed on the arcade page as they land.
      </p>
      <p>
        <Link href="/arcade/hidden-signal">Signal Chamber</Link>
      </p>
    </div>
  );
}
