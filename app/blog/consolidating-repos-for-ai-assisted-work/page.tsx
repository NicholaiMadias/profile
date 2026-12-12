import { pageMetadata } from "../../../lib/page-metadata";
import Link from "next/link";

const title = "Why I Am Consolidating Repositories, Sites, and Apps for AI-Assisted Work";
const description =
  "A December 11, 2026 reflection on AI coworkers, engineering governance, and review tooling, and why one public hub and one private workspace make that work easier to govern.";

export const metadata = pageMetadata(
  "/blog/consolidating-repos-for-ai-assisted-work",
  { title: `${title} | Nicholai’s Blog`, description },
  "article",
);

export default function ConsolidatingReposArticle() {
  return (
    <article className="blog-shell">
      <header className="blog-intro">
        <p className="blog-meta">
          <time dateTime="2026-12-11">December 11, 2026</time> · By Nicholai Madias · AI Engineering
        </p>
        <h1>{title}</h1>
        <p className="blog-deck">
          Coordination overhead, governance, and human review all assume a place. I am putting public work in one public hub, and private agent work in one private workspace, so an agent and a reviewer can share that place.
        </p>
        <nav aria-label="Article">
          <Link href="/blog">← Back to all articles</Link>
          <Link href="/journal">Engineering journal</Link>
        </nav>
      </header>

      <div className="blog-article">
        <p>
          An agent can draft a page, edit a script, or open a pull request. That part keeps getting cheaper. The afternoon still goes to the surroundings: which repository holds the page, which deployment is live, which note is current, which review surface shows the document a reader will actually see, and who is allowed to approve the change. Those questions are the work about the work.
        </p>
        <p>
          This note is about that overhead, and about the practical lesson I am applying on my own bench. Where the work is the same kind of work, I am consolidating it. Public projects belong together in one public hub — this <code>profile</code> repository, which powers Nicholai.online. Private agentic projects belong together in one private workspace, which I keep under the name AGI. The rest of the piece is why that consolidation is the same problem as AI business-process automation, engineering governance, and the way we review an agent’s edits.
        </p>

        <h2>The expensive part is the work about the work</h2>
        <p>
          The 2026 conversation about AI business-process automation has moved from isolated task execution toward coordination. A task is “update the CRM.” A flow is “take a request from Slack, pull the account from HubSpot, check the payment in Stripe, open the follow-up in Linear, and hand a person the exception.” Teams already own the tools. They lose the day to the glue between them. The “AI coworker” pitch is that an agent operates inside those existing tools, prepares the routine path, and stops for a human on approvals and exceptions.
        </p>
        <p>
          <a href="https://www.custommarketinsights.com/press-releases/ai-in-business-process-automation-market-size/">Custom Market Insights</a> projects that market at about $16.63 billion by the end of 2026 and about $42.70 billion by 2035, a compound annual growth rate of about 10.95%. I am using that as a forecast of demand, not as a result from my own work.
        </p>
        <p>
          A familiar cluster of returns travels with that forecast in industry guides: a 40% productivity boost, 37% faster task completion, 35% lower operational costs, and a 5.8x return within 14 months; support automation covering 60–80% of routine inquiries and 85–95% of Tier 1; process-mining claims of 300–800% ROI when a process is mapped first, and a claim that about 70% of enterprises skip that map. I have not reproduced those measurements. They are a sketch of the sales conversation. The engineering claims I can open and cite are the studies below.
        </p>
        <p>
          <a href="https://www.gartner.com/en/newsroom/press-releases/2025-08-26-gartner-predicts-40-percent-of-enterprise-apps-will-feature-task-specific-ai-agents-by-2026-up-from-less-than-5-percent-in-2025">Gartner’s August 2025 forecast</a> says 40% of enterprise applications will include task-specific AI agents by the end of 2026, up from less than 5% in 2025. The unit in that sentence is applications. Retellings sometimes turn it into “40% of enterprises.” The press release does not.
        </p>

        <h2>Map the process, then automate it</h2>
        <p>
          Automating a messy process amplifies the confusion. If the path from a request to a finished change already runs through three repositories, two deploy targets, and a decision that lives in a chat thread, an agent will cross that path faster and leave a larger trail. Speed without a map is how a small ambiguity becomes a stack of pull requests in the wrong places.
        </p>
        <p>
          Process mining is the step in front of that automation: trace the handoffs people actually make, mark where a person has to intervene, and only then decide what an agent may prepare. The reported returns for mapping first are large, and so is the reported share of enterprises that skip it. I cannot audit those percentages from this desk. I can recognize the failure. I have watched an agent finish work in the wrong repository because the right context was split across projects that only a person remembered how to connect.
        </p>
        <p>The controls that make an agent fit to sit next to real work are plain:</p>
        <ul>
          <li><strong>Explicit business rules,</strong> written where the agent and the reviewer can both read them.</li>
          <li><strong>On-behalf-of permissions,</strong> so the agent acts with a named person’s bounded grant, inside the access that person already has.</li>
          <li><strong>Audit logs</strong> that record what was read, what changed, and who approved it.</li>
        </ul>
        <p>
          The Model Context Protocol is one practical way an agent reaches files and tools without a fresh integration for every pair. I wrote about how I use that pattern in the <Link href="/blog/antigravity-dev-stack">Antigravity dev stack</Link> notes. Protocol access makes the permission question sharper. Which workspace is the agent allowed to see, and can a person reconstruct what it did? Public regimes such as the EU AI Act ask a related question of higher-impact systems: transparency, risk handling, and human oversight that outlast a single chat. A scattered set of repositories makes that evidence harder to assemble, because the evidence is scattered with the work.
        </p>

        <h2>Productivity shows up where the practice is real</h2>
        <p>
          The engineering result I keep next to the market figures is a one-year study of <a href="https://arxiv.org/abs/2509.19708">DeputyDev</a>, an in-house assistant used by 300 engineers from September 2024 through August 2025. The paper reports a 31.8% reduction in pull-request review cycle time and about a 28% increase in code shipped to production. The split inside that average is the part I care about. The top 30 adopters shipped about 61% more code. The bottom 30, who used the tool minimally, shipped about 11% less.
        </p>
        <p>
          Installing the assistant and leaving the surrounding practice unchanged lined up with going backwards. That matches a pull request I do not have the context to review. Cycle time moves onto the person who still has to reconstruct intent, run the checks, and decide whether the change belongs in this repository. The assistant saved typing. The coordination stayed.
        </p>
        <p>
          GitHub projects spent 2026 writing that practice down. A study of AI policies, <a href="https://arxiv.org/abs/2608.03329">“Making AI Visible, Not Vanished,”</a> looked at 29,624 repositories and the 385 that had adopted a policy, and derived a framework it calls TRACE:
        </p>
        <ul>
          <li><strong>Transparency</strong> — whether AI use has to be visible.</li>
          <li><strong>Responsibility</strong> — whether a human remains accountable for the output.</li>
          <li><strong>Attribution</strong> — whether source rights and provenance are stated.</li>
          <li><strong>Constraints</strong> — how broadly AI use is restricted.</li>
          <li><strong>Enforcement</strong> — what happens when the policy is broken.</li>
        </ul>
        <p>
          In that study, the policy family the authors call Regulated &amp; Controlled — disclosure together with stronger review — lined up with about 7.3% more reviewers per pull request and about 28% fewer security vulnerabilities flagged by SonarQube. Those vulnerability counts are static-analysis findings, not a census of confirmed exploits, and the communities were not randomly assigned their policies. The mechanism is still the one I want. A policy people can see, and that a pipeline can enforce, changes what reviewers look for. A paragraph in a wiki leaves the review practice where it was.
        </p>
        <p>
          TRACE works where the policy, the continuous-integration checks, and the audit log can see the same work. When an agent’s edits are spread across several repositories with several workflows, enforcement becomes a second project. The minimal users in the DeputyDev split are what that second project produces. The tool is present. The practice is fragmented. Output goes backwards.
        </p>

        <h2>Review has to show the document</h2>
        <p>
          There is a second bottleneck, closer to the editor. Agents edit more than source files. They rewrite documentation, diagrams, and other structured files. A raw line-by-line diff of pluses and minuses was already a weak way to review prose. It gets weaker when the change is a moved section or a diagram whose source is not what a reader sees. Reviewers end up reconstructing the document in their heads, which is another kind of work about work.
        </p>
        <p>
          <a href="https://code.visualstudio.com/updates/v1_120">VS Code 1.120</a> started treating that as an editor problem. The <code>customEditorDiffs</code> and <code>documentDiff</code> proposals, and the native rendered Markdown preview diff, let a reviewer read the document alongside the change, including a side-by-side view. The community extension <a href="https://marketplace.visualstudio.com/items?itemName=Arjuntic.markdown-diff-visualiser">Markdown Diff Visualiser</a> fills the same gap for people who want a rendered before-and-after of a Markdown file.
        </p>
        <p>
          <a href="https://code.visualstudio.com/updates/v1_129">VS Code 1.129</a> then changed the default. Through the <code>customEditorPriority</code> proposal, custom editors opt out of diff and merge unless they say they can show a meaningful comparison. A custom editor that only knows how to display a file no longer hides the text diff. The same release adds an experimental editor panel docked inside the Agents window, so files and diffs can sit with the agent session instead of in another tab a person has to go find.
        </p>
        <p>
          I read those releases as a statement about human review. The agent can produce the edit. The person still has to see it in the form the reader will see. Rendered Markdown, a side-by-side diff, and a docked editor earn their place when the document under review is the one the build will publish. They lose it when the prose is reviewed in one window and the page that renders it is reviewed in another repository, on another day.
        </p>

        <h2>Consolidate where the work is the same work</h2>
        <p>
          This is the change I am making.
        </p>
        <p>
          An agent with Model Context Protocol tools can read the workspace it was given. It will struggle to reconstruct a design that is half in a public site repository, half in a private experiment, and half in a deployment that matches neither. A person reviewing rendered Markdown has the same problem, only slower. Every extra repository adds a handoff, another set of checks, another audit log, and another chance the agent edits a copy readers will never see. That is the coordination overhead from the first section, wearing a different set of product names. HubSpot, Slack, Linear, and Stripe are one version. Five git remotes and three deploy targets are another.
        </p>
        <p>
          Public projects belong in one public hub. This repository, <code>profile</code>, is that hub for Nicholai.online. The engineering notes, the tools, the academy, and the journal are pages a reader or an agent can open without guessing which project is canonical. This essay, its index entry, and its sitemap line are one change. They are reviewed once, built once, and deployed as one site. The test that compares blog pages on disk with the sitemap fails if those drift apart. That is enforcement, in the TRACE sense, living next to the page.
        </p>
        <p>
          Private agentic projects belong in one private workspace. I keep that work together in the workspace I call AGI, so experiments, agent instructions, and the tools that support them share a filesystem and a permission boundary. A session there can follow a thread across files. Experiments stay in that workspace until they are ready to publish. Personal data and client data stay out of the public tree.
        </p>
        <p>
          Yesterday’s <Link href="/journal">engineering journal</Link> made the same cut from the other direction. Public notes can be reused by other agents. Private records belong in access-controlled storage. Consolidation is that rule applied to repositories. One public place. One private place. A deliberate door between them.
        </p>
        <p>What I expect that to change:</p>
        <ul>
          <li><strong>Fewer manual handoffs.</strong> A change is made in the repository that ships it, rather than copied from a scratch repo into the site repo and then into a third deploy repo.</li>
          <li><strong>Shared context for agents and MCP tools.</strong> One workspace means one set of conventions, one <code>AGENTS.md</code>, and one filesystem the agent is allowed to read.</li>
          <li><strong>Governance that can be enforced.</strong> A TRACE-style policy, the check this site already runs with <code>npm run check</code>, and the pull-request history live with the code. I maintain that policy once.</li>
          <li><strong>Review that stays on one diff.</strong> Rendered Markdown and a side-by-side comparison can tell me whether an article still sounds like the rest of the site, because the prose and the page that ships it are the same pull request.</li>
        </ul>
        <p>
          Repositories with separate purposes stay separate. Amazing Grace Home Living, Voice of Jesus Ministry, and OpenDoorsDigital keep their own deployment ownership, which this project’s README already records. Those boundaries protect different audiences and different trust. Merging them would mix those audiences into one sitemap. The lesson I am applying is the other situation: consolidate where the split is only habit.
        </p>

        <h2>What I want the next session to look like</h2>
        <p>
          A useful session is quiet. The agent starts in the repository that will ship the change. It can see the article pattern, the index, the sitemap, and the tests that fail if those drift apart. The rule is written down: public pages stay public, secrets stay out, and a page is finished when the checks pass. The permission is on behalf of a person who can review the pull request. The log is the pull request — the diff, the commit, and the check results.
        </p>
        <p>
          When the edit is prose, I want to read it as prose. A rendered preview shows whether the piece still fits the site. A line diff shows which characters moved. I want both, against the file the build will publish. When the edit is a process, I want the process mapped before it is sped up. Who approves an exception? Which paths are inside the grant? Where is that written? If those answers are missing, the automation can wait, whatever the market forecast says.
        </p>
        <p>
          The DeputyDev split is the reminder. The teams that shipped more were the teams whose review practice got sharper as the tool got faster. Minimal use, with the coordination left in place, went backwards. One public hub for the public work, one private workspace for the agent work, and a review step that can still see the change: that is how I am trying to stay on the better side of the split.
        </p>

        <h2>Sources</h2>
        <p>
          Market and productivity roundups repeat a lot of numbers I have not remeasured. The links below are the documents I actually used for the claims in this essay.
        </p>
        <ul>
          <li><a href="https://www.custommarketinsights.com/press-releases/ai-in-business-process-automation-market-size/">Custom Market Insights, AI in business process automation market size (2026–2035)</a></li>
          <li><a href="https://www.gartner.com/en/newsroom/press-releases/2025-08-26-gartner-predicts-40-percent-of-enterprise-apps-will-feature-task-specific-ai-agents-by-2026-up-from-less-than-5-percent-in-2025">Gartner, “40% of enterprise apps will feature task-specific AI agents by 2026” (August 26, 2025)</a></li>
          <li><a href="https://arxiv.org/abs/2509.19708">“Intuition to Evidence: Measuring AI’s True Impact on Developer Productivity” (DeputyDev, arXiv:2509.19708)</a></li>
          <li><a href="https://arxiv.org/abs/2608.03329">Chen, Zimmermann, and Trinkenreich, “Making AI Visible, Not Vanished: How AI Policies Reshape Developer Experience on GitHub” (TRACE, arXiv:2608.03329)</a></li>
          <li><a href="https://code.visualstudio.com/updates/v1_120">Visual Studio Code 1.120 release notes</a></li>
          <li><a href="https://code.visualstudio.com/updates/v1_129">Visual Studio Code 1.129 release notes</a></li>
          <li><a href="https://marketplace.visualstudio.com/items?itemName=Arjuntic.markdown-diff-visualiser">Markdown Diff Visualiser, Visual Studio Marketplace</a></li>
        </ul>
        <p><Link href="/blog">Back to Nicholai’s Blog</Link></p>
      </div>
    </article>
  );
}
