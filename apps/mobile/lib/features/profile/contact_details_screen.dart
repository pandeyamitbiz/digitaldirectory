import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_models.dart';
import '../../core/account_providers.dart';
import '../../core/api.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';
import '../account/code_form.dart';

/// Numbers and addresses the person can share when they accept a request.
class ContactDetailsScreen extends ConsumerWidget {
  const ContactDetailsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.myContactDetails)),
      body: AsyncView(
        ref.watch(contactMethodsProvider),
        onRetry: () => ref.invalidate(contactMethodsProvider),
        builder: (methods) => ListView(
          padding: pagePadding(context),
          children: [
            NoteBox(l.contactDetailsPrivate, icon: Icons.lock_outline),
            const SizedBox(height: 16),
            if (methods.isNotEmpty) ...[
              RowsCard(
                children: [for (final m in methods) _row(context, ref, l, m)],
              ),
              const SizedBox(height: 16),
            ],
            OutlinedButton.icon(
              onPressed: () => addContactDetail(context, ref),
              icon: const Icon(Icons.add),
              label: Text(l.addContactDetail),
            ),
          ],
        ),
      ),
    );
  }

  Widget _row(BuildContext context, WidgetRef ref, L10n l, ContactMethod m) =>
      ListTile(
        leading: IconTile(kindIcon(m.kind), size: 40),
        title: Text(m.masked),
        subtitle: Text(
          [
            kindLabel(l, m.kind),
            ?m.label,
            if (m.isVerified) l.filterVerified,
          ].join(' · '),
        ),
        trailing: IconButton(
          tooltip: l.remove,
          icon: const Icon(Icons.delete_outline),
          onPressed: () async {
            final sure = await confirm(
              context,
              title: l.removeDetailTitle,
              body: l.removeDetailBody,
              action: l.remove,
            );
            if (!sure || !context.mounted) return;
            await tryAction(
              context,
              () => ref.read(apiProvider).removeContactMethod(m.id),
            );
            ref.invalidate(contactMethodsProvider);
          },
        ),
      );
}

/// Asks for one more number or address and saves it.
Future<void> addContactDetail(BuildContext context, WidgetRef ref) async {
  final added = await showDialog<bool>(
    context: context,
    builder: (_) => const _AddDialog(),
  );
  if ((added ?? false) && context.mounted) {
    ref.invalidate(contactMethodsProvider);
  }
}

class _AddDialog extends ConsumerStatefulWidget {
  const _AddDialog();

  @override
  ConsumerState<_AddDialog> createState() => _AddDialogState();
}

class _AddDialogState extends ConsumerState<_AddDialog> {
  final _value = TextEditingController();
  final _label = TextEditingController();
  var _kind = 'PHONE';
  String? _error;

  @override
  void dispose() {
    _value.dispose();
    _label.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final l = L10n.of(context);
    final typed = _value.text.trim();
    final value = _kind == 'EMAIL'
        ? (RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(typed) ? typed : null)
        : phoneNumber(typed);
    if (value == null) {
      setState(
        () => _error = _kind == 'EMAIL' ? l.emailInvalid : l.phoneInvalid,
      );
      return;
    }
    setState(() => _error = null);
    try {
      await ref
          .read(apiProvider)
          .addContactMethod(_kind, value, _label.text.trim());
      if (mounted) Navigator.pop(context, true);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(
        () => _error = e.code == 'PROFILE_REQUIRED'
            ? l.noProfileBody
            : problemText(context, e),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    return AlertDialog(
      title: Text(l.addContactDetail),
      scrollable: true,
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 12,
        children: [
          Wrap(
            spacing: 8,
            children: [
              for (final kind in const ['PHONE', 'WHATSAPP', 'EMAIL'])
                ChoiceChip(
                  label: Text(kindLabel(l, kind)),
                  selected: _kind == kind,
                  onSelected: (_) => setState(() => _kind = kind),
                ),
            ],
          ),
          TextField(
            controller: _value,
            keyboardType: _kind == 'EMAIL'
                ? TextInputType.emailAddress
                : TextInputType.phone,
            decoration: InputDecoration(
              labelText: kindLabel(l, _kind),
              errorText: _error,
              errorMaxLines: 4,
            ),
          ),
          TextField(
            controller: _label,
            maxLength: 60,
            decoration: InputDecoration(
              labelText: l.labelOptional,
              counterText: '',
            ),
          ),
          BusyButton(l.save, onPressed: _save),
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(l.cancel),
          ),
        ],
      ),
    );
  }
}
