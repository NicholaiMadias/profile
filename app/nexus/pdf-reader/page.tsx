import Link from "next/link";
import { pageMetadata } from "../../../lib/page-metadata";
import PdfReaderDemo from "./demo";

export const metadata = pageMetadata("/nexus/pdf-reader", {
  title: "Nexus PDF reader demo | Nicholai.online",
  description: "On-device demo that extracts text, fields and tables from sample forms, invoices and leases. Files stay in this browser.",
});

export default function NexusPdfReaderPage() {
  return (
    <div className="container page tools-page">
      <p className="eyebrow">NEXUS AI / ON-DEVICE PDF READING</p>
      <h1>Read a form, invoice or lease in the browser.</h1>
      <p className="lede">
        This demo uses the same extractor as the Nexus AI extension. It turns a PDF into Markdown, labeled fields and tables on your device.
        Nothing is uploaded. Image-only scans report that text could not be extracted.
      </p>
      <p>
        <Link href="/nexus">Nexus Assistant</Link>
        {" · "}
        <Link href="/tools#nexus-assistant">Download Nexus AI</Link>
      </p>
      <PdfReaderDemo />
      <p className="tools-fineprint">
        Sample documents are fictional. Autofill in the extension still shows every proposed value and waits for approval. Forms are never submitted automatically.
        The extractor uses Mozilla pdf.js, which is Apache-2.0 licensed.
      </p>
    </div>
  );
}
