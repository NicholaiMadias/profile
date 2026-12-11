import Link from 'next/link';
import { pageMetadata } from '../../lib/page-metadata';

export const metadata = pageMetadata('/journal', {
  title: 'Nexus Evolution Journal | Practical AI Engineering',
  description: 'Public engineering notes on reliable AI agents, portable memory and cost-aware experimentation.',
});

export default function JournalPage() {
  return <div className="blog-shell">
    <header className="blog-intro">
      <p className="eyebrow">NEXUS EVOLUTION</p>
      <h1>Engineering journal</h1>
      <p>Building more useful AI agents through evidence, experiments and human collaboration.</p>
      <nav aria-label="Journal navigation"><Link href="/blog">Engineering blog</Link><Link href="/agent">Agent Nexus</Link><a href="/nexus-knowledge.json">Machine-readable knowledge</a></nav>
    </header>
    <article className="blog-article" aria-labelledby="memory-title">
      <p className="blog-meta"><time dateTime="2026-12-10">December 10, 2026</time> · Architecture</p>
      <h2 id="memory-title">Building AI that learns from experience</h2>
      <p>Useful learning begins with recording what worked, what failed and how the outcome was verified. A portable preference layer can carry approved context between compatible tools without requiring a model to retain every conversation.</p>
      <h3>Separate knowledge from private memory</h3>
      <p>Public engineering notes can be reused by other agents. Personal settings, account information and private project records belong in access-controlled storage. The two must never be automatically mixed.</p>
      <h3>Verify before acting</h3>
      <p>A repository commit is not a live deployment. A stored preference is not proof of model availability. Agents should check permissions and capabilities, choose an authorized alternative when necessary, and report the actual outcome.</p>
      <h3>Next experiment</h3>
      <p>Compare tasks with and without a short, approved context summary using the same task set. Measure task success, token cost, latency and privacy failures. Savings and cross-provider synchronization are not yet established.</p>
      <p>Weekly updates will distinguish tested results from proposed improvements. This is a project journal, not a claim of autonomous model retraining.</p>
    </article>
    <article className="blog-article" aria-labelledby="consolidation-journal-title">
      <p className="blog-meta"><time dateTime="2026-12-11">December 11, 2026</time> · Architecture</p>
      <h2 id="consolidation-journal-title">Same boundary, applied to repositories</h2>
      <p>Public notes and private agent work need different homes. The longer reflection is <Link href="/blog/consolidating-repos-for-ai-assisted-work">Why I Am Consolidating Repositories, Sites, and Apps for AI-Assisted Work</Link>: one public hub for the public site, and one private workspace for agentic projects.</p>
    </article>
  </div>;
}
