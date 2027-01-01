"use client";

import { useState } from "react";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { extractPdfDocument } from "../../../nexus-public/extension/pdf-extract.js";
import { buildSamplePdf } from "../../../nexus-public/extension/pdf-samples.js";

type Extraction = {
  scanned: boolean;
  markdown: string;
  warning: string;
  fields: { key: string; value: string }[];
  tables: { headers: string[]; rows: string[][] }[];
  pageCount: number;
};

const samples = [
  ["form", "Sample rental form"],
  ["invoice", "Sample invoice"],
  ["lease", "Sample lease"],
  ["scanned", "Image-only scan"],
] as const;

async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/nexus-pdf-reader/pdf.worker.min.mjs";
  return pdfjs;
}

export default function PdfReaderDemo() {
  const [status, setStatus] = useState("Choose a sample or a PDF from this device. Extraction stays in this browser.");
  const [result, setResult] = useState<Extraction | null>(null);

  async function readBytes(bytes: Uint8Array, label: string) {
    setStatus(`Reading ${label}…`);
    setResult(null);
    try {
      const pdfjs = await loadPdfJs();
      const extraction = await extractPdfDocument(pdfjs, bytes) as unknown as Extraction;
      setResult(extraction);
      setStatus(extraction.scanned ? extraction.warning : `Read ${extraction.pageCount} page(s) from ${label}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not read that PDF.");
    }
  }

  return (
    <div className="tools-section">
      <div className="tools-actions">
        {samples.map(([kind, label]) => (
          <button
            key={kind}
            className="tools-button"
            type="button"
            onClick={async () => {
              const bytes = await buildSamplePdf({ PDFDocument, StandardFonts }, kind);
              await readBytes(bytes, label);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <label style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
        PDF from this device
        <input
          type="file"
          accept=".pdf,application/pdf"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            await readBytes(new Uint8Array(await file.arrayBuffer()), file.name);
          }}
        />
      </label>
      <p role="status">{status}</p>
      {result && (
        <>
          <h2>Extracted fields</h2>
          {result.fields.length ? (
            <ul>
              {result.fields.map((field) => (
                <li key={field.key}><strong>{field.key}:</strong> {field.value}</li>
              ))}
            </ul>
          ) : <p>No labeled fields were found.</p>}
          {result.tables.map((table, index) => (
            <div key={index}>
              <h2>Table {index + 1}</h2>
              <table>
                <thead><tr>{table.headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
                <tbody>
                  {table.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          <h2>Markdown</h2>
          <pre className="tools-code" tabIndex={0}><code>{result.markdown}</code></pre>
        </>
      )}
    </div>
  );
}
