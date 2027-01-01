"use client";

import { FormEvent, useEffect, useState } from "react";
import { ArcadeCertificate, type ArcadeCertificateData } from "./ArcadeCertificate";

function codeFromLocation() {
  if (typeof window === "undefined") return "";
  const path = window.location.pathname.replace(/\/+$/, "");
  const prefix = "/arcade/certificates/";
  if (path.startsWith(prefix)) return decodeURIComponent(path.slice(prefix.length));
  return new URLSearchParams(window.location.search).get("code") || "";
}

export function ArcadeCertificateLookup() {
  const [code, setCode] = useState("");
  const [status, setStatus] = useState("Enter a verification code to look up a certificate.");
  const [certificate, setCertificate] = useState<ArcadeCertificateData | null>(null);

  async function lookup(nextCode: string) {
    const trimmed = nextCode.trim();
    if (!trimmed) {
      setCertificate(null);
      setStatus("Enter a verification code to look up a certificate.");
      return;
    }
    setStatus("Checking the server record…");
    const response = await fetch(`/api/arcade/certificates/${encodeURIComponent(trimmed)}`);
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      setCertificate(null);
      setStatus(body.error || "That certificate code is not valid.");
      return;
    }
    setCertificate({
      displayName: body.displayName,
      gameName: body.gameName,
      achievement: body.achievement,
      date: body.issuedAt || body.date,
      code: body.code,
    });
    setStatus("This certificate matches a server-side play record.");
  }

  useEffect(() => {
    const initial = codeFromLocation();
    if (!initial) return;
    setCode(initial);
    void lookup(initial);
  }, []);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void lookup(code);
  }

  return (
    <div>
      <form onSubmit={onSubmit}>
        <label htmlFor="certificate-code">Verification code</label>{" "}
        <input
          id="certificate-code"
          name="code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          autoComplete="off"
        />{" "}
        <button type="submit">Look up</button>
      </form>
      <p role="status">{status}</p>
      {certificate ? <ArcadeCertificate certificate={certificate} /> : null}
    </div>
  );
}
