import type { ReactNode } from "react";
import { pageMetadata } from "../../../lib/page-metadata";

export const metadata = pageMetadata("/arcade/tower-defense", {
  title: "Nexus Defense | Nicholai.online",
  description: "Place turrets and defend the Core across three tower-defense stages.",
});

export default function TowerDefenseLayout({ children }: { children: ReactNode }) {
  return children;
}
