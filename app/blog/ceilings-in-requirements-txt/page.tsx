import { pageMetadata } from "../../../lib/page-metadata";
import Link from "next/link";

const title = "Ceilings in requirements.txt: How a Major Version Bump Became a Reviewable Diff";
const description =
  "A version range in requirements.txt is a small policy statement. The floor says what the code needs. The ceiling says what hasn't been checked yet.";

export const metadata = pageMetadata(
  "/blog/ceilings-in-requirements-txt",
  { title: `${title} | Nicholai’s Blog`, description },
  "article",
);

export default function CeilingsInRequirementsArticle() {
  return (
    <article className="blog-shell">
      <header className="blog-intro">
        <p className="blog-meta">
          <time dateTime="2026-12-30">December 30, 2026</time> · By Nicholai Madias · Cloud &amp; developer tools
        </p>
        <h1>{title}</h1>
        <p className="blog-deck">{description}</p>
        <nav aria-label="Article">
          <Link href="/blog">← Back to all articles</Link>
          <Link href="/journal">Engineering journal</Link>
        </nav>
      </header>

      <div className="blog-article">
        <p>
          A version range in requirements.txt is a small policy statement. The floor says what the code needs. The ceiling says what hasn&apos;t been checked yet. Two Python folders in NicholaiMadias/profile use bounded ranges, and a recent Dependabot batch shows why the ceiling earns its place.
        </p>
        <p>
          Before December 23, portfolio_agent/requirements.txt said openai&gt;=2,&lt;3, and examples/llm-agent/requirements.txt said openai&gt;=2.54,&lt;3. When openai-python 3.x was released, neither file changed on its own. A fresh install still resolved to a 2.x release, because &lt;3 excluded the new major. The new major showed up instead as two Dependabot pull requests (#208 and #211), each a one-line diff: openai&gt;=3.74.1,&lt;4.
        </p>
        <p>
          That is the practical value of a ceiling. A major version is the release most likely to rename or remove things. With a ceiling, it arrives as a pull request you can read, run CI on, and decide about, instead of as a surprise in the next clean install or deploy.
        </p>
        <p>
          The same batch also shows the floor moving. The chromadb update (#206) changed &gt;=1,&lt;2 to &gt;=1.5.9,&lt;2 in examples/llm-agent/requirements-memory.txt, and the langsmith update (#212) changed &gt;=0.16,&lt;1 to &gt;=0.18.0,&lt;1. Both stay inside the same major, so the ceilings didn&apos;t move. Raising a floor still matters: an existing environment holding an older release no longer satisfies the file, so the next install upgrades it.
        </p>
        <p>A short checklist for reviewing a range bump:</p>
        <ul>
          <li>Same major, floor raised: skim the changelog, let CI run, merge.</li>
          <li>New major, ceiling raised: read the release notes for breaking changes, then search the code for every call into the library. For an SDK like openai, that means client construction and each request method the code uses.</li>
          <li>Check every file that names the package. Here openai appeared in two separate requirements files, and each got its own pull request. Merging one and not the other would leave two folders of the same repo on different majors.</li>
          <li>Remember that a range is not a lock. Two installs a week apart can resolve different versions inside the same range. If a deploy needs exact reproducibility, a lock file or a pinned constraints file is the right tool.</li>
        </ul>
        <p>
          Ceilings aren&apos;t free. They generate pull requests, and an ignored ceiling slowly turns into an old dependency with known issues. But for libraries that change shape across majors, like LLM client SDKs, a bounded range turns &quot;something changed&quot; into &quot;here is what changed,&quot; and that&apos;s the easier problem to deal with.
        </p>
        <p><Link href="/blog">Back to Nicholai’s Blog</Link></p>
      </div>
    </article>
  );
}
