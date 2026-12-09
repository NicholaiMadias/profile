import Link from "next/link";
import type { Metadata } from "next";
import { foundingBeta } from "../../../lib/nexus-founding-beta.mjs";
import { pageMetadata } from "../../../lib/page-metadata";

export const metadata: Metadata = {
  ...pageMetadata("/nexus/founding-beta", {
    title: "Nexus Founding Beta | Nicholai.online",
    description: "Preview the seven-seat Nexus founding membership.",
  }),
  robots: { index: false, follow: false },
};

export default function NexusFoundingBetaPage() {
  const price = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: foundingBeta.currency,
    minimumFractionDigits: 0,
  }).format(foundingBeta.monthlyPriceCents / 100);

  return (
    <div className="container page narrow">
      <p className="eyebrow">Nexus / Founding beta</p>
      <h1>Help shape Nexus.</h1>
      <p><strong>Preview only. Enrollment and payments aren&apos;t open.</strong></p>
      <p>
        {price} per month for the first {foundingBeta.seats} paid members.
        Includes {foundingBeta.quotaPercent}% of the Nexus Premium weekly usage
        allowance and early access to selected experimental tools.
      </p>
      <h2>Google sign-in</h2>
      <p>
        The MD-102 learning path offers Google sign-in when Firebase is configured.
        Founding beta enrollment is not available yet, and signing in to the LMS
        does not activate a beta membership. Google handles its own sign-in;
        Nexus does not read your saved credentials.
      </p>
      <p><Link href="/academy/md-102#sign-in">Open LMS sign-in</Link></p>
      <h2>What your allowance covers</h2>
      <p>
        The allowance is for Nexus-hosted features. It does not add usage to your
        ChatGPT, Gemini, or Claude subscription. The free local lab is separate.
      </p>
      <p><Link href="/nexus-browser?mode=mobile">Try the free browser lab</Link></p>
    </div>
  );
}
