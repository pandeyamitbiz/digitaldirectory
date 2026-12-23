import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app/app.dart';
import 'core/config.dart';
import 'core/device_store.dart';
import 'core/providers.dart';
import 'core/session.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  AppConfig.check();
  final preferences = await SharedPreferences.getInstance();
  final tokens = await TokenStore.open();
  runApp(
    ProviderScope(
      // Screens offer their own "Try again", so nothing retries behind the scenes.
      retry: (_, _) => null,
      overrides: [
        deviceStoreProvider.overrideWithValue(DeviceStore(preferences)),
        tokenStoreProvider.overrideWithValue(tokens),
      ],
      child: const DigitalDirectoryApp(),
    ),
  );
}
