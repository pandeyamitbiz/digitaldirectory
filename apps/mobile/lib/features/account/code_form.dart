import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/people.dart';

/// +91 and ten digits for what was typed, or null when it cannot be a mobile number.
/// A number that starts with + is taken as it is.
String? phoneNumber(String typed) {
  final latin = String.fromCharCodes([
    for (final rune in typed.runes)
      // Hindi keyboards type ० to ९.
      rune >= 0x966 && rune <= 0x96F ? rune - 0x966 + 0x30 : rune,
  ]);
  final text = latin.replaceAll(RegExp(r'[\s().-]'), '');
  if (RegExp(r'^\+[1-9]\d{7,14}$').hasMatch(text)) return text;
  final local = text.replaceFirst(RegExp(r'^0'), '');
  return RegExp(r'^[6-9]\d{9}$').hasMatch(local) ? '+91$local' : null;
}

/// Asks for a number, sends a code and hands both answers to [onCode].
class CodeForm extends ConsumerStatefulWidget {
  const CodeForm({
    super.key,
    required this.onCode,
    required this.action,
    this.toDelete = false,
    this.children = const [],
  });

  final Future<void> Function(String challengeId, String code) onCode;

  /// The word on the last button.
  final String action;
  final bool toDelete;

  /// Shown under the number, before a code is asked for.
  final List<Widget> children;

  @override
  ConsumerState<CodeForm> createState() => _CodeFormState();
}

class _CodeFormState extends ConsumerState<CodeForm> {
  final _phone = TextEditingController();
  final _code = TextEditingController();
  String? _challengeId;
  String? _error;

  @override
  void dispose() {
    _phone.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _try(Future<void> Function() action) async {
    setState(() => _error = null);
    try {
      await action();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = problemText(context, e));
    }
  }

  Future<void> _ask() async {
    final phone = phoneNumber(_phone.text);
    if (phone == null) {
      setState(() => _error = L10n.of(context).phoneInvalid);
      return;
    }
    await _try(() async {
      final id = await ref
          .read(apiProvider)
          .requestCode(phone, toDelete: widget.toDelete);
      if (!mounted) return;
      _code.clear();
      setState(() => _challengeId = id);
    });
  }

  Future<void> _check() =>
      _try(() => widget.onCode(_challengeId!, _code.text.trim()));

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final waiting = _challengeId != null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 16,
      children: [
        if (!waiting) ...[
          TextField(
            controller: _phone,
            keyboardType: TextInputType.phone,
            autofillHints: const [AutofillHints.telephoneNumberNational],
            decoration: InputDecoration(
              labelText: l.phoneLabel,
              errorText: _error,
              errorMaxLines: 4,
            ),
            onSubmitted: (_) => _ask(),
          ),
          ...widget.children,
          BusyButton(l.sendCode, onPressed: _ask),
        ] else ...[
          Text(l.codeSent(_phone.text.trim())),
          TextField(
            key: const ValueKey('code'),
            controller: _code,
            autofocus: true,
            maxLength: 6,
            keyboardType: TextInputType.number,
            autofillHints: const [AutofillHints.oneTimeCode],
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            style: Theme.of(context).textTheme.headlineSmall,
            decoration: InputDecoration(
              labelText: l.codeLabel,
              errorText: _error,
              errorMaxLines: 4,
            ),
            onChanged: (_) => setState(() {}),
          ),
          NoteBox(l.codeSecret, icon: Icons.lock_outline),
          BusyButton(
            widget.action,
            onPressed: _code.text.length == 6 ? _check : null,
          ),
          Wrap(
            alignment: WrapAlignment.center,
            children: [
              TextButton(
                onPressed: () => setState(() {
                  _challengeId = null;
                  _error = null;
                }),
                child: Text(l.changeNumber),
              ),
              TextButton(onPressed: _ask, child: Text(l.sendAgain)),
            ],
          ),
        ],
      ],
    );
  }
}
