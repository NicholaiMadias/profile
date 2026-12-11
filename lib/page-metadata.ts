import type { Metadata } from "next";

const preview = {
  url: "/portfolio-preview.png",
  width: 1200,
  height: 630,
  alt: "Nicholai Maro Madias, Registered Agent and System Administrator (Senior Platform Engineer)",
};

export function pageMetadata(
  path: string,
  { title, description }: { title: string; description: string },
  type: "website" | "article" = "website",
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type,
      siteName: "Nicholai.online",
      url: path,
      title,
      description,
      images: [{ ...preview, alt: type === "article" ? title : preview.alt }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [preview.url],
    },
  };
}
