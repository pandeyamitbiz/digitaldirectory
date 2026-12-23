import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:qr/qr.dart';

import '../../core/account_providers.dart';
import '../../core/models.dart' show Channel;
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';
import 'common.dart';

/// How many people came and wrote in the last 30 days.
class StatsScreen extends ConsumerWidget {
  const StatsScreen(this.id, {super.key});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final stats = businessStatsProvider(id);
    Widget count(IconData icon, String title, int? value) => ListTile(
      leading: IconTile(icon, size: 40),
      title: Text(
        value?.toString() ?? l.fewerThanFive,
        style: Theme.of(context).textTheme.headlineSmall,
      ),
      subtitle: Text(title),
    );
    return Scaffold(
      appBar: AppBar(title: Text(l.statistics)),
      body: AsyncView(
        ref.watch(stats),
        onRetry: () => ref.invalidate(stats),
        builder: (s) => ListView(
          padding: pagePadding(context),
          children: [
            Text(
              l.statsPeriod(context.date(s.from), context.date(s.to)),
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 12),
            RowsCard(
              children: [
                count(Icons.visibility_outlined, l.statsViews, s.views),
                count(Icons.forum_outlined, l.statsEnquiries, s.enquiries),
              ],
            ),
            const SizedBox(height: 12),
            NoteBox(l.statsNote, icon: Icons.lock_outline),
          ],
        ),
      ),
    );
  }
}

/// A code for the shop window that opens the public page on the website.
class QrScreen extends ConsumerWidget {
  const QrScreen(this.id, {super.key});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final site = ref.watch(configProvider).value?.webUrl;
    return BusinessPage(
      id,
      title: l.qrCode,
      builder: (business) {
        if (site == null || !business.isPublic) {
          return MessageView(
            icon: Icons.qr_code_2,
            title: l.notAvailable,
            body: l.listingCheckingBody,
          );
        }
        final name = context.local(business.publicName);
        final address = '$site/${context.language}/listing/$id';
        return ListView(
          padding: pagePadding(context),
          children: [
            Text(
              name,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.headlineSmall,
            ),
            const SizedBox(height: 16),
            Center(
              child: Semantics(
                image: true,
                label: l.qrLabel(name),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 280),
                  child: AspectRatio(
                    aspectRatio: 1,
                    child: CustomPaint(painter: _QrPainter(address)),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 16),
            Text(l.qrBody, textAlign: TextAlign.center),
            const SizedBox(height: 16),
            ChannelRows([Channel(kind: 'WEBSITE', value: address)], name: name),
          ],
        );
      },
    );
  }
}

class _QrPainter extends CustomPainter {
  _QrPainter(this.text)
    : _image = QrImage(QrCode(payload: QrPayload.fromString(text)));

  final String text;
  final QrImage _image;

  /// Scanners need this many empty squares around the code.
  static const _margin = 4;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(Offset.zero & size, Paint()..color = Colors.white);
    final count = _image.moduleCount;
    final side = size.width / (count + 2 * _margin);
    final dark = Paint()
      ..color = Colors.black
      ..isAntiAlias = false;
    for (var row = 0; row < count; row++) {
      for (var column = 0; column < count; column++) {
        if (!_image.isDark(row, column)) continue;
        canvas.drawRect(
          Rect.fromLTWH(
            (column + _margin) * side,
            (row + _margin) * side,
            side,
            side,
          ),
          dark,
        );
      }
    }
  }

  @override
  bool shouldRepaint(_QrPainter old) => old.text != text;
}
