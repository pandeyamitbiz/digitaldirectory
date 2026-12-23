import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';
import '../../core/account_providers.dart';
import '../../core/api.dart';
import '../../core/business_models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';

String roleLabel(L10n l, BusinessRole role) => switch (role) {
  BusinessRole.owner => l.roleOwner,
  BusinessRole.manager => l.roleManager,
  BusinessRole.staff => l.roleStaff,
};

String roleBody(L10n l, BusinessRole role) => switch (role) {
  BusinessRole.owner => l.roleOwnerBody,
  BusinessRole.manager => l.roleManagerBody,
  BusinessRole.staff => l.roleStaffBody,
};

/// Whether others can see the business, in words.
class ListingPill extends StatelessWidget {
  const ListingPill(this.status, {super.key});

  final String status;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    Pill waiting(String text, IconData icon) => Pill(
      text,
      icon: icon,
      color: AppColors.primary,
      background: AppColors.attentionSoft,
    );
    return switch (status) {
      'PUBLISHED' => Pill(l.listingPublic, icon: Icons.visibility_outlined),
      'DRAFT' => waiting(l.listingReturned, Icons.edit_outlined),
      'SUSPENDED' ||
      'REMOVED' => waiting(l.listingDown, Icons.visibility_off_outlined),
      _ => waiting(l.listingChecking, Icons.hourglass_empty),
    };
  }
}

/// A screen about one business, once it is loaded.
class BusinessPage extends ConsumerWidget {
  const BusinessPage(
    this.id, {
    super.key,
    required this.title,
    required this.builder,
  });

  final String id;
  final String title;
  final Widget Function(OwnBusiness business) builder;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: Text(title)),
    body: AsyncView(
      ref.watch(businessProvider(id)),
      onRetry: () => ref.invalidate(businessProvider(id)),
      builder: builder,
    ),
  );
}

/// Asks once whether the person is an adult, and remembers a yes.
Future<bool> ensureAdult(BuildContext context, WidgetRef ref) async {
  final l = L10n.of(context);
  try {
    final account = await ref.read(accountProvider.future);
    if (account.adultDeclared) return true;
    if (!context.mounted) return false;
    final sure = await confirm(
      context,
      title: l.adultAsk,
      body: l.adultAskBody,
      action: l.iAmAdult,
    );
    if (!sure) return false;
    await ref.read(apiProvider).declareAdult();
    ref.invalidate(accountProvider);
    return true;
  } on ApiException catch (e) {
    if (context.mounted) showNote(context, problemText(context, e));
    return false;
  }
}

/// One choice out of a few, each with a line that explains it.
class ChoiceRows<T> extends StatelessWidget {
  const ChoiceRows({
    super.key,
    required this.value,
    required this.choices,
    required this.onChanged,
  });

  final T? value;
  final List<({T value, String title, String? body})> choices;
  final ValueChanged<T?> onChanged;

  @override
  Widget build(BuildContext context) => RadioGroup<T>(
    groupValue: value,
    onChanged: onChanged,
    child: RowsCard(
      children: [
        for (final c in choices)
          RadioListTile(
            value: c.value,
            title: Text(c.title),
            subtitle: c.body == null ? null : Text(c.body!),
          ),
      ],
    ),
  );
}
