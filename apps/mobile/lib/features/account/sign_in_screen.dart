import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_providers.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/people.dart';
import 'code_form.dart';

class SignInScreen extends ConsumerWidget {
  const SignInScreen({super.key, this.then});

  /// Where the person was going. Without it, back to the screen before this one.
  final String? then;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.signIn)),
      body: ListView(
        padding: pagePadding(context),
        children: [
          Text(l.signInTitle, style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: 8),
          Text(l.signInBody, style: Theme.of(context).textTheme.bodyLarge),
          const SizedBox(height: 20),
          CodeForm(
            action: l.signIn,
            children: [
              NoteBox(l.signInPrivate, icon: Icons.visibility_off_outlined),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: TextButton(
                  onPressed: () => context.push('/privacy-notice'),
                  child: Text(l.readNotice),
                ),
              ),
            ],
            onCode: (challengeId, code) async {
              final tokens = await ref
                  .read(apiProvider)
                  .signIn(challengeId, code, platformName);
              if (!context.mounted) return;
              final router = GoRouter.of(context);
              final target = then;
              await ref.read(sessionProvider.notifier).set(tokens);
              if (target == null && router.canPop()) {
                router.pop();
              } else {
                router.pushReplacement(target ?? '/account');
              }
            },
          ),
        ],
      ),
    );
  }
}
