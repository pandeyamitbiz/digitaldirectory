import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';
import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';

/// Walks from district to town, village or ward. Any level can be chosen.
class PlaceScreen extends ConsumerStatefulWidget {
  const PlaceScreen({super.key, this.isForProfile = false});

  /// Hands the chosen place back and leaves the place of the directory alone.
  /// Stops at wards: a village or a street would say too well where someone lives.
  final bool isForProfile;

  @override
  ConsumerState<PlaceScreen> createState() => _PlaceScreenState();
}

class _PlaceScreenState extends ConsumerState<PlaceScreen> {
  /// A short list is quicker to read than to search.
  static const _searchFrom = 10;

  final _trail = <Place>[];
  final _text = TextEditingController();

  @override
  void initState() {
    super.initState();
    _text.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  void _choose(Place place) {
    if (widget.isForProfile) {
      context.pop(place);
      return;
    }
    ref.read(placeProvider.notifier).choose(place);
    context.pop();
  }

  void _open(Place place) {
    _text.clear();
    setState(() => _trail.add(place));
  }

  void _back() {
    _text.clear();
    setState(_trail.removeLast);
  }

  static const _tooExact = {'VILLAGE', 'LOCALITY'};

  bool _isOffered(Place place) =>
      !widget.isForProfile || !_tooExact.contains(place.type);

  bool _matches(Place place) {
    final typed = _text.text.trim().toLowerCase();
    return place.name.en.toLowerCase().contains(typed) ||
        (place.name.hi?.contains(typed) ?? false);
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final parent = _trail.lastOrNull;
    final places = placesProvider(parent?.id);
    return PopScope(
      canPop: _trail.isEmpty,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _back();
      },
      child: Scaffold(
        appBar: AppBar(
          title: Text(
            parent == null ? l.choosePlace : context.local(parent.name),
          ),
        ),
        body: AsyncView(
          ref.watch(places),
          onRetry: () => ref.invalidate(places),
          builder: (items) => _list(l, parent, items),
        ),
      ),
    );
  }

  Widget _list(L10n l, Place? parent, List<Place> items) {
    final chosen = widget.isForProfile ? null : ref.watch(placeProvider)?.id;
    final shown = [
      for (final place in items)
        if (_matches(place) && _isOffered(place)) place,
    ];
    return CustomScrollView(
      slivers: [
        SliverPadding(
          padding: pagePadding(context, bottom: 8),
          sliver: SliverList.list(
            children: [
              if (parent != null)
                FilledButton.icon(
                  onPressed: () => _choose(parent),
                  icon: const Icon(Icons.check),
                  label: Text(l.useThisPlace(context.local(parent.name))),
                ),
              if (items.length >= _searchFrom) ...[
                const SizedBox(height: 12),
                SearchField(
                  controller: _text,
                  hint: l.findPlace,
                  onSubmitted: (_) {},
                ),
              ],
              if (shown.isEmpty && items.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 24),
                  child: Text(l.noPlaceMatch, textAlign: TextAlign.center),
                ),
            ],
          ),
        ),
        // Built row by row, because a tehsil can hold hundreds of villages.
        SliverPadding(
          padding: pagePadding(context, top: 0),
          sliver: SliverList.separated(
            itemCount: shown.length,
            separatorBuilder: (_, _) => const SizedBox(height: 8),
            itemBuilder: (context, i) {
              final place = shown[i];
              return Card(
                clipBehavior: Clip.antiAlias,
                child: ListTile(
                  leading: const Icon(Icons.place_outlined),
                  title: Text(context.local(place.name)),
                  selected: place.id == chosen,
                  selectedColor: AppColors.actionStrong,
                  trailing: place.hasChildren
                      ? const Icon(Icons.chevron_right)
                      : place.id == chosen
                      ? const Icon(Icons.check)
                      : null,
                  onTap: () =>
                      place.hasChildren ? _open(place) : _choose(place),
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}
