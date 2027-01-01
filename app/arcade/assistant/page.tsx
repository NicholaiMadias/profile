import Link from "next/link";
import { pageMetadata } from "../../../lib/page-metadata";

export const metadata = pageMetadata("/arcade/assistant", {
  title: "Arcade assistant | Nicholai.online",
  description: "Unlocked arcade assistant notes. Hints do not change scores.",
});

export default function ArcadeAssistantPage() {
  return (
    <div className="container page narrow prose">
      <p>
        <Link href="/arcade/store">Arcade store</Link>
      </p>
      <h1>Arcade assistant</h1>
      <p>
        After you unlock this, use it for rules reminders. It does not award
        points or change a leaderboard. The site assistant remains at{" "}
        <Link href="/tools#nexus-assistant">Nexus Assistant</Link>.
      </p>
      <ul>
        <li>Points are earned only by play.</li>
        <li>No unlock adds score, time, or multiplayer power.</li>
        <li>Hidden levels are optional and unscored.</li>
      </ul>
    </div>
  );
}
