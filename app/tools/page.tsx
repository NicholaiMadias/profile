import { pageMetadata } from "../../lib/page-metadata";
import Link from "next/link";
import { StudyWorkspace } from "../../components/StudyWorkspace";
import { TextStudyTool } from "../../components/TextStudyTool";
import { JsonWorkbench } from "../../components/JsonWorkbench";

export const metadata = pageMetadata("/tools", {
  title: "Tools | Nicholai Maro Madias",
  description:
    "Browser-based JSON and text tools, verified-feedback Adaptive Agent experiments, the public Toolbox for endpoint reporting, and Nexus AI for Chrome and Brave.",
});

const toolboxSource = "https://github.com/Amazing-Grace-Home-Living/Toolbox";
const toolboxGuide = `${toolboxSource}/blob/main/enterprise-endpoint-toolkit/README.md`;

const capabilities = [
  ["Chat with your own models", "LM Studio, Ollama, OpenAI, Gemini, or DeepSeek, routed through a companion on your computer."],
  ["Coding tasks", "Use your installed Codex, or opt in to Cline. PowerShell stays off unless you start the companion with --terminal."],
  ["Markdown Review Studio", "Open Markdown plans for inline annotation and export feedback summaries with a pinned local review tool."],
  ["PDF reading", "Extract text, fields and tables from a form, invoice, lease or other PDF on your device, then summarize it or review proposed form fills."],
  ["PDF marks", "Draw or type a visible mark and place it on a page. Works without the companion; the file never leaves your device."],
  ["Experimental browser agent", "Clicks and types in the active tab after you start a task, up to eight actions, stopping on cross-origin navigation and before any form submit."],
];

const steps = [
  ["Download and extract", "Extract the ZIP into a folder you control. You need Chrome or Brave and Node.js 22.9 or later."],
  ["Load the extension", "Open chrome://extensions in Chrome or brave://extensions in Brave. Turn on Developer mode, choose Load unpacked, and select the extension folder. Copy its extension ID."],
  ["Start the companion", "In the companion folder run npm ci, then npm start with your extension ID and workspace path."],
  ["Connect", "Open the side panel and enter the temporary token shown in your terminal."],
];

