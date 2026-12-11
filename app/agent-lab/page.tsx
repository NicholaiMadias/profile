import { pageMetadata } from "../../lib/page-metadata";

export const metadata = pageMetadata("/agent-lab", {
  title: "Agent Lab Preview | Nicholai.online",
  description: "Download Agent Lab, a local, single-user prototype for exploring AI-assisted coding and explicit corrections.",
});

export default function AgentLabPage() {
  return (
    <div className="container page tools-page">
      <header className="tools-hero">
        <p className="eyebrow">LOCAL AI / EXPERIMENTAL PROTOTYPE</p>
        <h1>Agent Lab</h1>
        <p className="lede">A local companion for exploring AI-assisted coding, testing, and learning from your explicit corrections.</p>
        <div className="actions">
          <a className="button" href="/downloads/agent-lab-preview.zip" download>Download the preview ZIP</a>
          <a className="text-link" href="#getting-started">See how to get started</a>
        </div>
        <p className="tools-fineprint">Runs on your computer · Python 3.11+ · Ollama</p>
      </header>

      <section className="tools-section" aria-labelledby="inside-title">
        <p className="eyebrow">EXPLORE AT YOUR OWN PACE</p>
        <h2 id="inside-title">A small workspace for practical experiments</h2>
        <div className="card-grid two">
          <article className="feature-card">
            <h3>Work with a local model</h3>
            <p>Use Ollama and the qwen2.5-coder:1.5b model on your own computer to explore coding assistance.</p>
          </article>
          <article className="feature-card">
            <h3>Teach through corrections</h3>
            <p>Provide explicit corrections for the companion to use in future work. This is stored feedback, not training or changing the model itself.</p>
          </article>
          <article className="feature-card">
            <h3>Focus on a file</h3>
            <p>Experiment with changes to one existing file at a time and review the results yourself.</p>
          </article>
          <article className="feature-card">
            <h3>Use your local terminal</h3>
            <p>Run commands on your own computer. Terminal commands have the full permissions of your user account.</p>
          </article>
        </div>
      </section>

      <section className="tools-section" id="getting-started" aria-labelledby="start-title">
        <p className="eyebrow">GETTING STARTED</p>
        <h2 id="start-title">Run the preview locally</h2>
        <ol>
          <li>Install Python 3.11 or newer and Ollama on your computer.</li>
          <li>Start Ollama, then download the model in a terminal: <code>ollama pull qwen2.5-coder:1.5b</code>.</li>
          <li>Download and unzip the preview. In a terminal, change to the extracted folder and run <code>python web_app.py</code>.</li>
          <li>Open <a className="text-link" href="http://127.0.0.1:8765">http://127.0.0.1:8765</a> on the same computer. Keep the terminal running while you use the app.</li>
        </ol>
        <p>The ZIP includes a README with setup instructions.</p>
      </section>

      <section className="tools-section" aria-labelledby="limits-title">
        <p className="eyebrow">BEFORE YOU EXPERIMENT</p>
        <h2 id="limits-title">Know the boundaries</h2>
        <p>Agent Lab is a local-only, single-user prototype, intended for experimentation rather than production use. Review generated changes and keep your own backups.</p>
        <p>The terminal runs with your user account’s full permissions, and tests execute code on your machine. Run only commands and tests you trust. Do not expose the local service to other users or the public internet.</p>
      </section>
    </div>
  );
}
