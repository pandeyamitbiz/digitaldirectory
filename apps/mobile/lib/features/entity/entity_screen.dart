import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';

/// Details of a business, a department, an official post or a helpline.
class EntityScreen extends ConsumerWidget {
  const EntityScreen(this.id, {super.key});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(),
    body: AsyncView(
      ref.watch(entityProvider(id)),
      onRetry: () => ref.invalidate(entityProvider(id)),
      builder: (entity) => _Details(entity),
    ),
  );
}

class _Details extends StatelessWidget {
  const _Details(this.entity);

  final EntityDetail entity;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final summary = entity.summary;
    final name = context.local(summary.name);
    // A post's own page repeats that post in designations, so list only the others.
    final posts = entity.designations.where((d) => d.id != summary.id);
    final self = entity.designations
        .where((d) => d.id == summary.id)
        .firstOrNull;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(name, style: Theme.of(context).textTheme.headlineSmall),
        if (entity.categories.isNotEmpty)
          Text(entity.categories.map((c) => context.local(c.name)).join(', ')),
        const SizedBox(height: 8),
        StatusChips(summary),
        if (summary.summary case final text?) ...[
          const SizedBox(height: 8),
          Text(text),
        ],
        if (self?.officer case final officer?) ...[
          const SizedBox(height: 8),
          Text(l.currentOfficer(officer)),
        ],
        if (entity.channels.isNotEmpty) ...[
          SectionTitle(l.contact),
          ChannelButtons(entity.channels, name: name),
        ],
        if (entity.procedure case final procedure?) ...[
          SectionTitle(l.howToComplain),
          Text(context.local(procedure)),
        ],
        if (posts.isNotEmpty) ...[
          SectionTitle(l.posts),
          for (final post in posts)
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(context.local(post.title)),
              subtitle: post.officer == null
                  ? null
                  : Text(l.currentOfficer(post.officer!)),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => context.push('/listing/${post.id}'),
            ),
        ],
        if (entity.services.isNotEmpty) ...[
          SectionTitle(l.services),
          for (final service in entity.services)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(context.local(service.name)),
                  if (_price(l, service) case final price?)
                    Text(price, style: Theme.of(context).textTheme.bodySmall),
                ],
              ),
            ),
        ],
        if (entity.hours.isNotEmpty) ...[
          SectionTitle(l.hours),
          for (final hours in entity.hours) Text(_hours(context, l, hours)),
        ],
        if (entity.addresses.isNotEmpty) ...[
          SectionTitle(l.address),
          for (final address in entity.addresses) Text(address),
        ],
        const SizedBox(height: 24),
        FreshnessLine(summary.freshness),
      ],
    );
  }

  String? _price(L10n l, ServiceItem service) {
    String rupees(int paise) => NumberFormat.currency(
      locale: 'en_IN',
      symbol: '₹',
      decimalDigits: paise % 100 == 0 ? 0 : 2,
    ).format(paise / 100);
    return switch ((service.minPaise, service.maxPaise)) {
      (final min?, final max?) => l.priceRange(rupees(min), rupees(max)),
      (final min?, null) => l.priceFrom(rupees(min)),
      _ => null,
    };
  }

  String _hours(BuildContext context, L10n l, Hours hours) {
    final day = hours.specialDate != null
        ? context.date(hours.specialDate!)
        : DateFormat.EEEE(context.language)
              .dateSymbols
              .STANDALONEWEEKDAYS[hours.dayOfWeek!];
    if (hours.isClosed) return '$day: ${l.closed}';
    final opens = hours.opens!, closes = hours.closes!;
    if (opens == 0 && closes == 1440) return '$day: ${l.allDay}';
    String time(int minute) =>
        DateFormat.jm(context.language)
            .format(DateTime(2000, 1, 1, 0, minute % 1440));
    final end = closes > 1440 ? l.closesNextDay(time(closes)) : time(closes);
    return '$day: ${time(opens)} – $end';
  }
}
