import 'package:flutter/foundation.dart';

/// Build settings, passed with --dart-define. See README.md.
abstract final class AppConfig {
  static const version = '1.0.0';

  static const apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://localhost:3000/api/v1',
  );

  static const _developmentKey = 'ZrGw/o1g0y1uSbz12UaNAWcVzy6Vu7KCrMMq/0rq0SU=';

  /// Ed25519 public key that checks the offline emergency copy.
  static const bundlePublicKey = String.fromEnvironment(
    'BUNDLE_PUBLIC_KEY',
    defaultValue: _developmentKey,
  );

  /// Stops a store build that still points at development settings.
  static void check() {
    if (!kReleaseMode) return;
    if (!apiBaseUrl.startsWith('https://')) {
      throw StateError('API_BASE_URL must use https in a release build');
    }
    if (bundlePublicKey == _developmentKey) {
      throw StateError('BUNDLE_PUBLIC_KEY must be set in a release build');
    }
  }
}
