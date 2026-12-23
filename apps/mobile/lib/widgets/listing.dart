import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../app/theme.dart';
import '../core/models.dart';
import '../l10n/app_localizations.dart';
import 'category_icons.dart';
import 'layout.dart';
import 'people.dart' show Initial;

extension LocalText on BuildContext {
  String get language => Localizations.localeOf(this).languageCode;
  String local(LocalName name) => name.of(language);

  /// "22 Dec 2026" for an ISO date.
  String date(String iso) => dateOf(DateTime.parse(iso));
  String dateOf(DateTime date) => DateFormat('d MMM y', language).format(date);
}

/// When the facts were last checked, where they come from, and a warning when they are old.
class FreshnessLine extends StatelessWidget {
  const FreshnessLine(this.freshness, {super.key, this.showSource = true});

  final Freshness freshness;
  final bool showSource;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final warning = switch (freshness.state) {
      FreshnessState.fresh => null,
      FreshnessState.dueForReview => l.dueForReview,
      FreshnessState.expired => l.expiredInfo,
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (freshness.lastVerifiedAt case final date?)
          Text(
            l.checkedOn(context.date(date)),
            style: Theme.of(context).textTheme.bodySmall,
          ),
        if (showSource && freshness.sourceName != null)
          Text(
            l.source(freshness.sourceName!),
            style: Theme.of(context).textTheme.bodySmall,
          ),
        if (warning != null)
          Container(
            margin: const EdgeInsets.only(top: 4),
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: const BoxDecoration(
              color: AppColors.attention,
              borderRadius: AppRadius.small,
            ),
            child: Text(warning, style: Theme.of(context).textTheme.titleSmall),
          ),
      ],
    );
  }
}

class StatusChips extends StatelessWidget {
  const StatusChips(this.entity, {super.key});

  final EntitySummary entity;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    return Wrap(
      spacing: 12,
      runSpacing: 6,
      children: [
        if (entity.openNow case final open?)
          Pill(
            open ? l.openNow : l.closedNow,
            icon: open ? Icons.schedule : Icons.do_not_disturb_on_outlined,
            color: open ? AppColors.trustStrong : AppColors.primary,
            background: open ? AppColors.trustSoft : AppColors.outline,
          ),
        for (final badge in entity.badges)
          IconLabel(
            Icons.verified_outlined,
            '${badge.isPhone ? l.badgePhone : badge.scope}. ${l.verifiedOn(context.date(badge.verifiedAt))}',
            color: AppColors.trustStrong,
          ),
      ],
    );
  }
}

/// A short status in words on a pale background.
class Pill extends StatelessWidget {
  const Pill(
    this.text, {
    super.key,
    required this.icon,
    this.color = AppColors.trustStrong,
    this.background = AppColors.trustSoft,
  });

  final String text;
  final IconData icon;
  final Color color;
  final Color background;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
    decoration: BoxDecoration(color: background, borderRadius: AppRadius.small),
    child: IconLabel(icon, text, color: color),
  );
}

class IconLabel extends StatelessWidget {
  const IconLabel(
    this.icon,
    this.text, {
    super.key,
    this.color = AppColors.primary,
  });

  final IconData icon;
  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) => Text.rich(
    TextSpan(
      children: [
        WidgetSpan(
          alignment: PlaceholderAlignment.middle,
          child: Padding(
            padding: const EdgeInsets.only(right: 4),
            child: Icon(icon, size: 16, color: color),
          ),
        ),
        TextSpan(text: text),
      ],
    ),
    style: Theme.of(context).textTheme.titleSmall!.copyWith(color: color),
  );
}

/// Green for a public office, blue for a business, a letter for a person.
class EntityIcon extends StatelessWidget {
  const EntityIcon(this.entity, {super.key, this.category, this.size = 44});

  final EntitySummary entity;

  /// Used when the summary itself names no category.
  final Category? category;
  final double size;

  @override
  Widget build(BuildContext context) => entity.type == 'PROFILE'
      ? Initial(context.local(entity.name), size: size)
      : entity.type == 'DEPARTMENT' || entity.type == 'DESIGNATION'
      ? IconTile.public(Icons.account_balance, size: size)
      : IconTile(categoryIcon((entity.category ?? category)?.icon), size: size);
}

class ListingCard extends StatelessWidget {
  const ListingCard(this.entity, {super.key, required this.onTap});

