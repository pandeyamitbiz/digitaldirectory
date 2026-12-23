import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_providers.dart';
import '../../core/models.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/suggestions.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/category_icons.dart';
import '../../widgets/category_tiles.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/place_bar.dart';

/// Which part of the directory to search, and its API path.
enum _Scope {
  all('/directory/search'),
  businesses('/businesses'),
  offices('/authorities'),
  people('/professionals');

  const _Scope(this.path);

  final String path;
}

class SearchScreen extends ConsumerStatefulWidget {
  const SearchScreen({
    super.key,
    this.initialText,
    this.categoryId,
    this.categoryName,
    this.startTyping = false,
  });

  final String? initialText;
  final String? categoryId;
  final String? categoryName;

  /// Opens the keyboard at once, for people who came here to type.
  final bool startTyping;

  @override
  ConsumerState<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends ConsumerState<SearchScreen> {
  late final _text = TextEditingController(text: widget.initialText);
  final _focus = FocusNode();
  late String? _categoryId = widget.categoryId;
  var _scope = _Scope.all;
  var _verifiedOnly = false;
  var _openNow = false;

  /// Grows with each search, so a slow old answer never replaces a newer one.
  var _run = 0;

  /// The words of the last search. Different words in the field are still being typed.
  String? _searched;
  var _loading = false;
  Object? _error;
  SearchPage? _page;
  var _items = <EntitySummary>[];

  bool get _isFiltered => _scope != _Scope.all || _verifiedOnly || _openNow;

  bool get _isTyping =>
      _text.text.trim().isNotEmpty && _text.text.trim() != _searched;

  bool get _hasQuery => _text.text.trim().isNotEmpty || _categoryId != null;

  @override
  void initState() {
    super.initState();
    _text.addListener(() => setState(() {}));
    if (_hasQuery) {
      _searched = _text.text.trim();
      _loading = true;
      WidgetsBinding.instance.addPostFrameCallback((_) => _search());
    } else if (widget.startTyping) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _focus.requestFocus();
      });
    }
  }

  @override
  void dispose() {
    _text.dispose();
    _focus.dispose();
    super.dispose();
  }

  Future<void> _search({bool more = false}) async {
    if (!mounted || !_hasQuery) return;
    final run = ++_run;
    final text = _text.text.trim();
    setState(() {
      _loading = true;
      _error = null;
      _searched = text;
      if (!more) {
        _page = null;
        _items = [];
      }
    });
    try {
      final page = await ref
          .read(apiProvider)
          .search(
            text: text.isEmpty ? null : text,
            categoryId: _categoryId,
            placeId: ref.read(placeProvider)?.id,
            verifiedOnly: _verifiedOnly,
            openNow: _openNow,
            path: _scope.path,
            cursor: more ? _page?.nextCursor : null,
          );
      // Numbers and emails that search refused are not worth remembering either.
      if (!more && text.isNotEmpty && !page.restricted) {
        await ref.read(deviceStoreProvider).addRecentSearch(text);
      }
      if (!mounted || run != _run) return;
      setState(() {
        _page = page;
        _items = [..._items, ...page.items];
        _loading = false;
      });
    } on Exception catch (e) {
      if (!mounted || run != _run) return;
      setState(() {
        _error = e;
        _loading = false;
      });
    }
  }

  /// Searches for [text], which was typed, suggested or used before.
  void _searchFor(String text) {
    _text.text = text;
    _focus.unfocus();
    _search();
  }

  /// Forgets the answer, so recent searches and categories show again.
  void _clear() => setState(() {
    _run++;
    _categoryId = null;
    _searched = null;
    _page = null;
    _items = [];
    _error = null;
    _loading = false;
  });

  void _filter(VoidCallback change) {
    setState(change);
    _search();
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    // Only repeats a search that was made, never one still being typed.
    void again() => _searched == null || _isTyping ? null : _search();
    ref.listen(placeProvider, (_, _) => again());
    ref.listen(languageProvider, (_, _) => again());
    ref.listen(signedInProvider, (_, _) => again());
    return Scaffold(
      appBar: AppBar(title: Text(l.navSearch)),
      body: CustomScrollView(
        keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
        slivers: [
          SliverToBoxAdapter(
            child: HeaderBlock(
              children: [
                SearchField(
                  controller: _text,
                  focusNode: _focus,
                  hint: l.searchHint,
                  onSubmitted: (_) => _search(),
                  onCleared: () {
                    if (_categoryId == null) {
                      _clear();
                    } else {
                      _search();
                    }
                    _focus.requestFocus();
                  },
                ),
                const PlaceBar(),
              ],
            ),
          ),
          if (_isTyping)
            _suggestions(l)
          else if (!_hasQuery || _searched == null)
            _start(l)
          else ...[
            SliverToBoxAdapter(child: _filters(l)),
            ..._results(l),
          ],
        ],
      ),
    );
  }

  Widget _padded(List<Widget> children) => SliverPadding(
    padding: pagePadding(context),
    sliver: SliverList.list(children: children),
  );

  Widget _filters(L10n l) {
    final side = pagePadding(context, top: 8, bottom: 4);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: side,
          child: Row(
            spacing: 8,
            children: [
              if (_categoryId != null)
                InputChip(
                  label: Text(widget.categoryName ?? l.categories),
                  onDeleted: () {
                    if (_text.text.trim().isEmpty) {
                      _clear();
                    } else {
                      _filter(() => _categoryId = null);
                    }
                  },
                ),
              for (final scope in _Scope.values)
                if (scope != _Scope.people || ref.watch(hasAccountsProvider))
                  ChoiceChip(
                    label: Text(switch (scope) {
                      _Scope.all => l.filterAll,
                      _Scope.businesses => l.filterBusinesses,
                      _Scope.offices => l.filterOffices,
                      _Scope.people => l.filterPeople,
                    }),
                    selected: _scope == scope,
                    onSelected: (_) => _filter(() => _scope = scope),
                  ),
              const SizedBox(height: 28, child: VerticalDivider(width: 1)),
              FilterChip(
                label: Text(l.filterVerified),
                selected: _verifiedOnly,
                onSelected: (on) => _filter(() => _verifiedOnly = on),
              ),
              FilterChip(
                label: Text(l.filterOpenNow),
                selected: _openNow,
                onSelected: (on) => _filter(() => _openNow = on),
              ),
            ],
          ),
        ),
        if (_page case final page? when page.interpretedAs.isNotEmpty)
          Padding(
            padding: side.copyWith(top: 0, bottom: 8),
            child: Text(
              l.understoodAs(page.interpretedAs.join(', ')),
              style: Theme.of(context).textTheme.bodySmall,
            ),
          ),
      ],
    );
  }

  /// While a person types: their own words first, then matching categories and problems.
  Widget _suggestions(L10n l) {
    final text = _text.text.trim();
    List<Category> matches(String kind) => matchCategories(
      ref.watch(categoriesProvider(kind)).value ?? const [],
      text,
    ).take(4).toList();
    return _padded([
      RowsCard(
        children: [
          ListTile(
            leading: const Icon(Icons.search),
            title: Text(l.searchFor(text)),
            onTap: () => _searchFor(text),
          ),
          for (final c in matches('RESPONSIBILITY'))
            ListTile(
              leading: IconTile.public(categoryIcon(c.icon), size: 36),
              title: Text(context.local(c.name)),
              subtitle: Text(l.suggestionProblem),
              onTap: () => openProblem(context, c),
            ),
          for (final c in matches('BUSINESS'))
            ListTile(
              leading: IconTile(categoryIcon(c.icon), size: 36),
              title: Text(context.local(c.name)),
              subtitle: Text(l.suggestionCategory),
              onTap: () => openSearch(context, category: c),
            ),
        ],
      ),
    ]);
  }

  /// Before the first search: what this phone remembers, then every category.
  Widget _start(L10n l) => _padded([
    ..._recent(l),
    SectionTitle(l.categories),
    AsyncView(
      ref.watch(categoriesProvider('BUSINESS')),
      onRetry: () => ref.invalidate(categoriesProvider),
      loading: const LoadingCards(height: 96),
      builder: BusinessTiles.new,
    ),
  ]);

  List<Widget> _results(L10n l) {
    Widget fill(Widget child) =>
        SliverFillRemaining(hasScrollBody: false, child: child);
    final page = _page;
    if (_error != null) return [fill(ErrorMessage(_error!, onRetry: _search))];
    if (page == null) {
      return [
        if (_loading) _padded(const [LoadingCards()]),
      ];
    }
    if (_items.isEmpty) {
      return [
        fill(
          MessageView(
            icon: Icons.search_off,
            title: l.noResultsTitle,
            body: page.restricted ? l.contactPatternBody : l.noResultsBody,
            action: page.restricted
                ? l.checkCardTitle
                : _isFiltered
                ? l.clearFilters
                : null,
            onAction: () => page.restricted
                ? context.push('/government/check')
                : _filter(() {
                    _scope = _Scope.all;
                    _verifiedOnly = _openNow = false;
                  }),
          ),
        ),
      ];
    }
    return [
      SliverPadding(
        padding: pagePadding(context, top: 4, bottom: 0),
        sliver: SliverList.separated(
          itemCount: _items.length,
          separatorBuilder: (_, _) => const SizedBox(height: 8),
          itemBuilder: (context, i) => ListingCard(
            _items[i],
            onTap: () {
              ref.read(apiProvider).searchClicked(page.searchId, i);
              context.push('/listing/${_items[i].id}');
            },
          ),
        ),
      ),
      SliverPadding(
        padding: pagePadding(context),
        sliver: SliverToBoxAdapter(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : page.nextCursor == null
              ? null
              : OutlinedButton(
                  onPressed: () => _search(more: true),
                  child: Text(l.loadMore),
                ),
        ),
      ),
    ];
  }

  List<Widget> _recent(L10n l) {
    final store = ref.read(deviceStoreProvider);
    final recent = store.recentSearches;
    if (recent.isEmpty) return const [];
    return [
      SectionTitle(
        l.recentSearches,
        action: l.clearHistory,
        onAction: () async {
          await store.clearRecentSearches();
          if (mounted) setState(() {});
        },
      ),
      RowsCard(
        children: [
          for (final text in recent)
            ListTile(
              leading: const Icon(Icons.history),
              title: Text(text),
              onTap: () => _searchFor(text),
            ),
        ],
      ),
      const SizedBox(height: 8),
      Text(l.recentPrivacy, style: Theme.of(context).textTheme.bodySmall),
    ];
  }
}
