"use client";

import { lazy, Suspense, useState, useSyncExternalStore, type FormEvent } from "react";
import { getApp, getApps, initializeApp } from "firebase/app";
import {
  getAuth,
  initializeAuth,
  browserPopupRedirectResolver,
  inMemoryPersistence,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import styles from "./admin.module.css";

const project = {
  apiKey: process.env.NEXT_PUBLIC_NEXUS_ADMIN_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_NEXUS_ADMIN_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_NEXUS_ADMIN_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_NEXUS_ADMIN_FIREBASE_APP_ID,
};

const configured = !!(
  project.apiKey &&
  project.authDomain &&
  project.projectId &&
  project.appId
);
const appName = "nexus-admin";
const microsoftEnabled =
  process.env.NEXT_PUBLIC_NEXUS_ADMIN_MICROSOFT === "true";
const AdminPanel = lazy(() =>
  import("./AdminPanel").then(({ AdminPanel }) => ({ default: AdminPanel })),
);

function getAdminAuth() {
  if (getApps().some((app) => app.name === appName)) {
    return getAuth(getApp(appName));
  }
  return initializeAuth(initializeApp(project, appName), {
    persistence: inMemoryPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
}

const subscribe = () => () => undefined;
const clientReady = () => true;
const serverReady = () => false;

export function AdminGate() {
  const hydrated = useSyncExternalStore(subscribe, clientReady, serverReady);
  const [auth, setAuth] = useState<Auth | null>(null);
  const [pending, setPending] = useState(false);
  const [granted, setGranted] = useState(false);
  const [notice, setNotice] = useState("");

  async function login(start: (client: Auth) => Promise<{ user: User }>) {
    if (!configured || pending) return;
    setPending(true);
    setNotice("");
    let client: Auth | undefined;
    try {
      client = getAdminAuth();
      const { user } = await start(client);
      const { doc, getDocFromServer, getFirestore } = await import("firebase/firestore");
      const store = getFirestore(client.app);
      // Server read, not cached data and not merely a successful login.
      const entitlement = await getDocFromServer(
        doc(store, "nexusAdminAccess", user.uid),
      );
      if (!entitlement.exists() || entitlement.get("enabled") !== true)
        throw new Error("admin/not-granted");
      setAuth(client);
      setGranted(true);
    } catch (error) {
      setGranted(false);
      if (client) await signOut(client).catch(() => undefined);
      const code =
        (error as { code?: string; message?: string } | null)?.code ??
        (error as { message?: string } | null)?.message;
      if (code === "permission-denied" || code === "admin/not-granted") {
        setNotice("This account does not have Nexus admin access.");
      } else if (code === "auth/popup-blocked") {
        setNotice("Allow the sign-in popup for this site, then try again.");
      } else if (
        code === "auth/operation-not-allowed" ||
        code === "auth/unauthorized-domain"
      ) {
        setNotice("This sign-in method is not configured for this site.");
      } else {
        setNotice(
          "Sign-in or the access check did not complete. No access was granted.",
        );
      }
    } finally {
      setPending(false);
    }
  }

  function passwordLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form);
    const email = String(values.get("email") ?? "").trim();
    const secret = String(values.get("password") ?? "");
    form.reset();
    void login((client) => signInWithEmailAndPassword(client, email, secret));
  }

  if (granted && auth) {
    return (
      <>
        <section className={styles.card} aria-label="Nexus session">
          <p>You’re signed in to the Nexus control panel.</p>
          <button
            className={styles.button}
            type="button"
            onClick={() => {
              setGranted(false);
              setAuth(null);
              void signOut(auth).catch(() =>
                setNotice(
                  "Signed out of the panel. Close this tab to end the browser session.",
                ),
              );
            }}
          >
            Sign out
          </button>
        </section>
        <Suspense fallback={<p role="status">Loading control panel…</p>}>
          <AdminPanel />
        </Suspense>
      </>
    );
  }

  return (
    <section className={styles.card} aria-labelledby="signin-title">
      <h2 id="signin-title">Sign in to Nexus</h2>
      <p>
        Only approved accounts can open the control panel. No commands run on
        this site.
      </p>
      {!configured ? (
        <p role="status">
          Admin sign-in is not configured for this deployment. Access is closed.
        </p>
      ) : !hydrated ? (
        <p role="status">Loading sign-in…</p>
      ) : (
        <>
          <div className={styles.authButtons}>
            <button
              className={styles.button}
              disabled={pending}
              type="button"
              onClick={() =>
                void login((client) =>
                  signInWithPopup(client, new GoogleAuthProvider()),
                )
              }
            >
              Continue with Google
            </button>
            {microsoftEnabled && (
              <button
                className={styles.button}
                disabled={pending}
                type="button"
                onClick={() =>
                  void login((client) =>
                    signInWithPopup(client, new OAuthProvider("microsoft.com")),
                  )
                }
              >
                Continue with Microsoft
              </button>
            )}
          </div>
          <form
            className={styles.authForm}
            method="post"
            onSubmit={passwordLogin}
          >
            <label className={styles.field}>
              Email
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
              />
            </label>
            <label className={styles.field}>
              Password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
            <button className={styles.button} disabled={pending} type="submit">
              Sign in with password
            </button>
          </form>
        </>
      )}
      <p className={styles.status} role="status">
        {pending ? "Checking account access…" : notice}
      </p>
    </section>
  );
}
