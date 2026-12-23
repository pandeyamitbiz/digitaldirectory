import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../core/models.dart';
import 'category_icons.dart';
import 'layout.dart';
import 'listing.dart';

/// Counts how often search was opened, so asking for the same thing twice
/// starts afresh instead of showing what was left there.
var _opened = 0;

/// Opens the Search tab with words, with a category, or empty and ready to type.
void openSearch(BuildContext context, {String? text, Category? category}) =>
    context.go(
      Uri(
        path: '/search',
        queryParameters: {
          'q': ?text,
          'category': ?category?.id,
          if (category != null) 'name': context.local(category.name),
        },
      ).toString(),
      extra: ++_opened,
    );

/// Opens "Who is responsible?" with the answer for one problem.
void openProblem(BuildContext context, Category problem) => context.go(
  Uri(
    path: '/government',
    queryParameters: {'category': problem.id},
  ).toString(),
);

/// Business categories as tiles. Each opens its search results.
class BusinessTiles extends StatelessWidget {
  const BusinessTiles(this.categories, {super.key, this.last});

  final Iterable<Category> categories;

  /// An extra tile at the end, such as "All categories".
  final TileItem? last;

  @override
  Widget build(BuildContext context) => TileGrid([
    for (final c in categories)
      (
        icon: categoryIcon(c.icon),
        label: context.local(c.name),
        onTap: () => openSearch(context, category: c),
      ),
    ?last,
  ]);
}

/// Public problems as tiles. Each opens the office that must act.
class ProblemTiles extends StatelessWidget {
  const ProblemTiles(this.problems, {super.key});

  final Iterable<Category> problems;

  @override
  Widget build(BuildContext context) => TileGrid(isPublic: true, [
    for (final c in problems)
      (
        icon: categoryIcon(c.icon),
        label: context.local(c.name),
        onTap: () => openProblem(context, c),
      ),
  ]);
}
