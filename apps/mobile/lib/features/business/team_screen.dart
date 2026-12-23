import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_providers.dart';
import '../../core/api.dart';
import '../../core/business_models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';
import '../account/code_form.dart';
import 'common.dart';

/// Who may answer for a business, and what each of them may do.
class TeamScreen extends ConsumerWidget {
  const TeamScreen(this.id, {super.key});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final team = teamProvider(id);
    return Scaffold(
      appBar: AppBar(title: Text(l.team)),
      body: AsyncView(
        ref.watch(team),
        onRetry: () => ref.invalidate(team),
        builder: (members) {
          final isOwner = members.any(
            (m) => m.isMe && m.role == BusinessRole.owner,
          );
          return ListView(
            padding: pagePadding(context),
            children: [
              RowsCard(
                children: [
                  for (final m in members)
                    _MemberRow(
                      m,
                      onRemove: m.isMe || isOwner
                          ? () => _remove(context, ref, m)
                          : null,
                    ),
                ],
              ),
              if (isOwner) ...[
                const SizedBox(height: 16),
                FilledButton.icon(
                  onPressed: () => _invite(context, ref),
                  icon: const Icon(Icons.person_add_alt),
                  label: Text(l.inviteMember),
                ),
              ],
            ],
          );
        },
      ),
    );
  }

  Future<void> _remove(
    BuildContext context,
    WidgetRef ref,
    TeamMember member,
  ) async {
    final l = L10n.of(context);
    final sure = await confirm(
      context,
      title: member.isMe ? l.leaveTeamTitle : l.removeMemberTitle(member.name),
      body: l.removeMemberBody,
      action: member.isMe ? l.leaveTeam : l.remove,
    );
    if (!sure || !context.mounted) return;
    final done = await tryAction(
      context,
      () => ref.read(apiProvider).removeMember(id, member.id),
    );
    if (done && member.isMe && context.mounted) {
      ref.invalidate(businessesProvider);
      context.go('/home');
      return;
    }
    if (context.mounted) ref.invalidate(teamProvider(id));
  }

  Future<void> _invite(BuildContext context, WidgetRef ref) async {
    if (!await ensureAdult(context, ref) || !context.mounted) return;
    final done = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (_) => _InviteForm(id),
    );
    if (!(done ?? false) || !context.mounted) return;
    ref.invalidate(teamProvider(id));
    showNote(context, L10n.of(context).inviteSaved);
  }
}

class _MemberRow extends StatelessWidget {
  const _MemberRow(this.member, {required this.onRemove});

  final TeamMember member;
  final VoidCallback? onRemove;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final m = member;
    final name = m.name.isEmpty ? l.unknownPerson : m.name;
    final body = [
      roleLabel(l, m.role),
      if (m.isMe) l.itsYou,
      if (m.isInvited) l.invited,
    ].join(' · ');
    final leading = m.isInvited
        ? const IconTile(Icons.mail_outline)
        : Initial(name);
    return onRemove == null
        ? ListTile(leading: leading, title: Text(name), subtitle: Text(body))
        : ActionTile(
            leading: leading,
            title: name,
            subtitle: body,
            action: m.isMe ? l.leaveTeam : l.remove,
            onAction: onRemove!,
          );
  }
}

class _InviteForm extends ConsumerStatefulWidget {
  const _InviteForm(this.businessId);

  final String businessId;

  @override
  ConsumerState<_InviteForm> createState() => _InviteFormState();
}

class _InviteFormState extends ConsumerState<_InviteForm> {
  final _phone = TextEditingController();
  var _role = BusinessRole.staff;
  String? _error;

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final l = L10n.of(context);
    final phone = phoneNumber(_phone.text);
    setState(() => _error = phone == null ? l.phoneInvalid : null);
    if (phone == null) return;
    try {
      await ref.read(apiProvider).inviteMember(widget.businessId, phone, _role);
      if (mounted) Navigator.pop(context, true);
    } on ApiException catch (e) {
      if (!mounted) return;
      final text = problemText(
        context,
        e,
        say: {
          'TOO_MANY': l.problemTooManyWaiting,
          // The number itself was checked above.
          if (e.field == 'phone') 'VALIDATION_FAILED': l.problemDuplicate,
        },
      );
      setState(() => _error = text);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    return SingleChildScrollView(
      padding: pagePadding(context).add(MediaQuery.viewInsetsOf(context)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 14,
        children: [
          Text(l.inviteMember, style: Theme.of(context).textTheme.titleLarge),
          TextField(
            controller: _phone,
            keyboardType: TextInputType.phone,
            decoration: InputDecoration(
              labelText: l.phoneLabel,
              helperText: l.inviteExplained,
              helperMaxLines: 4,
              errorText: _error,
              errorMaxLines: 4,
            ),
          ),
          ChoiceRows<BusinessRole>(
            value: _role,
            onChanged: (role) => setState(() => _role = role!),
            choices: [
              for (final role in BusinessRole.values.reversed)
                (
                  value: role,
                  title: roleLabel(l, role),
                  body: roleBody(l, role),
                ),
            ],
          ),
          BusyButton(l.inviteSend, onPressed: _send),
        ],
      ),
    );
  }
}
