"use client";

import { useEffect, useRef, useState } from "react";
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { collection, doc, getDocs, limit, orderBy, query, setDoc } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import styles from "./ExamResultSave.module.css";

type SavedResult = { id: string; score: number; total: number; completedAt: string };

export default function ExamResultSave({ score, total }: { score: number | null; total: number }) {
  const [user, setUser] = useState<User | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [history, setHistory] = useState<SavedResult[]>([]);
  const attemptId = useRef<string | null>(null);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, next => {
      setUser(next);
      setHistory([]);
      setSaved(false);
    });
  }, []);

  async function readHistory(account: User) {
    if (!db) return;
    const rows = await getDocs(query(collection(db, "users", account.uid, "examResults"), orderBy("completedAt", "desc"), limit(10)));
    if (auth?.currentUser?.uid !== account.uid) return;
    setHistory(rows.docs.map(row => ({ id: row.id, ...row.data() } as SavedResult)));
  }

  useEffect(() => {
    let active = true;
    if (user && db) void readHistory(user).catch(() => { if (active) setMessage("Saved results are unavailable right now."); });
    return () => { active = false; };
  }, [user]);

  async function save() {
    if (!auth || !db) { setMessage("Sign-in is not available yet. Please keep this page open or take a screenshot of your result."); return; }
    setBusy(true);
    setMessage("");
    try {
      const account = auth.currentUser ?? (await signInWithPopup(auth, new GoogleAuthProvider())).user;
      if (auth.currentUser?.uid !== account.uid) throw new Error("Account changed");
      if (score === null) { setMessage("Signed in. Your saved results appear below."); await readHistory(account); return; }
      attemptId.current ??= crypto.randomUUID();
      await setDoc(doc(db, "users", account.uid, "examResults", attemptId.current), {
        exam: "rcfe", score, total, completedAt: new Date().toISOString()
      });
      if (auth.currentUser?.uid !== account.uid) return;
      setSaved(true);
      setMessage("Result saved to your account.");
      await readHistory(account).catch(() => {});
    } catch {
      setMessage("Your result could not be saved. Please keep this page open or take a screenshot, then try again.");
    } finally { setBusy(false); }
  }

  return <section className={styles.save} aria-label="Save your results">
    <h3>{score === null ? "Your saved results" : "Save your result"}</h3>
    <p>{score === null ? "Sign in to see results you saved previously." : "Sign in with Google to save this score to your account."}</p>
    {!(score === null && user) && <button className={styles.signIn} type="button" disabled={busy || saved} onClick={() => void save()}>
      {saved ? "Result saved" : user ? "Save this result" : score === null ? "Sign in to see saved results" : "Sign in to save your result"}
    </button>}
    {user && <button type="button" className={styles.signOut} onClick={() => void signOut(auth!)}>Sign out</button>}
    <p role="status" aria-live="polite">{message}</p>
    {history.length > 0 && <details><summary>See saved results</summary><ul>{history.filter(row => row.total === 100).map(row => <li key={row.id}>{row.score} / {row.total} · {new Date(row.completedAt).toLocaleDateString()}</li>)}</ul></details>}
  </section>;
}
