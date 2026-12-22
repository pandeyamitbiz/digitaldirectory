import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/config.dart';
import '../core/providers.dart';
import '../core/version.dart';
import '../l10n/app_localizations.dart';
import '../widgets/messages.dart';
import 'router.dart';
import 'theme.dart';

class DigitalDirectoryApp extends ConsumerWidget {
  const DigitalDirectoryApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.watch(emergencySyncProvider);
    return MaterialApp.router(
      onGenerateTitle: (context) => L10n.of(context).appTitle,
      theme: buildTheme(),
      locale: Locale(ref.watch(languageProvider)),
      localizationsDelegates: L10n.localizationsDelegates,
      supportedLocales: L10n.supportedLocales,
      routerConfig: ref.watch(routerProvider),
      builder: (context, child) => _Frame(child: child!),
    );
  }
}

/// Wraps every screen: a warning while sample data is loaded, and a stop
/// screen when this version is too old.
class _Frame extends ConsumerWidget {
  const _Frame({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final config = ref.watch(configProvider).value;
    if (config == null) return child;
    if (isOlder(AppConfig.version, config.minimumVersion)) {
      return Scaffold(
        body: MessageView(
          icon: Icons.system_update,
          title: l.updateTitle,
          body: l.updateBody,
        ),
      );
    }
    if (!config.sampleData) return child;
    return Column(
      children: [
        Material(
          color: AppColors.attention,
          child: SafeArea(
            bottom: false,
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
              child: Text(
                l.sampleBanner,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  color: AppColors.primary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
        ),
        Expanded(
          child: MediaQuery.removePadding(
            context: context,
            removeTop: true,
            child: child,
          ),
        ),
      ],
    );
  }
}
