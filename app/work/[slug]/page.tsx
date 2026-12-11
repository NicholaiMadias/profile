import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { caseStudies, findCaseStudy } from "../../../lib/case-studies";
import { pageMetadata } from "../../../lib/page-metadata";

type CaseStudyPageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return caseStudies.map((study) => ({ slug: study.slug }));
}

export async function generateMetadata({ params }: CaseStudyPageProps): Promise<Metadata> {
  const { slug } = await params;
  const study = findCaseStudy(slug);
  if (!study) {
    return pageMetadata("/work", {
      title: "Engineering case studies | Nicholai.online",
      description: "Selected engineering work documented on Nicholai.online.",
    });
  }
  return pageMetadata(`/work/${study.slug}`, {
    title: `${study.title} | Nicholai.online`,
    description: study.description,
  });
}

function StudyLink({ href, label }: { href: string; label: string }) {
  if (href.startsWith("/")) {
    return <Link href={href}>{label}</Link>;
  }
  return (
    <a href={href} rel="noreferrer">
      {label}
    </a>
  );
}

export default async function CaseStudyPage({ params }: CaseStudyPageProps) {
  const { slug } = await params;
  const study = findCaseStudy(slug);
  if (!study) notFound();

  return (
    <div className="container page">
      <article className="blog-article">
        <p className="eyebrow">CASE STUDY</p>
        <h1>{study.title}</h1>
        <p className="lede">{study.summary}</p>
        <p>
          <Link href="/work">All case studies</Link>
          {" · "}
          <Link href="/#work">Selected work</Link>
        </p>
        <h2>Problem</h2>
        {study.problem.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <h2>Approach</h2>
        {study.approach.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <h2>Outcome</h2>
        {study.outcome.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <h2>Repository and live links</h2>
        <ul>
          {study.links.map((link) => (
            <li key={link.href}>
              <StudyLink href={link.href} label={link.label} />
            </li>
          ))}
        </ul>
      </article>
    </div>
  );
}
