import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../core/providers.dart';
import '../core/session.dart';
import '../features/account/account_screen.dart';
import '../features/account/delete_screen.dart';
import '../features/account/devices_screen.dart';
import '../features/account/notice_screen.dart';
import '../features/account/notifications_screen.dart';
import '../features/account/privacy_screen.dart';
import '../features/account/sign_in_screen.dart';
import '../features/business/branches_screen.dart';
import '../features/business/business_form.dart';
import '../features/business/business_screen.dart';
import '../features/business/businesses_screen.dart';
import '../features/business/claim_screen.dart';
import '../features/business/enquiries_screen.dart';
import '../features/business/insight_screens.dart';
import '../features/business/team_screen.dart';
import '../features/business/verification_screen.dart';
import '../features/contact/ask_screen.dart';
import '../features/contact/chat_screen.dart';
import '../features/contact/inbox_screen.dart';
import '../features/contact/request_screen.dart';
import '../features/emergency/emergency_screen.dart';
import '../features/entity/entity_screen.dart';
import '../features/government/check_contact_screen.dart';
import '../features/government/responsibility_screen.dart';
import '../features/government/responsible_screen.dart';
import '../features/home/categories_screen.dart';
import '../features/home/home_screen.dart';
import '../features/locality/place_screen.dart';
import '../features/profile/contact_details_screen.dart';
import '../features/profile/preview_screen.dart';
import '../features/profile/profile_screen.dart';
import '../features/profile/visibility_screen.dart';
import '../features/search/search_screen.dart';
import '../features/welcome/welcome_screen.dart';
import '../l10n/app_localizations.dart';
import 'theme.dart';

