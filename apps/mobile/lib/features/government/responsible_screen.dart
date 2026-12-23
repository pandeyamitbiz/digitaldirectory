import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/category_tiles.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/place_bar.dart';

typedef _Problem = ({String? text, String? categoryId, String? placeId});

final _answerProvider = FutureProvider.autoDispose
    .family<ResponsibilityPage, _Problem>(
      (ref, p) => ref
          .watch(apiProvider)
          .responsibilities(
            text: p.text,
            categoryId: p.categoryId,
            placeId: p.placeId,
          ),
    );

/// From a problem and a place to the office that must act.
///
/// The address holds the question, so Home and Search can open an answer directly.
class ResponsibleScreen extends ConsumerStatefulWidget {
  const ResponsibleScreen({super.key, this.problem, this.categoryId});

  /// The problem in the person's own words.
  final String? problem;
  final String? categoryId;

  @override
  ConsumerState<ResponsibleScreen> createState() => _ResponsibleScreenState();
}

class _ResponsibleScreenState extends ConsumerState<ResponsibleScreen> {
  late final _text = TextEditingController(text: widget.problem);

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  void _reset() => context.go('/government');

  void _ask(String text) {
    if (text.trim().isEmpty) return _reset();
    context.go(
      Uri(path: '/government', queryParameters: {'q': text.trim()}).toString(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final asked = widget.problem != null || widget.categoryId != null;
    return PopScope(
      canPop: !asked,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _reset();
      },
      child: Scaffold(
        appBar: AppBar(
          title: Text(l.responsibleCardTitle),
          leading: asked ? BackButton(onPressed: _reset) : null,
        ),
        body: ListView(
          padding: EdgeInsets.zero,
          children: [
            HeaderBlock(
              children: [
                SearchField(
                  controller: _text,
                  hint: l.problemHint,
                  onSubmitted: _ask,
                  onCleared: asked ? _reset : null,
                ),
                const PlaceBar(),
              ],
            ),
            Padding(
              padding: pagePadding(context, top: 0),
              child: asked ? _answer(l) : _problems(l),
            ),
          ],
        ),
      ),
    );
  }

  Widget _problems(L10n l) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      SectionTitle(l.chooseProblem),
      AsyncView(
        ref.watch(categoriesProvider('RESPONSIBILITY')),
        onRetry: () => ref.invalidate(categoriesProvider),
        loading: const LoadingCards(height: 96),
        builder: ProblemTiles.new,
      ),
    ],
  );

  Widget _answer(L10n l) {
    final question = _answerProvider((
      text: widget.problem,
      categoryId: widget.categoryId,
      placeId: ref.watch(placeProvider)?.id,
    ));
    final category = ref
        .watch(categoriesProvider('RESPONSIBILITY'))
        .value
        ?.where((c) => c.id == widget.categoryId)
        .firstOrNull;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (category case final c?)
          SectionTitle(context.local(c.name))
        else
          const SizedBox(height: 24),
        AsyncView(
          loading: const LoadingCards(count: 2),
          ref.watch(question),
          onRetry: () => ref.invalidate(question),
          builder: (page) {
            if (page.needsPlace) {
              return MessageView(
                icon: Icons.place_outlined,
                title: l.needsPlaceTitle,
                body: l.needsPlaceBody,
                action: l.choosePlace,
                onAction: () => context.push('/locality'),
              );
            }
            if (page.items.isEmpty) {
              return MessageView(
                icon: Icons.search_off,
                title: l.noOfficeTitle,
                body: l.noOfficeBody,
              );
            }
            return Column(
              spacing: 8,
              children: [
                for (final item in page.items)
                  Card(
                    clipBehavior: Clip.antiAlias,
                    child: ListTile(
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 6,
                      ),
                      leading: const IconTile.public(Icons.account_balance),
                      title: Text(context.local(item.title)),
                      subtitle: Text(
                        '${context.local(item.department.name)} · ${context.local(item.place.name)}',
                      ),
                      trailing: const Icon(Icons.chevron_right),
                      onTap: () =>
                          context.push('/government/responsibility/${item.id}'),
                    ),
                  ),
              ],
            );
          },
        ),
      ],
    );
  }
}
