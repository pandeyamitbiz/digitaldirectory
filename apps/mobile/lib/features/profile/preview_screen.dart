import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/account_providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/messages.dart';
import '../entity/entity_screen.dart';

/// The profile as others see it, answered by the same code that answers them.
class PreviewScreen extends ConsumerStatefulWidget {
  const PreviewScreen(this.type, {super.key});

  final String type;

  @override
  ConsumerState<PreviewScreen> createState() => _PreviewScreenState();
}

class _PreviewScreenState extends ConsumerState<PreviewScreen> {
  var _asContact = false;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final view = previewProvider((type: widget.type, asContact: _asContact));
    return Scaffold(
      appBar: AppBar(title: Text(l.preview)),
      body: Column(
        children: [
          Padding(
            padding: pagePadding(context, top: 12, bottom: 12),
            child: SizedBox(
              width: double.infinity,
              child: SegmentedButton<bool>(
                segments: [
                  ButtonSegment(value: false, label: Text(l.audienceEveryone)),
                  ButtonSegment(value: true, label: Text(l.audienceContacts)),
                ],
                selected: {_asContact},
                onSelectionChanged: (s) => setState(() => _asContact = s.first),
              ),
            ),
          ),
          Expanded(
            child: AsyncView(
              ref.watch(view),
              onRetry: () => ref.invalidate(view),
              builder: (entity) => EntityDetails(entity, isPreview: true),
            ),
          ),
        ],
      ),
    );
  }
}
