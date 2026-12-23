import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_models.dart';
import '../../core/account_providers.dart';
import '../../core/api.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';

/// Everything about the person who is signed in, on one screen.
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.account)),
      body: AsyncView(
        ref.watch(accountProvider),
        onRetry: () => ref.invalidate(accountProvider),
        builder: (account) => ListView(
          padding: pagePadding(context, top: 8),
          children: [
            SectionTitle(l.myProfiles),
            AsyncView(
              ref.watch(profilesProvider),
              onRetry: () => ref.invalidate(profilesProvider),
              loading: const LoadingCards(count: 1),
              builder: (profiles) => _Profiles(profiles),
            ),
            SectionTitle(l.contactAndRequests),
            RowsCard(
              children: [
                _Row(
                  Icons.notifications_outlined,
                  l.notifications,
                  '/account/notifications',
                  trailing: ref.watch(unreadProvider).value ?? 0,
                ),
                _Row(
                  Icons.forum_outlined,
                  l.inbox,
                  '/inbox',
                  body: l.inboxBody,
                ),
                _Row(
                  Icons.contact_phone_outlined,
                  l.myContactDetails,
                  '/account/contact-details',
                  body: l.myContactDetailsBody,
                ),
              ],
            ),
            const SizedBox(height: 20),
            RowsCard(
              children: [
                _Row(
                  Icons.storefront_outlined,
                  l.myBusinesses,
                  '/account/businesses',
                  body: l.myBusinessesBody,
                ),
                _Row(
                  Icons.verified_outlined,
                  l.badges,
                  '/account/verification',
                  body: l.badgesBody,
                ),
              ],
            ),
            SectionTitle(l.privacyAndSafety),
            RowsCard(
              children: [
                _Row(
                  Icons.shield_outlined,
                  l.privacyCentre,
                  '/account/privacy',
                  body: l.privacyCentreBody,
                ),
                _Row(Icons.devices_outlined, l.devices, '/account/devices'),
                _Row(Icons.delete_outline, l.deleteAccount, '/account/delete'),
              ],
            ),
            const SizedBox(height: 24),
            Text(
              l.signedInAs(account.phoneMasked),
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodySmall,
            ),
            const SizedBox(height: 8),
            BusyButton(
              l.signOut,
              isMain: false,
              icon: Icons.logout,
              onPressed: () => _signOut(context, ref),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _signOut(BuildContext context, WidgetRef ref) async {
    final router = GoRouter.of(context);
    final session = ref.read(sessionProvider.notifier);
    try {
      await ref.read(apiProvider).signOut();
    } on ApiException {
      // This phone forgets the sign-in even when the server cannot be told.
    }
    router.go('/home');
    await session.set(null);
  }
}

class _Row extends StatelessWidget {
  const _Row(this.icon, this.title, this.path, {this.body, this.trailing = 0});

  final IconData icon;
  final String title;
  final String path;
  final String? body;

  /// A number of new things. Zero shows an arrow only.
  final int trailing;

  @override
  Widget build(BuildContext context) => ListTile(
    leading: IconTile(icon, size: 40),
    title: Text(title),
    subtitle: body == null ? null : Text(body!),
    trailing: Row(
      mainAxisSize: MainAxisSize.min,
      spacing: 4,
      children: [
        if (trailing > 0) Badge.count(count: trailing),
        const Icon(Icons.chevron_right),
      ],
    ),
    onTap: () => context.push(path),
  );
}

class _Profiles extends StatelessWidget {
  const _Profiles(this.profiles);

  final List<OwnProfile> profiles;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 8,
      children: [
        for (final profile in profiles) _ProfileCard(profile),
        for (final (type, title, body, icon) in [
          (
            'PERSONAL',
            l.personalProfile,
            l.personalProfileBody,
            Icons.person_outline,
          ),
          (
            'PROFESSIONAL',
            l.workProfile,
            l.workProfileBody,
            Icons.work_outline,
          ),
        ])
          if (!profiles.any((p) => p.type == type))
            Card(
              clipBehavior: Clip.antiAlias,
              child: ListTile(
                leading: IconTile(icon),
                title: Text(title),
                subtitle: Text(body),
                trailing: const Icon(Icons.add),
                onTap: () => context.push('/account/profile/$type'),
              ),
            ),
      ],
    );
  }
}

class _ProfileCard extends StatelessWidget {
  const _ProfileCard(this.profile);

  final OwnProfile profile;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final path = '/account/profile/${profile.type}';
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 12,
          children: [
            Row(
              spacing: 12,
              children: [
                Initial(profile.displayName),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        profile.displayName,
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      Text(
                        profile.isWork ? l.workProfile : l.personalProfile,
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ],
                  ),
                ),
              ],
            ),
            if (profile.isSuspended)
              NoteBox.warning(l.problemProfileReview)
            else
              IconLabel(
                profile.isDiscoverable
                    ? Icons.visibility_outlined
                    : Icons.visibility_off_outlined,
                profile.isDiscoverable ? l.profileFindable : l.profileHidden,
              ),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                OutlinedButton(
                  onPressed: () => context.push(path),
                  child: Text(l.edit),
                ),
                OutlinedButton(
                  onPressed: () => context.push('$path/visibility'),
                  child: Text(l.whoSeesWhat),
                ),
                OutlinedButton(
                  onPressed: () => context.push('$path/preview'),
                  child: Text(l.preview),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
