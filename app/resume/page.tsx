import Link from "next/link";
import { pageMetadata } from "../../lib/page-metadata";

const pdf = "/Nicholai-Madias-Resume.pdf";

export const metadata = pageMetadata("/resume", {
  title: "Résumé | Nicholai Maro Madias",
  description:
    "View or download the résumé of Nicholai Maro Madias, Registered Agent and System Administrator (Senior Platform Engineer).",
});

export default function ResumePage() {
  return (
    <div className="container page narrow">
      <p className="eyebrow">NICHOLAI MARO MADIAS</p>
      <h1>Résumé</h1>
      <p className="lede">
        Registered Agent and System Administrator (Senior Platform Engineer). Palm Harbor, Florida.
      </p>
      <div className="actions">
        <a className="button-link" href={pdf}>
          View PDF
        </a>
        <a className="button-link" href={pdf} download>
          Download PDF
        </a>
        <Link className="text-link" href="/#experience">
          Experience on this site
        </Link>
      </div>
      <iframe
        className="resume-frame"
        title="Nicholai Maro Madias résumé PDF"
        src={pdf}
      />
    </div>
  );
}
