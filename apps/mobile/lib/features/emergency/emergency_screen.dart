import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';
import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/category_icons.dart';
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
        builder: (view) {
          final official = view.items.where((i) => i.isOfficial);
          final commercial = view.items.where((i) => !i.isOfficial);
          return RefreshIndicator(
            onRefresh: () => ref.refresh(emergencyProvider.future),
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (view.offline case final copy?)
                  _OfflineNotice(
                    savedAt: copy.generatedAt,
                    staleAfter: copy.staleAfter,
                  )
                else
                  const PlaceBar(),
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
          );
        },
      ),
    );
  }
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
        borderRadius: BorderRadius.circular(12),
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
            spacing: 8,
            children: [
              Row(
                children: [
                  ExcludeSemantics(
                    child: Icon(categoryIcon(item.category.icon)),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      name,
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                  ),
                  if (item.is24x7) Text(l.available24x7),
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
