import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';
import '../../core/account_models.dart';
import '../../core/models.dart' show Channel;
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';
import '../../widgets/report.dart';

/// Requests both ways, contacts and messages.
class InboxScreen extends ConsumerWidget {
  const InboxScreen({super.key, this.tab = 0});

  final int tab;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    Widget failed(Object error, VoidCallback retry) =>
        ErrorMessage(error, onRetry: retry);
    Widget requests({required bool incoming}) => PagedList<ContactRequest>(
      load: (cursor) =>
          ref.read(apiProvider).requests(incoming: incoming, cursor: cursor),
      onError: failed,
      empty: MessageView(
        icon: incoming ? Icons.move_to_inbox_outlined : Icons.outbox_outlined,
        title: incoming ? l.noIncomingTitle : l.noOutgoingTitle,
        body: incoming ? l.noIncomingBody : l.noOutgoingBody,
      ),
      itemBuilder: (request, reload) => _RequestCard(
        request,
        person: incoming ? request.requester : request.target,
        onClosed: reload,
      ),
    );
    return DefaultTabController(
      length: 4,
      initialIndex: tab.clamp(0, 3),
      child: Scaffold(
        appBar: AppBar(
          title: Text(l.inbox),
          bottom: TabBar(
            isScrollable: true,
            tabAlignment: TabAlignment.start,
            labelColor: Colors.white,
            unselectedLabelColor: AppColors.outline,
            indicatorColor: AppColors.attention,
            labelStyle: Theme.of(context).textTheme.titleSmall,
            tabs: [
              Tab(text: l.tabIncoming),
              Tab(text: l.tabOutgoing),
              Tab(text: l.tabContacts),
              Tab(text: l.tabMessages),
            ],
          ),
        ),
        body: TabBarView(
          children: [
            requests(incoming: true),
            requests(incoming: false),
            PagedList<Connection>(
              load: (cursor) => ref.read(apiProvider).contacts(cursor: cursor),
              onError: failed,
              empty: MessageView(
                icon: Icons.contacts_outlined,
                title: l.noContactsTitle,
                body: l.noContactsBody,
              ),
              itemBuilder: (contact, reload) => _ContactCard(contact, reload),
            ),
            PagedList<Conversation>(
              load: (cursor) =>
                  ref.read(apiProvider).conversations(cursor: cursor),
              onError: failed,
              empty: MessageView(
                icon: Icons.forum_outlined,
                title: l.noMessagesTitle,
                body: l.noMessagesBody,
              ),
              itemBuilder: (chat, reload) => _ChatCard(chat, reload),
            ),
          ],
        ),
      ),
    );
  }
}

class _RequestCard extends StatelessWidget {
  const _RequestCard(
    this.request, {
    required this.person,
    required this.onClosed,
  });

  final ContactRequest request;
  final PersonRef person;
  final VoidCallback onClosed;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    return Card(
      clipBehavior: Clip.antiAlias,
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        leading: Initial(person.name),
        title: Text(nameOf(l, person)),
        subtitle: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 4,
          children: [
            Text(
              '${purposeLabel(l, request.purpose)} · '
              '${context.date(request.createdAt)}',
            ),
            StatusPill(request.status),
          ],
        ),
        trailing: const Icon(Icons.chevron_right),
        onTap: () async {
          await context.push('/inbox/requests/${request.id}');
          onClosed();
        },
      ),
    );
  }
}

/// The state of a request in words.
class StatusPill extends StatelessWidget {
  const StatusPill(this.status, {super.key});

  final String status;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final (text, icon) = switch (status) {
      'PENDING' => (l.statusPending, Icons.hourglass_empty),
      'ACCEPTED' => (l.statusAccepted, Icons.check),
      'REJECTED' => (l.statusRejected, Icons.close),
      'WITHDRAWN' => (l.statusWithdrawn, Icons.undo),
      _ => (l.statusExpired, Icons.schedule),
    };
    final (color, background) = switch (status) {
      'PENDING' => (AppColors.primary, AppColors.attentionSoft),
      'ACCEPTED' => (AppColors.trustStrong, AppColors.trustSoft),
      _ => (AppColors.primary, AppColors.outline),
    };
    return Pill(text, icon: icon, color: color, background: background);
  }
}

class _ContactCard extends ConsumerWidget {
  const _ContactCard(this.contact, this.reload);

