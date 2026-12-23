import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_models.dart';
import '../../core/account_providers.dart';
import '../../core/api.dart';
import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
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

/// The hours of one weekday, in minutes after midnight.
typedef _Day = ({int opens, int closes});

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
    text: _rupees(_facts?.priceMinPaise),
  );
  late final _maxPrice = TextEditingController(
    text: _rupees(_facts?.priceMaxPaise),
  );
  late final _unit = TextEditingController(text: _facts?.priceUnit);
  late var _skills = [...?_facts?.skills];
  late var _languages = {...?_facts?.languages};
  late var _place = _old?.place;
  late var _areas = [...?_old?.areas];
  late var _mode = _facts?.serviceMode;
  late final _services = [
    for (final s in _old?.services ?? const <ServiceItem>[])
      _ServiceFields(
        s.name,
        TextEditingController(text: s.name.en),
        TextEditingController(text: _rupees(s.minPaise)),
        s.maxPaise,
      ),
  ];
  late final _days = <int, _Day>{
    for (final h in _old?.hours ?? const <Hours>[])
      if (h.dayOfWeek != null && h.opens != null && h.closes != null)
        h.dayOfWeek!: (opens: h.opens!, closes: h.closes!),
  };

  /// Set when the server refused one part of the form.
  ApiException? _refused;

  bool get _isWork => widget.type == 'PROFESSIONAL';

  static String? _rupees(int? paise) => paise == null
      ? null
      : (paise / 100).toString().replaceFirst(RegExp(r'\.0$'), '');

  static int? _paise(TextEditingController field) {
    final value = double.tryParse(field.text.trim());
    return value == null ? null : (value * 100).round();
  }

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
      for (final s in _services) ...[s.nameField, s.price],
    ]) {
      field.dispose();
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
        'priceMinPaise': _paise(_minPrice),
        'priceMaxPaise': _paise(_maxPrice),
        'priceUnit': _unit.text.trim(),
        'services': [for (final s in _services) ?s.toJson()],
        'hours': [
          for (final MapEntry(key: day, value: time) in _days.entries)
            {
              'dayOfWeek': day,
              'opensMinute': time.opens,
              'closesMinute': time.closes,
            },
        ],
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

  /// The message under the field the server refused.
  String? _errorFor(String field) {
    final refused = _refused;
    final path = refused?.field;
    if (path != field && !(path?.startsWith('$field.') ?? false)) return null;
    return refused!.code == 'VALIDATION_FAILED'
        ? L10n.of(context).fieldInvalid
        : problemText(context, refused);
  }

  Widget _text(
    TextEditingController controller,
    String label,
    String field, {
    int max = 120,
    int lines = 1,
    String? help,
    String? prefix,
    bool isNumber = false,
  }) => TextField(
    controller: controller,
    maxLength: max,
    minLines: lines > 1 ? 2 : 1,
    maxLines: lines,
    keyboardType: isNumber
        ? TextInputType.number
        : lines > 1
        ? TextInputType.multiline
        : TextInputType.text,
    inputFormatters: [
      if (isNumber) FilteringTextInputFormatter.allow(RegExp('[0-9.]')),
    ],
    decoration: InputDecoration(
      labelText: label,
      helperText: help,
      helperMaxLines: 3,
      errorText: _errorFor(field),
      errorMaxLines: 3,
      prefixText: prefix,
      counterText: max > 200 ? null : '',
    ),
    onChanged: (_) => setState(() {}),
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
        _Chips(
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
        _Chips(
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
    _Chips(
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
    for (final service in _services)
      Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 8,
          children: [
            Expanded(
              flex: 3,
              child: _text(service.nameField, l.serviceName, 'services'),
            ),
            Expanded(
              flex: 2,
              child: _text(
                service.price,
                l.priceLowest,
                'services.price',
                max: 9,
                prefix: '₹ ',
                isNumber: true,
              ),
            ),
            IconButton(
              tooltip: l.remove,
              icon: const Icon(Icons.close),
              onPressed: () => setState(() => _services.remove(service)),
            ),
          ],
        ),
      ),
    if (_services.length < 20)
      Align(
        alignment: AlignmentDirectional.centerStart,
        child: OutlinedButton.icon(
          onPressed: () => setState(
            () => _services.add(
              _ServiceFields(
                null,
                TextEditingController(),
                TextEditingController(),
                null,
              ),
            ),
          ),
          icon: const Icon(Icons.add),
          label: Text(l.addService),
        ),
      ),
    SectionTitle(l.workingHours),
    RowsCard(children: [for (var i = 1; i <= 7; i++) _dayRow(l, i % 7)]),
  ];

  Widget _dayRow(L10n l, int day) {
    final time = _days[day];
    Future<void> change({required bool isStart}) async {
      final now = isStart ? time!.opens : time!.closes;
      final picked = await showTimePicker(
        context: context,
        initialTime: TimeOfDay(hour: now ~/ 60 % 24, minute: now % 60),
      );
      if (picked == null || !mounted) return;
      final minute = picked.hour * 60 + picked.minute;
      final opens = isStart ? minute : time.opens;
      final closes = (isStart ? time.closes : minute) % 1440;
      setState(
        () => _days[day] = (
          opens: opens,
          // Closing at or before the opening time means the next day.
          closes: closes <= opens ? closes + 1440 : closes,
        ),
      );
    }

    return SwitchListTile(
      title: Text(dayName(context, day)),
      subtitle: time == null
          ? Text(l.closed)
          : Wrap(
              children: [
                for (final isStart in const [true, false])
                  TextButton(
                    onPressed: () => change(isStart: isStart),
                    child: Text(
                      isStart
                          ? l.fromTime(clockText(context, time.opens))
                          : l.toTime(clockText(context, time.closes)),
                    ),
                  ),
              ],
            ),
      value: time != null,
      onChanged: (on) => setState(() {
        if (!on) {
          _days.remove(day);
        } else {
          _days[day] =
              _days.values.lastOrNull ?? (opens: 9 * 60, closes: 18 * 60);
        }
      }),
    );
  }
}

class _ServiceFields {
  _ServiceFields(this.old, this.nameField, this.price, this.maxPaise);

  /// The name as saved, which may have a Hindi form this screen does not show.
  final LocalName? old;
  final TextEditingController nameField;
  final TextEditingController price;
  final int? maxPaise;

  Json? toJson() {
    final name = nameField.text.trim();
    if (name.isEmpty) return null;
    final min = _FormState._paise(price);
    return {
      'name': name,
      if (old?.en == name) 'nameHi': ?old?.hi,
      'priceMinPaise': ?min,
      if (maxPaise case final max? when max >= (min ?? 0)) 'priceMaxPaise': max,
    };
  }
}

/// Chosen things that can be taken away, and a button for one more.
class _Chips extends StatelessWidget {
  const _Chips({
    required this.items,
    required this.addLabel,
    required this.onAdd,
  });

  final List<({String label, VoidCallback onRemove})> items;
  final String addLabel;
  final VoidCallback? onAdd;

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: 8,
    runSpacing: 4,
    children: [
      for (final item in items)
        InputChip(label: Text(item.label), onDeleted: item.onRemove),
      ActionChip(
        avatar: const Icon(Icons.add, size: 20),
        label: Text(addLabel),
        onPressed: onAdd,
      ),
    ],
  );
}
