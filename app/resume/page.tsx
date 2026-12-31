import { pageMetadata } from "../../lib/page-metadata";

const experience = "https://opendoorsdigital.org/about#experience";

export const metadata = pageMetadata("/resume", {
  title: "Résumé | Nicholai Maro Madias",
  description:
    "Work history of Nicholai Maro Madias, Senior Enterprise AI Platform Administrator.",
});

export default function ResumePage() {
  return (
    <div className="container page narrow">
      <p className="eyebrow">NICHOLAI MARO MADIAS</p>
      <h1>Résumé</h1>
      <p className="lede">
        Senior Enterprise AI Platform Administrator. Palm Harbor, Florida.
      </p>
      <div className="actions">
        <a className="button-link" href={experience}>
          View work history
        </a>
      </div>
    </div>
  );
}
