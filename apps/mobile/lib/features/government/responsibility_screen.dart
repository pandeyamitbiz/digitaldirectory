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

/// One public duty: who does it, how to ask, and where to go next if nothing happens.
class ResponsibilityScreen extends ConsumerWidget {
  const ResponsibilityScreen(this.id, {super.key});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: Text(L10n.of(context).responsibleCardTitle)),
    body: AsyncView(
      ref.watch(responsibilityProvider(id)),
      onRetry: () => ref.invalidate(responsibilityProvider(id)),
      builder: (duty) => _Details(duty),
    ),
  );
}

class _Details extends StatelessWidget {
  const _Details(this.duty);

  final Responsibility duty;

  List<Channel> get _channels => [
    ...duty.channels,
    if (duty.complaintUrl case final url?)
      Channel.fromJson({'kind': 'COMPLAINT_PORTAL', 'value': url}),
  ];

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final department = context.local(duty.department.name);
    final page = ListView(
      padding: EdgeInsets.zero,
      children: [
        HeaderBlock(
          children: [
            Semantics(
              header: true,
              child: Text(
                context.local(duty.title),
                style: Theme.of(context).textTheme.headlineSmall!
                    .copyWith(color: Colors.white),
              ),
            ),
          ],
        ),
        Padding(
          padding: pagePadding(context, top: 0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SectionTitle(l.responsibleOffice),
              Card(
                clipBehavior: Clip.antiAlias,
                child: ListTile(
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 6,
                  ),
                  leading: const IconTile.public(Icons.account_balance),
                  title: Text(department),
                  subtitle: Text(context.local(duty.place.name)),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => context.push('/listing/${duty.department.id}'),
                ),
              ),
              if (duty.procedure case final procedure?) ...[
                SectionTitle(l.howToComplain),
                Text(context.local(procedure)),
              ],
              if (_channels.isNotEmpty) ...[
                SectionTitle(l.contact),
                ChannelRows(_channels, name: department),
              ],
              FreshnessCard(duty.freshness),
              if (duty.escalation.isNotEmpty) ...[
                SectionTitle(l.escalation),
                for (final (index, step) in duty.escalation.indexed)
                  _Step(
                    step,
                    number: index + 1,
                    isLast: index == duty.escalation.length - 1,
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
        CallBar(_channels, name: department),
      ],
    );
  }
}

/// One post in the order of escalation, joined to the next by a line.
class _Step extends StatelessWidget {
  const _Step(this.step, {required this.number, required this.isLast});

  final EscalationStep step;
  final int number;
  final bool isLast;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final theme = Theme.of(context).textTheme;
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 12,
        children: [
          Column(
            children: [
              CircleAvatar(
                radius: 18,
                backgroundColor: AppColors.trustStrong,
                child: Text(
                  '$number',
                  textScaler: MediaQuery.textScalerOf(context)
                      .clamp(maxScaleFactor: 1.3),
                  style: theme.titleSmall!.copyWith(color: Colors.white),
                ),
              ),
              if (!isLast)
                const Expanded(
                  child: VerticalDivider(
                    width: 2,
                    thickness: 2,
                    color: AppColors.trust,
                  ),
                ),
            ],
          ),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Card(
                clipBehavior: Clip.antiAlias,
                child: ListTile(
                  title: Text(context.local(step.designation.title)),
                  subtitle: Text(
                    step.afterDays == null
                        ? l.escalationStart
                        : l.escalationAfter(step.afterDays!),
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => context.push('/listing/${step.designation.id}'),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
