import type { MetadataRoute } from "next";
import { articles } from "../lib/blog-index.js";
import { caseStudies } from "../lib/case-studies.ts";
import { readFileSync } from "node:fs";

// Required for Next.js static HTML export.
export const dynamic = "force-static";

const baseUrl = "https://nicholai.online";

const starMatrix = [
  "awareness",
  "memory",
  "empathy",
  "courage",
  "wisdom",
  "unity",
  "transcendence",
];

const publicRoutes = [
  "/",
  "/tools",
  "/tools/field-kit",
  "/tools/enterprise-endpoint",
  "/tools/enterprise-endpoint/command-center",
  "/tools/career-agent",
  "/toolbox",
  "/blog",
  "/journal",
  ...articles.map((article) => `/blog/${article.slug}`),
  "/academy",
  "/academy/md-102",
  "/academy/arf",
  "/academy/rcfe",
  "/agent",
  "/agent/app",
  "/agent-lab",
  "/nexus",
  "/nexus/pdf-reader",
  "/arcade",
  "/arcade/nation-builder",
  "/arcade/grovehold",
  "/arcade/code-matrix",
  "/arcade/match3",
  "/arcade/relay-protocol",
  "/arcade/tower-defense",
  "/arcade/bible-quiz",
  "/arcade/cert-arena",
  "/arcade/store",
  "/arcade/certificates",
  "/arcade/hidden-signal",
  "/arcade/classics/multiverse",
  "/arcade/classics/matrix-lore",
  "/arcade/classics/noah-and-norea",
  "/bible-study",
  "/bible-study/seven-stars",
  "/bible-study/peters-failure-and-restoration",
  "/gallery",
  "/seven-stars",
  "/xl2gws",
  "/resume",
  "/work",
  ...caseStudies.map((study) => `/work/${study.slug}`),
  "/nexus-os",
  "/nexus-os/star-matrix",
  ...starMatrix.map((star) => `/nexus-os/star-matrix/${star}`),
  "/nexus-os/matrix-of-conscience",
  "/nexus-os/stories",
  "/privacy",
  "/terms",
];

// Search engines should be given final URLs, not ones the host redirects.
const hostConfig = JSON.parse(readFileSync("vercel.json", "utf8")) as {
  redirects: { source: string }[];
};
const redirected = new Set(hostConfig.redirects.map(({ source }) => source));

export default function sitemap(): MetadataRoute.Sitemap {
  return publicRoutes.filter((path) => !redirected.has(path)).map((path) => ({
    url: new URL(path, baseUrl).toString(),
    changeFrequency: "monthly" as const,
    priority: path === "/" ? 1 : 0.7,
  }));
}
