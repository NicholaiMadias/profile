import Link from "next/link";
import { pageMetadata } from "../../lib/page-metadata";

export const metadata = {
  ...pageMetadata("/toolbox", {
    title: "Public Toolbox | Nicholai.online",
    description: "The public endpoint toolbox is part of the tools page.",
  }),
  robots: { index: false, follow: true },
};

export default function ToolboxRedirect() {
  return (
    <div className="container page narrow">
      <p className="eyebrow">TOOLS</p>
      <h1>Public Toolbox</h1>
      <p>The toolbox section is on the tools page.</p>
      <p>
        <Link href="/tools#toolbox">Continue to the Public Toolbox</Link>
      </p>
    </div>
  );
}
