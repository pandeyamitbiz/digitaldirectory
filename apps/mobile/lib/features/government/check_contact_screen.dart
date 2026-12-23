import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';
import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';

/// Tells whether a number, email or website belongs to a listed public office.
class CheckContactScreen extends ConsumerStatefulWidget {
  const CheckContactScreen({super.key});

  @override
  ConsumerState<CheckContactScreen> createState() => _CheckContactScreenState();
}

class _CheckContactScreenState extends ConsumerState<CheckContactScreen> {
  final _text = TextEditingController();
  Future<ChannelCheck>? _answer;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  /// People usually check a number from a message they have just copied.
  Future<void> _paste() async {
    final copied = await Clipboard.getData(Clipboard.kTextPlain);
    final text = copied?.text?.trim() ?? '';
    if (!mounted || text.isEmpty) return;
    setState(() {
      _text.text = text;
      _answer = null;
    });
  }

  void _check() {
    FocusScope.of(context).unfocus();
    final value = _text.text.trim();
    if (value.length < 3) return;
    setState(() => _answer = ref.read(apiProvider).checkChannel(value));
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.checkCardTitle)),
      body: ListView(
        padding: pagePadding(context),
        children: [
          Text(l.checkCardBody, style: Theme.of(context).textTheme.bodyLarge),
          const SizedBox(height: 16),
          TextField(
            controller: _text,
            textInputAction: TextInputAction.done,
            autocorrect: false,
            decoration: InputDecoration(
              labelText: l.checkHint,
              suffixIcon: IconButton(
                tooltip: l.paste,
                icon: const Icon(Icons.content_paste),
                onPressed: _paste,
              ),
            ),
            // An answer belongs to the value it was asked for.
            onChanged: (_) => setState(() => _answer = null),
            onSubmitted: (_) => _check(),
          ),
          const SizedBox(height: 12),
          FilledButton(onPressed: _check, child: Text(l.check)),
          const SizedBox(height: 24),
          if (_answer != null)
            FutureBuilder(
              future: _answer,
              builder: (context, snapshot) {
                if (snapshot.connectionState != ConnectionState.done) {
                  return const Center(child: CircularProgressIndicator());
                }
                if (snapshot.error case final error?) {
                  return ErrorMessage(error, onRetry: _check);
                }
                return _result(context, l, snapshot.data!);
              },
            ),
        ],
      ),
    );
  }

  Widget _result(BuildContext context, L10n l, ChannelCheck check) {
    final (icon, title, color, background) = check.isOfficial
        ? (
            Icons.verified_outlined,
            l.isOfficial,
            AppColors.trustStrong,
            AppColors.trustSoft,
          )
        : (
            Icons.help_outline,
            l.notOfficial,
            AppColors.primary,
            AppColors.attentionSoft,
          );
    return Semantics(
      liveRegion: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 12,
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: background,
              borderRadius: AppRadius.card,
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 12,
              children: [
                ExcludeSemantics(child: Icon(icon, color: color, size: 28)),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    spacing: 4,
                    children: [
                      Text(
                        title,
                        style: Theme.of(context).textTheme.titleLarge!
                            .copyWith(color: color),
                      ),
                      Text(check.advice),
                    ],
                  ),
                ),
              ],
            ),
          ),
          if (check.entity case final entity?)
            ListingCard(
              entity,
              onTap: () => context.push('/listing/${entity.id}'),
            ),
        ],
      ),
    );
  }
}
