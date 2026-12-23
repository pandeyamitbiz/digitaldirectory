import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../app/theme.dart';
import '../../core/account_models.dart';
import '../../core/models.dart' show Channel;
import '../../core/providers.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/layout.dart';
import '../../widgets/listing.dart';
import '../../widgets/messages.dart';
import '../../widgets/people.dart';
import '../../widgets/report.dart';
import '../contact/chat_screen.dart';

/// What customers wrote to a business.
class EnquiriesScreen extends ConsumerWidget {
  const EnquiriesScreen(this.id, {super.key});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = L10n.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.enquiries)),
      body: PagedList<ContactRequest>(
        load: (cursor) => ref.read(apiProvider).enquiries(id, cursor: cursor),
        onError: (error, retry) => ErrorMessage(error, onRetry: retry),
        empty: MessageView(
          icon: Icons.forum_outlined,
          title: l.noEnquiriesTitle,
          body: l.noEnquiriesBody,
        ),
        itemBuilder: (enquiry, reload) => _EnquiryCard(
          enquiry,
          onTap: () async {
            await context.push(
              '/account/businesses/$id/enquiries/${enquiry.id}',
            );
            await reload();
          },
        ),
      ),
    );
  }
}

class _EnquiryCard extends StatelessWidget {
  const _EnquiryCard(this.enquiry, {required this.onTap});

  final ContactRequest enquiry;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final e = enquiry;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        leading: Initial(e.requester.name),
        title: Text(nameOf(l, e.requester)),
        subtitle: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 4,
          children: [
            if (e.message case final text?)
              Text(text, maxLines: 2, overflow: TextOverflow.ellipsis),
            Text(
              '${purposeLabel(l, e.purpose)} · ${context.date(e.createdAt)}',
              style: Theme.of(context).textTheme.bodySmall,
            ),
            _statusPill(l, e.status),
          ],
        ),
        trailing: e.unread == 0
            ? const Icon(Icons.chevron_right)
            : Badge.count(count: e.unread),
        onTap: onTap,
      ),
    );
  }

  static Pill _statusPill(L10n l, String status) => switch (status) {
    'PENDING' => Pill(
      l.enquiryNew,
      icon: Icons.mark_chat_unread_outlined,
      color: AppColors.primary,
      background: AppColors.attentionSoft,
    ),
    'ACCEPTED' => Pill(l.enquiryAnswered, icon: Icons.check),
    _ => Pill(
      l.enquiryClosed,
      icon: Icons.close,
      color: AppColors.primary,
      background: AppColors.outline,
    ),
  };
}

/// One conversation with a customer, answered in the name of the business.
class EnquiryScreen extends ConsumerStatefulWidget {
  const EnquiryScreen(this.businessId, this.id, {super.key});

  final String businessId;
  final String id;

  @override
  ConsumerState<EnquiryScreen> createState() => _EnquiryScreenState();
}

class _EnquiryScreenState extends ConsumerState<EnquiryScreen> {
  late var _enquiry = _load();
  String? _phone;

  Future<ContactRequest> _load() =>
      ref.read(apiProvider).enquiry(widget.businessId, widget.id);

  void _reload() => setState(() {
    _phone = null;
    _enquiry = _load();
  });

  Future<void> _close() async {
    final l = L10n.of(context);
    final sure = await confirm(
      context,
      title: l.closeEnquiryAsk,
      body: l.closeEnquiryBody,
      action: l.closeEnquiry,
    );
    if (!sure || !mounted) return;
    await tryAction(
      context,
      () => ref.read(apiProvider).closeEnquiry(widget.businessId, widget.id),
    );
    if (mounted) _reload();
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: _enquiry,
    builder: (context, answer) {
      final l = L10n.of(context);
      final enquiry = answer.data;
      if (enquiry == null) {
        return Scaffold(
          appBar: AppBar(title: Text(l.enquiries)),
          body: answer.hasError
              ? ErrorMessage(answer.error!, onRetry: _reload)
              : const Center(child: CircularProgressIndicator()),
        );
      }
      final isOpen = enquiry.isOpen || enquiry.status == 'ACCEPTED';
      final customer = enquiry.requester;
      return ChatScreen(
        enquiry.conversationId!,
        customer: customer,
        isClosed: !isOpen,
        header: _Header(
          name: nameOf(l, customer),
          phone: _phone,
          hasPhone: isOpen && enquiry.phoneShared,
          onShow: () => tryAction(context, () async {
            final value = await ref
                .read(apiProvider)
                .revealCustomer(widget.businessId, widget.id);
            if (mounted) setState(() => _phone = value);
          }),
        ),
        menu: SafetyMenu(
          subject: (kind: 'userRequestId', id: widget.id),
          profileId: customer.id,
          onBlocked: () => context.pop(),
          more: [if (isOpen) (label: l.closeEnquiry, onTap: _close)],
        ),
      );
    },
  );
}

class _Header extends StatelessWidget {
  const _Header({
    required this.name,
    required this.phone,
    required this.hasPhone,
    required this.onShow,
  });

  final String name;
  final String? phone;
  final bool hasPhone;
  final Future<void> Function() onShow;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    return Padding(
      padding: pagePadding(context, top: 12, bottom: 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 8,
        children: [
          if (phone case final number?)
            ChannelRows([Channel(kind: 'PHONE', value: number)], name: name)
          else if (hasPhone)
            RowsCard(
              children: [
                ActionTile(
                  leading: const IconTile(Icons.call_outlined, size: 40),
                  title: l.customerNumber,
                  action: l.show,
                  onAction: onShow,
                ),
              ],
            ),
          Text(
            l.enquiriesAnswerNote,
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ],
      ),
    );
  }
}
