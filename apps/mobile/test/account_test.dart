import 'package:digitaldirectory/core/models.dart';
import 'package:digitaldirectory/core/session.dart';
import 'package:digitaldirectory/features/account/code_form.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'support.dart';

const _tokens = Tokens(access: 'a1', refresh: 'r1');
const _person = 'person-1';

Json _config({bool accounts = true}) => {
  ...recorded['/app-config'] as Json,
  'features': {'accounts': accounts, 'sampleData': false},
};

const Json _account = {
  'id': 'me',
  'phoneMasked': '•••••001',
  'preferredLocale': 'en',
  'trustTier': 'NEWLY_VERIFIED',
  'adultDeclared': false,
  'requestsLeftToday': 3,
};

const Json _policy = {
  'key': 'privacy-notice',
  'version': '1.0',
  'locale': 'en',
  'body': 'The notice',
  'effectiveAt': '2026-12-01T00:00:00Z',
};

const Json _profile = {
  'id': 'mine',
  'type': 'PROFESSIONAL',
  'status': 'DRAFT',
  'displayName': 'Kiran',
  'isDiscoverable': false,
  'details': <String, dynamic>{},
  'fieldVisibility': [
    {'field': 'SKILLS', 'visibility': 'PRIVATE'},
  ],
  'acceptsRequests': true,
  'acceptedPurposes': ['HIRE_SERVICE'],
  'serviceAreas': <Object>[],
  'badges': <Object>[],
  'completeness': 20,
};

const Json _tutor = {
  'id': _person,
  'type': 'PROFILE',
  'displayName': 'Asha',
  'badges': [
    {'type': 'PHONE', 'scope': 'Phone number', 'verifiedAt': '2026-12-01'},
  ],
  'freshness': {'state': 'FRESH'},
  'categories': <Object>[],
  'publicChannels': <Object>[],
  'profile': {'profession': 'Teacher', 'experienceYears': 9},
  'canRequestContact': true,
  'acceptedPurposes': ['HIRE_SERVICE', 'MENTORSHIP'],
};

const Json _request = {
  'id': 'q1',
  'status': 'PENDING',
  'purpose': 'HIRE_SERVICE',
  'message': 'My tap leaks',
  'requester': {'id': _person, 'displayName': 'Asha', 'isNewAccount': true},
  'target': {'id': 'mine', 'displayName': 'Kiran'},
  'createdAt': '2026-12-20T00:00:00Z',
  'expiresAt': '2027-01-03T00:00:00Z',
};

FakeServer _server([Map<String, Object> more = const {}]) => FakeServer(
  overrides: {
    '/app-config': _config(),
    '/account': _account,
    '/policies/privacy-notice': _policy,
    '/notifications': {'items': <Object>[]},
    '/profiles/me': {
      'items': [_profile],
    },
    '/profiles/me/contact-methods': {
      'items': [
        {'id': 'c1', 'kind': 'PHONE', 'maskedValue': '•••••001'},
      ],
    },
    '/contact-requests/incoming': {
      'items': [_request],
    },
    '/contact-requests/q1': _request,
    '/directory/entities/$_person': _tutor,
    ...more,
  },
);

