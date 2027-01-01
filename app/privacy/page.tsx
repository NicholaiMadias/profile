import { pageMetadata } from "../../lib/page-metadata";
export const metadata = pageMetadata("/privacy", {
  title: "Privacy | Nicholai.online",
  description: "How Nicholai.online handles local notes, practice results, and analytics.",
});

export default function Privacy() {
  return (
    <div className="container page narrow prose">
      <p className="eyebrow">PRIVACY</p>
      <h1>Your data in this release.</h1>
      <h2>Practice results and notes</h2>
      <p>
        The app saves practice results and workspace notes in this browser’s
        local storage. They are not synchronized to an account or sent to an AI
        service. Clearing browser data removes them. Workspace notes can be
        downloaded as text.
      </p>
      <h2>Data collected</h2>
      <p>
        This release does not collect passwords, AI API keys, payment details,
        or cloud-storage credentials.
      </p>
      <h2>External services</h2>
      <p>
        Following a link to Blogger, YouTube, Messenger, or GitHub opens that service,
        which has its own privacy practices. This app does not embed their
        players or add advertising scripts. The hosting service may
        process ordinary request information, such as IP addresses and access
        logs.
      </p>
      <h2>Visitor analytics</h2>
      <p>We use Vercel Web Analytics for aggregate page views and referrals without analytics cookies. Query strings and URL fragments are removed before page-view events are sent. We do not send workspace notes, quiz answers, uploaded documents, or account details as analytics events.</p>
      <h2>Arcade accounts and posts</h2>
      <p>
        The arcade store keeps an email, a session token, points, unlocks, and
        recent play awards on the server so scores cannot be edited in this
        browser. Donor credit uses the same email record as PDF Signer. If chat,
        blogging, or clans are turned on, posts, reports, and blocks are stored
        for moderation. An admin can remove a chat message or blog post. Points
        are not sold.
      </p>
      <h2>Shared devices</h2>
      <p>
        Local storage is not a private vault. People using the same browser
        profile may see your results and notes. Avoid sensitive information and
        clear your notes after using a shared device.
      </p>
    </div>
  );
}
