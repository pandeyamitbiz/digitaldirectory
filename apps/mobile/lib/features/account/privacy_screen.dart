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

/// What the person agreed to, whom they blocked, and requests about their data.
class PrivacyScreen extends ConsumerWidget {
  const PrivacyScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.privacyCentre)),
      body: AsyncView(
        ref.watch(consentsProvider),
        onRetry: () => ref.invalidate(consentsProvider),
        builder: (consents) => ListView(
          padding: pagePadding(context, top: 0),
          children: [
            SectionTitle(l.consentsTitle),
            Text(l.consentsBody),
            const SizedBox(height: 12),
            _Consents(consents),
            SectionTitle(l.offersTitle),
            _Offers(consents),
            SectionTitle(l.blockedTitle),
            AsyncView(
              ref.watch(blockedProvider),
              onRetry: () => ref.invalidate(blockedProvider),
              loading: const LoadingCards(count: 1, height: 76),
              builder: (blocked) => _Blocked(blocked),
            ),
            SectionTitle(l.dataTitle),
            AsyncView(
              ref.watch(privacyRequestsProvider),
              onRetry: () => ref.invalidate(privacyRequestsProvider),
              loading: const LoadingCards(count: 1, height: 76),
              builder: (requests) => _DataRequests(requests),
            ),
            const SizedBox(height: 16),
            RowsCard(
              children: [
                ListTile(
                  leading: const Icon(Icons.description_outlined),
                  title: Text(l.privacyNotice),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => context.push('/privacy-notice'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _Consents extends ConsumerWidget {
  const _Consents(this.consents);

  final List<Consent> consents;

  String _label(L10n l, Consent c) => switch (c.purpose) {
    'DISCOVERABILITY' => l.consentFindable,
    'FIELD_VISIBILITY' => l.consentField(fieldLabel(l, c.field ?? '')),
    'CONTACT_SHARING' => l.consentSharing,
    'COMMERCIAL_CONTACT' => l.offersSwitch,
    _ => l.consentOther,
  };

  Future<void> _withdraw(
    BuildContext context,
    WidgetRef ref,
    Consent consent,
  ) async {
    final l = L10n.of(context);
    final sure = await confirm(
      context,
      title: l.withdrawTitle,
      body: _label(l, consent),
      action: l.withdraw,
    );
    if (!sure || !context.mounted) return;
    await tryAction(
      context,
      () => ref.read(apiProvider).withdrawConsent(consent.id),
    );
    ref
      ..invalidate(consentsProvider)
      ..invalidate(profilesProvider);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final active = consents.where((c) => c.isActive).toList();
    final ended = consents.where((c) => !c.isActive).toList();
    if (consents.isEmpty) return NoteBox(l.noConsents);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 8,
      children: [
        if (active.isNotEmpty)
          RowsCard(
            children: [
              for (final c in active)
                ActionTile(
                  title: _label(l, c),
                  subtitle: l.givenOn(context.date(c.grantedAt)),
                  action: l.withdraw,
                  onAction: () => _withdraw(context, ref, c),
                ),
            ],
          ),
        if (ended.isNotEmpty)
          Card(
            clipBehavior: Clip.antiAlias,
            child: ExpansionTile(
              title: Text(l.endedConsents(ended.length)),
              children: [
                for (final c in ended)
                  ListTile(
                    title: Text(_label(l, c)),
                    subtitle: Text(
                      l.endedOn(context.date(c.withdrawnAt ?? c.grantedAt)),
                    ),
                  ),
              ],
            ),
          ),
      ],
    );
  }
}

/// Sales offers are off until the person says otherwise.
class _Offers extends ConsumerWidget {
  const _Offers(this.consents);

  final List<Consent> consents;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final given = consents
        .where((c) => c.isActive && c.purpose == 'COMMERCIAL_CONTACT')
        .firstOrNull;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: SwitchListTile(
        title: Text(l.offersSwitch),
        subtitle: Text(l.offersBody),
        value: given != null,
        onChanged: (on) async {
          final api = ref.read(apiProvider);
          await tryAction(context, () async {
            if (on) {
              final notice = await api.privacyNotice();
              await api.giveConsent('COMMERCIAL_CONTACT', notice.version);
            } else {
              await api.withdrawConsent(given!.id);
            }
          });
          ref.invalidate(consentsProvider);
        },
      ),
    );
  }
}

class _Blocked extends ConsumerWidget {
  const _Blocked(this.people);

  final List<BlockedPerson> people;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    if (people.isEmpty) return Text(l.nobodyBlocked);
    return RowsCard(
      children: [
        for (final p in people)
          ActionTile(
            leading: Initial(p.name, size: 36),
            title: p.name,
            action: l.unblock,
            onAction: () async {
              await tryAction(
                context,
                () => ref.read(apiProvider).unblock(p.id),
              );
              ref.invalidate(blockedProvider);
            },
          ),
      ],
    );
  }
}

String _typeLabel(L10n l, String type) => switch (type) {
  'ACCESS' => l.dataAccess,
  'CORRECTION' => l.dataCorrection,
  'ERASURE' => l.dataErasure,
  'NOMINATION' => l.dataNomination,
  _ => l.dataGrievance,
};

class _DataRequests extends ConsumerWidget {
  const _DataRequests(this.requests);

  final List<PrivacyRequest> requests;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        Text(l.dataBody),
        if (requests.isNotEmpty)
          RowsCard(
            children: [
              for (final r in requests)
                ListTile(
                  title: Text(_typeLabel(l, r.type)),
                  subtitle: Text(
                    [
                      r.isOpen
                          ? l.answerBy(context.date(r.dueAt))
                          : l.dataAnswered,
                      ?r.resolution,
                    ].join('\n'),
                  ),
                ),
            ],
          ),
        OutlinedButton(
          onPressed: () async {
            final sent = await showDialog<bool>(
              context: context,
              builder: (_) => const _AskDialog(),
            );
            if (sent ?? false) ref.invalidate(privacyRequestsProvider);
          },
          child: Text(l.dataAsk),
        ),
      ],
    );
  }
}

class _AskDialog extends ConsumerStatefulWidget {
  const _AskDialog();

  @override
  ConsumerState<_AskDialog> createState() => _AskDialogState();
}

class _AskDialogState extends ConsumerState<_AskDialog> {
  final _details = TextEditingController();
  var _type = 'ACCESS';
  String? _error;

  @override
  void dispose() {
    _details.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    setState(() => _error = null);
    try {
      await ref.read(apiProvider).askPrivacy(_type, _details.text.trim());
      if (mounted) Navigator.pop(context, true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = problemText(context, e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    return AlertDialog(
      title: Text(l.dataAsk),
      scrollable: true,
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 12,
        children: [
          RadioGroup<String>(
            groupValue: _type,
            onChanged: (type) => setState(() => _type = type!),
            child: Column(
              children: [
                for (final type in const [
                  'ACCESS',
                  'CORRECTION',
                  'GRIEVANCE',
                  'NOMINATION',
                ])
                  RadioListTile(
                    contentPadding: EdgeInsets.zero,
                    value: type,
                    title: Text(_typeLabel(l, type)),
                  ),
              ],
            ),
          ),
          TextField(
            controller: _details,
            maxLength: 1000,
            minLines: 2,
            maxLines: 4,
            decoration: InputDecoration(labelText: l.dataDetails),
          ),
          if (_error != null) NoteBox.warning(_error!),
          BusyButton(l.send, onPressed: _send),
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(l.cancel),
          ),
        ],
      ),
    );
  }
}
