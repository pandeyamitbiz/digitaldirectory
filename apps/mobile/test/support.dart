import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:digitaldirectory/app/app.dart';
import 'package:digitaldirectory/core/device_store.dart';
import 'package:digitaldirectory/core/models.dart';
import 'package:digitaldirectory/core/providers.dart';
import 'package:digitaldirectory/core/session.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

Json readJson(String name) =>
    jsonDecode(File('test/fixtures/$name').readAsStringSync()) as Json;

/// Answers recorded from the real API with the sample data loaded.
final recorded = readJson('api.json');
final recordedBundle = readJson('emergency_bundle.json');

/// A problem answer, such as 429 COOLDOWN_ACTIVE.
class Refusal {
  const Refusal(this.status, this.code, {this.field});

  final int status;
  final String code;
  final String? field;

  Json get body => {
    'code': code,
    'status': status,
    if (field != null)
      'fields': [
        {'path': field, 'message': 'refused'},
      ],
  };
}

/// Plays back recorded answers. [offline] fails every call like a lost connection.
class FakeServer implements HttpClientAdapter {
  FakeServer({this.offline = false, Map<String, Object> overrides = const {}})
    : overrides = {...overrides};

  bool offline;
  final Map<String, Object> overrides;
  final requests = <RequestOptions>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    if (offline) {
      throw DioException.connectionError(
        requestOptions: options,
        reason: 'offline',
      );
    }
    // An answer of its own for one method wins, such as 'POST /reports'.
    var body =
        overrides['${options.method} ${options.path}'] ??
        overrides[options.path] ??
        _recorded(options);
    if (body is Object? Function(RequestOptions)) body = body(options);
    final refusal = body is Refusal ? body : null;
    return ResponseBody.fromString(
      jsonEncode(refusal?.body ?? body),
      refusal?.status ?? 200,
      headers: {
        'content-type': ['application/json'],
        'etag': ['"test"'],
      },
    );
  }

  Object? _recorded(RequestOptions o) {
    final query = o.queryParameters;
    return switch (o.path) {
      '/emergency/offline-bundle' => recordedBundle,
      '/locations' when query.containsKey('parentId') =>
        recorded['/locations?parentId'],
      '/categories' => recorded['/categories?${query['kind']}'],
      '/responsibilities/search' || '/directory/search' => recorded[o.path],
      final p when p.startsWith('/directory/entities/') =>
        recorded['/directory/entities'],
      final p when p.startsWith('/responsibilities/') =>
        recorded['/responsibilities'],
      final p => recorded[p],
    };
  }

  @override
  void close({bool force = false}) {}
}

/// Keeps the sign-in in memory, because tests have no encrypted storage.
class MemoryTokens extends TokenStore {
  MemoryTokens([super.saved]);

  late Tokens? current = saved;

  @override
  Future<void> write(Tokens? tokens) async => current = tokens;
}

/// A phone on which English was already chosen, unless [saved] says otherwise.
Future<DeviceStore> openStore([
  Map<String, Object> saved = const {'language': 'en'},
]) async {
  SharedPreferences.setMockInitialValues(saved);
  return DeviceStore(await SharedPreferences.getInstance());
}

/// Starts the whole app on a small phone.
Future<void> startApp(
  WidgetTester tester,
  FakeServer server, {
  DeviceStore? store,
  TokenStore? tokens,
  double textScale = 1,
  Size size = const Size(360, 640),
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  tester.platformDispatcher.textScaleFactorTestValue = textScale;
  addTearDown(tester.view.reset);
  addTearDown(tester.platformDispatcher.clearAllTestValues);
  final deviceStore = store ?? await openStore();
  await tester.pumpWidget(
    ProviderScope(
      retry: (_, _) => null,
      overrides: [
        deviceStoreProvider.overrideWithValue(deviceStore),
        tokenStoreProvider.overrideWithValue(tokens ?? MemoryTokens()),
        dioProvider.overrideWithValue(Dio()..httpClientAdapter = server),
      ],
      child: const DigitalDirectoryApp(),
    ),
  );
  await settle(tester);
}

/// Signature checks run outside the test clock, so give them real time too.
Future<void> settle(WidgetTester tester) async {
  for (var i = 0; i < 4; i++) {
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 40)),
    );
    await tester.pumpAndSettle();
  }
}

/// Opens search from Home, types [text] and presses the search key.
Future<void> searchFromHome(WidgetTester tester, String text) async {
  final field = find.byIcon(Icons.search).first;
  await tester.ensureVisible(field);
  await tester.pumpAndSettle();
  await tester.tap(field);
  await settle(tester);
  await tester.enterText(find.byType(TextField), text);
  await tester.testTextInput.receiveAction(TextInputAction.search);
  await settle(tester);
}
