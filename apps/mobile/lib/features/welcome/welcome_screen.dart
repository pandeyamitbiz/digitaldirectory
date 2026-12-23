import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';

/// Shown once, before a language is saved. Every line is in both languages,
/// because we do not know yet which one the person reads.
class WelcomeScreen extends ConsumerWidget {
  const WelcomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final texts = [
      for (final code in ['hi', 'en']) lookupL10n(Locale(code)),
    ];
    final theme = Theme.of(context).textTheme;
    Widget both(String Function(L10n) line, TextStyle style) => Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [for (final l in texts) Text(line(l), style: style)],
    );
    return Scaffold(
      backgroundColor: AppColors.primary,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: pagePadding(context, top: 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: AppMark(size: 88),
                ),
                const SizedBox(height: 16),
                both(
                  (l) => l.appTitle,
                  theme.headlineMedium!.copyWith(color: Colors.white),
                ),
                const SizedBox(height: 8),
                both(
                  (l) => l.appTagline,
                  theme.bodyLarge!.copyWith(color: Colors.white),
                ),
                const SizedBox(height: 32),
                Semantics(
                  header: true,
                  child: Text(
                    texts.map((l) => l.chooseLanguage).join(' · '),
                    style: theme.titleMedium!.copyWith(color: Colors.white),
                  ),
                ),
                const SizedBox(height: 12),
                for (final (code, name) in const [
                  ('hi', 'हिन्दी'),
                  ('en', 'English'),
                ])
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Card(
                      clipBehavior: Clip.antiAlias,
                      child: Semantics(
                        button: true,
                        child: InkWell(
                          onTap: () {
                            ref.read(languageProvider.notifier).change(code);
                            context.go('/home');
                          },
                          child: Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 20,
                              vertical: 16,
                            ),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Text(name, style: theme.headlineSmall),
                                ),
                                const Icon(
                                  Icons.arrow_forward,
                                  color: AppColors.actionStrong,
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                const SizedBox(height: 4),
                both(
                  (l) => l.languageLater,
                  theme.bodyMedium!.copyWith(color: Colors.white),
                ),
                const SizedBox(height: 24),
                // Nobody should have to answer a question before they can call for help.
                OutlinedButton.icon(
                  onPressed: () => context.go('/emergency'),
                  icon: const Icon(Icons.emergency),
                  label: Text(
                    texts.map((l) => l.emergencyCardTitle).join(' · '),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
