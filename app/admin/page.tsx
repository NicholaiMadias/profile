import { AdminGate } from "./AdminGate";
import { pageMetadata } from "../../lib/page-metadata";
import styles from "./admin.module.css";

export const metadata = {
  ...pageMetadata("/admin", {
    title: "Nexus Control Panel | Nicholai.online",
    description: "Inspect Nexus routing, check public pages, and copy local setup commands.",
  }),
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <div className={styles.shell}>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>Nexus / Operations</p>
        <span className={styles.badge}>Sign-in required</span>
        <h1>Nexus Control Panel</h1>
        <p>
          Preview model routing, check the public site, and get the commands for
          running Nexus on your own computer.
        </p>
      </header>
      <AdminGate />
      <section className={styles.card} aria-labelledby="workspace-title">
        <h2 id="workspace-title">Workspaces</h2>
        <ul className={styles.links}>
          <li>
            <a href="/nexus-browser">Nexus Browser Team Lab</a>
          </li>
          <li>
            <a href="/nexus-browser?mode=mobile">Mobile Lite</a>
          </li>
          <li>
            <a href="https://github.com/NicholaiMadias/agent">
              Private GitHub workspace
            </a>
          </li>
          <li>
            <a href="/admin-router">Router test bench</a>
          </li>
          <li>
            <a href="/agent">Agent Nexus portal</a>
          </li>
          <li>
            <a href="/academy">Certification Academy</a>
          </li>
          <li>
            <a href="https://voiceofjesusministry.net/assistant">
              Ministry Bible Study Assistant
            </a>
          </li>
        </ul>
        <p>
          GitHub controls private workspace access. This public page cannot
          reach your local Nexus server, execute commands, or access
          credentials.
        </p>
      </section>
    </div>
  );
}
