import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_models.dart';
import '../../core/account_providers.dart';
import '../../core/api.dart';
import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/form_parts.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';
import 'pickers.dart';

/// Creates or changes one of the person's own profiles.
class ProfileScreen extends ConsumerWidget {
  const ProfileScreen(this.type, {super.key});

  /// PERSONAL or PROFESSIONAL.
  final String type;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    return Scaffold(
      appBar: AppBar(
        title: Text(type == 'PROFESSIONAL' ? l.workProfile : l.personalProfile),
      ),
      body: AsyncView(
        ref.watch(profilesProvider),
        onRetry: () => ref.invalidate(profilesProvider),
        builder: (profiles) =>
            _Form(type, profiles.where((p) => p.type == type).firstOrNull),
      ),
    );
  }
}

class _Form extends ConsumerStatefulWidget {
  const _Form(this.type, this.old);

  final String type;
  final OwnProfile? old;

  @override
  ConsumerState<_Form> createState() => _FormState();
}

class _FormState extends ConsumerState<_Form> {
  late final _old = widget.old;
  late final _facts = _old?.facts;

  late final _name = TextEditingController(text: _old?.displayName);
  late final _headline = TextEditingController(text: _facts?.headline);
  late final _work = TextEditingController(text: _facts?.profession);
  late final _about = TextEditingController(text: _old?.about);
  late final _qualifications = TextEditingController(
    text: _facts?.qualifications.join('\n'),
  );
  late final _years = TextEditingController(
    text: _facts?.experienceYears?.toString(),
  );
  late final _minPrice = TextEditingController(
    text: rupeesText(_facts?.priceMinPaise),
  );
  late final _maxPrice = TextEditingController(
    text: rupeesText(_facts?.priceMaxPaise),
  );
  late final _unit = TextEditingController(text: _facts?.priceUnit);
  late var _skills = [...?_facts?.skills];
  late var _languages = {...?_facts?.languages};
  late var _place = _old?.place;
  late var _areas = [...?_old?.areas];
  late var _mode = _facts?.serviceMode;
  late final _services = [
    for (final s in _old?.services ?? const <ServiceItem>[]) ServiceFields(s),
  ];
  late final _days = weekOf(_old?.hours ?? const []);

  /// Set when the server refused one part of the form.
  ApiException? _refused;

  bool get _isWork => widget.type == 'PROFESSIONAL';

  @override
  void dispose() {
    for (final field in [
      _name,
      _headline,
      _work,
      _about,
      _qualifications,
      _years,
      _minPrice,
      _maxPrice,
      _unit,
    ]) {
      field.dispose();
    }
    for (final s in _services) {
      s.dispose();
    }
    super.dispose();
  }

  Json _changes() {
    List<String> lines(TextEditingController field) => [
      for (final line in field.text.split('\n'))
        if (line.trim().isNotEmpty) line.trim(),
    ];
    return {
      'displayName': _name.text.trim(),
      'headline': _headline.text.trim(),
      'profession': _work.text.trim(),
      'about': _about.text.trim(),
      'skillIds': [for (final s in _skills) s.id],
      'qualifications': lines(_qualifications),
      'experienceYears': int.tryParse(_years.text.trim()),
      'languages': [..._languages],
      'locationId': _place?.id,
      if (_isWork) ...{
        'serviceAreaIds': [for (final a in _areas) a.id],
        'serviceMode': _mode,
        'priceMinPaise': paiseOf(_minPrice),
        'priceMaxPaise': paiseOf(_maxPrice),
        'priceUnit': _unit.text.trim(),
        'services': [for (final s in _services) ?s.toJson()],
        'hours': weekJson(_days),
      },
    };
  }

