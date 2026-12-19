"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

const navigation = [
  ["/#work", "Work"],
  ["/#experience", "Experience"],
  ["/blog", "Writing"],
  ["/arcade", "Arcade"],
  ["/tools", "Tools"],
  ["/agent", "Agent Nexus"],
  ["/xl2gws/", "Excel to Workspace"],
  ["/tools#nexus-assistant", "Nexus Assistant"],
  ["/tools/enterprise-endpoint", "Endpoint Toolkit"],
  ["/academy", "Academy"],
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
      <details ref={menu} className="site-menu" onKeyDown={(event) => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.preventDefault();
        event.currentTarget.open = false;
        toggle.current?.focus();
      }}>
        <summary ref={toggle}>Menu</summary>
        <ul>
          {navigation.map(([href, label]) => (
            <li key={href}><Link href={href} prefetch={false} onNavigate={() => {
              if (menu.current) menu.current.open = false;
            }}>{label}</Link></li>
          ))}
        </ul>
      </details>
    </nav>
  );
}
