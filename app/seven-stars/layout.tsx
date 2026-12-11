import type { ReactNode } from "react";
import { pageMetadata } from "../../lib/page-metadata";

export const metadata = pageMetadata("/seven-stars", {
  title: "Seven Stars | Nicholai.online",
  description: "Solve seven short challenges and spend points in a browser-local star shop.",
});

export default function SevenStarsLayout({ children }: { children: ReactNode }) {
  return children;
}
