import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';
import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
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
    final theme = Theme.of(context).textTheme;
    final details = [
      for (final c in entity.categories) context.local(c.name),
      if (summary.place case final place?) context.local(place.name),
    ].join(' · ');
    final page = ListView(
      padding: EdgeInsets.zero,
      children: [
        HeaderBlock(
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 14,
              children: [
                EntityIcon(
                  summary,
                  category: entity.categories.firstOrNull,
                  size: 56,
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Semantics(
                        header: true,
                        child: Text(
                          name,
                          style: theme.headlineSmall!.copyWith(
                            color: Colors.white,
                          ),
                        ),
                      ),
                      if (details.isNotEmpty)
                        Text(
                          details,
                          style: const TextStyle(color: Colors.white),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ],
        ),
        Padding(
          padding: pagePadding(context),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              StatusChips(summary),
              if (summary.summary case final text?) ...[
                const SizedBox(height: 12),
                Text(text, style: theme.bodyLarge),
              ],
              if (self?.officer case final officer?) ...[
                const SizedBox(height: 12),
                IconLabel(Icons.person_outline, l.currentOfficer(officer)),
              ],
              if (entity.channels.isNotEmpty) ...[
                SectionTitle(l.contact),
                ChannelRows(entity.channels, name: name),
              ],
              FreshnessCard(summary.freshness),
              if (entity.procedure case final procedure?) ...[
                SectionTitle(l.howToComplain),
                Text(context.local(procedure), style: theme.bodyLarge),
              ],
              if (posts.isNotEmpty) ...[
                SectionTitle(l.posts),
                RowsCard(
                  children: [
                    for (final post in posts)
                      ListTile(
                        title: Text(context.local(post.title)),
                        subtitle: post.officer == null
                            ? null
                            : Text(l.currentOfficer(post.officer!)),
                        trailing: const Icon(Icons.chevron_right),
                        onTap: () => context.push('/listing/${post.id}'),
                      ),
                  ],
                ),
              ],
              if (entity.services.isNotEmpty) ...[
                SectionTitle(l.services),
                RowsCard(
                  children: [
                    for (final service in entity.services)
                      _TwoSides(
                        context.local(service.name),
                        _price(l, service) ?? '',
                      ),
                  ],
                ),
              ],
              if (entity.hours.isNotEmpty) ...[
                SectionTitle(l.hours),
                _HoursCard(entity.hours),
              ],
              if (entity.addresses.isNotEmpty) ...[
                SectionTitle(l.address),
                RowsCard(
                  children: [
                    for (final address in entity.addresses)
                      ListTile(
                        leading: const IconTile(Icons.place_outlined, size: 40),
                        title: Text(address),
                        subtitle: Text(l.openMap),
                        trailing: const Icon(Icons.open_in_new, size: 20),
                        onTap: () => openUri(
                          context,
                          Uri.https('www.google.com', '/maps/search/', {
                            'api': '1',
                            'query': [
                              name,
                              address,
                              ?summary.place?.name.en,
                            ].join(', '),
                          }),
                          shown: address,
                        ),
                      ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ],
    );
    return Column(
      children: [
        Expanded(child: page),
        CallBar(entity.channels, name: name),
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
}

/// A name and its value on one line, or on two when the text is large.
class _TwoSides extends StatelessWidget {
  const _TwoSides(this.name, this.value, {this.isStrong = false});

  final String name;
  final String value;
  final bool isStrong;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    final style = isStrong ? theme.titleSmall! : theme.bodyMedium!;
    return Container(
      color: isStrong ? AppColors.actionSoft : null,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      child: Wrap(
        alignment: WrapAlignment.spaceBetween,
        spacing: 16,
        children: [
          Text(name, style: style),
          if (value.isNotEmpty)
            Text(value, style: style.copyWith(fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}

/// The week from Monday with today marked, then special dates.
class _HoursCard extends StatelessWidget {
  const _HoursCard(this.hours);

  final List<Hours> hours;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final today = DateTime.now().weekday % 7;
    final week = [
      for (var i = 1; i <= 7; i++)
        ...hours.where((h) => h.specialDate == null && h.dayOfWeek == i % 7),
    ];
    return RowsCard(
      children: [
        for (final h in week)
          _TwoSides(
            [
              DateFormat.EEEE(context.language)
                  .dateSymbols
                  .STANDALONEWEEKDAYS[h.dayOfWeek!],
              if (h.dayOfWeek == today) l.today,
            ].join(' · '),
            _time(context, l, h),
            isStrong: h.dayOfWeek == today,
          ),
        for (final h in hours.where((h) => h.specialDate != null))
          _TwoSides(context.date(h.specialDate!), _time(context, l, h)),
      ],
    );
  }

  String _time(BuildContext context, L10n l, Hours hours) {
    if (hours.isClosed) return l.closed;
    final opens = hours.opens!, closes = hours.closes!;
    if (opens == 0 && closes == 1440) return l.allDay;
    // The app's font has no narrow space, which intl puts before AM and PM.
    String time(int minute) =>
        DateFormat.jm(context.language)
            .format(DateTime(2000, 1, 1, 0, minute % 1440))
            .replaceAll('\u202f', ' ');
    final end = closes > 1440 ? l.closesNextDay(time(closes)) : time(closes);
    return '${time(opens)} – $end';
  }
}
