import { pageMetadata } from "../../../lib/page-metadata";
import Link from "next/link";

export const metadata = pageMetadata("/tools/enterprise-endpoint", {
  title: "Enterprise Endpoint Automation Toolkit | Nicholai Madias",
  description: "Explore endpoint automation examples and use the Command Center to track release checks, test evidence, and blockers."
});

const modules = [
  ["Endpoint inventory", "Active Directory inventory and inactivity classification."],
  ["Workspace ONE", "Device inventory examples requiring authorized tenant credentials."],
  ["Entra ID", "Microsoft Graph user reporting with delegated permissions."],
  ["Monitoring", "Windows service status inspection."],
  ["Reporting", "CSV status summaries and Python dashboard examples."],
  ["AI prompt library", "Workspace ONE sensor and Intune migration planning templates."]
];

export default function EnterpriseEndpointPage() {
  return (
    <div className="container page tools-page">
      <header className="tools-hero">
        <p className="eyebrow">ENGINEERING PORTFOLIO / REFERENCE IMPLEMENTATION</p>
        <h1>Enterprise Endpoint Automation Toolkit</h1>
        <p className="lede">Reusable PowerShell and Python examples for endpoint inventory, reporting, monitoring, and engineering workflows.</p>
        <div className="actions">
          <Link className="text-link" href="/tools#toolbox">Browse the public Toolbox</Link>
          <a className="text-link" href="https://github.com/Amazing-Grace-Home-Living/Toolbox/tree/main/enterprise-endpoint-toolkit">Read the public toolkit guide</a>
          <a className="text-link" href="https://github.com/NicholaiMadias/profile/tree/main/enterprise-endpoint-toolkit">Explore portfolio examples</a>
          <Link className="text-link" href="/blog/enterprise-endpoint-toolkit">Read the engineering case study</Link>
        </div>
      </header>
      <section className="tools-section" aria-labelledby="command-center-title">
        <h2 id="command-center-title">Endpoint Toolkit Command Center</h2>
        <p>Browse reusable scripts and prompts, track release checks, and log test results and blockers.</p>
        <div className="actions">
          <a className="tools-button" href="/tools/enterprise-endpoint/command-center.html">Open the Command Center</a>
          <a className="text-link" href="https://endpoint-toolkit-command-center.gulfnexus.chatgpt.site">Open the original workspace</a>
        </div>
        <p className="tools-fineprint">Records and checklists are saved in this browser for each site. Open the original workspace to access entries saved there.</p>
      </section>
      <section className="tools-section">
        <h2>What is included</h2>
        <div className="card-grid two">
          {modules.map(([title, description]) => (
            <article className="feature-card" key={title}>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="tools-section" aria-labelledby="intune-training-title">
        <p className="eyebrow">LEARNING / MICROSOFT INTUNE</p>
        <h2 id="intune-training-title">Endpoint administration training</h2>
        <p>Pair the toolkit's reporting, Microsoft Graph and monitoring examples with an intermediate Microsoft Learn pathway covering Intune report exports, scoped administration, and tenant readiness.</p>
        <a className="text-link" href="https://www.amazinggracehl.org/lms/microsoft-intune/" target="_blank" rel="noopener noreferrer">Study the Intune pathway on Amazing Grace LMS ↗</a>
        <p className="tools-fineprint">Practice in an authorized test tenant. The linked quiz and checklist are not Microsoft credentials.</p>
      </section>
      <section className="tools-section">
        <h2>Validation and safety</h2>
        <p>Validate the examples against synthetic data and authorized test environments. Keep tokens, tenant secrets, device identifiers, and exported user data out of commits and workspace records.</p>
        <p>Workspace ONE and Microsoft Graph examples require environment-specific permissions, authentication, and API validation. Review least-privilege scopes and operational impact before deployment.</p>
      </section>
    </div>
  );
}
