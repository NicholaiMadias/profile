import Link from "next/link";
import { caseStudies } from "../../lib/case-studies";
import { pageMetadata } from "../../lib/page-metadata";

export const metadata = pageMetadata("/work", {
  title: "Engineering case studies | Nicholai.online",
  description:
    "Problem, approach, and outcome for selected endpoint, privacy, and migration work on Nicholai.online.",
});

export default function WorkIndex() {
  return (
    <div className="container page">
      <p className="eyebrow">SELECTED WORK</p>
      <h1>Engineering case studies</h1>
      <p className="lede">
        Each study stays with what this repository and its articles already document: the problem, the approach, and the published result.
      </p>
      <div className="card-grid two">
        {caseStudies.map((study) => (
          <article className="feature-card" key={study.slug}>
            <h2>
              <Link href={`/work/${study.slug}`}>{study.title}</Link>
            </h2>
            <p>{study.summary}</p>
            <Link className="card-link" href={`/work/${study.slug}`}>
              Read the case study →
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
