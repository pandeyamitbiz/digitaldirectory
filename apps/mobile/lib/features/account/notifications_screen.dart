import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_models.dart';
import '../../core/account_providers.dart';
import '../../core/api.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';

class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  Future<Paged<Notice>> _load(WidgetRef ref, String? cursor) async {
    final api = ref.read(apiProvider);
    final page = await api.notices(cursor: cursor);
    if (cursor == null && page.items.any((n) => !n.isRead)) {
      try {
        await api.markNoticesRead();
        if (ref.context.mounted) ref.invalidate(unreadProvider);
      } on ApiException {
        // They stay marked as new, which does no harm.
      }
    }
    return page;
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.notifications)),
      body: PagedList<Notice>(
        load: (cursor) => _load(ref, cursor),
        onError: (error, retry) => ErrorMessage(error, onRetry: retry),
        empty: MessageView(
          icon: Icons.notifications_none,
          title: l.noNotificationsTitle,
          body: l.noNotificationsBody,
        ),
        itemBuilder: (notice, _) => Card(
          clipBehavior: Clip.antiAlias,
          child: ListTile(
            leading: IconTile(
              notice.isRead
                  ? Icons.notifications_none
                  : Icons.notifications_active_outlined,
              size: 40,
            ),
            title: Text(notice.title),
            subtitle: Text(context.date(notice.createdAt)),
            trailing: _opens(notice.link)
                ? const Icon(Icons.chevron_right)
                : null,
            onTap: _opens(notice.link)
                ? () => context.push(notice.link!)
                : null,
          ),
        ),
      ),
    );
  }

  /// Only the app's own screens.
  static bool _opens(String? link) =>
      link != null &&
      const [
        '/inbox/',
        '/account/businesses',
        '/account/verification',
      ].any(link.startsWith);
}
