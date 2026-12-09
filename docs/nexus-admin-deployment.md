# Nexus control panel authentication

The production portfolio is a static export. The public `/admin` landing page provides
sign-in; it does not ship private logs, credentials, or a browser terminal. The
signed-in dashboard contains a configuration preview, copy-only CLI examples,
and fixed HTTP availability checks. Its static code is not confidential.

Use a Firebase project explicitly designated for Nexus admin access. Do not
point the panel at a shared production project without checking ownership and
deployed rules first.

1. Enable Google and Email/Password in Firebase Authentication. For Microsoft,
   register an Entra app, enable Microsoft's Firebase provider, enter its client
   ID and secret **in Firebase Console** and register the exact callback shown
   there with Entra. Once tested, set `NEXT_PUBLIC_NEXUS_ADMIN_MICROSOFT=true`
   in the corresponding Vercel environment to show the Microsoft button. Never
   put OAuth credentials in public env variables.
2. Add `nicholai.online` to Authentication's authorized domains. Add an approved
   preview hostname only if needed to test OAuth, then remove it afterward.
3. Configure the public Firebase web app values on the Vercel profile project:
   `NEXT_PUBLIC_NEXUS_ADMIN_FIREBASE_API_KEY`,
   `NEXT_PUBLIC_NEXUS_ADMIN_FIREBASE_AUTH_DOMAIN`,
   `NEXT_PUBLIC_NEXUS_ADMIN_FIREBASE_PROJECT_ID`, and
   `NEXT_PUBLIC_NEXUS_ADMIN_FIREBASE_APP_ID`.
4. Deploy `firebase/nexus-admin/firestore.rules` only to the dedicated Nexus
   project. It denies all client access except reading the signed-in UID’s own
   grant. Leave the shared portfolio rules unchanged. Through the Firebase
   Console or an authorized
   Admin SDK, add `nexusAdminAccess/<approved Firebase UID>` with only
   `enabled: true`. Where possible, link provider accounts to one approved UID.
   Password accounts can be precreated in Firebase Auth; the dashboard contains
   no registration flow. Revoke an account by removing/disabling its grant.
5. Preview signed out, with a signed-in user without a grant, and with the
   approved user for each enabled method. Verify logout and try a Firestore
   write as an ordinary client; it must be denied. On a production preview
   without configuration the entire panel must stay closed.

Firebase authenticates the identity and Firestore serves only that UID's own
operator-provisioned grant. The app reads the grant from the server, not cache.
Auth uses memory-only persistence. This is not a generic security gateway:
future privileged features must enforce permissions again on every server
operation and never depend on this client UI gate.
