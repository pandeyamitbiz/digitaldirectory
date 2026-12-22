import 'dart:convert';

import 'package:digitaldirectory/core/models.dart';
import 'package:digitaldirectory/widgets/listing.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'support.dart';

void main() {
  Finder tab(IconData icon) => find.descendant(
    of: find.byType(NavigationBar),
    matching: find.byIcon(icon),
  );

  testWidgets('a guest reaches a call button in one tap from Home', (
    tester,
  ) async {
    await startApp(tester, FakeServer());
    // Visible on a 360 x 640 screen without scrolling.
    final card = find.text('Emergency contacts');
    expect(tester.getRect(card).bottom, lessThan(640 - 80));
    await tester.tap(card);
    await settle(tester);
    expect(find.text('Sample Emergency Line'), findsOneWidget);
    expect(find.textContaining('00000 00301'), findsOneWidget);
  });

  testWidgets('warns on every screen while sample data is loaded', (
    tester,
  ) async {
    await startApp(tester, FakeServer());
    for (final icon in [
      Icons.search,
      Icons.account_balance_outlined,
      Icons.emergency_outlined,
    ]) {
      await tester.tap(tab(icon));
      await settle(tester);
      expect(
        find.text('Sample data. Do not use these numbers.'),
        findsOneWidget,
      );
    }
  });

  testWidgets('switches every text to Hindi without a restart', (tester) async {
    await startApp(tester, FakeServer());
    await tester.tap(find.text('हिन्दी'));
    await settle(tester);
    expect(find.text('आपातकालीन संपर्क'), findsOneWidget);
    expect(find.text('Emergency contacts'), findsNothing);
  });

  group('without a connection', () {
    testWidgets('shows the saved official contacts with their date', (
      tester,
    ) async {
      final server = FakeServer();
      final store = await openStore();
      await startApp(tester, server, store: store);
      expect(store.emergencyBundle, isNotNull);

      server.offline = true;
      await tester.tap(tab(Icons.emergency_outlined));
      await settle(tester);
      expect(find.textContaining('Offline copy saved'), findsOneWidget);
      expect(find.text('Sample Emergency Line'), findsOneWidget);
      expect(find.text('Sample Private Ambulance'), findsNothing);
    });

    testWidgets('never shows a copy that was changed on the phone', (
      tester,
    ) async {
      final altered = jsonDecode(jsonEncode(recordedBundle)) as Json;
      ((altered['items'] as List).first as Json)['channels'][0]['value'] =
          '9999999999';
      final store = await openStore({
        'language': 'en',
        'emergency': jsonEncode({'bundle': altered}),
      });
      await startApp(tester, FakeServer(offline: true), store: store);
      await tester.tap(tab(Icons.emergency_outlined));
      await settle(tester);
      expect(find.textContaining('9999999999'), findsNothing);
      expect(find.text('You are offline'), findsOneWidget);
      expect(find.text('Try again'), findsOneWidget);
    });
  });

  testWidgets('asks for the place when the problem depends on it', (
    tester,
  ) async {
    await startApp(
      tester,
      FakeServer(
        overrides: {
          '/responsibilities/search':
              recorded['/responsibilities/search?wide'] as Object,
        },
      ),
    );
    await tester.tap(tab(Icons.account_balance_outlined));
    await settle(tester);
    await tester.tap(find.text('Streetlights'));
    await settle(tester);
    expect(find.text('Which place?'), findsOneWidget);
  });

  testWidgets('opens a duty with contacts and the escalation order', (
    tester,
  ) async {
    await startApp(tester, FakeServer(), size: const Size(360, 1600));
    await tester.tap(tab(Icons.account_balance_outlined));
    await settle(tester);
    await tester.tap(find.text('Streetlights'));
    await settle(tester);
    await tester.tap(find.text('Streetlight not working'));
    await settle(tester);
    expect(find.text('Sample Municipal Office'), findsOneWidget);
    expect(find.text('Start here'), findsOneWidget);
    expect(find.text('After 7 days'), findsOneWidget);
    expect(find.textContaining('Last checked'), findsOneWidget);
  });

  testWidgets('keeps recent searches on the phone and clears them', (
    tester,
  ) async {
    final server = FakeServer();
    final store = await openStore();
    await startApp(tester, server, store: store);
    await searchFromHome(tester, 'fridge repair');
    expect(find.text('Sample Cool Care'), findsOneWidget);
    expect(find.text('Showing: Appliance repair'), findsOneWidget);
    expect(store.recentSearches, ['fridge repair']);
    await store.clearRecentSearches();
    expect(store.recentSearches, isEmpty);
  });

  testWidgets(
    'explains a refused phone number search and does not remember it',
    (tester) async {
      final store = await openStore();
      await startApp(
        tester,
        store: store,
        FakeServer(
          overrides: {
            '/directory/search': {
              'searchId': 'x',
              'interpretedAs': <String>[],
              'restrictedReason': 'CONTACT_PATTERN',
              'items': <Object>[],
            },
          },
        ),
      );
      await searchFromHome(tester, '9876543210');
      expect(
        find.textContaining('does not look up phone numbers'),
        findsOneWidget,
      );
      expect(store.recentSearches, isEmpty);
    },
  );

  testWidgets('stops a version that is too old', (tester) async {
    final config = {
      ...recorded['/app-config'] as Json,
      'minimumVersion': '9.0.0',
    };
    await startApp(tester, FakeServer(overrides: {'/app-config': config}));
    expect(find.text('Update needed'), findsOneWidget);
  });

  group('first start', () {
    testWidgets('asks for the language once, in both languages', (
      tester,
    ) async {
      final store = await openStore({});
      await startApp(tester, FakeServer(), store: store);
      expect(find.text('Digital Directory'), findsOneWidget);
      expect(find.text('डिजिटल डायरेक्टरी'), findsOneWidget);
      await tester.tap(find.text('हिन्दी'));
      await settle(tester);
      expect(store.languageCode, 'hi');
      expect(find.text('आपको किस काम में मदद चाहिए?'), findsOneWidget);
    });

    testWidgets('lets a person reach emergency contacts without answering', (
      tester,
    ) async {
      await startApp(tester, FakeServer(), store: await openStore({}));
      final emergency = find.textContaining('Emergency contacts');
      await tester.ensureVisible(emergency);
      await tester.tap(emergency);
      await settle(tester);
      expect(find.text('Sample Emergency Line'), findsOneWidget);
    });
  });

  testWidgets('suggests categories and problems without asking the server', (
    tester,
  ) async {
    final server = FakeServer();
    await startApp(tester, server, size: const Size(360, 1000));
    await tester.tap(find.byIcon(Icons.search).first);
    await settle(tester);
    server.requests.clear();
    await tester.enterText(find.byType(TextField), 'elec');
    await settle(tester);
    expect(find.text('Search for "elec"'), findsOneWidget);
    expect(find.text('Electricians'), findsOneWidget);
    expect(server.requests, isEmpty);

    await tester.tap(find.text('Electricity supply'));
    await settle(tester);
    expect(server.requests.last.path, '/responsibilities/search');
    expect(server.requests.last.queryParameters['categoryId'], isNotNull);
    expect(find.text('Streetlight not working'), findsOneWidget);
  });

  testWidgets('opens the office for a problem straight from Home, every time', (
    tester,
  ) async {
    await startApp(tester, FakeServer(), size: const Size(360, 1200));
    for (var i = 0; i < 2; i++) {
      await tester.tap(find.text('Streetlights'));
      await settle(tester);
      expect(find.text('Streetlight not working'), findsOneWidget);
      await tester.tap(find.byType(BackButton));
      await settle(tester);
      expect(find.text('What is the problem?'), findsOneWidget);
      await tester.tap(tab(Icons.home_outlined));
      await settle(tester);
    }
  });

  testWidgets('starts a new search each time a category is opened', (
    tester,
  ) async {
    await startApp(tester, FakeServer(), size: const Size(360, 1200));
    for (var i = 0; i < 2; i++) {
      await tester.ensureVisible(find.text('Repair services'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Repair services'));
      await settle(tester);
      expect(find.byType(InputChip), findsOneWidget);
      await tester.tap(find.byTooltip('Delete'));
      await settle(tester);
      expect(find.byType(InputChip), findsNothing);
      await tester.tap(tab(Icons.home_outlined));
      await settle(tester);
    }
  });

  testWidgets('offers to clear filters that leave nothing', (tester) async {
    final server = FakeServer();
    await startApp(tester, server);
    await searchFromHome(tester, 'fridge repair');
    server.overrides['/directory/search'] = {
      'searchId': 'x',
      'interpretedAs': <String>[],
      'items': <Object>[],
    };
    final verified = find.widgetWithText(FilterChip, 'Verified');
    await tester.ensureVisible(verified);
    await tester.pumpAndSettle();
    await tester.tap(verified);
    await settle(tester);
    expect(server.requests.last.queryParameters['verifiedOnly'], isNotNull);
    await tester.ensureVisible(find.text('Clear filters'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Clear filters'));
    await settle(tester);
    expect(server.requests.last.queryParameters['verifiedOnly'], isNull);
    expect(find.text('Clear filters'), findsNothing);
  });

  testWidgets('copies a number', (tester) async {
    String? copied;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        if (call.method == 'Clipboard.setData') {
          copied = (call.arguments as Map)['text'] as String;
        }
        return null;
      },
    );
    await startApp(tester, FakeServer(), size: const Size(360, 1200));
    await searchFromHome(tester, 'fridge repair');
    await tester.tap(find.text('Sample Cool Care'));
    await settle(tester);
    await tester.tap(find.byIcon(Icons.copy).first);
    await tester.pump();
    expect(copied, startsWith('00000'));
    expect(find.text('Copied'), findsOneWidget);
    await tester.pumpAndSettle(const Duration(seconds: 5));
  });

  testWidgets('points to the saved emergency contacts when search is offline', (
    tester,
  ) async {
    final server = FakeServer();
    await startApp(tester, server);
    server.offline = true;
    await searchFromHome(tester, 'fridge repair');
    await tester.ensureVisible(find.text('Emergency contacts'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Emergency contacts'));
    await settle(tester);
    expect(find.textContaining('Offline copy saved'), findsOneWidget);
  });

  // An overflow fails the test by itself.
  for (final language in ['en', 'hi']) {
    testWidgets('fits a small screen at 200% text size in $language', (
      tester,
    ) async {
      final store = await openStore({'language': language});
      await startApp(tester, FakeServer(), store: store, textScale: 2);
      for (final icon in [
        Icons.account_balance_outlined,
        Icons.emergency_outlined,
        Icons.search,
        Icons.home_outlined,
      ]) {
        await tester.tap(tab(icon));
        await settle(tester);
      }
      await searchFromHome(tester, 'fridge repair');
      await tester.scrollUntilVisible(
        find.byIcon(Icons.verified_outlined),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.ensureVisible(find.byIcon(Icons.verified_outlined));
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.verified_outlined));
      await settle(tester);
      // The call button stays on screen without scrolling.
      expect(find.byType(CallBar).hitTestable(), findsOneWidget);
      await tester.drag(find.byType(ListView).last, const Offset(0, -4000));
      await settle(tester);
    });
  }
}
