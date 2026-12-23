import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';
import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/category_icons.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/place_bar.dart';

class EmergencyScreen extends ConsumerWidget {
  const EmergencyScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.emergencyCardTitle)),
      body: AsyncView(
        ref.watch(emergencyProvider),
        onRetry: () => ref.invalidate(emergencyProvider),
        offerEmergency: false,
        loading: SingleChildScrollView(
          padding: pagePadding(context),
          child: const LoadingCards(height: 150),
        ),
        builder: (view) {
          final official = view.items.where((i) => i.isOfficial);
          final commercial = view.items.where((i) => !i.isOfficial);
          return RefreshIndicator(
            onRefresh: () => ref.refresh(emergencyProvider.future),
            child: ListView(
              padding: EdgeInsets.zero,
              children: [
                HeaderBlock(
                  children: [
                    if (view.offline case final copy?)
                      _OfflineNotice(
                        savedAt: copy.generatedAt,
                        staleAfter: copy.staleAfter,
                      )
                    else ...[
                      const PlaceBar(),
                      if (_isSaved(ref)) const _SavedNote(),
                    ],
                  ],
                ),
                Padding(
                  padding: pagePadding(context, top: 0),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (view.items.isEmpty)
                        MessageView(
                          icon: Icons.info_outline,
                          title: l.noEmergencyTitle,
                          body: l.noEmergencyBody,
                        ),
                      if (official.isNotEmpty) SectionTitle(l.officialContacts),
                      for (final item in official) _EmergencyCard(item),
                      if (commercial.isNotEmpty) ...[
                        SectionTitle(l.commercialContacts),
                        Text(l.commercialNote),
                        const SizedBox(height: 8),
                      ],
                      for (final item in commercial) _EmergencyCard(item),
                    ],
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}

/// Whether this phone holds the official contacts of the chosen place.
bool _isSaved(WidgetRef ref) {
  ref.watch(emergencySyncProvider);
  final saved = ref.read(deviceStoreProvider).emergencyBundle;
  return saved != null && saved.placeId == ref.watch(placeProvider)?.id;
}

class _SavedNote extends StatelessWidget {
  const _SavedNote();

  @override
  Widget build(BuildContext context) => Row(
    spacing: 8,
    children: [
      const ExcludeSemantics(
        child: Icon(Icons.offline_pin_outlined, color: Colors.white, size: 20),
      ),
      Expanded(
        child: Text(
          L10n.of(context).savedOffline,
          style: const TextStyle(color: Colors.white),
        ),
      ),
    ],
  );
}

class _OfflineNotice extends StatelessWidget {
  const _OfflineNotice({required this.savedAt, required this.staleAfter});

  final DateTime savedAt;
  final DateTime staleAfter;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final stale = DateTime.now().isAfter(staleAfter);
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: stale ? AppColors.attention : Colors.white,
        border: Border.all(color: AppColors.outline),
        borderRadius: AppRadius.control,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          IconLabel(
            Icons.cloud_off,
            l.offlineCopy(context.dateOf(savedAt.toLocal())),
          ),
          if (stale) Text(l.offlineStale),
        ],
      ),
    );
  }
}

class _EmergencyCard extends StatelessWidget {
  const _EmergencyCard(this.item);

  final EmergencyItem item;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final name = context.local(item.name);
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 12,
            children: [
              Row(
                children: [
                  if (item.isOfficial)
                    IconTile(
                      categoryIcon(item.category.icon),
                      color: AppColors.primary,
                      background: AppColors.attentionSoft,
                    )
                  else
                    IconTile(categoryIcon(item.category.icon)),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: 4,
                      children: [
                        Text(
                          name,
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        if (item.is24x7)
                          Pill(l.available24x7, icon: Icons.schedule),
                      ],
                    ),
                  ),
                ],
              ),
              ChannelButtons(item.channels, name: name),
              FreshnessLine(item.freshness),
            ],
          ),
        ),
      ),
    );
  }
}
