import Link from "next/link";
import { FieldKit } from "../../../components/FieldKit";
import { pageMetadata } from "../../../lib/page-metadata";

export const metadata = pageMetadata("/tools/field-kit", {
  title: "Operator Field Kit | Nicholai.online",
  description: "Count words, format JSON, and optionally ask your own OpenAI, Gemini, or xAI key about the same text.",
});

export default function FieldKitPage() {
  return (
    <div className="container page narrow tools-page">
      <p className="eyebrow">TOOLS / LOCAL FIRST</p>
      <h1>Operator Field Kit</h1>
      <p className="lede">The JSON workbench and the text analyzer, in one box. An optional model call uses a key you type here. The original tools stay on the tools page.</p>
      <p><Link href="/tools">Back to tools</Link></p>
      <FieldKit />
    </div>
  );
}
