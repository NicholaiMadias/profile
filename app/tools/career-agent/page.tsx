import Link from "next/link";
import { pageMetadata } from "../../../lib/page-metadata";
import CareerWorkspace from "./workspace";

export const metadata = pageMetadata("/tools/career-agent", {
  title: "Agent Nexus | Career Execution Lab",
  description: "Local-first application queue, eligibility checks and independent receipt review."
});

export default function CareerAgentPage() {
  return <main className="container page tools-page">
    <p className="eyebrow">NEXUS / CAREER INTELLIGENCE</p>
    <h1>Career Execution Lab</h1>
    <p className="lede">Build an application queue, validate eligibility, open employer forms and track independently reviewed receipts.</p>
    <p><Link href="/tools#toolbox">← Toolbox</Link> · <Link href="/agent">Agent Nexus</Link></p>
    <CareerWorkspace />
    <section className="tools-section"><h2>Execution boundary</h2>
    <p>This static workspace does not control other websites or send applications. A separately authenticated worker is required for unattended execution. The public site stores no résumé, passwords, or private application answers on a server.</p>
    <p>Keep credentials in the authorized worker's vault. Never bypass login, CAPTCHA, or employer restrictions.</p></section>
  </main>;
}
