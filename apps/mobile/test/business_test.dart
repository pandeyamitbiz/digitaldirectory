import 'package:digitaldirectory/core/models.dart';
import 'package:digitaldirectory/core/session.dart';
import 'package:digitaldirectory/features/business/business_form.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'support.dart';

const _tokens = Tokens(access: 'a1', refresh: 'r1');
const _id = 'shop-1';
const _path = '/account/businesses/$_id';

const Json _policy = {
  'key': 'privacy-notice',
  'version': '1.0',
  'locale': 'en',
  'body': 'The notice',
  'effectiveAt': '2026-12-01T00:00:00Z',
};

final Json _listing = {
  ...recorded['/directory/entities'] as Json,
  'id': _id,
  'displayName': 'Asha Tailors',
  'canRequestContact': true,
  'acceptedPurposes': ['HIRE_SERVICE', 'PROFESSIONAL_ENQUIRY'],
  'organization': {
    'kind': 'BUSINESS',
    'isAppointmentOnly': false,
    'branches': <Object>[],
    'isClaimed': true,
  },
};

final Json _business = {
  'id': _id,
  'status': 'PUBLISHED',
  'role': 'OWNER',
  'name': 'Asha Tailors',
  'nameHi': '',
  'categoryIds': [
    ((recorded['/categories?BUSINESS'] as Json)['items'] as List).first['id'],
  ],
  'website': '',
  'publicPhone': '+919876543210',
  'publicEmail': '',
  'summary': 'Suits and repairs',
  'isAppointmentOnly': false,
  'services': [
    {'id': 's1', 'name': 'Hemming', 'priceMinPaise': 5000, 'isActive': false},
  ],
  'hours': [
    for (final (opens, closes) in [(540, 780), (840, 1140)])
      {
        'dayOfWeek': 1,
        'opensMinute': opens,
        'closesMinute': closes,
        'isClosed': false,
      },
  ],
  'branches': [
    {
      'id': 'b1',
      'name': 'Market road',
      'locationId': 'p1',
      'locationName': 'Jaunpur',
      'addressLine': 'Shop 4',
      'isPrimary': true,
    },
  ],
};

const Json _enquiry = {
  'id': 'e1',
  'status': 'PENDING',
  'purpose': 'HIRE_SERVICE',
  'message': 'Can you repair a coat?',
  'requester': {'id': 'c1', 'displayName': 'Ravi', 'isNewAccount': true},
  'target': {'id': _id, 'displayName': 'Asha Tailors', 'isBusiness': true},
  'createdAt': '2026-12-20T00:00:00Z',
  'expiresAt': '2027-01-03T00:00:00Z',
  'conversationId': 'm1',
  'phoneShared': true,
  'unreadCount': 1,
};

const Json _member = {
  'id': 't1',
  'displayName': 'Kiran',
  'role': 'OWNER',
  'status': 'ACTIVE',
  'isMe': true,
};

