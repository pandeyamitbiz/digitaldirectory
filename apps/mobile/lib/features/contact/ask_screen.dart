import 'dart:math';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_models.dart';
import '../../core/account_providers.dart';
import '../../core/api.dart';
import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';
import '../profile/visibility_screen.dart';

bool _isBusiness(EntityDetail? entity) =>
    entity?.summary.type == 'ORGANIZATION';

/// Asks a person for permission to contact them, or writes to a business.
class AskScreen extends ConsumerWidget {
  const AskScreen(this.entityId, {super.key});

  final String entityId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final entity = entityProvider(entityId);
    return Scaffold(
      appBar: AppBar(
        title: Text(
          _isBusiness(ref.watch(entity).value)
              ? l.messageBusiness
              : l.askToContact,
        ),
      ),
      body: AsyncView(
        ref.watch(entity),
        onRetry: () => ref.invalidate(entity),
        builder: (person) => AsyncView(
          ref.watch(accountProvider),
          onRetry: () => ref.invalidate(accountProvider),
          builder: (account) => AsyncView(
            ref.watch(profilesProvider),
            onRetry: () => ref.invalidate(profilesProvider),
            builder: (profiles) =>
                _AskForm(person, account, profiles.firstOrNull),
          ),
        ),
      ),
    );
  }
}

class _AskForm extends ConsumerStatefulWidget {
  const _AskForm(this.person, this.account, this.me);

  final EntityDetail person;
  final Account account;
  final OwnProfile? me;

  @override
  ConsumerState<_AskForm> createState() => _AskFormState();
}

class _AskFormState extends ConsumerState<_AskForm> {
  /// One for each visit, so a second try after a lost answer sends nothing twice.
  final _key = _uuid();
  final _name = TextEditingController();
  final _message = TextEditingController();
  late var _isAdult = widget.account.adultDeclared;
  late String? _purpose = widget.person.acceptedPurposes.length == 1
      ? widget.person.acceptedPurposes.single
      : null;
  late final _isBusinessForm = _isBusiness(widget.person);
  var _sharePhone = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _name.addListener(() => setState(() {}));
    _message.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _name.dispose();
    _message.dispose();
    super.dispose();
  }

  static String _uuid() {
    final random = Random.secure();
    final bytes = List.generate(16, (_) => random.nextInt(256));
    bytes[6] = bytes[6] & 0x0f | 0x40;
    bytes[8] = bytes[8] & 0x3f | 0x80;
    final hex = [for (final b in bytes) b.toRadixString(16).padLeft(2, '0')];
    String part(int from, int to) => hex.sublist(from, to).join();
    return [
      part(0, 4),
      part(4, 6),
      part(6, 8),
      part(8, 10),
      part(10, 16),
    ].join('-');
  }

  Future<void> _send() async {
    final l = L10n.of(context);
    setState(() => _error = null);
    final api = ref.read(apiProvider);
    final ContactRequest sent;
    try {
      if (!widget.account.adultDeclared) await api.declareAdult();
      if (widget.me == null) {
        await api.saveProfile('PERSONAL', {'displayName': _name.text.trim()});
      }
      sent = await api.askToContact(
        widget.person.summary.id,
        purpose: _purpose!,
        message: _message.text.trim(),
        key: _key,
      );
      if (_sharePhone) {
        final notice = await api.privacyNotice();
        await api.sharePhone(sent.id, notice.version);
      }
    } on ApiException catch (e) {
      if (!mounted) return;
      final say = _isBusinessForm
          ? {
              'ALREADY_PENDING': l.problemOpenEnquiry,
              'NOT_ACCEPTING_REQUESTS': l.problemBusinessNotAccepting,
            }
          : const <String, String>{};
      setState(() => _error = problemText(context, e, say: say));
      return;
    }
    if (!mounted) return;
    ref
      ..invalidate(accountProvider)
      ..invalidate(profilesProvider)
      ..invalidate(entityProvider(widget.person.summary.id));
    showNote(context, _isBusinessForm ? l.messageSent : l.requestSent);
    if (_isBusinessForm) {
      context.pushReplacement('/inbox/requests/${sent.id}');
    } else {
      context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final person = widget.person;
    final name = context.local(person.summary.name);
    if (!person.canAsk) {
      return MessageView(
        icon: Icons.do_not_disturb_on_outlined,
        title: name,
        body: _isBusinessForm
            ? l.problemBusinessNotAccepting
            : l.problemNotAccepting,
      );
    }
    // Messages to businesses have their own limit, which the server keeps.
    final left = _isBusinessForm ? null : widget.account.requestsLeftToday;
    final hasName = widget.me != null || _name.text.trim().length >= 2;
    return ListView(
      padding: pagePadding(context),
      children: [
        Text(
          _isBusinessForm ? l.messageBusinessTitle(name) : l.askTitle(name),
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const SizedBox(height: 12),
        NoteBox(switch (widget.me?.displayName) {
          null when _isBusinessForm => l.messageBusinessNoName,
          null => l.askExplainedNoName,
          final me when _isBusinessForm => l.messageBusinessExplained(me),
          final me => l.askExplained(me),
        }, icon: Icons.lock_outline),
        SectionTitle(l.whyContact),
        RadioGroup<String>(
          groupValue: _purpose,
          onChanged: (p) => setState(() => _purpose = p),
          child: RowsCard(
            children: [
              for (final p in person.acceptedPurposes)
                RadioListTile(value: p, title: Text(purposeLabel(l, p))),
            ],
          ),
        ),
        const SizedBox(height: 20),
        TextField(
          controller: _message,
          maxLength: 300,
          minLines: 3,
          maxLines: 6,
          decoration: InputDecoration(
            labelText: _isBusinessForm ? l.messageNeeded : l.messageOptional,
            helperText: l.noContactInText,
            helperMaxLines: 3,
          ),
        ),
        if (widget.me == null) ...[
          const SizedBox(height: 16),
          TextField(
            controller: _name,
            maxLength: 80,
            decoration: InputDecoration(
              labelText: l.yourName,
              helperText: l.yourNameHelp,
              helperMaxLines: 3,
              counterText: '',
            ),
          ),
        ],
        if (_isBusinessForm)
          CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            controlAffinity: ListTileControlAffinity.leading,
            value: _sharePhone,
            onChanged: (on) => setState(() => _sharePhone = on!),
            title: Text(l.sharePhone(widget.account.phoneMasked)),
            subtitle: Text(l.sharePhoneBody),
          ),
        if (!widget.account.adultDeclared)
          AdultCheck(
            value: _isAdult,
            onChanged: (on) => setState(() => _isAdult = on),
          ),
        const SizedBox(height: 16),
        if (_error != null) ...[
          NoteBox.warning(_error!),
          const SizedBox(height: 12),
        ],
        BusyButton(
          _isBusinessForm ? l.send : l.sendRequest,
          onPressed:
              _purpose == null ||
                  !_isAdult ||
                  !hasName ||
                  left == 0 ||
                  (_isBusinessForm && _message.text.trim().isEmpty)
              ? null
              : _send,
        ),
        if (left != null) ...[
          const SizedBox(height: 8),
          Text(
            left == 0 ? l.problemQuota : l.requestsLeft(left),
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ],
      ],
    );
  }
}
