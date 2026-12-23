import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';

/// The privacy notice that is in force.
class NoticeScreen extends ConsumerWidget {
  const NoticeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.privacyNotice)),
      body: AsyncView(
        ref.watch(privacyNoticeProvider),
        onRetry: () => ref.invalidate(privacyNoticeProvider),
        builder: (notice) => ListView(
          padding: pagePadding(context),
          children: [
            Text(
              l.noticeVersion(notice.version, context.date(notice.effectiveAt)),
              style: Theme.of(context).textTheme.bodySmall,
            ),
            const SizedBox(height: 12),
            SelectableText(
              notice.body,
              style: Theme.of(context).textTheme.bodyLarge,
            ),
          ],
        ),
      ),
    );
  }
}
