import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../app/theme.dart';
import '../core/providers.dart';
import '../l10n/app_localizations.dart';
import 'listing.dart';

/// Shows the chosen place and opens the picker. Sits on a dark header.
class PlaceBar extends ConsumerWidget {
  const PlaceBar({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final place = ref.watch(placeProvider);
    final style = Theme.of(context).textTheme.titleSmall!
        .copyWith(color: Colors.white);
    return Semantics(
      button: true,
      child: Material(
        color: AppColors.primaryRaised,
        borderRadius: AppRadius.control,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => context.push('/locality'),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
            child: Row(
              spacing: 8,
              children: [
                const Icon(Icons.place, color: AppColors.attention, size: 20),
                Expanded(
                  child: Wrap(
                    alignment: WrapAlignment.spaceBetween,
                    spacing: 12,
                    children: [
                      Text(
                        place == null
                            ? l.choosePlace
                            : context.local(place.name),
                        style: style,
                      ),
                      if (place != null)
                        Text(
                          l.changePlace,
                          style: style.copyWith(
                            decoration: TextDecoration.underline,
                            decorationColor: Colors.white,
                          ),
                        ),
                    ],
                  ),
                ),
                if (place == null)
                  const Icon(Icons.chevron_right, color: Colors.white),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
