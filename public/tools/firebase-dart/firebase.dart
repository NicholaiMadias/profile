// ============================================================================
// IMPORTS
// ============================================================================
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:watcher/watcher.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_data_connect/firebase_data_connect.dart';

// ============================================================================
// MAIN ENTRY POINT (App & File Watcher Initialization)
// ============================================================================
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  
  // Start Directory Watcher (from dart/app/watcher.dart)
  final watcher = DirectoryWatcher('bin');
  watcher.events.listen((event) {
    print('File event: ${event.type} -> ${event.path}');
  });

  runApp(const MainApp());
}

// ============================================================================
// CORE APPLICATION & ROUTER
// ============================================================================
class MainApp extends StatelessWidget {
  const MainApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'Combined App',
      routerConfig: _router,
    );
  }
}

final GoRouter _router = GoRouter(
  initialLocation: '/',
  routes: [
    GoRoute(
      path: '/',
      builder: (context, state) => const ErrorContent(),
    ),
  ],
);

// ============================================================================
// WIDGETS (from data-connect/flutter/error_handler.dart)
// ============================================================================
class ErrorContent extends StatelessWidget {
  const ErrorContent({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Error Handler'),
      ),
      body: const Center(
        child: Text('An error occurred or content is loading...'),
      ),
    );
  }
}

// ============================================================================
// DATA CONNECTORS & BUILDERS (Consolidated from movies_connector files)
// ============================================================================
class DefaultConnector {
  static ConnectorConfig connectorConfig = ConnectorConfig(
    'us-central1',
    'default',
    'movies',
  );
}

class GetCurrentUserVariablesBuilder {
  final FirebaseDataConnect _dataConnect;
  GetCurrentUserVariablesBuilder(this._dataConnect);
}

class GetMovieByIdVariablesBuilder {
  String id;
  final FirebaseDataConnect _dataConnect;

  GetMovieByIdVariablesBuilder(this._dataConnect, {required this.id});
}

class ListMoviesByPartialTitleVariablesBuilder {
  String input;
  final FirebaseDataConnect _dataConnect;

  ListMoviesByPartialTitleVariablesBuilder(this._dataConnect, {required this.input});
}

class AddReviewVariablesBuilder {
  String movieId;
  int rating;
  String reviewText;
  final FirebaseDataConnect _dataConnect;

  AddReviewVariablesBuilder(
    this._dataConnect, {
    required this.movieId,
    required this.rating,
    required this.reviewText,
  });
}

class UpsertUserVariablesBuilder {
  String username;
  final FirebaseDataConnect _dataConnect;

  UpsertUserVariablesBuilder(this._dataConnect, {required this.username});
}