void main() {
  Future<void> tap(WidgetTester tester, Finder what) async {
    await tester.ensureVisible(what);
    await tester.pumpAndSettle();
    await tester.tap(what);
    await settle(tester);
  }

  Future<void> openAccount(WidgetTester tester) =>
      tap(tester, find.byIcon(Icons.account_circle_outlined));

  /// Scrolls the page until [what] is built, then taps it.
  Future<void> reach(WidgetTester tester, Finder what) async {
    await tester.scrollUntilVisible(
      what,
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tap(tester, what);
  }

  Json sent(FakeServer server, String method, String path) =>
      server.requests
              .lastWhere((r) => r.method == method && r.path == path)
              .data
          as Json;

  test('reads a mobile number the way people write it', () {
    for (final typed in [
      '98765 43210',
      '098765-43210',
      '+91 98765 43210',
      '९८७६५४३२१०',
    ]) {
      expect(phoneNumber(typed), '+919876543210', reason: typed);
    }
    for (final typed in ['12345', '1234567890', 'asha', '']) {
      expect(phoneNumber(typed), isNull, reason: typed);
    }
  });

  testWidgets('hides everything about accounts until they are open', (
    tester,
  ) async {
    await startApp(
      tester,
      _server({'/app-config': _config(accounts: false)}),
      tokens: MemoryTokens(_tokens),
    );
    expect(find.byIcon(Icons.account_circle_outlined), findsNothing);
    await searchFromHome(tester, 'tutor');
    expect(find.text('People'), findsNothing);
  });

  testWidgets('signs in with a code and keeps the sign-in', (tester) async {
    final tokens = MemoryTokens();
    var tries = 0;
    final server = _server({
      '/auth/otp/request': {
        'challengeId': 'c1',
        'expiresAt': '2026-12-23T00:00:00Z',
        'resendAfterSeconds': 30,
      },
      '/auth/otp/verify': (RequestOptions _) => tries++ == 0
          ? const Refusal(400, 'OTP_INVALID')
          : {'accessToken': 'a1', 'refreshToken': 'r1'},
    });
    await startApp(tester, server, tokens: tokens);
    await openAccount(tester);
    await tester.enterText(find.byType(TextField), '98765 43210');
    await tap(tester, find.text('Send code'));
    expect(sent(server, 'POST', '/auth/otp/request')['phone'], '+919876543210');
    await tester.enterText(find.byType(TextField), '000000');
    await tester.pump();
    await tap(tester, find.widgetWithText(FilledButton, 'Sign in'));
    expect(find.text('The code is wrong.'), findsOneWidget);
    expect(tokens.current, isNull);
    await tap(tester, find.widgetWithText(FilledButton, 'Sign in'));
    expect(find.text('Your account'), findsOneWidget);
    expect(tokens.current!.access, 'a1');
  });

  testWidgets('renews an old sign-in once, however many calls fail', (
    tester,
  ) async {
    final tokens = MemoryTokens(_tokens);
    Object? guarded(RequestOptions r, Object answer) =>
        r.headers['Authorization'] == 'Bearer a2'
        ? answer
        : const Refusal(401, 'SESSION_EXPIRED');
    final server = _server({
      '/account': (RequestOptions r) => guarded(r, _account),
      '/profiles/me': (RequestOptions r) => guarded(r, {
        'items': [_profile],
      }),
      '/notifications': (RequestOptions r) => guarded(r, {'items': <Object>[]}),
      '/auth/refresh': {'accessToken': 'a2', 'refreshToken': 'r2'},
    });
    await startApp(tester, server, tokens: tokens);
    await openAccount(tester);
    expect(find.text('Kiran'), findsOneWidget);
    final renewals = server.requests.where((r) => r.path == '/auth/refresh');
    expect(renewals, hasLength(1));
    expect(renewals.single.headers['Authorization'], isNull);
    expect(tokens.current!.refresh, 'r2');
  });

  testWidgets('asks to sign in again when the session was ended', (
    tester,
  ) async {
    final tokens = MemoryTokens(_tokens);
    const ended = Refusal(401, 'SESSION_EXPIRED');
    final server = _server({
      for (final path in [
        '/account',
        '/profiles/me',
        '/notifications',
        '/auth/refresh',
      ])
        path: ended,
    });
    await startApp(tester, server, tokens: tokens);
    expect(tokens.current, isNull);
    // The public part goes on as before.
    expect(find.text('Emergency contacts'), findsOneWidget);
    await openAccount(tester);
    expect(find.text('Sign in with your mobile number'), findsOneWidget);
  });

  testWidgets('opens a profile only after a clear yes', (tester) async {
    final server = _server({'/profiles/me/visibility': _profile});
    await startApp(tester, server, tokens: MemoryTokens(_tokens));
    await openAccount(tester);
    await tap(tester, find.text('Who sees what'));
    expect(find.text('Only me'), findsWidgets);
    expect(find.text('Anyone signed in'), findsNothing);
    await tap(tester, find.text('Let people find me'));

    final save = find.widgetWithText(FilledButton, 'Agree and save');
    await tester.scrollUntilVisible(
      save,
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(tester.widget<FilledButton>(save).onPressed, isNull);
    await tap(tester, find.text('I am 18 or older'));
    await tap(tester, save);

    expect(sent(server, 'PATCH', '/account'), {'adultDeclared': true});
    final saved = sent(server, 'PATCH', '/profiles/me/visibility');
    expect(saved['policyVersion'], '1.0');
    expect(saved['isDiscoverable'], true);
    final open = [
      for (final f in (saved['fields'] as List).cast<Json>())
        if (f['visibility'] != 'PRIVATE') f['field'],
    ];
    expect(open, ['DISPLAY_NAME']);
  });

  testWidgets('sends one request, also when the first answer was lost', (
    tester,
  ) async {
    var tries = 0;
    final server = _server({
      '/directory/search': {
        ...recorded['/directory/search'] as Json,
        'items': [_tutor],
      },
      '/account': {..._account, 'adultDeclared': true},
      '/contact-requests': (RequestOptions _) =>
          tries++ == 0 ? const Refusal(503, 'UNAVAILABLE') : _request,
    });
    await startApp(tester, server, tokens: MemoryTokens(_tokens));
    await searchFromHome(tester, 'tutor');
    await tap(tester, find.text('Asha'));
    expect(find.text('9 years'), findsOneWidget);
    await tap(tester, find.text('Ask to contact'));
    await tap(tester, find.text('Hire for a service'));
    final send = find.widgetWithText(FilledButton, 'Send request');
    await reach(tester, send);
    expect(find.text('Please try again in a moment.'), findsOneWidget);
    await reach(tester, send);
    expect(find.text('Request sent'), findsOneWidget);
    final keys = [
      for (final r in server.requests)
        if (r.path == '/contact-requests') r.headers['Idempotency-Key'],
    ];
    expect(keys, hasLength(2));
    expect(keys.first, matches(RegExp(r'^[0-9a-f-]{36}$')));
    expect(keys.toSet(), hasLength(1));
  });

  testWidgets('shares nothing that was not picked', (tester) async {
    final server = _server({
      '/contact-requests/q1/accept': {
        'id': 'k1',
        'person': _request['requester'] as Object,
        'since': '2026-12-23T00:00:00Z',
        'receivedPermissions': <Object>[],
        'grantedPermissions': <Object>[],
      },
    });
    await startApp(tester, server, tokens: MemoryTokens(_tokens));
    await openAccount(tester);
    await reach(tester, find.text('Requests and contacts'));
    await tap(tester, find.text('Asha'));
    expect(find.text('My tap leaks'), findsOneWidget);
    expect(find.textContaining('This account is new'), findsOneWidget);
    await reach(tester, find.widgetWithText(FilledButton, 'Accept'));
    final body = sent(server, 'POST', '/contact-requests/q1/accept');
    expect(body['shareChannelIds'], isEmpty);
    expect(body['allowMessaging'], true);
    expect(body, isNot(contains('expiresAt')));
  });

  testWidgets('forgets the person on this phone after signing out', (
    tester,
  ) async {
    final tokens = MemoryTokens(_tokens);
    final server = _server({'/auth/logout': <String, Object>{}});
    await startApp(tester, server, tokens: tokens);
    await openAccount(tester);
    await reach(tester, find.text('Sign out'));
    expect(tokens.current, isNull);
    expect(find.text('What do you need help with?'), findsOneWidget);
    await openAccount(tester);
    expect(find.text('Sign in with your mobile number'), findsOneWidget);
  });

  for (final language in ['en', 'hi']) {
    testWidgets('new screens fit a small screen at 200% text in $language', (
      tester,
    ) async {
      final store = await openStore({'language': language});
      final server = _server({
        '/consents': {
          'items': [
            {
              'id': 'x',
              'purpose': 'FIELD_VISIBILITY',
              'scope': {'field': 'SKILLS'},
              'status': 'GRANTED',
              'grantedAt': '2026-12-20T00:00:00Z',
            },
          ],
        },
        '/users/blocked': {
          'items': [
            {'id': 'b', 'displayName': 'Someone', 'blockedAt': '2026-12-20'},
          ],
        },
        '/privacy/requests': {'items': <Object>[]},
        '/auth/sessions': {
          'items': [
            for (final current in [true, false])
              {
                'id': '$current',
                'platform': 'android',
                'lastUsedAt': '2026-12-20T00:00:00Z',
                'isCurrent': current,
              },
          ],
        },
        '/contacts': {
          'items': [
            {
              'id': 'k',
              'person': _request['requester'],
              'since': '2026-12-20T00:00:00Z',
              'receivedPermissions': [
                {'permissionId': 'p', 'kind': 'PHONE', 'maskedValue': '•••23'},
              ],
              'grantedPermissions': [
                {'permissionId': 'g', 'kind': 'EMAIL', 'maskedValue': 'k•••'},
              ],
              'conversationId': 'm',
            },
          ],
        },
        '/conversations': {
          'items': [
            {
              'id': 'm',
              'with': _request['requester'],
              'purpose': 'HIRE_SERVICE',
              'unreadCount': 1,
              'isClosed': false,
            },
          ],
        },
        '/conversations/m/messages': {
          'items': [
            {
              'id': '1',
              'senderIsMe': true,
              'body': 'Hello',
              'createdAt': '2026-12-20T10:00:00Z',
              'removed': false,
            },
          ],
        },
        '/profiles/me/preview': _tutor,
      });
      await startApp(
        tester,
        server,
        store: store,
        textScale: 2,
        tokens: MemoryTokens(_tokens),
      );
      final router = GoRouter.of(
        tester.element(find.byIcon(Icons.account_circle_outlined)),
      );
      for (final path in [
        '/account',
        '/account/profile/PERSONAL',
        '/account/profile/PROFESSIONAL',
        '/account/profile/PROFESSIONAL/visibility',
        '/account/profile/PROFESSIONAL/preview',
        '/account/contact-details',
        '/account/notifications',
        '/account/privacy',
        '/account/devices',
        '/account/delete',
        '/inbox',
        '/inbox?tab=2',
        '/inbox?tab=3',
        '/inbox/requests/q1',
        '/inbox/messages/m',
        '/listing/$_person',
        '/listing/$_person/ask',
      ]) {
        router.go(path);
        await settle(tester);
        expect(tester.takeException(), isNull, reason: path);
        expect(find.byIcon(Icons.error_outline), findsNothing, reason: path);
        final list = find.byType(Scrollable);
        if (path != '/inbox/messages/m') {
          await tester.drag(list.first, const Offset(0, -3000));
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull, reason: '$path, lower part');
        }
      }
      router.go('/home');
      await settle(tester);
    });
  }
}
