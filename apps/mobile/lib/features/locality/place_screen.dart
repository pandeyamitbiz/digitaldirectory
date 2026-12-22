import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';

/// Walks from district to town, village or ward. Any level can be chosen.
class PlaceScreen extends ConsumerStatefulWidget {
  const PlaceScreen({super.key});

  @override
  ConsumerState<PlaceScreen> createState() => _PlaceScreenState();
}

class _PlaceScreenState extends ConsumerState<PlaceScreen> {
  final _trail = <Place>[];

  void _choose(Place place) {
    ref.read(placeProvider.notifier).choose(place);
    context.pop();
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final parent = _trail.lastOrNull;
    final places = placesProvider(parent?.id);
    return PopScope(
      canPop: _trail.isEmpty,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) setState(_trail.removeLast);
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
          builder: (items) => ListView(
            padding: const EdgeInsets.all(16),
            children: [
              if (parent != null)
                FilledButton(
                  onPressed: () => _choose(parent),
                  child: Text(l.useThisPlace(context.local(parent.name))),
                ),
              for (final place in items)
                ListTile(
                  title: Text(context.local(place.name)),
                  trailing: place.hasChildren
                      ? const Icon(Icons.chevron_right)
                      : null,
                  onTap: () => place.hasChildren
                      ? setState(() => _trail.add(place))
                      : _choose(place),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
