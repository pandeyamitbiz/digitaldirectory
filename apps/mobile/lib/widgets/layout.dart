import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../app/theme.dart';
import '../l10n/app_localizations.dart';

/// Side padding that keeps lines short on tablets and in a browser.
EdgeInsets pagePadding(
  BuildContext context, {
  double top = 16,
  double bottom = 24,
}) {
  final side = max(16.0, (MediaQuery.sizeOf(context).width - 720) / 2);
  return EdgeInsets.fromLTRB(side, top, side, bottom);
}

/// The dark area under the app bar that holds the search field and the place.
class HeaderBlock extends StatelessWidget {
  const HeaderBlock({super.key, required this.children, this.top = 4});

  final List<Widget> children;

  /// The bar above already leaves some room.
  final double top;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: const BoxDecoration(
      color: AppColors.primary,
      borderRadius: BorderRadius.vertical(bottom: Radius.circular(20)),
    ),
    child: Padding(
      padding: pagePadding(context, top: top, bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 12,
        children: children,
      ),
    ),
  );
}

/// A text field with a search icon and a button that empties it.
class SearchField extends StatelessWidget {
  const SearchField({
    super.key,
    required this.controller,
    required this.hint,
    required this.onSubmitted,
    this.focusNode,
    this.onCleared,
  });

  final TextEditingController controller;
  final String hint;
  final ValueChanged<String> onSubmitted;
  final FocusNode? focusNode;
  final VoidCallback? onCleared;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: controller,
    builder: (context, _) => TextField(
      controller: controller,
      focusNode: focusNode,
      textInputAction: TextInputAction.search,
      decoration: InputDecoration(
        hintText: hint,
        hintMaxLines: 2,
        maintainHintSize: false,
        prefixIcon: const Icon(Icons.search),
        suffixIcon: controller.text.isEmpty
            ? null
            : IconButton(
                tooltip: L10n.of(context).clearText,
                icon: const Icon(Icons.close),
                onPressed: () {
                  controller.clear();
                  onCleared?.call();
                },
              ),
      ),
      onSubmitted: onSubmitted,
    ),
  );
}

/// Pale coloured square with an icon. Decoration only, so screen readers skip it.
class IconTile extends StatelessWidget {
  const IconTile(
    this.icon, {
    super.key,
    this.color = AppColors.actionStrong,
    this.background = AppColors.actionSoft,
    this.size = 44,
  });

  /// Green marks public offices and duties. Blue marks businesses.
  const IconTile.public(this.icon, {super.key, this.size = 44})
    : color = AppColors.trustStrong,
      background = AppColors.trustSoft;

  final IconData icon;
  final Color color;
  final Color background;
  final double size;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: background,
        borderRadius: AppRadius.control,
      ),
      child: Icon(icon, color: color, size: size * 0.55),
    ),
  );
}

typedef TileItem = ({IconData icon, String label, VoidCallback onTap});

/// Equal tiles in rows. With large text or a narrow screen, one full-width row each.
class TileGrid extends StatelessWidget {
  const TileGrid(this.items, {super.key, this.isPublic = false});

  final List<TileItem> items;
  final bool isPublic;

  static const _gap = 8.0;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final wanted = MediaQuery.textScalerOf(context).scale(100);
      final columns = min(6, box.maxWidth ~/ wanted);
      if (columns < 2) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: _gap,
          children: [for (final item in items) _tile(context, item, true)],
        );
      }
      return Column(
        spacing: _gap,
        children: [
          for (var i = 0; i < items.length; i += columns)
            IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: _gap,
                children: [
                  for (var c = i; c < i + columns; c++)
                    Expanded(
                      child: c < items.length
                          ? _tile(context, items[c], false)
                          : const SizedBox(),
                    ),
                ],
              ),
            ),
        ],
      );
    },
  );

  Widget _tile(BuildContext context, TileItem item, bool wide) {
    final icon = isPublic ? IconTile.public(item.icon) : IconTile(item.icon);
    final style = Theme.of(context).textTheme.titleSmall!;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: Semantics(
        button: true,
        child: InkWell(
          onTap: item.onTap,
          child: Padding(
            padding: wide
                ? const EdgeInsets.all(12)
                : const EdgeInsets.fromLTRB(6, 12, 6, 10),
            child: wide
                ? Row(
                    spacing: 12,
                    children: [
                      icon,
                      Expanded(child: Text(item.label, style: style)),
                    ],
                  )
                : Column(
                    spacing: 6,
                    children: [
                      icon,
                      Text(
                        item.label,
                        textAlign: TextAlign.center,
                        style: style.copyWith(fontSize: 14, height: 1.25),
                      ),
                    ],
                  ),
          ),
        ),
      ),
    );
  }
}

