# Firebase Data Connect sketch (Flutter)

An unfinished single-file sketch, copied from a public gist. It has not been compiled or tested here.

- The only route shows a static "An error occurred or content is loading..." screen.
- The Data Connect builder classes (current user, movies, reviews, user upsert) hold parameters only. None of them sends a query or mutation, and `Firebase.initializeApp()` is never called.
- `main()` watches a local `bin` directory through `dart:io`, so it will not run on Flutter web.

Use the client that the Firebase CLI generates from your own schema for real work.

Packages: `go_router`, `watcher`, `firebase_core`, `firebase_data_connect`.
