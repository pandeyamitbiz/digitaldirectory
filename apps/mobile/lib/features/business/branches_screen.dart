import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_providers.dart';
import '../../core/api.dart';
import '../../core/business_models.dart';
import '../../core/models.dart' show Place;
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/form_parts.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/people.dart';
import 'common.dart';

class BranchesScreen extends ConsumerWidget {
  const BranchesScreen(this.id, {super.key});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    Future<void> open([Branch? branch]) async {
      if (!await ensureAdult(context, ref) || !context.mounted) return;
      final done = await showModalBottomSheet<bool>(
        context: context,
        isScrollControlled: true,
        useSafeArea: true,
        builder: (_) => _BranchForm(id, branch),
      );
      if (done ?? false) ref.invalidate(businessProvider(id));
    }

    return BusinessPage(
      id,
      title: l.branches,
      builder: (business) => ListView(
        padding: pagePadding(context),
        children: [
          if (business.branches.isEmpty)
            NoteBox(l.noBranches)
          else
            RowsCard(
              children: [
                for (final b in business.branches)
                  ListTile(
                    leading: const IconTile(Icons.place_outlined, size: 40),
                    title: Text(b.name),
                    subtitle: Text(
                      [
                        ?b.address,
                        b.placeName,
                        if (b.isPrimary) l.mainBranch,
                      ].join(' · '),
                    ),
                    trailing: const Icon(Icons.edit_outlined),
                    onTap: () => open(b),
                  ),
              ],
            ),
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: open,
            icon: const Icon(Icons.add),
            label: Text(l.addBranch),
          ),
        ],
      ),
    );
  }
}

class _BranchForm extends ConsumerStatefulWidget {
  const _BranchForm(this.businessId, this.old);

  final String businessId;
  final Branch? old;

  @override
  ConsumerState<_BranchForm> createState() => _BranchFormState();
}

class _BranchFormState extends ConsumerState<_BranchForm> {
  late final _name = TextEditingController(text: widget.old?.name);
  late final _address = TextEditingController(text: widget.old?.address);
  late String? _placeId = widget.old?.placeId;
  late String? _placeName = widget.old?.placeName;
  late var _isPrimary = widget.old?.isPrimary ?? false;
  ApiException? _refused;

  @override
  void dispose() {
    _name.dispose();
    _address.dispose();
    super.dispose();
  }

  Future<void> _try(Future<void> Function(Api) action) async {
    setState(() => _refused = null);
    try {
      await action(ref.read(apiProvider));
      if (mounted) Navigator.pop(context, true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _refused = e);
    }
  }

  Future<void> _remove() async {
    final l = L10n.of(context);
    final sure = await confirm(
      context,
      title: l.removeBranchTitle,
      body: l.removeBranchBody,
      action: l.remove,
    );
    if (sure) {
      await _try((api) => api.removeBranch(widget.businessId, widget.old!.id));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final old = widget.old;
    return SingleChildScrollView(
      padding: pagePadding(context).add(MediaQuery.viewInsetsOf(context)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 14,
        children: [
          Text(
            old == null ? l.addBranch : old.name,
            style: Theme.of(context).textTheme.titleLarge,
          ),
          FormText(
            _name,
            l.fieldName,
            error: fieldError(context, _refused, 'name'),
            onChanged: () => setState(() {}),
          ),
          PickedChips(
            items: [
              if (_placeName case final name?)
                (
                  label: name,
                  onRemove: () => setState(() => _placeName = _placeId = null),
                ),
            ],
            addLabel: _placeId == null ? l.businessPlace : l.changePlace,
            onAdd: () async {
              final place = await context.push<Place>('/locality/pick');
              if (place == null || !context.mounted) return;
              final name = context.local(place.name);
              setState(() {
                _placeId = place.id;
                _placeName = name;
              });
            },
          ),
          FormText(
            _address,
            l.addressLine,
            max: 500,
            error: fieldError(context, _refused, 'addressLine'),
          ),
          if (!(old?.isPrimary ?? false))
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(l.makeMain),
              value: _isPrimary,
              onChanged: (on) => setState(() => _isPrimary = on),
            ),
          if (_refused case final problem?)
            NoteBox.warning(
              problemText(
                context,
                problem,
                say: {'TOO_MANY': l.problemTooManyWaiting},
              ),
            ),
          BusyButton(
            l.save,
            onPressed: _name.text.trim().length < 2 || _placeId == null
                ? null
                : () => _try(
                    (api) => api.saveBranch(widget.businessId, old?.id, {
                      'name': _name.text.trim(),
                      'locationId': _placeId,
                      if (_address.text.trim() case final a when a.isNotEmpty)
                        'addressLine': a,
                      'isPrimary': _isPrimary,
                    }),
                  ),
          ),
          if (old != null)
            BusyButton(l.remove, isMain: false, onPressed: _remove),
        ],
      ),
    );
  }
}