FakeServer _server([Map<String, Object> more = const {}]) => FakeServer(
  overrides: {
    '/app-config': {
      ...recorded['/app-config'] as Json,
      'features': {'accounts': true, 'sampleData': false},
      'webUrl': 'https://example.org',
    },
    '/account': {
      'id': 'me',
      'phoneMasked': '•••••001',
      'preferredLocale': 'en',
      'trustTier': 'NEWLY_VERIFIED',
      'adultDeclared': true,
      'requestsLeftToday': 0,
    },
    '/policies/privacy-notice': _policy,
    '/notifications': {'items': <Object>[]},
    '/profiles/me': {
      'items': [
        {
          'id': 'mine',
          'type': 'PERSONAL',
          'status': 'DRAFT',
          'displayName': 'Kiran',
          'isDiscoverable': false,
          'details': <String, dynamic>{},
          'fieldVisibility': <Object>[],
          'acceptsRequests': true,
          'acceptedPurposes': <Object>[],
          'serviceAreas': <Object>[],
          'badges': <Object>[],
          'completeness': 20,
        },
      ],
    },
    '/directory/entities/$_id': _listing,
    '/businesses/mine': {
      'items': [
        {
          'id': _id,
          'displayName': 'Asha Tailors',
          'status': 'PUBLISHED',
          'role': 'OWNER',
          'hasPendingChange': false,
          'newEnquiries': 2,
        },
      ],
    },
    '/businesses/invites': {'items': <Object>[]},
    '/businesses/claims': {'items': <Object>[]},
    '/businesses/$_id': _business,
    '/businesses/$_id/members': {
      'items': [_member],
    },
    '/businesses/$_id/stats': {
      'from': '2026-11-24',
      'to': '2026-12-23',
      'views': 41,
    },
    '/businesses/$_id/enquiries': {
      'items': [_enquiry],
    },
    '/businesses/$_id/enquiries/e1': _enquiry,
    '/conversations/m1/messages': {
      'items': [
        {
          'id': '1',
          'senderIsMe': false,
          'body': 'Can you repair a coat?',
          'createdAt': '2026-12-20T10:00:00Z',
          'removed': false,
        },
      ],
    },
    '/contact-requests/e1': _enquiry,
    '/verification': {'items': <Object>[]},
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

  Future<void> reach(WidgetTester tester, Finder what) async {
    await tester.scrollUntilVisible(
      what,
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tap(tester, what);
  }

  Future<void> open(WidgetTester tester, FakeServer server, String path) async {
    await startApp(tester, server, tokens: MemoryTokens(_tokens));
    GoRouter.of(tester.element(find.byIcon(Icons.account_circle_outlined)))
        .go(path);
    await settle(tester);
  }

  Finder field(String label) => find.byWidgetPredicate(
    (w) => w is TextField && w.decoration?.labelText == label,
  );

  List<RequestOptions> calls(FakeServer server, String method, String path) => [
    for (final r in server.requests)
      if (r.method == method && r.path == path) r,
  ];

  test('reads a landline with its area code', () {
    expect(businessPhone('05452 260123'), '+915452260123');
    expect(businessPhone('98765 43210'), '+919876543210');
    expect(businessPhone('260123'), isNull);
  });

  testWidgets('writes to a business and shares the number only when asked', (
    tester,
  ) async {
    final server = _server({
      'POST /contact-requests': _enquiry,
      'PUT /contact-requests/e1/phone': _enquiry,
    });
    await open(tester, server, '/listing/$_id/ask');
    await tap(tester, find.text('Hire for a service'));
    // The daily limit for people does not count here.
    final send = find.widgetWithText(FilledButton, 'Send');
    await tester.enterText(
      field('What do you need?'),
      'Can you repair a coat?',
    );
    final share = find.textContaining('Also share my number');
    await tester.scrollUntilVisible(
      share,
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(
      tester
          .widget<CheckboxListTile>(
            find.ancestor(of: share, matching: find.byType(CheckboxListTile)),
          )
          .value,
      false,
    );
    await tap(tester, share);
    await reach(tester, send);
    expect(calls(server, 'POST', '/contact-requests'), hasLength(1));
    expect(calls(server, 'PUT', '/contact-requests/e1/phone').single.data, {
      'policyVersion': '1.0',
    });
    expect(find.text('You wrote to this business'), findsOneWidget);
    expect(find.text('This business can see your number.'), findsOneWidget);
  });

  testWidgets('offers a claim only for a business without an owner', (
    tester,
  ) async {
    final server = _server({
      '/directory/entities/$_id': {
        ..._listing,
        'canRequestContact': false,
        'organization': {
          ..._listing['organization'] as Json,
          'isClaimed': false,
        },
      },
      'POST /businesses/claim': (RequestOptions _) =>
          const Refusal(409, 'ALREADY_CLAIMED'),
    });
    await open(tester, server, '/listing/$_id');
    await reach(tester, find.text('Is this your business?'));
    await tap(tester, find.text('Look up a registration number'));
    final send = find.widgetWithText(FilledButton, 'Send claim');
    await tester.scrollUntilVisible(
      send,
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(tester.widget<FilledButton>(send).onPressed, isNull);
    await tester.enterText(field('Registration number'), 'UDYAM-UP-1');
    await tester.pump();
    await reach(tester, send);
    expect(calls(server, 'POST', '/businesses/claim').single.data, {
      'organizationId': _id,
      'method': 'REGISTRATION',
      'reference': 'UDYAM-UP-1',
    });
    expect(
      find.text('This business already has an owner in the app.'),
      findsOneWidget,
    );
  });

  testWidgets(
    'keeps what the form does not show, and says when a check waits',
    (tester) async {
      final server = _server({
        'PATCH /businesses/$_id': {
          ..._business,
          'pendingChange': {'name': 'Asha Suits'},
        },
      });
      await open(tester, server, _path);
      await tap(tester, find.text('Details, services and hours'));
      await tester.enterText(field('Name'), 'Asha Suits');
      await tester.pump();
      await reach(tester, find.widgetWithText(FilledButton, 'Save'));
      final saved =
          calls(server, 'PATCH', '/businesses/$_id').single.data as Json;
      expect(saved['name'], 'Asha Suits');
      expect(saved, isNot(contains('publicPhone')));
      expect(saved['services'], [
        {'name': 'Hemming', 'priceMinPaise': 5000, 'isActive': false},
      ]);
      // A lunch break is two openings on one day.
      expect(saved['hours'], hasLength(2));
      expect(
        find.text('Saved. We check the change before people see it.'),
        findsOneWidget,
      );
    },
  );

  testWidgets('answers a customer and shows the number after a tap', (
    tester,
  ) async {
    final server = _server({
      'POST /businesses/$_id/enquiries/e1/reveal-phone': {
        'kind': 'PHONE',
        'value': '+919811122233',
        'purpose': 'HIRE_SERVICE',
      },
      'POST /conversations/m1/messages': <String, Object>{},
    });
    await open(tester, server, '$_path/enquiries');
    expect(find.textContaining('New'), findsOneWidget);
    await tap(tester, find.text('Ravi'));
    expect(find.textContaining('9811122233'), findsNothing);
    await tap(tester, find.text('Show'));
    expect(find.text('+919811122233'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'Yes, bring it');
    await tester.pump();
    await tap(tester, find.widgetWithText(FilledButton, 'Send'));
    expect(calls(server, 'POST', '/conversations/m1/messages').single.data, {
      'body': 'Yes, bring it',
    });
    // Leave, so that the timer of the open conversation ends.
    GoRouter.of(tester.element(find.byType(TextField))).go('/home');
    await settle(tester);
  });

  testWidgets('shows staff only what staff may do', (tester) async {
    final server = _server({
      '/businesses/$_id': {..._business, 'role': 'STAFF'},
      '/businesses/$_id/members': {
        'items': [
          {..._member, 'id': 't2', 'displayName': 'Boss', 'isMe': false},
          {..._member, 'role': 'STAFF'},
        ],
      },
    });
    await open(tester, server, _path);
    expect(find.text('Customer messages'), findsOneWidget);
    expect(find.text('Details, services and hours'), findsNothing);
    expect(find.text('Visits and messages'), findsNothing);
    await tap(tester, find.text('Team'));
    expect(find.text('Leave'), findsOneWidget);
    expect(find.text('Remove'), findsNothing);
    expect(find.text('Invite someone'), findsNothing);
  });

  testWidgets('invites as staff unless another role is picked', (tester) async {
    final server = _server({
      'POST /businesses/$_id/members': {..._member, 'status': 'INVITED'},
    });
    await open(tester, server, '$_path/team');
    await tap(tester, find.text('Invite someone'));
    await tester.enterText(find.byType(TextField), '98111 22233');
    await tap(tester, find.text('Send invitation'));
    expect(calls(server, 'POST', '/businesses/$_id/members').single.data, {
      'phone': '+919811122233',
      'role': 'STAFF',
    });
  });

  for (final language in ['en', 'hi']) {
    testWidgets('business screens fit at 200% text in $language', (
      tester,
    ) async {
      final server = _server({
        '/businesses/invites': {
          'items': [
            {
              'id': 'i',
              'organizationId': 'o',
              'businessName': 'Ravi Stores',
              'role': 'MANAGER',
              'expiresAt': '2027-01-03T00:00:00Z',
            },
          ],
        },
        '/businesses/claims': {
          'items': [
            for (final status in ['SUBMITTED', 'REJECTED'])
              {
                'id': status,
                'organizationId': 'o',
                'businessName': 'Old Mill',
                'status': status,
                'decisionNote': 'Nobody answered',
                'createdAt': '2026-12-20T00:00:00Z',
              },
          ],
        },
        '/verification': {
          'items': [
            for (final status in ['SUBMITTED', 'VERIFIED', 'REJECTED'])
              {
                'id': status,
                'entityId': _id,
                'entityName': 'Asha Tailors',
                'type': 'BUSINESS',
                'scope': 'Udyam registration',
                'status': status,
                'decisionReason': 'Number not found',
                'expiresAt': '2027-12-20T00:00:00Z',
              },
          ],
        },
      });
      await startApp(
        tester,
        server,
        store: await openStore({'language': language}),
        textScale: 2,
        tokens: MemoryTokens(_tokens),
      );
      final router = GoRouter.of(
        tester.element(find.byIcon(Icons.account_circle_outlined)),
      );
      for (final path in [
        '/account/businesses',
        '/account/businesses/new',
        _path,
        '$_path/edit',
        '$_path/branches',
        '$_path/team',
        '$_path/stats',
        '$_path/qr',
        '$_path/enquiries',
        '$_path/enquiries/e1',
        '/account/verification',
        '/listing/$_id',
        '/listing/$_id/ask',
        '/listing/$_id/claim',
        '/inbox/requests/e1',
      ]) {
        router.go(path);
        await settle(tester);
        expect(tester.takeException(), isNull, reason: path);
        expect(find.byIcon(Icons.error_outline), findsNothing, reason: path);
        if (path.endsWith('/e1')) continue;
        await tester.drag(
          find.byType(Scrollable).first,
          const Offset(0, -6000),
        );
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull, reason: '$path, lower part');
      }
      router.go('/home');
      await settle(tester);
    });
  }
}
