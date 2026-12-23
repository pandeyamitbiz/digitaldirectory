import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';
import '../../core/account_providers.dart';
import '../../core/business_models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/form_parts.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';
import 'common.dart';

/// Badges this person asked for, and a form to ask for one more.
class VerificationScreen extends ConsumerWidget {
  const VerificationScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.badges)),
      body: AsyncView(
        ref.watch(verificationsProvider),
        onRetry: () => ref.invalidate(verificationsProvider),
        builder: (badges) => ListView(
          padding: pagePadding(context),
          children: [
            if (badges.isEmpty)
              NoteBox(l.badgeEmpty)
            else
              RowsCard(children: [for (final b in badges) _BadgeRow(b)]),
            SectionTitle(l.badgeAsk),
            AsyncView(
              ref.watch(_subjectsProvider),
              onRetry: () => ref.invalidate(_subjectsProvider),
              loading: const LoadingCards(count: 1),
              builder: (subjects) => subjects.isEmpty
                  ? NoteBox(l.badgeNeedsSubject)
                  // A sent request empties the form.
                  : _Form(subjects, key: ValueKey(badges.length)),
            ),
          ],
        ),
      ),
    );
  }
}

typedef _Subject = ({String id, String name, bool isBusiness});

/// Own profiles, and businesses that this person owns.
final _subjectsProvider = FutureProvider.autoDispose<List<_Subject>>((
  ref,
) async {
  final profiles = await ref.watch(profilesProvider.future);
  final businesses = await ref.watch(businessesProvider.future);
  return [
    for (final b in businesses)
      if (b.role == BusinessRole.owner)
        (id: b.id, name: b.name.en, isBusiness: true),
    for (final p in profiles)
      (id: p.id, name: p.displayName, isBusiness: false),
  ];
});

class _BadgeRow extends StatelessWidget {
  const _BadgeRow(this.badge);

  final Verification badge;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final (text, icon) = switch (badge.status) {
      'VERIFIED' => (l.filterVerified, Icons.verified_outlined),
      'REJECTED' => (l.claimRejected, Icons.close),
      'EXPIRED' => (l.badgeExpired, Icons.schedule),
      'REVOKED' => (l.badgeRevoked, Icons.undo),
      _ => (l.listingChecking, Icons.hourglass_empty),
    };
    final (color, background) = switch (badge.status) {
      'VERIFIED' => (AppColors.trustStrong, AppColors.trustSoft),
      'SUBMITTED' ||
      'IN_REVIEW' => (AppColors.primary, AppColors.attentionSoft),
      _ => (AppColors.primary, AppColors.outline),
    };
    return ListTile(
      title: Text(badge.scope),
      subtitle: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 4,
        children: [
          Text(badge.entityName),
          Pill(text, icon: icon, color: color, background: background),
          if (badge.status == 'VERIFIED')
            if (badge.expiresAt case final day?)
              Text(l.badgeEnds(context.date(day))),
          if (badge.status != 'VERIFIED')
            if (badge.reason case final why?) Text(why),
        ],
      ),
    );
  }
}

class _Form extends ConsumerStatefulWidget {
  const _Form(this.subjects, {super.key});

  final List<_Subject> subjects;

  @override
  ConsumerState<_Form> createState() => _FormState();
}

class _FormState extends ConsumerState<_Form> {
  late _Subject? _subject = widget.subjects.length == 1
      ? widget.subjects.single
      : null;
  String? _type;
  final _scope = TextEditingController();
  final _issuer = TextEditingController();
  final _reference = TextEditingController();
  final _note = TextEditingController();

  @override
  void dispose() {
    for (final field in [_scope, _issuer, _reference, _note]) {
      field.dispose();
    }
    super.dispose();
  }

  /// A person cannot have a business badge.
  String? get _kind =>
      _subject == null || _subject!.isBusiness ? _type : 'CREDENTIAL';

  bool get _isComplete =>
      _subject != null &&
      _kind != null &&
      _scope.text.trim().length >= 3 &&
      _issuer.text.trim().length >= 2 &&
      _reference.text.trim().length >= 2;

  Future<void> _send() async {
    final l = L10n.of(context);
    if (!await ensureAdult(context, ref) || !mounted) return;
    final note = _note.text.trim();
    final sent = await tryAction(
      context,
      () => ref.read(apiProvider).askVerification({
        'entityId': _subject!.id,
        'type': _kind,
        'scope': _scope.text.trim(),
        'issuer': _issuer.text.trim(),
        'reference': _reference.text.trim(),
        if (note.isNotEmpty) 'note': note,
      }),
      say: {
        'ALREADY_PENDING': l.problemAlreadyChecking,
        'TOO_MANY': l.problemTooManyWaiting,
      },
    );
    if (!sent || !mounted) return;
    showNote(context, l.badgeSent);
    ref.invalidate(verificationsProvider);
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    FormText field(
      TextEditingController controller,
      String label,
      int max, {
      int lines = 1,
    }) => FormText(
      controller,
      label,
      max: max,
      lines: lines,
      onChanged: () => setState(() {}),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 14,
      children: [
        if (widget.subjects.length > 1) ...[
          Text(l.badgeFor, style: Theme.of(context).textTheme.titleSmall),
          ChoiceRows<_Subject>(
            value: _subject,
            onChanged: (s) => setState(() => _subject = s),
            choices: [
              for (final s in widget.subjects)
                (value: s, title: s.name, body: null),
            ],
          ),
        ],
        if (_subject?.isBusiness ?? false) ...[
          Text(l.badgeKind, style: Theme.of(context).textTheme.titleSmall),
          ChoiceRows<String>(
            value: _type,
            onChanged: (t) => setState(() => _type = t),
            choices: [
              (
                value: 'BUSINESS',
                title: l.badgeRegistration,
                body: l.claimByNumberBody,
              ),
              (value: 'CREDENTIAL', title: l.badgeLicence, body: null),
            ],
          ),
        ],
        field(_scope, l.badgeScope, 120),
        field(_issuer, l.badgeIssuer, 200),
        field(_reference, l.badgeReference, 100),
        field(_note, l.badgeNote, 1000, lines: 4),
        NoteBox(l.badgePrivate, icon: Icons.lock_outline),
        BusyButton(l.badgeSend, onPressed: _isComplete ? _send : null),
      ],
    );
  }
}
