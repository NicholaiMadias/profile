import type { ReactNode } from "react";
import { pageMetadata } from "../../../lib/page-metadata";

export const metadata = pageMetadata("/agent/app", {
  title: "Learning workspace | Nicholai.online",
  description: "A local-first role checklist. Progress stays on this device.",
});

export default function AgentAppLayout({ children }: { children: ReactNode }) {
  return children;
}
