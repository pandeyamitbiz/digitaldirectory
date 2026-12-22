import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/place_bar.dart';

/// Which part of the directory to search, and its API path.
enum _Scope {
  all('/directory/search'),
  businesses('/businesses'),
  offices('/authorities');

  const _Scope(this.path);

  final String path;
}

class SearchScreen extends ConsumerStatefulWidget {
  const SearchScreen({
    super.key,
    this.initialText,
    this.categoryId,
    this.categoryName,
  });

  final String? initialText;
  final String? categoryId;
  final String? categoryName;

  @override
  ConsumerState<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends ConsumerState<SearchScreen> {
  late final _text = TextEditingController(text: widget.initialText);
  late String? _categoryId = widget.categoryId;
  var _scope = _Scope.all;
  var _verifiedOnly = false;
  var _openNow = false;

  /// Grows with each search, so a slow old answer never replaces a newer one.
  var _run = 0;
  var _loading = false;
  Object? _error;
  SearchPage? _page;
  var _items = <EntitySummary>[];

  bool get _hasQuery => _text.text.trim().isNotEmpty || _categoryId != null;

  @override
  void initState() {
    super.initState();
    if (_hasQuery) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _search());
    }
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _search({bool more = false}) async {
    if (!mounted || !_hasQuery) return;
    final run = ++_run;
    final text = _text.text.trim();
    setState(() {
      _loading = true;
      _error = null;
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

  void _filter(VoidCallback change) {
    setState(change);
    _search();
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    ref.listen(placeProvider, (_, _) => _search());
    ref.listen(languageProvider, (_, _) => _search());
    return Scaffold(
      appBar: AppBar(title: Text(l.navSearch)),
      body: CustomScrollView(
        slivers: [
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
            sliver: SliverList.list(
              children: [
                TextField(
                  controller: _text,
                  textInputAction: TextInputAction.search,
                  decoration: InputDecoration(
                    hintText: l.searchHint,
                    prefixIcon: const Icon(Icons.search),
                  ),
                  onSubmitted: (_) => _search(),
                ),
                const SizedBox(height: 8),
                const PlaceBar(),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  children: [
                    if (_categoryId != null)
                      InputChip(
                        label: Text(widget.categoryName ?? l.categories),
                        onDeleted: () => _filter(() {
                          _categoryId = null;
                          _items = [];
                          _page = null;
                        }),
                      ),
                    for (final scope in _Scope.values)
                      ChoiceChip(
                        label: Text(switch (scope) {
                          _Scope.all => l.filterAll,
                          _Scope.businesses => l.filterBusinesses,
                          _Scope.offices => l.filterOffices,
                        }),
                        selected: _scope == scope,
                        onSelected: (_) => _filter(() => _scope = scope),
                      ),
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
                if (_page case final page? when page.interpretedAs.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Text(l.understoodAs(page.interpretedAs.join(', '))),
                  ),
              ],
            ),
          ),
          ..._results(l),
        ],
      ),
    );
  }

  List<Widget> _results(L10n l) {
    Widget fill(Widget child) =>
        SliverFillRemaining(hasScrollBody: false, child: child);
    final page = _page;
    if (_error != null) return [fill(ErrorMessage(_error!, onRetry: _search))];
    if (page == null) {
      return [
        if (_loading)
          fill(const Center(child: CircularProgressIndicator()))
        else
          _recent(l),
      ];
    }
    if (_items.isEmpty) {
      return [
        fill(
          MessageView(
            icon: Icons.search_off,
            title: l.noResultsTitle,
            body: page.restricted ? l.contactPatternBody : l.noResultsBody,
            action: page.restricted ? l.checkCardTitle : null,
            onAction: () => context.push('/government/check'),
          ),
        ),
      ];
    }
    return [
      SliverPadding(
        padding: const EdgeInsets.symmetric(horizontal: 16),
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
        padding: const EdgeInsets.all(16),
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

  Widget _recent(L10n l) {
    final store = ref.read(deviceStoreProvider);
    final recent = store.recentSearches;
    if (recent.isEmpty) return const SliverToBoxAdapter();
    return SliverPadding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      sliver: SliverList.list(
        children: [
          Row(
            children: [
              Expanded(child: SectionTitle(l.recentSearches)),
              TextButton(
                onPressed: () async {
                  await store.clearRecentSearches();
                  if (mounted) setState(() {});
                },
                child: Text(l.clearHistory),
              ),
            ],
          ),
          for (final text in recent)
            ListTile(
              leading: const Icon(Icons.history),
              title: Text(text),
              onTap: () {
                _text.text = text;
                _search();
              },
            ),
          Text(l.recentPrivacy, style: Theme.of(context).textTheme.bodySmall),
        ],
      ),
    );
  }
}
