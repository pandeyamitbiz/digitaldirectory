import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_providers.dart';
import '../../core/api.dart';
import '../../core/business_models.dart';
import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/form_parts.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';
import '../account/code_form.dart';
import 'common.dart';

/// A mobile number, or a landline with its area code.
String? businessPhone(String typed) {
  final mobile = phoneNumber(typed);
  if (mobile != null) return mobile;
  final digits = typed.replaceAll(RegExp(r'[\s().-]'), '');
  return RegExp(r'^0[1-9]\d{9}$').hasMatch(digits)
      ? '+91${digits.substring(1)}'
      : null;
}

class NewBusinessScreen extends ConsumerWidget {
  const NewBusinessScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(title: Text(L10n.of(context).addBusiness)),
    body: _WithCategories((categories) => _Form(categories, null)),
  );
}

class EditBusinessScreen extends StatelessWidget {
  const EditBusinessScreen(this.id, {super.key});

  final String id;

  @override
  Widget build(BuildContext context) => BusinessPage(
    id,
    title: L10n.of(context).edit,
    builder: (business) =>
        _WithCategories((categories) => _Form(categories, business)),
  );
}

class _WithCategories extends ConsumerWidget {
  const _WithCategories(this.builder);

  final Widget Function(List<Category> categories) builder;

  @override
  Widget build(BuildContext context, WidgetRef ref) => AsyncView(
    ref.watch(categoriesProvider('BUSINESS')),
    onRetry: () => ref.invalidate(categoriesProvider),
    builder: (tree) => builder([
      for (final c in tree) ...[c, ...c.children],
    ]),
  );
}

class _Form extends ConsumerStatefulWidget {
  const _Form(this.categories, this.old);

  final List<Category> categories;
  final OwnBusiness? old;

  @override
  ConsumerState<_Form> createState() => _FormState();
}

class _FormState extends ConsumerState<_Form> {
  late final _old = widget.old;
  late final _name = TextEditingController(text: _old?.name);
  late final _nameHi = TextEditingController(text: _old?.nameHi);
  late final _phone = TextEditingController(text: _old?.phone);
  late final _email = TextEditingController(text: _old?.email);
  late final _website = TextEditingController(text: _old?.website);
  late final _about = TextEditingController(text: _old?.summary);
  final _address = TextEditingController();
  late var _categoryIds = [...?_old?.categoryIds];
  Place? _place;
  late var _appointmentOnly = _old?.isAppointmentOnly ?? false;
  late final _services = [
    for (final s in _old?.services ?? const <ServiceItem>[]) ServiceFields(s),
  ];
  late final _week = weekOf(_old?.hours ?? const []);

  String? _phoneError;
  ApiException? _refused;

  @override
  void dispose() {
    for (final field in [
      _name,
      _nameHi,
      _phone,
      _email,
      _website,
      _about,
      _address,
    ]) {
      field.dispose();
    }
    for (final s in _services) {
      s.dispose();
    }
    super.dispose();
  }

  bool get _isComplete =>
      _name.text.trim().length >= 2 &&
      _categoryIds.isNotEmpty &&
      (_old != null || _place != null);

  Json _values(String? phone) => {
    'name': _name.text.trim(),
    'nameHi': _nameHi.text.trim(),
    'categoryIds': _categoryIds,
    'publicPhone': ?phone,
    'publicEmail': _email.text.trim(),
    'website': _webAddress(),
    'summary': _about.text.trim(),
    'isAppointmentOnly': _appointmentOnly,
    if (_old == null) ...{
      'locationId': _place!.id,
      'addressLine': _address.text.trim(),
    } else ...{
      'services': [for (final s in _services) ?s.toJson()],
      'hours': weekJson(_week),
    },
  };

  String _webAddress() {
    final typed = _website.text.trim();
    return typed.isEmpty || typed.contains('://') ? typed : 'https://$typed';
  }

