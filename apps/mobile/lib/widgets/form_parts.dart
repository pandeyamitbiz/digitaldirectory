import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../core/api.dart';
import '../core/models.dart';
import '../l10n/app_localizations.dart';
import 'layout.dart';
import 'people.dart';

/// The hours of one weekday, in minutes after midnight. A shop that closes for
/// lunch has two.
typedef Opening = ({int opens, int closes});
typedef Week = Map<int, List<Opening>>;

Week weekOf(List<Hours> hours) {
  final week = <int, List<Opening>>{};
  for (final h in hours) {
    if ((h.dayOfWeek, h.opens, h.closes) case (
      final day?,
      final opens?,
      final closes?,
    )) {
      (week[day] ??= []).add((opens: opens, closes: closes));
    }
  }
  return week;
}

List<Json> weekJson(Week week) => [
  for (final MapEntry(key: day, value: times) in week.entries)
    for (final time in times)
      {
        'dayOfWeek': day,
        'opensMinute': time.opens,
        'closesMinute': time.closes,
      },
];

String? rupeesText(int? paise) => paise == null
    ? null
    : (paise / 100).toString().replaceFirst(RegExp(r'\.0$'), '');

int? paiseOf(TextEditingController field) {
  final value = double.tryParse(field.text.trim());
  return value == null ? null : (value * 100).round();
}

/// The message for [field] when the server refused that part of a form.
String? fieldError(BuildContext context, ApiException? refused, String field) {
  final path = refused?.field;
  if (path != field && !(path?.startsWith('$field.') ?? false)) return null;
  return refused!.code == 'VALIDATION_FAILED'
      ? L10n.of(context).fieldInvalid
      : problemText(context, refused);
}

class FormText extends StatelessWidget {
  const FormText(
    this.controller,
    this.label, {
    super.key,
    this.error,
    this.max = 120,
    this.lines = 1,
    this.help,
    this.prefix,
    this.isNumber = false,
    this.keyboard,
    this.onChanged,
  });

  final TextEditingController controller;
  final String label;
  final String? error;
  final int max;
  final int lines;
  final String? help;
  final String? prefix;
  final bool isNumber;
  final TextInputType? keyboard;
  final VoidCallback? onChanged;

  @override
  Widget build(BuildContext context) => TextField(
    controller: controller,
    maxLength: max,
    minLines: lines > 1 ? 2 : 1,
    maxLines: lines,
    keyboardType:
        keyboard ??
        (isNumber
            ? TextInputType.number
            : lines > 1
            ? TextInputType.multiline
            : TextInputType.text),
    inputFormatters: [
      if (isNumber) FilteringTextInputFormatter.allow(RegExp('[0-9.]')),
    ],
    decoration: InputDecoration(
      labelText: label,
      helperText: help,
      helperMaxLines: 3,
      errorText: error,
      errorMaxLines: 3,
      prefixText: prefix,
      counterText: max > 200 ? null : '',
    ),
    onChanged: (_) => onChanged?.call(),
  );
}

/// Chosen things that can be taken away, and a button for one more.
class PickedChips extends StatelessWidget {
  const PickedChips({
    super.key,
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

/// The fields of one service while it is being edited.
class ServiceFields {
  ServiceFields([this.old])
    : name = TextEditingController(text: old?.name.en),
      price = TextEditingController(text: rupeesText(old?.minPaise));

  /// As saved. It may hold more than this form shows, which is then kept.
  final ServiceItem? old;
  final TextEditingController name;
  final TextEditingController price;

  void dispose() {
    name.dispose();
    price.dispose();
  }

  Json? toJson() {
    final text = name.text.trim();
    if (text.isEmpty) return null;
    final min = paiseOf(price);
    return {
      'name': text,
      if (old?.name.en == text) 'nameHi': ?old?.name.hi,
      'priceMinPaise': ?min,
      if (old?.maxPaise case final max? when max >= (min ?? 0))
        'priceMaxPaise': max,
      if (!(old?.isActive ?? true)) 'isActive': false,
    };
  }
}

/// Changes [services] in place and calls [onChanged] after each change.
class ServicesEditor extends StatelessWidget {
  const ServicesEditor(
    this.services, {
    super.key,
    required this.max,
    required this.onChanged,
    this.error,
  });

  final List<ServiceFields> services;
  final int max;
  final String? error;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final service in services)
          Padding(
            key: ObjectKey(service),
            padding: const EdgeInsets.only(bottom: 12),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 8,
              children: [
                Expanded(
                  flex: 3,
                  child: FormText(
                    service.name,
                    l.serviceName,
                    error: error,
                    onChanged: onChanged,
                  ),
                ),
                Expanded(
                  flex: 2,
                  child: FormText(
                    service.price,
                    l.priceLowest,
                    max: 9,
                    prefix: '₹ ',
                    isNumber: true,
                    onChanged: onChanged,
                  ),
                ),
                IconButton(
                  tooltip: l.remove,
                  icon: const Icon(Icons.close),
                  onPressed: () {
                    services.remove(service);
                    onChanged();
                  },
                ),
              ],
            ),
          ),
        if (services.length < max)
          OutlinedButton.icon(
            onPressed: () {
              services.add(ServiceFields());
              onChanged();
            },
            icon: const Icon(Icons.add),
            label: Text(l.addService),
          ),
      ],
    );
  }
}

/// Changes [week] in place and calls [onChanged] after each change.
class WeekEditor extends StatelessWidget {
  const WeekEditor(this.week, {super.key, required this.onChanged});

  final Week week;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => RowsCard(
    children: [for (var i = 1; i <= 7; i++) _dayRow(context, i % 7)],
  );

  Widget _dayRow(BuildContext context, int day) {
    final l = L10n.of(context);
    final times = week[day] ?? const [];
    Future<void> change(int index, {required bool isStart}) async {
      final time = times[index];
      final now = isStart ? time.opens : time.closes;
      final picked = await showTimePicker(
        context: context,
        initialTime: TimeOfDay(hour: now ~/ 60 % 24, minute: now % 60),
      );
      if (picked == null || !context.mounted) return;
      final minute = picked.hour * 60 + picked.minute;
      final opens = isStart ? minute : time.opens;
      final closes = (isStart ? time.closes : minute) % 1440;
      times[index] = (
        opens: opens,
        // Closing at or before the opening time means the next day.
        closes: closes <= opens ? closes + 1440 : closes,
      );
      onChanged();
    }

    return SwitchListTile(
      title: Text(dayName(context, day)),
      subtitle: times.isEmpty
          ? Text(l.closed)
          : Wrap(
              children: [
                for (final (i, time) in times.indexed)
                  for (final isStart in const [true, false])
                    TextButton(
                      onPressed: () => change(i, isStart: isStart),
                      child: Text(
                        isStart
                            ? l.fromTime(clockText(context, time.opens))
                            : l.toTime(clockText(context, time.closes)),
                      ),
                    ),
              ],
            ),
      value: times.isNotEmpty,
      onChanged: (on) {
        if (!on) {
          week.remove(day);
        } else {
          week[day] = [
            ...week.values.lastOrNull ?? [(opens: 9 * 60, closes: 18 * 60)],
          ];
        }
        onChanged();
      },
    );
  }
}