/// Keeps the main action of a page within reach of the thumb.
class BottomBar extends StatelessWidget {
  const BottomBar({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: const BoxDecoration(
      color: Colors.white,
      border: Border(top: BorderSide(color: AppColors.outline)),
    ),
    child: SafeArea(
      top: false,
      child: Padding(
        padding: pagePadding(context, top: 12, bottom: 12),
        child: SizedBox(width: double.infinity, child: child),
      ),
    ),
  );
}

/// Rows in one card, with a line between them.
class RowsCard extends StatelessWidget {
  const RowsCard({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Card(
    clipBehavior: Clip.antiAlias,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (i, child) in children.indexed) ...[
          if (i > 0) const Divider(),
          child,
        ],
      ],
    ),
  );
}

/// A row with one text button. With large text the button moves below the words.
class ActionTile extends StatelessWidget {
  const ActionTile({
    super.key,
    required this.title,
    required this.action,
    required this.onAction,
    this.subtitle,
    this.leading,
  });

  final String title;
  final String? subtitle;
  final Widget? leading;
  final String action;
  final VoidCallback onAction;

  @override
  Widget build(BuildContext context) {
    final isLarge = MediaQuery.textScalerOf(context).scale(10) > 13;
    final button = TextButton(onPressed: onAction, child: Text(action));
    return ListTile(
      leading: leading,
      title: Text(title),
      subtitle: subtitle == null && !isLarge
          ? null
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (subtitle != null) Text(subtitle!),
                if (isLarge) button,
              ],
            ),
      trailing: isLarge ? null : button,
    );
  }
}

/// Grey shapes where content will appear. They stay still, which is easier on
/// slow phones and on people who are sensitive to motion.
class LoadingCards extends StatelessWidget {
  const LoadingCards({super.key, this.count = 3, this.height = 112});

  final int count;
  final double height;

  @override
  Widget build(BuildContext context) => Semantics(
    label: L10n.of(context).loading,
    child: Column(
      spacing: 8,
      children: [
        for (var i = 0; i < count; i++)
          Card(
            child: SizedBox(
              height: height,
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: 12,
                  children: [
                    _shape(44, 44),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        spacing: 10,
                        children: [
                          _shape(double.infinity, 16),
                          _shape(120, 12),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
    ),
  );

  static Widget _shape(double width, double height) => Container(
    width: width,
    height: height,
    decoration: const BoxDecoration(
      color: Color(0xFFE6EBEF),
      borderRadius: AppRadius.small,
    ),
  );
}

/// The app's mark: a directory page with its index tabs and a verified dot.
class AppMark extends StatelessWidget {
  const AppMark({super.key, this.size = 72});

  final double size;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: CustomPaint(size: Size.square(size), painter: const _MarkPainter()),
  );
}

class _MarkPainter extends CustomPainter {
  const _MarkPainter();

  /// Drawn on a 64 x 64 grid. tool/icons/mark.svg has the same shapes.
  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 64);
    void box(double x, double y, double w, double h, double r, Color color) =>
        canvas.drawRRect(
          RRect.fromRectAndRadius(
            Rect.fromLTWH(x, y, w, h),
            Radius.circular(r),
          ),
          Paint()..color = color,
        );
    box(46, 15, 10, 9, 3, AppColors.attention);
    box(46, 27, 10, 9, 3, AppColors.action);
    box(46, 39, 10, 9, 3, AppColors.trust);
    box(10, 8, 40, 48, 7, Colors.white);
    canvas.drawCircle(
      const Offset(30, 25),
      8,
      Paint()..color = AppColors.primary,
    );
    box(17, 38, 26, 5, 2.5, AppColors.primary);
    box(17, 46, 16, 4, 2, AppColors.muted);
  }

  @override
  bool shouldRepaint(_MarkPainter oldDelegate) => false;
}
