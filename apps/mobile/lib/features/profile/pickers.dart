import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_models.dart';
import '../../core/api.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/people.dart';

Future<Skill?> pickSkill(BuildContext context) => showModalBottomSheet<Skill>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  builder: (_) =>
      const FractionallySizedBox(heightFactor: 0.9, child: _SkillPicker()),
);

/// Skills come from one list, so that a search finds everyone who has them.
class _SkillPicker extends ConsumerStatefulWidget {
  const _SkillPicker();

  @override
  ConsumerState<_SkillPicker> createState() => _SkillPickerState();
}

class _SkillPickerState extends ConsumerState<_SkillPicker> {
  final _text = TextEditingController();
  Timer? _pause;
  List<Skill>? _skills;
  Object? _error;

  @override
  void initState() {
    super.initState();
    var typed = '';
    _text.addListener(() {
      if (_text.text.trim() == typed) return;
      typed = _text.text.trim();
      _pause?.cancel();
      _pause = Timer(const Duration(milliseconds: 300), _load);
    });
    _load();
  }

  @override
  void dispose() {
    _pause?.cancel();
    _text.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final text = _text.text.trim();
    try {
      final skills = await ref.read(apiProvider).skills(text);
      if (!mounted || text != _text.text.trim()) return;
      setState(() {
        _skills = skills;
        _error = null;
      });
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final skills = _skills;
    return ListView(
      padding: pagePadding(context),
      children: [
        Text(l.addSkill, style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 12),
        SearchField(
          controller: _text,
          hint: l.findSkill,
          onSubmitted: (_) => _load(),
        ),
        const SizedBox(height: 12),
        if (_error != null)
          NoteBox.warning(problemText(context, _error!))
        else if (skills == null)
          const LoadingCards()
        else if (skills.isEmpty)
          NoteBox(l.noSkill)
        else
          RowsCard(
            children: [
              for (final s in skills)
                ListTile(
                  title: Text(context.local(s.name)),
                  onTap: () => Navigator.pop(context, s),
                ),
            ],
          ),
      ],
    );
  }
}