final routerProvider = Provider((ref) {
  final signedIn = ValueNotifier(ref.read(signedInProvider));
  ref
    ..listen(signedInProvider, (_, now) => signedIn.value = now)
    ..onDispose(signedIn.dispose);
  final router = GoRouter(
    initialLocation: ref.read(deviceStoreProvider).languageCode == null
        ? '/welcome'
        : '/home',
    refreshListenable: signedIn,
    redirect: (context, state) {
      final path = state.matchedLocation;
      final isPrivate =
          path.startsWith('/account') ||
          path.startsWith('/inbox') ||
          path.endsWith('/ask') ||
          path.endsWith('/claim');
      return isPrivate && !ref.read(signedInProvider)
          ? Uri(
              path: '/sign-in',
              queryParameters: {'then': state.uri.toString()},
            ).toString()
          : null;
    },
    routes: [
      StatefulShellRoute.indexedStack(
        builder: (context, state, shell) => _Tabs(shell),
        branches: [
          _tab('/home', (_) => const HomeScreen()),
          _tab(
            '/search',
            // Opened from another screen, search always starts afresh.
            (state) => SearchScreen(
              key: ValueKey((state.uri.toString(), state.extra)),
              startTyping: state.extra != null,
              initialText: state.uri.queryParameters['q'],
              categoryId: state.uri.queryParameters['category'],
              categoryName: state.uri.queryParameters['name'],
            ),
          ),
          _tab(
            '/government',
            (state) => ResponsibleScreen(
              key: ValueKey(state.uri.toString()),
              problem: state.uri.queryParameters['q'],
              categoryId: state.uri.queryParameters['category'],
            ),
          ),
          _tab('/emergency', (_) => const EmergencyScreen()),
        ],
      ),
      GoRoute(path: '/welcome', builder: (_, _) => const WelcomeScreen()),
      GoRoute(path: '/categories', builder: (_, _) => const CategoriesScreen()),
      GoRoute(path: '/locality', builder: (_, _) => const PlaceScreen()),
      GoRoute(
        path: '/government/check',
        builder: (_, _) => const CheckContactScreen(),
      ),
      GoRoute(
        path: '/locality/pick',
        builder: (_, _) => const PlaceScreen(isForProfile: true),
      ),
      GoRoute(
        path: '/listing/:id',
        builder: (_, state) => EntityScreen(state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/listing/:id/ask',
        builder: (_, state) => AskScreen(state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/listing/:id/claim',
        builder: (_, state) => ClaimScreen(state.pathParameters['id']!),
      ),
      ..._accountRoutes,
      ..._businessRoutes,
      GoRoute(
        path: '/government/responsibility/:id',
        builder: (_, state) =>
            ResponsibilityScreen(state.pathParameters['id']!),
      ),
    ],
  );
  ref.onDispose(router.dispose);
  return router;
});

final _accountRoutes = [
  GoRoute(
    path: '/sign-in',
    builder: (_, state) =>
        SignInScreen(then: state.uri.queryParameters['then']),
  ),
  GoRoute(path: '/privacy-notice', builder: (_, _) => const NoticeScreen()),
  GoRoute(path: '/account', builder: (_, _) => const AccountScreen()),
  GoRoute(
    path: '/account/notifications',
    builder: (_, _) => const NotificationsScreen(),
  ),
  GoRoute(
    path: '/account/contact-details',
    builder: (_, _) => const ContactDetailsScreen(),
  ),
  GoRoute(path: '/account/privacy', builder: (_, _) => const PrivacyScreen()),
  GoRoute(path: '/account/devices', builder: (_, _) => const DevicesScreen()),
  GoRoute(path: '/account/delete', builder: (_, _) => const DeleteScreen()),
  GoRoute(
    path: '/account/profile/:type',
    builder: (_, state) => ProfileScreen(state.pathParameters['type']!),
  ),
  GoRoute(
    path: '/account/profile/:type/visibility',
    builder: (_, state) => VisibilityScreen(state.pathParameters['type']!),
  ),
  GoRoute(
    path: '/account/profile/:type/preview',
    builder: (_, state) => PreviewScreen(state.pathParameters['type']!),
  ),
  GoRoute(
    path: '/inbox',
    builder: (_, state) => InboxScreen(
      tab: int.tryParse(state.uri.queryParameters['tab'] ?? '') ?? 0,
    ),
  ),
  GoRoute(
    path: '/inbox/requests/:id',
    builder: (_, state) => RequestScreen(state.pathParameters['id']!),
  ),
  GoRoute(
    path: '/inbox/messages/:id',
    builder: (_, state) => ChatScreen(state.pathParameters['id']!),
  ),
];

final _businessRoutes = [
  GoRoute(
    path: '/account/verification',
    builder: (_, _) => const VerificationScreen(),
  ),
  GoRoute(
    path: '/account/businesses',
    builder: (_, _) => const BusinessesScreen(),
  ),
  GoRoute(
    path: '/account/businesses/new',
    builder: (_, _) => const NewBusinessScreen(),
  ),
  for (final (path, screen) in <(String, Widget Function(String))>[
    ('', BusinessScreen.new),
    ('/edit', EditBusinessScreen.new),
    ('/branches', BranchesScreen.new),
    ('/team', TeamScreen.new),
    ('/stats', StatsScreen.new),
    ('/qr', QrScreen.new),
    ('/enquiries', EnquiriesScreen.new),
  ])
    GoRoute(
      path: '/account/businesses/:id$path',
      builder: (_, state) => screen(state.pathParameters['id']!),
    ),
  GoRoute(
    path: '/account/businesses/:id/enquiries/:enquiryId',
    builder: (_, state) => EnquiryScreen(
      state.pathParameters['id']!,
      state.pathParameters['enquiryId']!,
    ),
  ),
];

StatefulShellBranch _tab(String path, Widget Function(GoRouterState) screen) =>
    StatefulShellBranch(
      routes: [GoRoute(path: path, builder: (_, state) => screen(state))],
    );

class _Tabs extends StatelessWidget {
  const _Tabs(this.shell);

  final StatefulNavigationShell shell;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    return Scaffold(
      body: shell,
      bottomNavigationBar: DecoratedBox(
        decoration: const BoxDecoration(
          border: Border(top: BorderSide(color: AppColors.outline)),
        ),
        position: DecorationPosition.foreground,
        child: NavigationBar(
          selectedIndex: shell.currentIndex,
          onDestinationSelected: (i) =>
              shell.goBranch(i, initialLocation: i == shell.currentIndex),
          destinations: [
            NavigationDestination(
              icon: const Icon(Icons.home_outlined),
              selectedIcon: const Icon(Icons.home),
              label: l.navHome,
            ),
            NavigationDestination(
              icon: const Icon(Icons.search),
              label: l.navSearch,
            ),
            NavigationDestination(
              icon: const Icon(Icons.account_balance_outlined),
              selectedIcon: const Icon(Icons.account_balance),
              label: l.navResponsible,
            ),
            NavigationDestination(
              icon: const Icon(Icons.emergency_outlined),
              selectedIcon: const Icon(Icons.emergency),
              label: l.navEmergency,
            ),
          ],
        ),
      ),
    );
  }
}
