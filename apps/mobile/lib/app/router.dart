import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../core/providers.dart';
import '../features/emergency/emergency_screen.dart';
import '../features/entity/entity_screen.dart';
import '../features/government/check_contact_screen.dart';
import '../features/government/responsibility_screen.dart';
import '../features/government/responsible_screen.dart';
import '../features/home/categories_screen.dart';
import '../features/home/home_screen.dart';
import '../features/locality/place_screen.dart';
import '../features/search/search_screen.dart';
import '../features/welcome/welcome_screen.dart';
import '../l10n/app_localizations.dart';
import 'theme.dart';

final routerProvider = Provider((ref) {
  final router = GoRouter(
    initialLocation: ref.read(deviceStoreProvider).languageCode == null
        ? '/welcome'
        : '/home',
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
        path: '/listing/:id',
        builder: (_, state) => EntityScreen(state.pathParameters['id']!),
      ),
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
