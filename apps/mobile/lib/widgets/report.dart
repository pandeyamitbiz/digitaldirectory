import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../core/account_providers.dart';
import '../core/api.dart';
import '../core/providers.dart';
import '../core/session.dart';
import '../l10n/app_localizations.dart';
import 'layout.dart';
import 'people.dart';

const _reasons = [
  'FRAUD',
  'SPAM',
  'HARASSMENT',
  'IMPERSONATION',
  'WRONG_INFORMATION',
  'PRIVACY',
  'CHILD_SAFETY',
  'OTHER',
];

String _reasonLabel(L10n l, String reason) => switch (reason) {
  'FRAUD' => l.reasonFraud,
  'SPAM' => l.reasonSpam,
  'HARASSMENT' => l.reasonHarassment,
  'IMPERSONATION' => l.reasonImpersonation,
  'WRONG_INFORMATION' => l.reasonWrong,
  'PRIVACY' => l.reasonPrivacy,
  'CHILD_SAFETY' => l.reasonChild,
  _ => l.reasonOther,
};

/// Asks for a reason and sends a report. Answers true when the person was blocked too.
Future<bool> openReport(
  BuildContext context,
  ReportSubject subject, {
  bool offerBlock = true,
}) async =>
    await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (_) => _ReportSheet(subject, offerBlock: offerBlock),
    ) ??
    false;

/// Report and block, for a person or a listing. [onBlocked] runs after either blocks.
class SafetyMenu extends ConsumerWidget {
  const SafetyMenu({
    super.key,
    required this.subject,
    this.profileId,
    this.onBlocked,
    this.more = const [],
  });

  final ReportSubject subject;

  /// Whom blocking applies to. Null for a listing that is not a person.
  final String? profileId;
  final VoidCallback? onBlocked;
  final List<({String label, VoidCallback onTap})> more;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!ref.watch(hasAccountsProvider)) return const SizedBox.shrink();
    final l = L10n.of(context);
    Future<void> guarded(Future<void> Function() action) async {
      if (!ref.read(signedInProvider)) {
        await context.push('/sign-in');
        return;
      }
      await action();
    }

    return PopupMenuButton<VoidCallback>(
      tooltip: l.moreActions,
      onSelected: (action) => action(),
      itemBuilder: (_) => [
        for (final item in more)
          PopupMenuItem(value: item.onTap, child: Text(item.label)),
        PopupMenuItem(
          value: () => guarded(() async {
            final blocked = await openReport(
              context,
              subject,
              offerBlock: profileId != null,
            );
            if (blocked) onBlocked?.call();
          }),
          child: Text(l.report),
        ),
        if (profileId case final id?)
          PopupMenuItem(
            value: () => guarded(() async {
              final sure = await confirm(
                context,
                title: l.blockTitle,
                body: l.blockBody,
                action: l.block,
              );
              if (!sure || !context.mounted) return;
              final done = await tryAction(
                context,
                () => ref.read(apiProvider).block(id),
              );
              if (done && context.mounted) {
                showNote(context, l.blockedDone);
                onBlocked?.call();
              }
            }),
            child: Text(l.block),
          ),
      ],
    );
  }
}

class _ReportSheet extends ConsumerStatefulWidget {
  const _ReportSheet(this.subject, {required this.offerBlock});

  final ReportSubject subject;
  final bool offerBlock;

  @override
  ConsumerState<_ReportSheet> createState() => _ReportSheetState();
}

class _ReportSheetState extends ConsumerState<_ReportSheet> {
  final _details = TextEditingController();
  String? _reason;
  String? _error;
  late var _block = widget.offerBlock;

  @override
  void dispose() {
    _details.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    setState(() => _error = null);
    try {
      await ref
          .read(apiProvider)
          .report(
            widget.subject,
            reason: _reason!,
            details: _details.text.trim(),
            alsoBlock: _block,
          );
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = problemText(context, e));
      return;
    }
    if (!mounted) return;
    showNote(context, L10n.of(context).reportSent);
    Navigator.pop(context, _block);
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    return SingleChildScrollView(
      padding: pagePadding(
        context,
        top: 20,
      ).add(EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 12,
        children: [
          Text(l.reportTitle, style: Theme.of(context).textTheme.titleLarge),
          Text(l.reportBody),
          RadioGroup<String>(
            groupValue: _reason,
            onChanged: (reason) => setState(() => _reason = reason),
            child: RowsCard(
              children: [
                for (final reason in _reasons)
                  RadioListTile(
                    value: reason,
                    title: Text(_reasonLabel(l, reason)),
                  ),
              ],
            ),
          ),
          TextField(
            controller: _details,
            maxLength: 1000,
            minLines: 2,
            maxLines: 5,
            decoration: InputDecoration(labelText: l.reportDetails),
          ),
          if (widget.offerBlock)
            CheckboxListTile(
              contentPadding: EdgeInsets.zero,
              value: _block,
              onChanged: (on) => setState(() => _block = on!),
              title: Text(l.alsoBlock),
            ),
          if (_error != null) NoteBox.warning(_error!),
          BusyButton(l.sendReport, onPressed: _reason == null ? null : _send),
        ],
      ),
    );
  }
}
