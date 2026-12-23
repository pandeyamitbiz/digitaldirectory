import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_providers.dart';
import '../../core/business_models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/category_tiles.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';
import 'common.dart';

/// Businesses this person works for, invitations, and claims.
class BusinessesScreen extends ConsumerWidget {
  const BusinessesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    void reload() => ref
      ..invalidate(businessesProvider)
      ..invalidate(businessInvitesProvider)
      ..invalidate(claimsProvider);
    final invites = ref.watch(businessInvitesProvider).value ?? const [];
    final claims = [
      ...?ref
          .watch(claimsProvider)
          .value
          ?.where((c) => c.status != 'WITHDRAWN'),
    ];
    return Scaffold(
      appBar: AppBar(title: Text(l.myBusinesses)),
      body: AsyncView(
        ref.watch(businessesProvider),
        onRetry: reload,
        builder: (businesses) => ListView(
          padding: pagePadding(context),
          children: [
            if (invites.isNotEmpty) ...[
              SectionTitle(l.invitations),
              for (final invite in invites) _InviteCard(invite, reload),
              const SizedBox(height: 16),
            ],
            if (businesses.isEmpty)
              NoteBox(l.noBusinessBody, icon: Icons.storefront_outlined)
            else
              for (final b in businesses)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: _BusinessCard(b, reload),
                ),
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: () async {
                await context.push('/account/businesses/new');
                reload();
              },
              icon: const Icon(Icons.add),
              label: Text(l.addBusiness),
            ),
            const SizedBox(height: 8),
            OutlinedButton.icon(
              onPressed: () => openSearch(context),
              icon: const Icon(Icons.search),
              label: Text(l.findBusiness),
            ),
            if (claims.isNotEmpty) ...[
              SectionTitle(l.claimsTitle),
              RowsCard(
                children: [for (final c in claims) _ClaimRow(c, reload)],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _BusinessCard extends StatelessWidget {
  const _BusinessCard(this.business, this.reload);

  final MyBusiness business;
  final VoidCallback reload;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final b = business;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        leading: const IconTile(Icons.storefront_outlined),
        title: Text(context.local(b.name)),
        subtitle: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 4,
          children: [Text(roleLabel(l, b.role)), ListingPill(b.status)],
        ),
        trailing: b.newEnquiries == 0
            ? const Icon(Icons.chevron_right)
            : Badge(label: Text(l.newCount(b.newEnquiries))),
        onTap: () async {
          await context.push('/account/businesses/${b.id}');
          reload();
        },
      ),
    );
  }
}

class _InviteCard extends ConsumerWidget {
  const _InviteCard(this.invite, this.reload);

  final BusinessInvite invite;
  final VoidCallback reload;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    Future<void> answer({required bool accept}) async {
      if (accept && !await ensureAdult(context, ref)) return;
      if (!context.mounted) return;
      await tryAction(
        context,
        () => ref.read(apiProvider).answerInvite(invite.id, accept: accept),
      );
      reload();
    }

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 8,
          children: [
            Text(
              invite.businessName,
              style: Theme.of(context).textTheme.titleMedium,
            ),
            Text(
              l.invitedAs(
                roleLabel(l, invite.role),
                context.date(invite.expiresAt),
              ),
            ),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                BusyButton(l.join, onPressed: () => answer(accept: true)),
                BusyButton(
                  l.decline,
                  isMain: false,
                  onPressed: () => answer(accept: false),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _ClaimRow extends ConsumerWidget {
  const _ClaimRow(this.claim, this.reload);

  final BusinessClaim claim;
  final VoidCallback reload;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    final text = [
      switch (claim.status) {
        'APPROVED' => l.claimApproved,
        'REJECTED' => l.claimRejected,
        _ => l.claimChecking,
      },
      ?claim.note,
      context.date(claim.createdAt),
    ].join(' · ');
    if (!claim.isOpen) {
      return ListTile(title: Text(claim.businessName), subtitle: Text(text));
    }
    return ActionTile(
      title: claim.businessName,
      subtitle: text,
      action: l.withdraw,
      onAction: () async {
        await tryAction(
          context,
          () => ref.read(apiProvider).withdrawClaim(claim.id),
        );
        reload();
      },
    );
  }
}
