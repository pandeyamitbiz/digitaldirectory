import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_providers.dart';
import '../../core/api.dart';
import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/form_parts.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';
import 'common.dart';

/// Tells our team that this person runs a business that is already listed.
class ClaimScreen extends ConsumerWidget {
  const ClaimScreen(this.id, {super.key});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: Text(L10n.of(context).isThisYours)),
    body: AsyncView(
      ref.watch(entityProvider(id)),
      onRetry: () => ref.invalidate(entityProvider(id)),
      builder: _ClaimForm.new,
    ),
  );
}

class _ClaimForm extends ConsumerStatefulWidget {
  const _ClaimForm(this.business);

  final EntityDetail business;

  @override
  ConsumerState<_ClaimForm> createState() => _ClaimFormState();
}

class _ClaimFormState extends ConsumerState<_ClaimForm> {
  final _reference = TextEditingController();
  final _note = TextEditingController();
  String? _method;
  String? _error;

  @override
  void dispose() {
    _reference.dispose();
    _note.dispose();
    super.dispose();
  }

  bool get _isComplete => switch (_method) {
    null => false,
    'REGISTRATION' => _reference.text.trim().isNotEmpty,
    'OTHER' => _note.text.trim().isNotEmpty,
    _ => true,
  };

  Future<void> _send() async {
    final l = L10n.of(context);
    setState(() => _error = null);
    if (!await ensureAdult(context, ref)) return;
    try {
      await ref
          .read(apiProvider)
          .claimBusiness(
            widget.business.summary.id,
            method: _method!,
            reference: _method == 'REGISTRATION' ? _reference.text.trim() : '',
            note: _note.text.trim(),
          );
    } on ApiException catch (e) {
      if (!mounted) return;
      final text = problemText(
        context,
        e,
        say: {
          'ALREADY_PENDING': l.problemAlreadyChecking,
          'TOO_MANY': l.problemTooManyWaiting,
        },
      );
      setState(() => _error = text);
      return;
    }
    if (!mounted) return;
    ref.invalidate(claimsProvider);
    showNote(context, l.claimSent);
    context.pushReplacement('/account/businesses');
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final business = widget.business;
    final hasPhone = business.channels.any((c) => c.kind == 'PHONE');
    return ListView(
      padding: pagePadding(context),
      children: [
        Text(
          l.claimTitle(context.local(business.summary.name)),
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const SizedBox(height: 12),
        NoteBox(l.claimBody),
        SectionTitle(l.claimHow),
        ChoiceRows<String>(
          value: _method,
          onChanged: (m) => setState(() => _method = m),
          choices: [
            if (hasPhone)
              (
                value: 'PUBLIC_PHONE',
                title: l.claimByPhone,
                body: l.claimByPhoneBody,
              ),
            (
              value: 'REGISTRATION',
              title: l.claimByNumber,
              body: l.claimByNumberBody,
            ),
            (value: 'OTHER', title: l.claimOther, body: null),
          ],
        ),
        if (_method == 'REGISTRATION') ...[
          const SizedBox(height: 16),
          FormText(
            _reference,
            l.registrationNumber,
            max: 100,
            onChanged: () => setState(() {}),
          ),
        ],
        if (_method != null) ...[
          const SizedBox(height: 16),
          FormText(
            _note,
            l.claimNote,
            max: 1000,
            lines: 5,
            help: l.claimNoteHelp,
            onChanged: () => setState(() {}),
          ),
        ],
        const SizedBox(height: 20),
        if (_error != null) ...[
          NoteBox.warning(_error!),
          const SizedBox(height: 12),
        ],
        BusyButton(l.claimSend, onPressed: _isComplete ? _send : null),
      ],
    );
  }
}