  Future<void> _save() async {
    final l = L10n.of(context);
    final typed = _phone.text.trim();
    // An imported number may have another form. It stays as long as nobody edits it.
    final isSame = typed == (_old?.phone ?? '');
    final phone = isSame || typed.isEmpty ? '' : businessPhone(typed);
    setState(() {
      _refused = null;
      _phoneError = phone == null ? l.businessPhoneInvalid : null;
    });
    if (phone == null) {
      showNote(context, l.businessPhoneInvalid);
      return;
    }
    if (!await ensureAdult(context, ref)) return;
    final OwnBusiness saved;
    try {
      final api = ref.read(apiProvider);
      final values = _values(isSame ? null : phone);
      saved = _old == null
          ? await api.addBusiness(values)
          : await api.saveBusiness(_old.id, values);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _refused = e);
      // The refused field may be far up the form, so the note names it.
      final text = problemText(
        context,
        e,
        say: {'TOO_MANY': l.problemTooManyWaiting},
      );
      showNote(context, [?_labelOf(l, e.field), text].join(': '));
      return;
    }
    if (!mounted) return;
    ref
      ..invalidate(businessProvider(saved.id))
      ..invalidate(entityProvider(saved.id))
      ..invalidate(businessesProvider);
    showNote(context, saved.hasPendingChange ? l.savedWaiting : l.saved);
    if (_old == null) {
      context.pushReplacement('/account/businesses/${saved.id}');
    } else {
      context.pop();
    }
  }

  static String? _labelOf(L10n l, String? field) =>
      switch (field?.split('.').first) {
        'name' => l.fieldName,
        'nameHi' => l.fieldNameHi,
        'categoryIds' => l.businessKind,
        'publicPhone' => l.businessPhone,
        'publicEmail' => l.businessEmail,
        'website' => l.website,
        'summary' => l.businessAbout,
        'addressLine' => l.addressLine,
        'services' => l.services,
        'hours' => l.hours,
        _ => null,
      };

  Widget _text(
    TextEditingController controller,
    String label,
    String field, {
    int max = 200,
    int lines = 1,
    String? help,
    TextInputType? keyboard,
  }) => FormText(
    controller,
    label,
    error:
        (field == 'publicPhone' ? _phoneError : null) ??
        fieldError(context, _refused, field),
    max: max,
    lines: lines,
    help: help,
    keyboard: keyboard,
    onChanged: () => setState(() {}),
  );

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final old = _old;
    final names = {
      for (final c in widget.categories) c.id: context.local(c.name),
    };
    return ListView(
      padding: pagePadding(context),
      children: [
        NoteBox(
          old?.isPublic ?? false ? l.reviewedNote : l.listingCheckingBody,
        ),
        const SizedBox(height: 20),
        _text(_name, l.fieldName, 'name'),
        const SizedBox(height: 14),
        _text(_nameHi, l.fieldNameHi, 'nameHi'),
        SectionTitle(l.businessKind),
        PickedChips(
          items: [
            for (final id in _categoryIds)
              (
                label: names[id] ?? '…',
                onRemove: () => setState(
                  () => _categoryIds = [..._categoryIds]..remove(id),
                ),
              ),
          ],
          addLabel: l.addCategory,
          onAdd: _categoryIds.length >= 10 ? null : _addCategory,
        ),
        if (old == null) ...[
          SectionTitle(l.address),
          PickedChips(
            items: [
              if (_place case final place?)
                (
                  label: context.local(place.name),
                  onRemove: () => setState(() => _place = null),
                ),
            ],
            addLabel: _place == null ? l.businessPlace : l.changePlace,
            onAdd: () async {
              final place = await context.push<Place>('/locality/pick');
              if (place != null && mounted) setState(() => _place = place);
            },
          ),
          const SizedBox(height: 14),
          _text(_address, l.addressLine, 'addressLine', max: 500),
        ],
        SectionTitle(l.publicContact),
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 14,
          children: [
            _text(
              _phone,
              l.businessPhone,
              'publicPhone',
              keyboard: TextInputType.phone,
            ),
            _text(
              _email,
              l.businessEmail,
              'publicEmail',
              keyboard: TextInputType.emailAddress,
            ),
            _text(_website, l.website, 'website', keyboard: TextInputType.url),
          ],
        ),
        SectionTitle(l.businessAbout),
        _text(
          _about,
          l.businessAbout,
          'summary',
          max: 2000,
          lines: 6,
          help: l.noContactInText,
        ),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(l.appointmentOnly),
          value: _appointmentOnly,
          onChanged: (on) => setState(() => _appointmentOnly = on),
        ),
        if (old != null) ...[
          SectionTitle(l.services),
          ServicesEditor(
            _services,
            max: 100,
            error: fieldError(context, _refused, 'services'),
            onChanged: () => setState(() {}),
          ),
          SectionTitle(l.hours),
          WeekEditor(_week, onChanged: () => setState(() {})),
        ],
        const SizedBox(height: 28),
        BusyButton(l.save, onPressed: _isComplete ? _save : null),
      ],
    );
  }

  Future<void> _addCategory() async {
    final picked = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (context) => FractionallySizedBox(
        heightFactor: 0.9,
        child: ListView(
          padding: pagePadding(context),
          children: [
            Text(
              L10n.of(context).addCategory,
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 12),
            RowsCard(
              children: [
                for (final c in widget.categories)
                  if (!_categoryIds.contains(c.id))
                    ListTile(
                      title: Text(context.local(c.name)),
                      onTap: () => Navigator.pop(context, c.id),
                    ),
              ],
            ),
          ],
        ),
      ),
    );
    if (picked != null && mounted) {
      setState(() => _categoryIds = [..._categoryIds, picked]);
    }
  }
}
