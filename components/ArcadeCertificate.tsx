"use client";

import { useRef, useState } from "react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import styles from "./ArcadeCertificate.module.css";

export type ArcadeCertificateData = {
  displayName: string;
  gameName: string;
  achievement: string;
  date: string;
  code: string;
};

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

export function ArcadeCertificate({ certificate }: { certificate: ArcadeCertificateData }) {
  const article = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState(false);
  const dateLabel = formatDate(certificate.date);
  const verifyPath = `/arcade/certificates/${certificate.code}`;

  function printCertificate() {
    document.body.classList.add("printing-certificate");
    window.print();
    document.body.classList.remove("printing-certificate");
  }

  async function downloadPdf() {
    setBusy(true);
    try {
      const pdf = await PDFDocument.create();
      const page = pdf.addPage([792, 612]);
      const serif = await pdf.embedFont(StandardFonts.TimesRomanBold);
      const body = await pdf.embedFont(StandardFonts.TimesRoman);
      page.drawRectangle({ x: 24, y: 24, width: 744, height: 564, borderColor: rgb(0.28, 0.88, 0.68), borderWidth: 3 });
      page.drawText("Nicholai.online Arcade", { x: 250, y: 520, size: 16, font: body, color: rgb(0.28, 0.88, 0.68) });
      page.drawText("Certificate of Achievement", { x: 196, y: 470, size: 28, font: serif, color: rgb(0.95, 0.93, 0.89) });
      page.drawText(certificate.displayName, { x: 220, y: 400, size: 26, font: serif, color: rgb(0.28, 0.88, 0.68) });
      page.drawText(certificate.gameName, { x: 220, y: 350, size: 18, font: body, color: rgb(0.95, 0.93, 0.89) });
      page.drawText(certificate.achievement, { x: 220, y: 318, size: 18, font: body, color: rgb(0.95, 0.93, 0.89) });
      page.drawText(dateLabel, { x: 220, y: 270, size: 14, font: body, color: rgb(0.78, 0.75, 0.7) });
      page.drawText(`Verification code: ${certificate.code}`, { x: 220, y: 230, size: 14, font: body, color: rgb(0.78, 0.75, 0.7) });
      page.drawText("Earned by play. This certificate cannot be bought.", { x: 200, y: 180, size: 12, font: body, color: rgb(0.78, 0.75, 0.7) });
      const bytes = await pdf.save();
      downloadBlob(new Blob([Uint8Array.from(bytes)], { type: "application/pdf" }), `${certificate.code}.pdf`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.wrap} aria-labelledby={`certificate-${certificate.code}`}>
      <article ref={article} className={styles.certificate} aria-label="Arcade certificate of achievement">
        <p className={styles.kicker}>Nicholai.online Arcade</p>
        <h2 id={`certificate-${certificate.code}`}>Certificate of Achievement</h2>
        <p className={styles.name}>{certificate.displayName}</p>
        <p>{certificate.gameName}</p>
        <p>{certificate.achievement}</p>
        <p>{dateLabel}</p>
        <p className={styles.code}>Verification code: {certificate.code}</p>
        <p className={styles.note}>Earned by play. Verify at {verifyPath}</p>
      </article>
      <div className={styles.actions}>
        <button type="button" className="button" onClick={printCertificate}>Print</button>
        <button type="button" className="button secondary" disabled={busy} onClick={() => void downloadPdf()}>
          Download PDF
        </button>
        <a className="button secondary" href={verifyPath}>Shareable page</a>
      </div>
    </section>
  );
}
