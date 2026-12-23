import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';
import '../../core/account_models.dart';
import '../../core/account_providers.dart';
import '../../core/api.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';

/// Who can see which part of a profile. Everything starts with "Only me".
class VisibilityScreen extends ConsumerWidget {
  const VisibilityScreen(this.type, {super.key});

  final String type;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.whoSeesWhat)),
      body: AsyncView(
        ref.watch(profilesProvider),
        onRetry: () => ref.invalidate(profilesProvider),
        builder: (profiles) {
          final profile = profiles.where((p) => p.type == type).firstOrNull;
          if (profile == null) {
            return MessageView(
              icon: Icons.person_outline,
              title: l.noProfileTitle,
              body: l.noProfileBody,
              action: l.createProfile,
              onAction: () => context.pushReplacement('/account/profile/$type'),
            );
          }
          return AsyncView(
            ref.watch(accountProvider),
            onRetry: () => ref.invalidate(accountProvider),
            builder: (account) => _Settings(profile, account),
          );
        },
      ),
    );
  }
}

class _Settings extends ConsumerStatefulWidget {
  const _Settings(this.profile, this.account);

  final OwnProfile profile;
  final Account account;

  @override
  ConsumerState<_Settings> createState() => _SettingsState();
}

class _SettingsState extends ConsumerState<_Settings> {
  static const _purposes = [
    'HIRE_SERVICE',
    'PROFESSIONAL_ENQUIRY',
    'MENTORSHIP',
    'RECONNECT',
    'COMMUNITY',
  ];

  late var _findable = widget.profile.isDiscoverable;
  late final _audience = {
    for (final f in profileFields)
      f: widget.profile.audience[f] ?? Audience.onlyMe,
  };
  late var _takesRequests = widget.profile.acceptsRequests;
  late final _accepted = {...widget.profile.acceptedPurposes};
  late var _isAdult = widget.account.adultDeclared;

  bool get _opens =>
      _findable || _audience.values.any((a) => a != Audience.onlyMe);

  Future<void> _save() async {
    final l = L10n.of(context);
    final done = await tryAction(context, () async {
      final api = ref.read(apiProvider);
      try {
        if (_opens && !widget.account.adultDeclared) await api.declareAdult();
        final notice = await ref.read(privacyNoticeProvider.future);
        await api.saveAudience({
          'type': widget.profile.type,
          'isDiscoverable': _findable,
          'fields': [
            if (_findable)
              {'field': 'DISPLAY_NAME', 'visibility': Audience.everyone.code},
            for (final MapEntry(key: field, value: who) in _audience.entries)
              {'field': field, 'visibility': who.code},
          ],
          'acceptsRequests': _takesRequests,
          'acceptedPurposes': [..._accepted],
          'policyVersion': notice.version,
        });
      } on ApiException catch (e) {
        // The next try reads the notice that is in force now.
        if (e.code == 'NOTICE_CHANGED') ref.invalidate(privacyNoticeProvider);
        rethrow;
      }
    });
    if (!mounted) return;
    ref
      ..invalidate(profilesProvider)
      ..invalidate(accountProvider);
    if (!done) return;
    showNote(context, _findable ? l.savedFindable : l.savedHidden);
    context.pop();
  }

  String _audienceLabel(L10n l, Audience a) => switch (a) {
    Audience.onlyMe => l.audienceOnlyMe,
    Audience.contacts => l.audienceContacts,
    Audience.everyone => l.audienceEveryone,
  };

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    // Keeps the notice loaded while this screen is open.
    ref.watch(privacyNoticeProvider);
    return ListView(
      padding: pagePadding(context),
      children: [
        Card(
          clipBehavior: Clip.antiAlias,
          child: SwitchListTile(
            title: Text(l.letPeopleFindMe),
            subtitle: Text(l.letPeopleFindMeBody),
            value: _findable,
            onChanged: (on) => setState(() => _findable = on),
          ),
        ),
        SectionTitle(l.whoSeesEach),
        Text(l.whoSeesEachBody),
        const SizedBox(height: 12),
        RowsCard(
          children: [
            for (final field in profileFields)
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 6,
                ),
                child: Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 12,
                  children: [
                    // The button beside it reads the name out with its setting.
                    ExcludeSemantics(
                      child: Text(
                        fieldLabel(l, field),
                        style: Theme.of(context).textTheme.titleSmall,
                      ),
                    ),
                    Semantics(
                      label: fieldLabel(l, field),
                      child: DropdownButton<Audience>(
                        value: _audience[field],
                        underline: const SizedBox.shrink(),
                        style: Theme.of(context).textTheme.titleSmall!.copyWith(
                          color: _audience[field] == Audience.onlyMe
                              ? AppColors.muted
                              : AppColors.actionStrong,
                        ),
                        items: [
                          for (final a in Audience.values)
                            DropdownMenuItem(
                              value: a,
                              child: Text(_audienceLabel(l, a)),
                            ),
                        ],
                        onChanged: (a) => setState(() => _audience[field] = a!),
                      ),
                    ),
                  ],
                ),
              ),
          ],
        ),
        const SizedBox(height: 12),
        NoteBox(l.contactNeverShown, icon: Icons.lock_outline),
        SectionTitle(l.requestsTitle),
        Card(
          clipBehavior: Clip.antiAlias,
          child: SwitchListTile(
            title: Text(l.takeRequests),
            subtitle: Text(l.takeRequestsBody),
            value: _takesRequests,
            onChanged: (on) => setState(() => _takesRequests = on),
          ),
        ),
        if (_takesRequests) ...[
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 4,
            children: [
              for (final p in _purposes)
                FilterChip(
                  label: Text(purposeLabel(l, p)),
                  selected: _accepted.contains(p),
                  onSelected: (on) => setState(
                    () => on ? _accepted.add(p) : _accepted.remove(p),
                  ),
                ),
            ],
          ),
        ],
        const SizedBox(height: 16),
        if (_opens) ...[
          if (!widget.account.adultDeclared)
            AdultCheck(
              value: _isAdult,
              onChanged: (on) => setState(() => _isAdult = on),
            ),
          Text(l.consentLine),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: TextButton(
              onPressed: () => context.push('/privacy-notice'),
              child: Text(l.readNotice),
            ),
          ),
        ],
        const SizedBox(height: 8),
        BusyButton(
          _opens ? l.agreeAndSave : l.save,
          onPressed: _opens && !_isAdult ? null : _save,
        ),
      ],
    );
  }
}

/// Only adults may be found or write to others.
class AdultCheck extends StatelessWidget {
  const AdultCheck({super.key, required this.value, required this.onChanged});

  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) => CheckboxListTile(
    contentPadding: EdgeInsets.zero,
    controlAffinity: ListTileControlAffinity.leading,
    value: value,
    onChanged: (on) => onChanged(on!),
    title: Text(L10n.of(context).iAmAdult),
  );
}
