import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';

/// One public duty: who does it, how to ask, and where to go next if nothing happens.
class ResponsibilityScreen extends ConsumerWidget {
  const ResponsibilityScreen(this.id, {super.key});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(),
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

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final department = context.local(duty.department.name);
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          context.local(duty.title),
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const SizedBox(height: 8),
        Card(
          clipBehavior: Clip.antiAlias,
          child: ListTile(
            leading: const Icon(Icons.account_balance_outlined),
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
        SectionTitle(l.contact),
        ChannelButtons([
          ...duty.channels,
          if (duty.complaintUrl case final url?)
            Channel.fromJson({'kind': 'COMPLAINT_PORTAL', 'value': url}),
        ], name: department),
        if (duty.escalation.isNotEmpty) ...[
          SectionTitle(l.escalation),
          for (final (index, step) in duty.escalation.indexed)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: CircleAvatar(child: Text('${index + 1}')),
              title: Text(context.local(step.designation.title)),
              subtitle: Text(
                step.afterDays == null
                    ? l.escalationStart
                    : l.escalationAfter(step.afterDays!),
              ),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => context.push('/listing/${step.designation.id}'),
            ),
        ],
        const SizedBox(height: 24),
        FreshnessLine(duty.freshness),
      ],
    );
  }
}