export default function ToolsPage() {
  return (
    <div className="container page tools-page">
      <header className="tools-hero">
        <p className="eyebrow">TOOLS / LOCAL-FIRST</p>
        <h1>Tools that stay on your machine.</h1>
        <p className="lede">
          Format JSON, analyze text, or keep study notes in your browser. Try the public Toolbox with sample endpoint data, or download Nexus AI when you need its local companion.
        </p>
        <nav className="tools-jump" aria-label="Tools navigation">
          <Link href="/seven-stars">Seven Stars game</Link>
          <a href="/model-lab">Live Model Lab</a>
          <a href="#toolbox">Public Toolbox</a>
          <a href="#adaptive-agent">Adaptive Agent</a>
          <a href="#connect-ai">Connect AI</a>
          <Link href="/agent">Agent Nexus</Link>
          <a href="/nexus-browser">Browser Team Lab</a>
          <Link href="/academy">Certification Academy</Link>
          <a href="#nexus-assistant">Nexus AI 1.3.0</a>
          <Link href="/nexus/pdf-reader">PDF reader demo</Link>
          <a href="/nexus-preview/nexus-os">Nexus OS Preview</a>
          <a href="#review-studio">Review Studio</a>
          <a href="#install">Install</a>
          <a href="#ssh">SSH access</a>
          <a href="#safety">Safety</a>
          <a href="#workspace">Study workspace</a>
          <a href="#text-analysis">Text analyzer</a>
          <a href="#json-workbench">JSON Workbench</a>
          <Link href="/tools/field-kit">Operator Field Kit</Link>
        </nav>
      </header>

      <section className="tools-directory" aria-labelledby="tools-directory-title">
        <h2 id="tools-directory-title">Find the right tool</h2>
        <p>Explore the Nexus and Amazing Grace tools from one directory. Learning progress stays on the site where you earned it.</p>
        <div className="card-grid three">
          <article className="feature-card"><p className="eyebrow">LOCAL AI</p><h3><a className="text-link" href="https://amazing-grace-home-living.vercel.app/lms/#ai-setup">LM Studio setup</a></h3><p>Discover a local model and check your connection in the Amazing Grace learning workspace.</p></article>
          <article className="feature-card"><p className="eyebrow">ARCADE PROGRESS</p><h3><a className="text-link" href="https://amazing-grace-home-living.vercel.app/arcade/academy/">Player profile</a></h3><p>Review your local arcade milestones, badges and learning progress on Amazing Grace.</p></article>
          <article className="feature-card"><p className="eyebrow">LEARNING BACKUP</p><h3><a className="text-link" href="https://amazing-grace-home-living.vercel.app/lms/#progress-tools">Learning passport</a></h3><p>Open the LMS tools for exporting and restoring its browser-local learning records.</p></article>
        </div>
        <div className="card-grid three">
          <article className="feature-card">
            <p className="eyebrow">ON-DEVICE AI / MOBILE READY</p>
            <h3><a className="text-link" href="/nexus-browser">Nexus Browser Team Lab</a></h3>
            <p>Try a lighter mobile model or a four-role desktop workflow. No API key or extension required.</p>
          </article>
          <article className="feature-card">
            <p className="eyebrow">LOCAL / EXPERIMENTAL</p>
            <h3><Link className="text-link" href="/agent-lab/">Agent Lab</Link></h3>
            <p>Download a local workspace for a programming agent, reviewed lessons, experiments, and a terminal.</p>
          </article>
          <article className="feature-card">
            <p className="eyebrow">LOCAL / HUMAN-REVIEWED AI</p>
            <h3><a className="text-link" href="#adaptive-agent">Adaptive Agent</a></h3>
            <p>Run a real model, inspect a provisional critique, and save verified lessons that improve later strategy selection.</p>
          </article>
          <article className="feature-card">
            <p className="eyebrow">NOTES / WRITING / JSON</p>
            <h3><a className="text-link" href="/workspace/">Open Browser Workspace</a></h3>
            <p>Keep local notes, analyze writing, and format JSON together. Import and download files from your device.</p>
          </article>
          <article className="feature-card">
            <p className="eyebrow">EXPERIMENTAL / MIGRATION</p>
            <h3><a className="text-link" href="/xl2gws/">Excel to Google Workspace</a></h3>
            <p>Inspect workbook formulas and explore VBA migration in your browser, or download the Python agent.</p>
          </article>
          <article className="feature-card">
            <p className="eyebrow">COMBINED / BRING YOUR OWN KEY</p>
            <h3><Link className="text-link" href="/tools/field-kit">Operator Field Kit</Link></h3>
            <p>Count words and format JSON in one box, then optionally ask OpenAI, Gemini, or xAI about that same text. Your key stays in the page.</p>
          </article>
          <article className="feature-card">
            <p className="eyebrow">IN YOUR BROWSER</p>
            <h3><a className="text-link" href="#json-workbench">JSON Workbench</a></h3>
            <p>Validate, format, and minify JSON without rounding long numeric identifiers.</p>
          </article>
          <article className="feature-card">
            <p className="eyebrow">IN YOUR BROWSER</p>
            <h3><a className="text-link" href="#workspace">Study Workspace</a></h3>
            <p>Save notes on this browser, download a copy, or check your draft with the text analyzer.</p>
          </article>
          <article className="feature-card">
            <p className="eyebrow">ENGINEERING DEMO</p>
            <h3><a className="text-link" href="#toolbox">Public Toolbox</a></h3>
            <p>Find endpoint reports, inventory comparison, and deployment handoff tools.</p>
          </article>
        </div>
      </section>

      <section id="toolbox" className="tools-section" aria-labelledby="toolbox-title">
        <p className="eyebrow">OPEN SOURCE / RUN LOCALLY</p>
        <h2 id="toolbox-title">Public Toolbox</h2>
        <article className="feature-card">
          <p className="eyebrow">NEXUS / CAREER INTELLIGENCE</p>
          <h3><Link className="text-link" href="/tools/career-agent">Career Execution Lab</Link></h3>
          <p>Review eligible opportunities, maintain a browser-local application queue, and track human-reviewed submission receipts. Autonomous execution requires a separately authorized worker.</p>
        </article>
        <p>Start with sample inventory or a fictional project profile. These offline tools do not require a tenant, sign-in, or API token.</p>
        <div className="card-grid two">
          <article className="feature-card">
            <p className="eyebrow">PYTHON / SAMPLE DATA</p>
            <h3>Endpoint reporting demo</h3>
            <p>Generate a local HTML dashboard, CSV inventory, and JSON report. Review stale check-ins, noncompliance, and missing data separately.</p>
            <a className="text-link" href={`${toolboxGuide}#quick-start-python-311`}>Run the Python demo</a>
          </article>
          <article className="feature-card">
            <p className="eyebrow">PYTHON / COMPARE</p>
            <h3>Inventory drift</h3>
            <p>Compare two saved exports to spot new devices, compliance regressions, and missing records that need investigation.</p>
            <a className="text-link" href={`${toolboxGuide}#baseline-drift-detection-offline`}>Read the inventory comparison guide</a>
          </article>
          <article className="feature-card">
            <p className="eyebrow">POWERSHELL 7+ / REPORT</p>
            <h3>Compliance reports</h3>
            <p>Normalize common export fields and identify stale, unknown, and noncompliant endpoints. Write reports to your own machine.</p>
            <a className="text-link" href={`${toolboxGuide}#functional-powershell-report-command`}>Run the PowerShell report</a>
          </article>
          <article className="feature-card">
            <p className="eyebrow">PYTHON / HANDOFF</p>
            <h3>Offline Project Profiles</h3>
            <p>Validate and preview repository, branch, domain, and hosting details. Compare two profiles before a handoff without contacting a provider.</p>
            <a className="text-link" href={`${toolboxSource}/tree/main/project-profiles`}>Try the fictional project profile</a>
          </article>
        </div>
        <div className="actions">
          <a className="text-link" href={toolboxSource}>View Toolbox source on GitHub</a>
          <Link className="text-link" href="/tools/enterprise-endpoint">Explore the endpoint engineering project</Link>
          <a className="text-link" href="/tools/enterprise-endpoint/command-center">Open the Endpoint Toolkit Command Center</a>
        </div>
        <p className="tools-fineprint">These tools do not change devices. Keep production exports and generated reports out of public repositories.</p>
      </section>

      <section id="adaptive-agent" className="tools-section" aria-labelledby="adaptive-agent-title">
        <p className="eyebrow">NEXUS / PRIVATE LOCAL COMPANION / EXPERIMENTAL</p>
        <h2 id="adaptive-agent-title">Adaptive Agent: learn from verified feedback</h2>
        <p>
          The Nexus companion now includes an LLM-backed task workspace. Choose a strategy, run a text-only task,
          inspect an independent provisional critique, and explicitly approve or reject the outcome. Human-confirmed
          lessons and success/failure scores are saved locally and inform later runs.
        </p>
        <div className="card-grid two">
          <article className="feature-card">
            <h3>Real model, not random simulation</h3>
            <p>Use a model configured on your own companion host through OpenAI, Gemini, Ollama, or LM Studio. Tasks and critiques are model requests, not verified external actions.</p>
          </article>
          <article className="feature-card">
            <h3>You control the learning loop</h3>
            <p>Review each answer before it changes strategy statistics. Saved lessons are prompt memory, not model fine-tuning, self-modifying code, or unrestricted autonomous access.</p>
          </article>
        </div>
        <div className="actions">
          <a className="text-link" href="http://127.0.0.1:8787/adaptive.html">Open on your local companion</a>
          <Link className="text-link" href="/agent">View the public Agent Nexus overview</Link>
        </div>
        <p className="tools-fineprint">
          Owner-hosted prototype: the local link works only after the private companion is running on your device or through a secure SSH tunnel.
          No hosted AI execution is provided by this public page. Your host controls provider credentials and charges.
        </p>
      </section>

      <section id="connect-ai" className="tools-section" aria-labelledby="connect-ai-title">
        <p className="eyebrow">YOUR PROVIDER / YOUR KEY</p>
        <h2 id="connect-ai-title">Connect your AI provider</h2>
        <p>Use the extracted Nexus AI companion to store an OpenAI API key in its local vault. Open a terminal in the companion folder and use your extension ID and workspace path.</p>
        <pre className="tools-code" tabIndex={0}><code>{`node vault.mjs set openai
npm start -- --extension-id YOUR_EXTENSION_ID --cwd "C:\\path\\to\\your\\workspace" --integrations openai`}</code></pre>
        <p>For Gemini or DeepSeek, use their provider name in both commands. API access and billing depend on the provider. The companion displays a separate connection token for the sidebar.</p>
        <a className="text-link" href="/blog/nexus-assist-deployment">Read the setup guide</a>
      </section>

      <section id="json-workbench" className="tools-section" aria-labelledby="json-workbench-title">
        <p className="eyebrow">DEVELOPER UTILITY / BROWSER ONLY</p>
        <h2 id="json-workbench-title">JSON Workbench</h2>
        <p>Check API response samples or configuration snippets, then copy or download the result.</p>
        <JsonWorkbench />
      </section>

      <section id="nexus-assistant" className="tools-feature" aria-labelledby="nexus-title">
        <div>
          <p className="eyebrow">CHROME & BRAVE / VERSION 1.3.0</p>
          <h2 id="nexus-title">Nexus AI 1.3.0</h2>
          <p>
            Start with LM Studio on your computer. Refresh local models in the extension, choose a Model ID, and save your profile. Ollama and cloud providers are optional. Read the active tab, a PDF, or open a file, then review and save an AI draft.
          </p>
          <div className="tools-actions">
            <a className="tools-button" href="/downloads/nexus-assistant-preview.zip" download>
              Download Nexus AI 1.3.0 (.zip)
            </a>
            <Link className="tools-button secondary" href="/nexus/pdf-reader">
              Try the PDF reader demo
            </Link>
            <Link className="tools-button secondary" href="/blog/nexus-assist-deployment">
              Deploy the agent
            </Link>
          </div>
          <p className="tools-fineprint">Requires Chrome or Brave and Node.js 22.9+. Opens in a side panel or an extension tab. Extract the ZIP and load the extension folder.</p>
        </div>
        <ul className="tools-capabilities">
          {capabilities.map(([title, text]) => (
            <li key={title}>
              <strong>{title}</strong>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="review-studio" className="tools-section" aria-labelledby="review-studio-title">
        <p className="eyebrow">NEW / REVIEW AND APPROVAL</p>
        <h2 id="review-studio-title">Nexus Review Studio</h2>
        <p>Review Markdown specifications, add inline comments, answer embedded questions, and export structured feedback. The ZIP includes a local launcher and feedback summarizer. Review Studio does not automatically modify code or deploy changes.</p>
        <pre className="tools-code" tabIndex={0}><code>{`node review-studio.mjs open plan.md feedback.md\nnode review-studio.mjs summarize feedback.md summary.md`}</code></pre>
        <p className="tools-fineprint">Requires Node.js and npm. Uses the archived, MIT-licensed markdown-review@0.0.9 package downloaded on first use. Review sensitive documents carefully.</p>
        <a className="tools-button" href="/downloads/nexus-assistant-preview.zip" download>Download Nexus AI + Review Studio (.zip)</a>
      </section>

      <section id="install" className="tools-section" aria-labelledby="install-title">
        <p className="eyebrow">SET UP IN FOUR STEPS</p>
        <h2 id="install-title">Install Nexus AI</h2>
        <ol className="tools-steps">
          {steps.map(([title, text]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
        <p className="tools-fineprint">
          The ZIP includes a README with the exact commands, provider setup, and the encrypted key vault. Keep the token private: it grants access to your chosen workspace.
        </p>
      </section>

      <section id="ssh" className="tools-section" aria-labelledby="ssh-section-title">
        <p className="eyebrow">REMOTE ACCESS</p>
        <h2 id="ssh-section-title">Reach your companion over SSH</h2>
        <p>
          The companion listens only on your computer’s loopback address. To use it from another device, connect with an SSH key and forward a local port:
        </p>
        <pre className="tools-code" tabIndex={0}><code>{`ssh -N -L 8787:127.0.0.1:8787 nexus-host`}</code></pre>
        <p>
          Then open <code>http://127.0.0.1:8787/</code> on the device you connected from and enter the token shown in the companion terminal. A tunnel never replaces that token, and the port should never be opened on your router.
        </p>
        <div className="actions">
          <Link className="text-link" href="/blog/ssh-extension-access">Full SSH setup guide →</Link>
        </div>
      </section>

      <section id="safety" className="tools-section" aria-labelledby="safety-title">
        <p className="eyebrow">BEFORE YOU USE IT</p>
        <h2 id="safety-title">What to know</h2>
        <div className="card-grid two">
          <div className="feature-card">
            <h3>Privacy</h3>
            <p>
              Prompts and any page text you attach go to the provider you select, under that provider&apos;s retention policy. Never paste credentials into chat or a repository.
            </p>
          </div>
          <div className="feature-card">
            <h3>Agents can act</h3>
            <p>
              Cline can change files and run commands with your account permissions. The browser agent can misclick or be misled by page content; avoid sensitive accounts.
            </p>
          </div>
          <div className="feature-card">
            <h3>PDF reading and marks</h3>
            <p>
              PDF reading stays on your device. Scanned image-only files cannot be read. Filling a form from a PDF shows every proposed value and waits for your approval; the form is never submitted automatically. A signature mark is visible only. It is not a cryptographic signature or identity verification, and it may invalidate an existing digital signature. Check the output.
            </p>
          </div>
          <div className="feature-card">
            <h3>Browser workspace</h3>
            <p>Study notes are saved in this browser profile only. Download a copy for backup. The JSON Workbench does not save its input.</p>
          </div>
        </div>
        <p className="tools-fineprint">
          See the <Link href="/privacy">site privacy notice</Link>. The companion is loopback-only and should never be exposed publicly.
        </p>
      </section>

      <section id="workspace" className="tools-section" aria-labelledby="workspace-title">
        <p className="eyebrow">YOUR WORKSPACE</p>
        <h2 id="workspace-title">Make room for your ideas.</h2>
        <p>
          Reflect, prepare for Bible study, and keep what you discover. Notes are stored only in this browser; download a copy to keep them.
        </p>
        <StudyWorkspace />
      </section>

      <section id="text-analysis" className="tools-section" aria-labelledby="text-study-title">
        <p className="eyebrow">A SIMPLE WRITING TOOL</p>
        <h2 id="text-study-title">Text &amp; study analyzer</h2>
        <p>Check word and sentence counts, character length, and an estimated reading time. Analysis happens in your browser.</p>
        <TextStudyTool />
        <p className="quiet">For a command-line version, run <code>npm run text:stats -- path/to/file.txt</code> in the project.</p>
      </section>

      <section className="tools-section" aria-label="More">
        <div className="actions">
          <a className="text-link" href="https://www.amazinggracehl.org/toolbox/" target="_blank" rel="noopener noreferrer">
            Amazing Grace Toolbox ↗
          </a>
          <Link className="text-link" href="/nexus">Nexus Assistant overview</Link>
          <Link className="text-link" href="/blog">Blog</Link>
          <Link className="text-link" href="/bible-study">Bible study</Link>
        </div>
      </section>
    </div>
  );
}

