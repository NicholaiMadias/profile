"use client";

import { useEffect, useState } from "react";

export function HiddenSignalGate() {
  const [message, setMessage] = useState("Checking your unlock…");

  useEffect(() => {
    let session: { token?: string } | null = null;
    try {
      session = JSON.parse(sessionStorage.getItem("nicholai.arcade.session") || "null");
    } catch {
      session = null;
    }
    if (!session?.token) {
      setMessage("Sign in on the arcade store to open this level.");
      return;
    }
    fetch("/api/arcade/me", { headers: { authorization: `Bearer ${session.token}` } })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Could not check the unlock.");
        setMessage(
          Array.isArray(body.unlocks) && body.unlocks.includes("hidden-signal")
            ? "The chamber is open. No score is recorded here."
            : "Unlock Signal Chamber in the store first.",
        );
      })
      .catch((error: Error) => setMessage(error.message));
  }, []);

  return <p role="status">{message}</p>;
}