  final Connection contact;
  final Future<void> Function() reload;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final person = contact.person;
    final name = nameOf(l, person);
    final chat = contact.conversationId;
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 8, 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 8,
          children: [
            Row(
              spacing: 12,
              children: [
                Initial(person.name),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        name,
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      Text(
                        l.contactSince(context.date(contact.since)),
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ],
                  ),
                ),
                if (person.id case final id?)
                  SafetyMenu(
                    subject: (kind: 'entityId', id: id),
                    profileId: id,
                    onBlocked: reload,
                    more: [
                      (
                        label: l.openProfile,
                        onTap: () => context.push('/listing/$id'),
                      ),
                      (
                        label: l.removeContact,
                        onTap: () => _remove(context, ref),
                      ),
                    ],
                  ),
              ],
            ),
            for (final c in contact.received) SharedRow(c, name: name),
            if (contact.received.isEmpty)
              Text(
                l.nothingShared,
                style: Theme.of(context).textTheme.bodySmall,
              ),
            if (contact.given.isNotEmpty) ...[
              const Divider(),
              Text(l.youShare, style: Theme.of(context).textTheme.titleSmall),
              for (final c in contact.given)
                Row(
                  spacing: 8,
                  children: [
                    Icon(kindIcon(c.kind), size: 20),
                    Expanded(
                      child: Text(
                        [
                          c.masked,
                          if (c.expiresAt case final day?)
                            l.untilDate(context.date(day)),
                        ].join(' · '),
                      ),
                    ),
                    TextButton(
                      onPressed: () async {
                        await tryAction(
                          context,
                          () => ref.read(apiProvider).stopSharing(c.id),
                        );
                        await reload();
                      },
                      child: Text(l.stopSharing),
                    ),
                  ],
                ),
            ],
            if (chat != null)
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: OutlinedButton.icon(
                  onPressed: () => context.push('/inbox/messages/$chat'),
                  icon: const Icon(Icons.forum_outlined),
                  label: Text(l.openMessages),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Future<void> _remove(BuildContext context, WidgetRef ref) async {
    final l = L10n.of(context);
    final sure = await confirm(
      context,
      title: l.removeContactTitle,
      body: l.removeContactBody,
      action: l.remove,
    );
    if (!sure || !context.mounted) return;
    await tryAction(
      context,
      () => ref.read(apiProvider).removeContact(contact.id),
    );
    await reload();
  }
}

/// A shared number or address. It stays covered until the person asks to see it.
class SharedRow extends ConsumerStatefulWidget {
  const SharedRow(this.channel, {super.key, required this.name});

  final SharedChannel channel;
  final String name;

  @override
  ConsumerState<SharedRow> createState() => _SharedRowState();
}

class _SharedRowState extends ConsumerState<SharedRow> {
  String? _value;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final c = widget.channel;
    if (_value case final value?) {
      return ChannelRows([
        Channel(kind: c.kind, label: c.label, value: value),
      ], name: widget.name);
    }
    return Row(
      spacing: 8,
      children: [
        Icon(kindIcon(c.kind), size: 20, color: AppColors.actionStrong),
        Expanded(
          child: Text(
            [
              c.masked,
              ?c.label,
              if (c.expiresAt case final day?) l.untilDate(context.date(day)),
            ].join(' · '),
            style: Theme.of(context).textTheme.titleSmall,
          ),
        ),
        BusyButton(
          l.show,
          isMain: false,
          onPressed: () => tryAction(context, () async {
            final value = await ref.read(apiProvider).reveal(c.id);
            if (mounted) setState(() => _value = value);
          }),
        ),
      ],
    );
  }
}

class _ChatCard extends StatelessWidget {
  const _ChatCard(this.chat, this.reload);

  final Conversation chat;
  final VoidCallback reload;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    return Card(
      clipBehavior: Clip.antiAlias,
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
        leading: Initial(chat.person.name),
        title: Text(nameOf(l, chat.person)),
        subtitle: Text(
          chat.isClosed
              ? l.conversationClosed
              : [
                  purposeLabel(l, chat.purpose),
                  if (chat.lastMessageAt case final at?) context.date(at),
                ].join(' · '),
        ),
        trailing: chat.unread == 0
            ? const Icon(Icons.chevron_right)
            : Badge.count(count: chat.unread),
        onTap: () async {
          await context.push('/inbox/messages/${chat.id}');
          reload();
        },
      ),
    );
  }
}
