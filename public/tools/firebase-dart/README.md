# Firebase.dart

Flutter / Dart reference wiring for a Firebase Data Connect client:
users, reviews, and the `UpsertUserVariablesBuilder`. Mirrored here from
the public gist `gist.github.com/NicholaiMadias/0c4d08ba0ef08f8cc7b1775edc69d6ce`
so it is versioned alongside the rest of the portfolio.

## Dependencies

- `flutter`
- `go_router`
- `watcher`
- `firebase_data_connect` (or your project's generated client)

## Use

Drop `firebase.dart` into `lib/` of a Flutter app that already has
Firebase Data Connect initialised. The upsert builder expects a
`username` and binds it onto the shared `FirebaseDataConnect` instance.
