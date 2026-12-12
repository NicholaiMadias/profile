# Academy sign-in and saved results

The public deployment must be built with the correct `NEXT_PUBLIC_FIREBASE_*` settings for the existing Firebase web app. The website origin must be authorized for Firebase Authentication and the chosen sign-in provider enabled. The configuration values identify the web app; they do not replace Firestore authorization. Confirm API key restrictions and the origin in the Firebase console before enabling sign-in.

The live `amazing-grace-hl` rules were inspected separately and differ from this repository's `firestore.rules`. Do **not** deploy that file wholesale over the live rules. Add and test a narrowly scoped rule within the currently published `match /databases/{database}/documents` block, preserving the existing rules and Nexus reference. An example for this feature is below:

```rules
match /users/{uid}/examResults/{resultId} {
  function owner() { return request.auth != null && request.auth.uid == uid; }
  function validResult(d) {
    return d.keys().hasOnly(['exam', 'score', 'total', 'completedAt'])
      && d.keys().hasAll(['exam', 'score', 'total', 'completedAt'])
      && d.exam == 'rcfe' && d.total == 100
      && d.score is int && d.score >= 0 && d.score <= d.total
      && d.completedAt is string && d.completedAt.size() == 24;
  }
  allow get, list: if owner();
  allow create, update: if owner() && validResult(request.resource.data);
  allow delete: if false;
}
```

Test own-account create/read, cross-account and anonymous denial, invalid fields, and the existing application rules before publishing. Existing MD-102 progress uses a separate `users/{uid}/lmsProgress/md102` path and likewise needs an independently reviewed rule; this example does not enable it. Saved practice scores are client-submitted, not certified or tamper-proof exam results. The UI must never claim a save succeeded until Firestore confirms it. Until deployment and rules are configured, learners should keep the result visible or take a screenshot.
