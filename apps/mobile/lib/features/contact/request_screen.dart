import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_models.dart';
import '../../core/account_providers.dart';
import '../../core/api.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';
import '../../widgets/report.dart';
import '../profile/contact_details_screen.dart';
import 'inbox_screen.dart';

/// One request, with the choices of the person who received it or sent it.
class RequestScreen extends ConsumerWidget {
  const RequestScreen(this.id, {super.key});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final request = ref.watch(requestProvider(id));
    final profiles = ref.watch(profilesProvider);
    return Scaffold(
      appBar: AppBar(
        title: Text(
          request.value?.isEnquiry ?? false ? l.tabMessages : l.contactRequest,
        ),
        actions: [
          if ((request.value, profiles.value) case (final r?, final mine?)
              when mine.any((p) => p.id == r.target.id))
            SafetyMenu(
              subject: (kind: 'userRequestId', id: id),
              profileId: r.requester.id,
              onBlocked: () => context.pop(),
            ),
        ],
      ),
      body: AsyncView(
        profiles,
        onRetry: () => ref.invalidate(profilesProvider),
        builder: (mine) => AsyncView(
          request,
          onRetry: () => ref.invalidate(requestProvider(id)),
          builder: (r) =>
              _Request(r, isIncoming: mine.any((p) => p.id == r.target.id)),
        ),
      ),
    );
  }
}

class _Request extends ConsumerWidget {
  const _Request(this.request, {required this.isIncoming});

  final ContactRequest request;
  final bool isIncoming;

  bool get _mayEnd => request.isOpen || request.status == 'ACCEPTED';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final theme = Theme.of(context).textTheme;
    final person = isIncoming ? request.requester : request.target;
    return ListView(
      padding: pagePadding(context),
      children: [
        Row(
          spacing: 14,
          children: [
            Initial(person.name, size: 56),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 4,
                children: [
                  Text(nameOf(l, person), style: theme.titleLarge),
                  Text(
                    isIncoming
                        ? l.wantsToContactYou
                        : request.isEnquiry
                        ? l.youWrote
                        : l.youAsked,
                    style: theme.bodySmall,
                  ),
                  StatusPill(request.status),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 8,
              children: [
                Text(
                  purposeLabel(l, request.purpose),
                  style: theme.titleMedium,
                ),
                if (request.message case final message?)
                  Text(message, style: theme.bodyLarge),
                Text(
                  request.isOpen
                      ? l.answerBy(context.date(request.expiresAt))
                      : context.date(request.createdAt),
                  style: theme.bodySmall,
                ),
              ],
            ),
          ),
        ),
        if (isIncoming && person.isNew) ...[
          const SizedBox(height: 12),
          NoteBox.warning(l.newAccountWarning),
        ],
        if (request.isOpen && isIncoming) _Answer(request),
        if (request.conversationId case final chat?) ...[
          const SizedBox(height: 20),
          FilledButton.icon(
            onPressed: () async {
              await context.push('/inbox/messages/$chat');
              ref.invalidate(requestProvider(request.id));
            },
            icon: const Icon(Icons.forum_outlined),
            label: Text(l.openMessages),
          ),
        ],
        if (request.isEnquiry && _mayEnd) ...[
          const SizedBox(height: 16),
          _PhoneChoice(request),
        ],
        if (!isIncoming && (request.isEnquiry ? _mayEnd : request.isOpen)) ...[
          const SizedBox(height: 20),
          BusyButton(
            request.isEnquiry ? l.endMyEnquiry : l.withdrawRequest,
            isMain: false,
            onPressed: () async {
              await tryAction(
                context,
                () => ref.read(apiProvider).withdrawRequest(request.id),
              );
              ref.invalidate(requestProvider(request.id));
            },
          ),
        ],
        if (request.status == 'ACCEPTED' && !request.isEnquiry) ...[
          const SizedBox(height: 20),
          FilledButton(
            onPressed: () => context.push('/inbox?tab=2'),
            child: Text(l.openContacts),
          ),
        ],
      ],
    );
  }
}

