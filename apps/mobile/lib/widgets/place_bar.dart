import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../core/providers.dart';
import '../l10n/app_localizations.dart';
import 'listing.dart';

/// Shows the chosen place and opens the picker.
class PlaceBar extends ConsumerWidget {
  const PlaceBar({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final place = ref.watch(placeProvider);
    return OutlinedButton.icon(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(48, 48),
        alignment: AlignmentDirectional.centerStart,
        backgroundColor: Colors.white,
      ),
      onPressed: () => context.push('/locality'),
      icon: const Icon(Icons.place_outlined),
      label: Text(
        place == null
            ? l.choosePlace
            : '${context.local(place.name)} · ${l.changePlace}',
      ),
    );
  }
}
