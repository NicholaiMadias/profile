"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

const tools = [
  ["/tools", "All tools"],
  ["/tools#json-workbench", "JSON Workbench"],
  ["/agent", "Agent Nexus"],
  ["/xl2gws/", "Excel to Google Workspace"],
  ["/tools#nexus-assistant", "Nexus Assistant"],
  ["/tools/enterprise-endpoint", "Endpoint Automation Toolkit"],
  ["/academy", "Certification Academy"],
] as const;

export function SiteNavigation() {
  const menu = useRef<HTMLDetailsElement>(null);
  const toggle = useRef<HTMLElement>(null);

  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      if (menu.current?.open && event.target instanceof Node && !menu.current.contains(event.target)) {
        menu.current.open = false;
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  return (
    <nav className="nav-links" aria-label="Main navigation">
      <Link href="/#work">Work</Link>
      <Link href="/#experience">Experience</Link>
      <Link href="/blog" prefetch={false}>Writing</Link>
      <Link href="/arcade" prefetch={false}>Arcade</Link>
      <details ref={menu} className="tools-dropdown" onKeyDown={(event) => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.preventDefault();
        event.currentTarget.open = false;
        toggle.current?.focus();
      }}>
        <summary ref={toggle}>Tools</summary>
        <ul>
          {tools.map(([href, label]) => (
            <li key={href}><Link href={href} prefetch={false} onNavigate={() => {
              if (menu.current) menu.current.open = false;
            }}>{label}</Link></li>
          ))}
        </ul>
      </details>
    </nav>
  );
}
