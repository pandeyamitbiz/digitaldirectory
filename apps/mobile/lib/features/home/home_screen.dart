import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';
import '../../core/account_providers.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/category_tiles.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/place_bar.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    void retry() {
      ref.invalidate(categoriesProvider);
      ref.invalidate(configProvider);
      ref.invalidate(placesProvider);
    }

    final problems = ref.watch(categoriesProvider('RESPONSIBILITY'));
    return Scaffold(
      appBar: AppBar(
        title: Text(l.appTitle),
        actions: const [
          _LanguageButton(),
          _AccountButton(),
          SizedBox(width: 8),
        ],
      ),
      body: ListView(
        padding: EdgeInsets.zero,
        children: [
          HeaderBlock(
            children: [
              const PlaceBar(),
              Text(
                l.homeTitle,
                style: Theme.of(context).textTheme.headlineSmall!
                    .copyWith(color: Colors.white),
              ),
              const _SearchButton(),
            ],
          ),
          Padding(
            padding: pagePadding(context),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                RowsCard(
                  children: [
                    _LinkRow(
                      icon: const IconTile(
                        Icons.emergency,
                        color: AppColors.primary,
                        background: AppColors.attention,
                      ),
                      title: l.emergencyCardTitle,
                      body: l.emergencyCardBody,
                      onTap: () => context.go('/emergency'),
                    ),
                    _LinkRow(
                      icon: const IconTile.public(Icons.verified_user_outlined),
                      title: l.checkCardTitle,
                      body: l.checkCardBody,
                      onTap: () => context.push('/government/check'),
                    ),
                  ],
                ),
                // One failed connection needs one message, below under Categories.
                if (!problems.hasError) ...[
                  SectionTitle(
                    l.homeProblems,
                    action: l.seeAll,
                    onAction: () => context.go('/government'),
                  ),
                  AsyncView(
                    problems,
                    onRetry: retry,
                    loading: const LoadingCards(count: 2, height: 96),
                    builder: (items) => ProblemTiles(items.take(6)),
                  ),
                ],
                SectionTitle(l.categories),
                AsyncView(
                  ref.watch(categoriesProvider('BUSINESS')),
                  onRetry: retry,
                  offerEmergency: false,
                  loading: const LoadingCards(height: 96),
                  builder: (items) => BusinessTiles(
                    items.take(8),
                    last: (
                      icon: Icons.apps,
                      label: l.allCategories,
                      onTap: () => context.push('/categories'),
                    ),
                  ),
                ),
                const SizedBox(height: 24),
                Text(
                  ref.watch(hasAccountsProvider)
                      ? l.trustNoteAccounts
                      : l.trustNote,
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Looks like the search field and opens the Search tab, where suggestions are.
class _SearchButton extends StatelessWidget {
  const _SearchButton();

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    child: Material(
      color: Colors.white,
      borderRadius: AppRadius.control,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => openSearch(context),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 16),
          child: Row(
            spacing: 12,
            children: [
              const Icon(Icons.search, color: AppColors.actionStrong),
              Expanded(
                child: Text(
                  L10n.of(context).searchHint,
                  style: Theme.of(context).textTheme.bodyLarge!
                      .copyWith(color: AppColors.muted),
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

/// Names the other language in its own script, so one tap switches to it.
class _LanguageButton extends ConsumerWidget {
  const _LanguageButton();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final (code, name) = ref.watch(languageProvider) == 'hi'
        ? ('en', 'English')
        : ('hi', 'हिन्दी');
    return Tooltip(
      message: L10n.of(context).language,
      child: TextButton.icon(
        style: TextButton.styleFrom(foregroundColor: Colors.white),
        onPressed: () => ref.read(languageProvider.notifier).change(code),
        icon: const Icon(Icons.translate, size: 20),
        label: Text(name),
      ),
    );
  }
}

/// Opens the account, or the sign-in before it. Shows how many notices are new.
class _AccountButton extends ConsumerWidget {
  const _AccountButton();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!ref.watch(hasAccountsProvider)) return const SizedBox.shrink();
    final unread = ref.watch(unreadProvider).value ?? 0;
    return IconButton(
      tooltip: ref.watch(signedInProvider)
          ? L10n.of(context).account
          : L10n.of(context).signIn,
      icon: Badge.count(
        count: unread,
        isLabelVisible: unread > 0,
        child: const Icon(Icons.account_circle_outlined),
      ),
      onPressed: () async {
        await context.push('/account');
        if (context.mounted) ref.invalidate(unreadProvider);
      },
    );
  }
}

class _LinkRow extends StatelessWidget {
  const _LinkRow({
    required this.icon,
    required this.title,
    required this.body,
    required this.onTap,
  });

  final Widget icon;
  final String title;
  final String body;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => ListTile(
    contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
    leading: icon,
    title: Text(title),
    subtitle: Text(body),
    trailing: const Icon(Icons.chevron_right),
    onTap: onTap,
  );
}
