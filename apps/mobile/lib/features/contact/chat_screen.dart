import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';
import '../../core/account_models.dart';
import '../../core/api.dart';
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';
import '../../widgets/report.dart';

/// Messages between two people after an accepted request, or with a business.
class ChatScreen extends ConsumerStatefulWidget {
  const ChatScreen(
    this.id, {
    super.key,
    this.customer,
    this.header,
    this.menu,
    this.isClosed = false,
  });

  final String id;

  /// Set when someone answers for a business. Their own list does not hold the chat.
  final PersonRef? customer;
  final Widget? header;
  final Widget? menu;
  final bool isClosed;

  @override
  ConsumerState<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends ConsumerState<ChatScreen> {
  /// There is no push yet, so an open conversation looks for new messages itself.
  static const _pause = Duration(seconds: 10);

  final _text = TextEditingController();
  late final Timer _timer;
  Conversation? _chat;

  /// Newest first.
  var _messages = <Message>[];
  String? _older;
  Object? _error;
  var _loaded = false;

  @override
  void initState() {
    super.initState();
    _text.addListener(() => setState(() {}));
    _load();
    _timer = Timer.periodic(_pause, (_) => _loaded ? _load() : null);
  }

  @override
  void dispose() {
    _timer.cancel();
    _text.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final api = ref.read(apiProvider);
    try {
      final page = await api.messages(widget.id);
      final chat = widget.customer == null ? await _find(api) : null;
      if (!mounted) return;
      setState(() {
        final known = {for (final m in page.items) m.id};
        // Older pages stay, unless so much is new that a gap would hide between them.
        final overlaps = _messages.any((m) => known.contains(m.id));
        if (!_loaded || !overlaps) _older = page.nextCursor;
        _messages = [
          ...page.items,
          if (overlaps) ..._messages.where((m) => !known.contains(m.id)),
        ];
        _chat = chat ?? _chat;
        _loaded = true;
        _error = null;
      });
    } on ApiException catch (e) {
      // A lost connection does not take away what is already on the screen.
      if (mounted && !_loaded) setState(() => _error = e);
    }
  }

  /// The conversation with its person. The first page holds every recent one.
  Future<Conversation?> _find(Api api) async {
    final page = await api.conversations();
    return page.items.where((c) => c.id == widget.id).firstOrNull;
  }

  Future<void> _loadOlder() => tryAction(context, () async {
    final page = await ref
        .read(apiProvider)
        .messages(widget.id, cursor: _older);
    if (!mounted) return;
    setState(() {
      final known = {for (final m in _messages) m.id};
      _messages = [
        ..._messages,
        ...page.items.where((m) => !known.contains(m.id)),
      ];
      _older = page.nextCursor;
    });
  });

  Future<void> _send() async {
    final text = _text.text.trim();
    final sent = await tryAction(
      context,
      () => ref.read(apiProvider).sendMessage(widget.id, text),
    );
    // What was typed stays when sending failed.
    if (sent && mounted && _text.text.trim() == text) _text.clear();
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final person = widget.customer ?? _chat?.person;
    return Scaffold(
      appBar: AppBar(
        title: Text(person == null ? l.tabMessages : nameOf(l, person)),
        actions: [
          if (widget.menu case final menu?)
            menu
          else if (person?.id case final id?)
            SafetyMenu(
              subject: (kind: 'entityId', id: id),
              profileId: person!.isBusiness ? null : id,
              onBlocked: () => context.pop(),
            ),
        ],
      ),
      body: _error != null
          ? ErrorMessage(
              _error!,
              onRetry: () {
                setState(() => _error = null);
                _load();
              },
            )
          : !_loaded
          ? const Center(child: CircularProgressIndicator())
          : Column(
              children: [
                // With large text the header scrolls, so the messages keep room.
                if (widget.header case final header?)
                  Flexible(child: SingleChildScrollView(child: header)),
                Expanded(flex: 2, child: _list(l)),
                if (widget.isClosed || (_chat?.isClosed ?? false))
                  Padding(
                    padding: pagePadding(context, top: 8, bottom: 16),
                    child: NoteBox(l.conversationClosed),
                  )
                else
                  _input(l),
              ],
            ),
    );
  }

  Widget _list(L10n l) => ListView.separated(
    reverse: true,
    padding: pagePadding(context),
    itemCount: _messages.length + 1,
    separatorBuilder: (_, _) => const SizedBox(height: 8),
    itemBuilder: (context, i) {
      if (i < _messages.length) return _Bubble(_messages[i]);
      if (_older != null) {
        return BusyButton(l.loadMore, isMain: false, onPressed: _loadOlder);
      }
      return NoteBox.warning(l.messageSafety);
    },
  );

  Widget _input(L10n l) => BottomBar(
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      spacing: 8,
      children: [
        Expanded(
          child: TextField(
            controller: _text,
            minLines: 1,
            maxLines: 5,
            maxLength: 2000,
            decoration: InputDecoration(
              hintText: l.writeMessage,
              counterText: '',
            ),
          ),
        ),
        BusyButton(l.send, onPressed: _text.text.trim().isEmpty ? null : _send),
      ],
    ),
  );
}

class _Bubble extends StatelessWidget {
  const _Bubble(this.message);

  final Message message;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final mine = message.isMine;
    final at = DateTime.parse(message.createdAt).toLocal();
    final when =
        '${context.dateOf(at)}, ${clockText(context, at.hour * 60 + at.minute)}';
    final bubble = Container(
      constraints: BoxConstraints(
        maxWidth: MediaQuery.sizeOf(context).width * 0.8,
      ),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      decoration: BoxDecoration(
        color: mine ? AppColors.actionSoft : Colors.white,
        border: Border.all(color: AppColors.outline),
        borderRadius: AppRadius.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            message.isRemoved ? l.messageRemoved : message.body,
            style: Theme.of(context).textTheme.bodyLarge,
          ),
          Text(when, style: Theme.of(context).textTheme.bodySmall),
        ],
      ),
    );
    return Semantics(
      label: mine ? l.fromYou : null,
      child: Align(
        alignment: mine
            ? AlignmentDirectional.centerEnd
            : AlignmentDirectional.centerStart,
        child: mine || message.isRemoved
            ? bubble
            : GestureDetector(
                // Holding a message reports exactly that message.
                onLongPress: () =>
                    openReport(context, (kind: 'messageId', id: message.id)),
                child: bubble,
              ),
      ),
    );
  }
}
