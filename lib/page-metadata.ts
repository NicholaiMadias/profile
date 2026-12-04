import type { Metadata } from "next";

export function pageMetadata(
  path: string,
  { title, description }: { title: string; description: string },
  type: "website" | "article" = "website",
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type, siteName: "Nicholai.online", url: path, title, description },
  };
}
