import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/category_icons.dart';
import '../../widgets/category_tiles.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';

/// Every business category. Those with narrower kinds open to show them.
class CategoriesScreen extends ConsumerWidget {
  const CategoriesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: Text(L10n.of(context).allCategories)),
    body: AsyncView(
      ref.watch(categoriesProvider('BUSINESS')),
      onRetry: () => ref.invalidate(categoriesProvider),
      builder: (items) => SingleChildScrollView(
        padding: pagePadding(context),
        child: RowsCard(children: [for (final c in items) _row(context, c)]),
      ),
    ),
  );

  Widget _row(BuildContext context, Category category) {
    final leading = IconTile(categoryIcon(category.icon), size: 40);
    final title = Text(context.local(category.name));
    if (category.children.isEmpty) {
      return ListTile(
        leading: leading,
        title: title,
        trailing: const Icon(Icons.chevron_right),
        onTap: () => openSearch(context, category: category),
      );
    }
    return ExpansionTile(
      shape: const Border(),
      leading: leading,
      title: title,
      subtitle: Text(
        category.children.map((c) => context.local(c.name)).join(', '),
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      ),
      children: [
        for (final c in [category, ...category.children])
          ListTile(
            contentPadding: const EdgeInsetsDirectional.only(
              start: 72,
              end: 16,
            ),
            title: Text(
              c == category
                  ? '${context.local(c.name)} · ${L10n.of(context).filterAll}'
                  : context.local(c.name),
            ),
            trailing: const Icon(Icons.chevron_right),
            onTap: () => openSearch(context, category: c),
          ),
      ],
    );
  }
}
