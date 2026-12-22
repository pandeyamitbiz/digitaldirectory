import 'dart:convert';

import 'package:digitaldirectory/core/models.dart';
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
    await tester.tap(find.byIcon(Icons.translate));
    await tester.pumpAndSettle();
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
    await tester.enterText(find.byType(TextField), 'fridge repair');
    await tester.testTextInput.receiveAction(TextInputAction.search);
    await settle(tester);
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
      await tester.enterText(find.byType(TextField), '9876543210');
      await tester.testTextInput.receiveAction(TextInputAction.search);
      await settle(tester);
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
      final search = find.byType(TextField).first;
      await tester.enterText(search, 'fridge repair');
      await tester.testTextInput.receiveAction(TextInputAction.search);
      await settle(tester);
      await tester.scrollUntilVisible(
        find.byIcon(Icons.verified_outlined),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.ensureVisible(find.byIcon(Icons.verified_outlined));
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.verified_outlined));
      await settle(tester);
      await tester.scrollUntilVisible(
        find.byIcon(Icons.call),
        200,
        scrollable: find.byType(Scrollable).last,
      );
    });
  }
}
