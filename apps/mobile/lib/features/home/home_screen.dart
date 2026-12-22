import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/category_icons.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/place_bar.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final categories = ref.watch(categoriesProvider('BUSINESS'));
    return Scaffold(
      appBar: AppBar(title: Text(l.appTitle), actions: const [_LanguageMenu()]),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(
            textInputAction: TextInputAction.search,
            decoration: InputDecoration(
              hintText: l.searchHint,
              prefixIcon: const Icon(Icons.search),
            ),
            onSubmitted: (text) {
              if (text.trim().isNotEmpty) {
                context.go(searchLocation(text: text.trim()));
              }
            },
          ),
          const SizedBox(height: 8),
          const PlaceBar(),
          const SizedBox(height: 12),
          _LinkCard(
            icon: Icons.emergency,
            title: l.emergencyCardTitle,
            body: l.emergencyCardBody,
            onTap: () => context.go('/emergency'),
          ),
          const SizedBox(height: 8),
          _LinkCard(
            icon: Icons.account_balance,
            title: l.responsibleCardTitle,
            body: l.responsibleCardBody,
            onTap: () => context.go('/government'),
          ),
          const SizedBox(height: 8),
          _LinkCard(
            icon: Icons.verified_user_outlined,
            title: l.checkCardTitle,
            body: l.checkCardBody,
            onTap: () => context.push('/government/check'),
          ),
          SectionTitle(l.categories),
          AsyncView(
            categories,
            onRetry: () {
              ref.invalidate(categoriesProvider);
              ref.invalidate(configProvider);
              ref.invalidate(placesProvider);
            },
            builder: (items) => Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final c in items)
                  ActionChip(
                    avatar: Icon(categoryIcon(c.icon)),
                    label: Text(context.local(c.name)),
                    onPressed: () => context.go(
                      searchLocation(
                        categoryId: c.id,
                        categoryName: context.local(c.name),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

String searchLocation({
  String? text,
  String? categoryId,
  String? categoryName,
}) => Uri(
  path: '/search',
  queryParameters: {'q': ?text, 'category': ?categoryId, 'name': ?categoryName},
).toString();

class _LanguageMenu extends ConsumerWidget {
  const _LanguageMenu();

  @override
  Widget build(BuildContext context, WidgetRef ref) => PopupMenuButton<String>(
    tooltip: L10n.of(context).language,
    icon: const Icon(Icons.translate),
    initialValue: ref.watch(languageProvider),
    onSelected: ref.read(languageProvider.notifier).change,
    itemBuilder: (_) => const [
      PopupMenuItem(value: 'en', child: Text('English')),
      PopupMenuItem(value: 'hi', child: Text('हिन्दी')),
    ],
  );
}

class _LinkCard extends StatelessWidget {
  const _LinkCard({
    required this.icon,
    required this.title,
    required this.body,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String body;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Card(
    clipBehavior: Clip.antiAlias,
    child: ListTile(
      leading: Icon(icon),
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
      subtitle: Text(body),
      trailing: const Icon(Icons.chevron_right),
      onTap: onTap,
    ),
  );
}