/// Whether one business may see the customer's number.
class _PhoneChoice extends ConsumerWidget {
  const _PhoneChoice(this.request);

  final ContactRequest request;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final isShared = request.phoneShared;
    return RowsCard(
      children: [
        ActionTile(
          leading: const IconTile(Icons.call_outlined, size: 40),
          title: isShared ? l.phoneIsShared : l.phoneNotShared,
          action: isShared ? l.stopSharing : l.shareNumber,
          onAction: () async {
            await tryAction(context, () async {
              final api = ref.read(apiProvider);
              if (isShared) {
                await api.hidePhone(request.id);
              } else {
                final notice = await api.privacyNotice();
                await api.sharePhone(request.id, notice.version);
              }
            });
            ref.invalidate(requestProvider(request.id));
          },
        ),
      ],
    );
  }
}

/// What to share, for how long, and the two answers.
class _Answer extends ConsumerStatefulWidget {
  const _Answer(this.request);

  final ContactRequest request;

  @override
  ConsumerState<_Answer> createState() => _AnswerState();
}

class _AnswerState extends ConsumerState<_Answer> {
  final _shared = <String>{};
  var _messages = true;

  /// Days until sharing ends by itself. Null for no end.
  int? _days;

  Future<void> _accept() => _finish((api) async {
    final notice = await api.privacyNotice();
    await api.acceptRequest(
      widget.request.id,
      channelIds: [..._shared],
      allowMessages: _messages,
      policyVersion: notice.version,
      until: switch (_days) {
        final days? when _shared.isNotEmpty => DateTime.now().add(
          Duration(days: days),
        ),
        _ => null,
      },
    );
  });

  Future<void> _reject() async {
    final l = L10n.of(context);
    final sure = await confirm(
      context,
      title: l.rejectTitle,
      body: l.rejectBody,
      action: l.reject,
    );
    if (sure && mounted) {
      await _finish((api) => api.rejectRequest(widget.request.id));
    }
  }

  Future<void> _finish(Future<void> Function(Api) action) async {
    await tryAction(context, () => action(ref.read(apiProvider)));
    if (mounted) ref.invalidate(requestProvider(widget.request.id));
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionTitle(l.whatToShare),
        AsyncView(
          ref.watch(contactMethodsProvider),
          onRetry: () => ref.invalidate(contactMethodsProvider),
          loading: const LoadingCards(count: 1, height: 76),
          builder: (methods) => RowsCard(
            children: [
              CheckboxListTile(
                value: _messages,
                onChanged: (on) => setState(() => _messages = on!),
                title: Text(l.allowMessages),
                subtitle: Text(l.allowMessagesBody),
              ),
              for (final m in methods)
                CheckboxListTile(
                  value: _shared.contains(m.id),
                  onChanged: (on) => setState(
                    () => on! ? _shared.add(m.id) : _shared.remove(m.id),
                  ),
                  title: Text(m.masked),
                  subtitle: Text([kindLabel(l, m.kind), ?m.label].join(' · ')),
                ),
              ListTile(
                leading: const Icon(Icons.add),
                title: Text(l.addContactDetail),
                onTap: () => addContactDetail(context, ref),
              ),
            ],
          ),
        ),
        if (_shared.isNotEmpty) ...[
          const SizedBox(height: 16),
          Text(l.shareHowLong, style: Theme.of(context).textTheme.titleSmall),
          const SizedBox(height: 4),
          Wrap(
            spacing: 8,
            runSpacing: 4,
            children: [
              for (final days in const [null, 7, 30])
                ChoiceChip(
                  label: Text(days == null ? l.untilIStop : l.forDays(days)),
                  selected: _days == days,
                  onSelected: (_) => setState(() => _days = days),
                ),
            ],
          ),
        ],
        const SizedBox(height: 16),
        NoteBox(l.shareNote, icon: Icons.lock_outline),
        const SizedBox(height: 16),
        BusyButton(
          l.accept,
          onPressed: _shared.isEmpty && !_messages ? null : _accept,
        ),
        const SizedBox(height: 8),
        BusyButton(l.reject, isMain: false, onPressed: _reject),
      ],
    );
  }
}
