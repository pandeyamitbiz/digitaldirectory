import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/models.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/category_icons.dart';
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
class ResponsibleScreen extends ConsumerStatefulWidget {
  const ResponsibleScreen({super.key});

  @override
  ConsumerState<ResponsibleScreen> createState() => _ResponsibleScreenState();
}

class _ResponsibleScreenState extends ConsumerState<ResponsibleScreen> {
  final _text = TextEditingController();
  String? _problem;
  Category? _category;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  void _reset() => setState(() {
    _text.clear();
    _problem = null;
    _category = null;
  });

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final asked = _problem != null || _category != null;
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
          padding: const EdgeInsets.all(16),
          children: [
            TextField(
              controller: _text,
              textInputAction: TextInputAction.search,
              decoration: InputDecoration(
                hintText: l.problemHint,
                hintMaxLines: 2,
              ),
              onSubmitted: (text) => setState(() {
                _problem = text.trim().isEmpty ? null : text.trim();
                _category = null;
              }),
            ),
            const SizedBox(height: 8),
            const PlaceBar(),
            const SizedBox(height: 8),
            if (asked) _answer(l) else _problems(l),
          ],
        ),
      ),
    );
  }

  Widget _problems(L10n l) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      SectionTitle(l.chooseProblem),
      AsyncView(
        ref.watch(categoriesProvider('RESPONSIBILITY')),
        onRetry: () => ref.invalidate(categoriesProvider),
        builder: (items) => Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final c in items)
              ActionChip(
                avatar: Icon(categoryIcon(c.icon)),
                label: Text(context.local(c.name)),
                onPressed: () => setState(() => _category = c),
              ),
          ],
        ),
      ),
    ],
  );

  Widget _answer(L10n l) {
    final question = _answerProvider((
      text: _problem,
      categoryId: _category?.id,
      placeId: ref.watch(placeProvider)?.id,
    ));
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_category case final c?) SectionTitle(context.local(c.name)),
        AsyncView(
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
