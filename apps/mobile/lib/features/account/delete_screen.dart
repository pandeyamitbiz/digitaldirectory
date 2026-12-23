import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/session.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/people.dart';
import 'code_form.dart';

/// Hides the account at once and erases it after seven days.
class DeleteScreen extends ConsumerWidget {
  const DeleteScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final style = Theme.of(context).textTheme.bodyLarge;
    return Scaffold(
      appBar: AppBar(title: Text(l.deleteAccount)),
      body: ListView(
        padding: pagePadding(context),
        children: [
          NoteBox.warning(l.deleteNow),
          const SizedBox(height: 16),
          Text(l.deleteLater, style: style),
          const SizedBox(height: 12),
          Text(l.deleteKept, style: style),
          SectionTitle(l.deleteConfirm),
          CodeForm(
            action: l.deleteAccount,
            toDelete: true,
            onCode: (challengeId, code) async {
              final day = await ref
                  .read(apiProvider)
                  .deleteAccount(challengeId, code);
              if (!context.mounted) return;
              final router = GoRouter.of(context);
              final session = ref.read(sessionProvider.notifier);
              await showDialog<void>(
                context: context,
                builder: (context) => AlertDialog(
                  title: Text(l.deleteDone),
                  content: Text(l.deleteDoneBody(context.date(day))),
                  actions: [
                    FilledButton(
                      onPressed: () => Navigator.pop(context),
                      child: Text(l.ok),
                    ),
                  ],
                ),
              );
              router.go('/home');
              await session.set(null);
            },
          ),
        ],
      ),
    );
  }
}
