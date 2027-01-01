import Link from "next/link";
import { pageMetadata } from "../../../lib/page-metadata";

export const metadata = pageMetadata("/arcade/tools", {
  title: "Arcade tools | Nicholai.online",
  description: "Extra practice tools unlocked from the arcade store.",
});

export default function ArcadeToolsPage() {
  return (
    <div className="container page narrow prose">
      <p>
        <Link href="/arcade/store">Arcade store</Link>
      </p>
      <h1>Extra arcade tools</h1>
      <p>These practice links do not change game scores.</p>
      <ul>
        <li>
          <Link href="/arcade/bible-quiz">Bible quiz</Link>
        </li>
        <li>
          <Link href="/arcade/cert-arena">CompTIA quiz</Link>
        </li>
        <li>
          <Link href="/tools">Site tools</Link>
        </li>
      </ul>
    </div>
  );
}
