import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../app/theme.dart';
import '../core/models.dart';
import '../l10n/app_localizations.dart';
import 'category_icons.dart';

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
            color: AppColors.attention,
            child: Text(
              warning,
              style: const TextStyle(color: AppColors.primary),
            ),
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
      runSpacing: 4,
      children: [
        for (final badge in entity.badges)
          IconLabel(
            Icons.verified_outlined,
            '${badge.scope}. ${l.verifiedOn(context.date(badge.verifiedAt))}',
            color: AppColors.trustStrong,
          ),
        if (entity.openNow case final open?)
          IconLabel(
            open ? Icons.schedule : Icons.do_not_disturb_on_outlined,
            open ? l.openNow : l.closedNow,
            color: open ? AppColors.trustStrong : AppColors.primary,
          ),
      ],
    );
  }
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
            child: Icon(icon, size: 18, color: color),
          ),
        ),
        TextSpan(text: text),
      ],
    ),
    style: TextStyle(color: color, fontWeight: FontWeight.w600),
  );
}

class ListingCard extends StatelessWidget {
  const ListingCard(this.entity, {super.key, required this.onTap});

  final EntitySummary entity;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final details = [
      if (entity.category case final c?) context.local(c.name),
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
              ExcludeSemantics(
                child: Icon(
                  entity.type == 'DEPARTMENT' || entity.type == 'DESIGNATION'
                      ? Icons.account_balance_outlined
                      : categoryIcon(entity.category?.icon),
                ),
              ),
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
                    if (details.isNotEmpty) Text(details),
                    StatusChips(entity),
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

/// One button for each way to reach an office or a business.
class ChannelButtons extends StatelessWidget {
  const ChannelButtons(this.channels, {super.key, required this.name});

  final List<Channel> channels;
  final String name;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: 8,
    children: [for (final c in channels) _button(context, c)],
  );

  Widget _button(BuildContext context, Channel channel) {
    final l = L10n.of(context);
    final (icon, action) = switch (channel.kind) {
      'PHONE' => (Icons.call, l.call),
      'WHATSAPP' => (Icons.chat_outlined, 'WhatsApp'),
      'EMAIL' => (Icons.mail_outline, l.sendEmail),
      _ => (Icons.open_in_new, l.openWebsite),
    };
    final text = [?channel.label, channel.value].join(': ');
    final child = Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Icon(icon),
          const SizedBox(width: 12),
          Expanded(child: Text('$action\n$text')),
        ],
      ),
    );
    void onPressed() => openChannel(context, channel);
    return Semantics(
      button: true,
      label: channel.kind == 'PHONE'
          ? l.callName(name, channel.value)
          : '$action, $text',
      excludeSemantics: true,
      onTap: onPressed,
      child: channel.kind == 'PHONE'
          ? FilledButton(onPressed: onPressed, child: child)
          : OutlinedButton(onPressed: onPressed, child: child),
    );
  }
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
Future<void> openChannel(BuildContext context, Channel channel) async {
  final messenger = ScaffoldMessenger.of(context);
  final message = L10n.of(context).couldNotOpen(channel.value);
  var opened = false;
  try {
    final uri = channelUri(channel);
    opened =
        uri != null &&
        await launchUrl(uri, mode: LaunchMode.externalApplication);
  } on Exception {
    opened = false;
  }
  if (!opened) messenger.showSnackBar(SnackBar(content: Text(message)));
}

class SectionTitle extends StatelessWidget {
  const SectionTitle(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 24, bottom: 8),
    child: Semantics(
      header: true,
      child: Text(text, style: Theme.of(context).textTheme.titleMedium),
    ),
  );
}