  Future<void> _save() async {
    final l = L10n.of(context);
    setState(() => _refused = null);
    final OwnProfile saved;
    try {
      saved = await ref.read(apiProvider).saveProfile(widget.type, _changes());
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _refused = e);
      // The refused field may be far up the form, so the note names it.
      showNote(
        context,
        [?_labelOf(l, e.field), problemText(context, e)].join(': '),
      );
      return;
    }
    if (!mounted) return;
    ref.invalidate(profilesProvider);
    showNote(context, l.saved);
    // A new profile is hidden, so the next question is who may see it.
    if (_old == null) {
      context.pushReplacement('/account/profile/${saved.type}/visibility');
    } else {
      context.pop();
    }
  }

  static String? _labelOf(L10n l, String? field) =>
      switch (field?.split('.').first) {
        'displayName' => l.fieldName,
        'headline' => l.fieldHeadline,
        'profession' => l.fieldProfession,
        'about' => l.fieldAbout,
        'qualifications' => l.fieldQualifications,
        'experienceYears' => l.fieldExperience,
        'priceMinPaise' || 'priceMaxPaise' || 'priceUnit' => l.fieldPrices,
        'services' => l.services,
        'hours' => l.workingHours,
        _ => null,
      };

  Widget _text(
    TextEditingController controller,
    String label,
    String field, {
    int max = 120,
    int lines = 1,
    String? help,
    String? prefix,
    bool isNumber = false,
  }) => FormText(
    controller,
    label,
    error: fieldError(context, _refused, field),
    max: max,
    lines: lines,
    help: help,
    prefix: prefix,
    isNumber: isNumber,
    onChanged: () => setState(() {}),
  );

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    return ListView(
      padding: pagePadding(context),
      children: [
        NoteBox(l.profileStartsHidden, icon: Icons.visibility_off_outlined),
        const SizedBox(height: 20),
        _text(_name, l.fieldName, 'displayName', max: 80),
        SectionTitle(l.aboutYou),
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 14,
          children: [
            _text(_work, l.fieldProfession, 'profession', max: 80),
            _text(_headline, l.fieldHeadline, 'headline'),
            _text(
              _about,
              l.fieldAbout,
              'about',
              max: 1000,
              lines: 6,
              help: l.noContactInText,
            ),
          ],
        ),
        SectionTitle(l.fieldSkills),
        PickedChips(
          items: [
            for (final s in _skills)
              (
                label: context.local(s.name),
                onRemove: () => setState(() => _skills.remove(s)),
              ),
          ],
          addLabel: l.addSkill,
          onAdd: _skills.length >= 20
              ? null
              : () async {
                  final skill = await pickSkill(context);
                  if (skill == null || !mounted) return;
                  setState(
                    () => _skills = [
                      ..._skills.where((s) => s.id != skill.id),
                      skill,
                    ],
                  );
                },
        ),
        SectionTitle(l.fieldExperience),
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 14,
          children: [
            _text(
              _years,
              l.yearsLabel,
              'experienceYears',
              max: 2,
              isNumber: true,
            ),
            _text(
              _qualifications,
              l.fieldQualifications,
              'qualifications',
              max: 1500,
              lines: 5,
              help: l.oneForEachLine,
            ),
          ],
        ),
        SectionTitle(l.fieldLanguages),
        Wrap(
          spacing: 8,
          runSpacing: 4,
          children: [
            for (final code in {...spokenLanguages, ..._languages})
              FilterChip(
                label: Text(languageLabel(l, code)),
                selected: _languages.contains(code),
                onSelected: (on) => setState(
                  () => _languages = on
                      ? {..._languages, code}
                      : _languages.difference({code}),
                ),
              ),
          ],
        ),
        SectionTitle(l.fieldPlace),
        Text(l.placeHelp, style: Theme.of(context).textTheme.bodySmall),
        const SizedBox(height: 8),
        PickedChips(
          items: [
            if (_place case final p?)
              (
                label: context.local(p.name),
                onRemove: () => setState(() => _place = null),
              ),
          ],
          addLabel: _place == null ? l.choosePlace : l.changePlace,
          onAdd: () async {
            final place = await context.push<Place>('/locality/pick');
            if (place != null && mounted) setState(() => _place = place);
          },
        ),
        if (_isWork) ..._workParts(l),
        const SizedBox(height: 28),
        BusyButton(
          l.save,
          onPressed: _name.text.trim().length < 2 ? null : _save,
        ),
      ],
    );
  }

  List<Widget> _workParts(L10n l) => [
    SectionTitle(l.serviceAreas),
    PickedChips(
      items: [
        for (final a in _areas)
          (
            label: context.local(a.name),
            onRemove: () => setState(() => _areas.remove(a)),
          ),
      ],
      addLabel: l.addArea,
      onAdd: _areas.length >= 20
          ? null
          : () async {
              final place = await context.push<Place>('/locality/pick');
              if (place == null || !mounted) return;
              setState(
                () =>
                    _areas = [..._areas.where((a) => a.id != place.id), place],
              );
            },
    ),
    const SizedBox(height: 12),
    Wrap(
      spacing: 8,
      runSpacing: 4,
      children: [
        for (final mode in const ['ON_SITE', 'REMOTE', 'BOTH'])
          ChoiceChip(
            label: Text(modeLabel(l, mode)),
            selected: _mode == mode,
            onSelected: (on) => setState(() => _mode = on ? mode : null),
          ),
      ],
    ),
    SectionTitle(l.fieldPrices),
    Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 14,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 12,
          children: [
            Expanded(
              child: _text(
                _minPrice,
                l.priceLowest,
                'priceMinPaise',
                max: 9,
                prefix: '₹ ',
                isNumber: true,
              ),
            ),
            Expanded(
              child: _text(
                _maxPrice,
                l.priceHighest,
                'priceMaxPaise',
                max: 9,
                prefix: '₹ ',
                isNumber: true,
              ),
            ),
          ],
        ),
        _text(_unit, l.priceUnitLabel, 'priceUnit', max: 30),
      ],
    ),
    SectionTitle(l.services),
    ServicesEditor(
      _services,
      max: 20,
      error: fieldError(context, _refused, 'services'),
      onChanged: () => setState(() {}),
    ),
    SectionTitle(l.workingHours),
    WeekEditor(_days, onChanged: () => setState(() {})),
  ];
}