  final EntitySummary entity;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final details = [
      if (entity.type == 'PROFILE')
        ?entity.summary
      else if (entity.category case final c?)
        context.local(c.name),
      if (entity.place case final p?) context.local(p.name),
    ].join(' · ');
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              EntityIcon(entity),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  spacing: 4,
                  children: [
                    Text(
                      context.local(entity.name),
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    if (details.isNotEmpty)
                      Text(
                        details,
                        style: Theme.of(context).textTheme.bodyMedium!
                            .copyWith(color: AppColors.muted),
                      ),
                    StatusChips(entity),
                    // Nobody checks what a person writes about themselves.
                    if (entity.type != 'PROFILE')
                      FreshnessLine(entity.freshness, showSource: false),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

(IconData, String) _channelAction(L10n l, String kind) => switch (kind) {
  'PHONE' => (Icons.call, l.call),
  'WHATSAPP' => (Icons.chat_outlined, 'WhatsApp'),
  'EMAIL' => (Icons.mail_outline, l.sendEmail),
  _ => (Icons.open_in_new, l.openWebsite),
};

/// One large button for each way to reach a helpline.
class ChannelButtons extends StatelessWidget {
  const ChannelButtons(this.channels, {super.key, required this.name});

  final List<Channel> channels;
  final String name;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: 8,
    children: [for (final c in channels) ChannelButton(c, name: name)],
  );
}

class ChannelButton extends StatelessWidget {
  const ChannelButton(this.channel, {super.key, required this.name});

  final Channel channel;
  final String name;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final (icon, action) = _channelAction(l, channel.kind);
    final isPhone = channel.kind == 'PHONE';
    final small = [action, ?channel.label].join(' · ');
    final child = Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Icon(icon, size: 26),
          const SizedBox(width: 12),
          Expanded(
            child: Text.rich(
              TextSpan(
                text: '$small\n',
                style: const TextStyle(fontSize: 14, height: 1.3),
                children: [
                  TextSpan(
                    text: channel.value,
                    style: TextStyle(
                      fontSize: isPhone ? 20 : 16,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
    void onPressed() => openChannel(context, channel);
    return Semantics(
      button: true,
      label: isPhone
          ? l.callName(name, channel.value)
          : '$small, ${channel.value}',
      excludeSemantics: true,
      onTap: onPressed,
      child: isPhone
          ? FilledButton(onPressed: onPressed, child: child)
          : OutlinedButton(onPressed: onPressed, child: child),
    );
  }
}

/// Every way to reach an office or a business, one per row, each with a copy button.
class ChannelRows extends StatelessWidget {
  const ChannelRows(this.channels, {super.key, required this.name});

  final List<Channel> channels;
  final String name;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    return RowsCard(children: [for (final c in channels) _row(context, l, c)]);
  }

  Widget _row(BuildContext context, L10n l, Channel channel) {
    final (icon, action) = _channelAction(l, channel.kind);
    final small = [action, ?channel.label].join(' · ');
    void open() => openChannel(context, channel);
    return Row(
      children: [
        Expanded(
          child: Semantics(
            button: true,
            label: channel.kind == 'PHONE'
                ? l.callName(name, channel.value)
                : '$small, ${channel.value}',
            excludeSemantics: true,
            onTap: open,
            child: InkWell(
              onTap: open,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 8, 12),
                child: Row(
                  spacing: 12,
                  children: [
                    IconTile(icon, size: 40),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            channel.value,
                            style: Theme.of(context).textTheme.titleMedium,
                          ),
                          Text(
                            small,
                            style: Theme.of(context).textTheme.bodySmall,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        IconButton(
          tooltip: l.copyValue(channel.value),
          icon: const Icon(Icons.copy, size: 20),
          onPressed: () async {
            final messenger = ScaffoldMessenger.of(context);
            await Clipboard.setData(ClipboardData(text: channel.value));
            messenger
              ..hideCurrentSnackBar()
              ..showSnackBar(SnackBar(content: Text(l.copied)));
          },
        ),
        const SizedBox(width: 4),
      ],
    );
  }
}

/// Keeps the first phone number within reach of the thumb while the page scrolls.
class CallBar extends StatelessWidget {
  const CallBar(this.channels, {super.key, required this.name});

  final List<Channel> channels;
  final String name;

  @override
  Widget build(BuildContext context) {
    final phone = channels.where((c) => c.kind == 'PHONE').firstOrNull;
    if (phone == null) return const SizedBox.shrink();
    return BottomBar(child: ChannelButton(phone, name: name));
  }
}

/// When and where the facts were checked, set next to the contact details.
class FreshnessCard extends StatelessWidget {
  const FreshnessCard(this.freshness, {super.key});

  final Freshness freshness;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(4, 10, 4, 0),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        const ExcludeSemantics(
          child: Icon(
            Icons.fact_check_outlined,
            size: 20,
            color: AppColors.muted,
          ),
        ),
        Expanded(child: FreshnessLine(freshness)),
      ],
    ),
  );
}

/// The address another app opens for this channel. Null when the value is not safe to open.
Uri? channelUri(Channel channel) {
  final digits = channel.value.replaceAll(RegExp(r'[^0-9+]'), '');
  switch (channel.kind) {
    case 'PHONE':
      return digits.isEmpty ? null : Uri(scheme: 'tel', path: digits);
    case 'WHATSAPP':
      return digits.isEmpty
          ? null
          : Uri.https('wa.me', '/${digits.replaceAll('+', '')}');
    case 'EMAIL':
      return Uri(scheme: 'mailto', path: channel.value);
    default:
      final uri = Uri.tryParse(channel.value);
      return uri != null && (uri.isScheme('https') || uri.isScheme('http'))
          ? uri
          : null;
  }
}

/// Opens the dialler, mail app or browser. A call starts only when the person presses dial there.
Future<void> openChannel(BuildContext context, Channel channel) =>
    openUri(context, channelUri(channel), shown: channel.value);

/// Opens [uri] in another app, or says that nothing here can open what was [shown].
Future<void> openUri(
  BuildContext context,
  Uri? uri, {
  required String shown,
}) async {
  final messenger = ScaffoldMessenger.of(context);
  final message = L10n.of(context).couldNotOpen(shown);
  var opened = false;
  try {
    opened =
        uri != null &&
        await launchUrl(uri, mode: LaunchMode.externalApplication);
  } on Exception {
    opened = false;
  }
  if (!opened) messenger.showSnackBar(SnackBar(content: Text(message)));
}

class SectionTitle extends StatelessWidget {
  const SectionTitle(this.text, {super.key, this.action, this.onAction});

  final String text;

  /// A link at the end of the line, such as "See all".
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.only(
      top: action == null ? 24 : 16,
      bottom: action == null ? 10 : 2,
    ),
    child: Row(
      children: [
        Expanded(
          child: Semantics(
            header: true,
            child: Text(text, style: Theme.of(context).textTheme.titleLarge),
          ),
        ),
        if (action != null)
          TextButton(onPressed: onAction, child: Text(action!)),
      ],
    ),
  );
}
