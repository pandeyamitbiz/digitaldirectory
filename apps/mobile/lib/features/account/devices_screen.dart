import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_models.dart';
import '../../core/account_providers.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';

/// Where this account is signed in, and a way to end each one.
class DevicesScreen extends ConsumerWidget {
  const DevicesScreen({super.key});

  IconData _icon(Device d) =>
      d.platform == 'web' ? Icons.language : Icons.smartphone;

  String _name(L10n l, Device d) =>
      d.name ??
      switch (d.platform) {
        'web' => l.browser,
        'ios' => 'iPhone',
        _ => 'Android',
      };

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.devices)),
      body: AsyncView(
        ref.watch(devicesProvider),
        onRetry: () => ref.invalidate(devicesProvider),
        builder: (devices) => ListView(
          padding: pagePadding(context),
          children: [
            Text(l.devicesBody),
            const SizedBox(height: 16),
            RowsCard(
              children: [
                for (final d in devices)
                  if (d.isThis)
                    ListTile(
                      leading: Icon(_icon(d)),
                      title: Text(_name(l, d)),
                      subtitle: Text(l.thisDevice),
                    )
                  else
                    ActionTile(
                      leading: Icon(_icon(d)),
                      title: _name(l, d),
                      subtitle: l.lastUsed(context.date(d.lastUsedAt)),
                      action: l.signOut,
                      onAction: () async {
                        await tryAction(
                          context,
                          () => ref.read(apiProvider).signOutDevice(d.id),
                        );
                        ref.invalidate(devicesProvider);
                      },
                    ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
