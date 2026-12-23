import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_providers.dart';
import '../../core/business_models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/people.dart';
import 'common.dart';

/// Everything one person may do for one business.
class BusinessScreen extends ConsumerWidget {
  const BusinessScreen(this.id, {super.key});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    return BusinessPage(
      id,
      title: l.myBusinesses,
      builder: (b) => _Business(
        b,
        hasWebsite: ref.watch(configProvider).value?.webUrl != null,
        newEnquiries:
            ref
                .watch(businessesProvider)
                .value
                ?.where((m) => m.id == id)
                .firstOrNull
                ?.newEnquiries ??
            0,
        reload: () => ref
          ..invalidate(businessProvider(id))
          ..invalidate(businessesProvider),
      ),
    );
  }
}

class _Business extends StatelessWidget {
  const _Business(
    this.business, {
    required this.hasWebsite,
    required this.newEnquiries,
    required this.reload,
  });

  final OwnBusiness business;
  final bool hasWebsite;
  final int newEnquiries;
  final VoidCallback reload;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final b = business;
    final path = '/account/businesses/${b.id}';
    Widget row(IconData icon, String title, String to, {String? body}) =>
        ListTile(
          leading: IconTile(icon, size: 40),
          title: Text(title),
          subtitle: body == null ? null : Text(body),
          trailing: const Icon(Icons.chevron_right),
          onTap: () async {
            await context.push(to);
            reload();
          },
        );
    final note = switch (b.status) {
      'PUBLISHED' when b.hasPendingChange => NoteBox(l.changeWaiting),
      'PUBLISHED' => null,
      'DRAFT' => NoteBox.warning(
        [
          if (b.returnedBecause case final why?) l.listingReturnedBody(why),
          l.listingFixAndSave,
        ].join('\n'),
      ),
      'SUSPENDED' || 'REMOVED' => NoteBox.warning(l.problemListingSuspended),
      _ => NoteBox(l.listingCheckingBody, icon: Icons.hourglass_empty),
    };
    return ListView(
      padding: pagePadding(context),
      children: [
        Text(
          context.local(b.publicName),
          style: Theme.of(context).textTheme.headlineSmall,
        ),
        const SizedBox(height: 6),
        Wrap(
          spacing: 12,
          runSpacing: 6,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [Text(roleLabel(l, b.role)), ListingPill(b.status)],
        ),
        if (note != null) ...[const SizedBox(height: 16), note],
        const SizedBox(height: 20),
        RowsCard(
          children: [
            row(
              Icons.forum_outlined,
              l.enquiries,
              '$path/enquiries',
              body: newEnquiries == 0 ? null : l.newCount(newEnquiries),
            ),
            if (b.role.canEdit)
              row(Icons.bar_chart, l.statistics, '$path/stats'),
          ],
        ),
        const SizedBox(height: 16),
        RowsCard(
          children: [
            if (b.role.canEdit) ...[
              row(Icons.edit_outlined, l.businessDetails, '$path/edit'),
              row(
                Icons.place_outlined,
                l.branches,
                '$path/branches',
                body: b.branches.map((x) => x.name).join(', '),
              ),
            ],
            row(Icons.group_outlined, l.team, '$path/team'),
            if (b.role == BusinessRole.owner)
              row(
                Icons.verified_outlined,
                l.badges,
                '/account/verification',
                body: l.badgesBody,
              ),
          ],
        ),
        if (b.isPublic) ...[
          const SizedBox(height: 16),
          RowsCard(
            children: [
              row(Icons.visibility_outlined, l.publicPage, '/listing/${b.id}'),
              if (hasWebsite) row(Icons.qr_code_2, l.qrCode, '$path/qr'),
            ],
          ),
        ],
      ],
    );
  }
}
