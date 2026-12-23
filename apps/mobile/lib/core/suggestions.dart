import 'models.dart';

/// Categories with a word that starts with what was typed, in either language.
/// Runs on the phone, so nothing is sent while a person is still typing.
List<Category> matchCategories(Iterable<Category> categories, String typed) {
  final text = typed.trim().toLowerCase();
  if (text.isEmpty) return const [];
  bool matches(String? name) {
    if (name == null) return false;
    final lower = name.toLowerCase();
    return lower.startsWith(text) || lower.contains(' $text');
  }

  return [
    for (final c in categories) ...[
      if (matches(c.name.en) || matches(c.name.hi)) c,
      ...matchCategories(c.children, typed),
    ],
  ];
}
