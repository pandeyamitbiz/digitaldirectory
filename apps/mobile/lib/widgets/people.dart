import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../app/theme.dart';
import '../core/account_models.dart';
import '../core/api.dart';
import '../l10n/app_localizations.dart';
import 'layout.dart';
import 'listing.dart';

/// Why something did not work, in words that say what to do next.
/// [say] replaces the words for a code that means something else on one screen.
String problemText(
  BuildContext context,
  Object error, {
  Map<String, String> say = const {},
}) {
  final l = L10n.of(context);
  if (error is! ApiException) return l.errorBody;
  if (say[error.code] case final words?) return words;
  final wait = error.retryAfter;
  return switch (error.code) {
    'OTP_INVALID' => l.problemCodeWrong,
    'OTP_EXPIRED' => l.problemCodeExpired,
    'ACCOUNT_SUSPENDED' => l.problemSuspended,
    'ACCOUNT_RESTRICTED' => l.problemRestricted,
    'ACCOUNTS_CLOSED' => l.problemAccountsClosed,
    'ADULT_DECLARATION_REQUIRED' => l.problemAdult,
    'CONTACT_DETAIL_IN_TEXT' => l.problemContactInText,
    'LINK_IN_TEXT' => l.problemLinkInText,
    'NOTICE_CHANGED' => l.problemNoticeChanged,
    'PROFILE_SUSPENDED' => l.problemProfileReview,
    'NOT_ACCEPTING_REQUESTS' => l.problemNotAccepting,
    'ALREADY_PENDING' => l.problemAlreadyPending,
    'ALREADY_CONNECTED' => l.problemAlreadyConnected,
    'ALREADY_OPEN' => l.problemAlreadyOpen,
    'REQUEST_QUOTA_REACHED' => l.problemQuota,
    'COOLDOWN_ACTIVE' => l.problemCooldown(
      wait == null ? 30 : (wait.inHours / 24).ceil(),
    ),
    'REQUEST_CLOSED' => l.problemRequestClosed,
    'CONVERSATION_CLOSED' => l.conversationClosed,
    'PEOPLE_LIMIT_REACHED' => l.problemPeopleLimit,
    'TOO_MANY' => l.problemTooManyMethods,
    'WAIT_FOR_REPLY' => l.problemWaitForReply,
    'ROLE_NOT_ALLOWED' => l.problemRole,
    'LISTING_SUSPENDED' => l.problemListingSuspended,
    'OFFICIAL_LISTING' => l.problemOfficial,
    'ALREADY_CLAIMED' => l.problemClaimed,
    'LAST_OWNER' => l.problemLastOwner,
    'DUPLICATE' => l.problemDuplicate,
    'VALIDATION_FAILED' => l.problemCheckForm,
    _ => switch (error.failure) {
      ApiFailure.offline => l.offlineBody,
      ApiFailure.rateLimited when wait != null && wait.inMinutes > 1 =>
        l.problemWaitMinutes(wait.inMinutes + 1),
      ApiFailure.rateLimited => l.rateLimited,
      ApiFailure.signedOut => l.signInNeededBody,
      ApiFailure.notFound => l.problemGone,
      ApiFailure.server => l.errorBody,
    },
  };
}

void showNote(BuildContext context, String text) =>
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text)));

/// Runs [action] and explains a failure at the foot of the screen.
Future<bool> tryAction(
  BuildContext context,
  Future<void> Function() action, {
  Map<String, String> say = const {},
}) async {
  try {
    await action();
    return true;
  } on ApiException catch (e) {
    if (context.mounted) showNote(context, problemText(context, e, say: say));
    return false;
  }
}

Future<bool> confirm(
  BuildContext context, {
  required String title,
  required String body,
  required String action,
}) async =>
    await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(title),
        content: Text(body),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(L10n.of(context).cancel),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(action),
          ),
        ],
      ),
    ) ??
    false;

/// A button that waits for its own action, so one tap never counts twice.
class BusyButton extends StatefulWidget {
  const BusyButton(
    this.label, {
    super.key,
    required this.onPressed,
    this.icon,
    this.isMain = true,
  });

  final String label;
  final IconData? icon;
  final bool isMain;

  /// Null switches the button off.
  final Future<void> Function()? onPressed;

  @override
  State<BusyButton> createState() => _BusyButtonState();
}

class _BusyButtonState extends State<BusyButton> {
  var _busy = false;

  Future<void> _press() async {
    setState(() => _busy = true);
    try {
      await widget.onPressed!();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final onPressed = _busy || widget.onPressed == null ? null : _press;
    final icon = _busy
        ? const SizedBox.square(
            dimension: 20,
            child: CircularProgressIndicator(strokeWidth: 2.5),
          )
        : widget.icon == null
        ? null
        : Icon(widget.icon);
    final label = Text(widget.label, textAlign: TextAlign.center);
    return widget.isMain
        ? FilledButton.icon(onPressed: onPressed, icon: icon, label: label)
        : OutlinedButton.icon(onPressed: onPressed, icon: icon, label: label);
  }
}

/// A calm explanation next to the choice it belongs to.
class NoteBox extends StatelessWidget {
  const NoteBox(this.text, {super.key, this.icon = Icons.info_outline})
    : isWarning = false;

  const NoteBox.warning(
    this.text, {
    super.key,
    this.icon = Icons.warning_amber_rounded,
  }) : isWarning = true;

  final String text;
  final IconData icon;
  final bool isWarning;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(
      color: isWarning ? AppColors.attentionSoft : AppColors.actionSoft,
      borderRadius: AppRadius.control,
    ),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 10,
      children: [
        ExcludeSemantics(child: Icon(icon, size: 22)),
        Expanded(
          child: Text(text, style: Theme.of(context).textTheme.bodyMedium),
        ),
      ],
    ),
  );
}

/// First letter of a name on a pale circle.
class Initial extends StatelessWidget {
  const Initial(this.name, {super.key, this.size = 44});

  final String name;
  final double size;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: CircleAvatar(
      radius: size / 2,
      backgroundColor: AppColors.actionSoft,
      child: Text(
        name.isEmpty ? '?' : name.characters.first.toUpperCase(),
        textScaler: TextScaler.noScaling,
        style: Theme.of(context).textTheme.titleLarge!
            .copyWith(fontSize: size * 0.45, color: AppColors.actionStrong),
      ),
    ),
  );
}

/// The name to show for someone, also after they have removed their profile.
String nameOf(L10n l, PersonRef person) =>
    person.name.isEmpty ? l.unknownPerson : person.name;

/// A list that loads page by page and can be pulled to refresh.
class PagedList<T> extends StatefulWidget {
  const PagedList({
    super.key,
    required this.load,
    required this.itemBuilder,
    required this.empty,
    required this.onError,
  });

  final Future<Paged<T>> Function(String? cursor) load;

  /// The second argument loads the whole list again, after a change.
  final Widget Function(T item, Future<void> Function() reload) itemBuilder;
  final Widget empty;
  final Widget Function(Object error, VoidCallback retry) onError;

  @override
  State<PagedList<T>> createState() => _PagedListState<T>();
}

class _PagedListState<T> extends State<PagedList<T>> {
  var _items = <T>[];
  String? _next;
  Object? _error;
  var _loaded = false;

  /// Grows with each reload, so a slow old answer never replaces a newer one.
  var _run = 0;

  @override
  void initState() {
    super.initState();
    _reload();
  }

  Future<void> _reload() async {
    final run = ++_run;
    try {
      final page = await widget.load(null);
      if (!mounted || run != _run) return;
      setState(() {
        _items = page.items;
        _next = page.nextCursor;
        _error = null;
        _loaded = true;
      });
    } on ApiException catch (e) {
      if (mounted && run == _run) setState(() => _error = e);
    }
  }

  Future<void> _more() => tryAction(context, () async {
    final run = _run;
    final page = await widget.load(_next);
    if (!mounted || run != _run) return;
    setState(() {
      _items = [..._items, ...page.items];
      _next = page.nextCursor;
    });
  });

  @override
  Widget build(BuildContext context) {
    if (_error != null) {
      return widget.onError(_error!, () {
        setState(() => _error = null);
        _reload();
      });
    }
    if (!_loaded) return const Center(child: CircularProgressIndicator());
    return RefreshIndicator(
      onRefresh: _reload,
      child: _items.isEmpty
          ? CustomScrollView(
              slivers: [
                SliverFillRemaining(hasScrollBody: false, child: widget.empty),
              ],
            )
          : ListView.separated(
              padding: pagePadding(context),
              itemCount: _items.length + (_next == null ? 0 : 1),
              separatorBuilder: (_, _) => const SizedBox(height: 8),
              itemBuilder: (context, i) => i == _items.length
                  ? BusyButton(
                      L10n.of(context).loadMore,
                      isMain: false,
                      onPressed: _more,
                    )
                  : widget.itemBuilder(_items[i], _reload),
            ),
    );
  }
}

/// "₹400 to ₹600", or null without a price.
String? priceText(L10n l, int? min, int? max) {
  String rupees(int paise) => NumberFormat.currency(
    locale: 'en_IN',
    symbol: '₹',
    decimalDigits: paise % 100 == 0 ? 0 : 2,
  ).format(paise / 100);
  return switch ((min, max)) {
    (final min?, final max?) when min == max => rupees(min),
    (final min?, final max?) => l.priceRange(rupees(min), rupees(max)),
    (final min?, null) => l.priceFrom(rupees(min)),
    (null, final max?) => l.priceUpTo(rupees(max)),
    _ => null,
  };
}

/// "9:00 AM" for minutes after midnight.
String clockText(BuildContext context, int minute) =>
    DateFormat.jm(context.language)
        .format(DateTime(2000, 1, 1, 0, minute % 1440))
        // The app's font has no narrow space, which intl puts before AM and PM.
        .replaceAll('\u202f', ' ');

/// 0 is Sunday.
String dayName(BuildContext context, int day) =>
    DateFormat.EEEE(context.language).dateSymbols.STANDALONEWEEKDAYS[day];

const spokenLanguages = ['hi', 'en', 'ur', 'bho', 'awa', 'bn', 'pa', 'mr'];

String languageLabel(L10n l, String code) => switch (code) {
  'hi' => l.languageHindi,
  'en' => l.languageEnglish,
  'ur' => l.languageUrdu,
  'bho' => l.languageBhojpuri,
  'awa' => l.languageAwadhi,
  'bn' => l.languageBengali,
  'pa' => l.languagePunjabi,
  'mr' => l.languageMarathi,
  _ => code,
};

String modeLabel(L10n l, String mode) => switch (mode) {
  'ON_SITE' => l.modeOnSite,
  'REMOTE' => l.modeRemote,
  _ => l.modeBoth,
};

String purposeLabel(L10n l, String purpose) => switch (purpose) {
  'HIRE_SERVICE' => l.purposeHire,
  'PROFESSIONAL_ENQUIRY' => l.purposeProfessional,
  'MENTORSHIP' => l.purposeMentorship,
  'RECONNECT' => l.purposeReconnect,
  'COMMUNITY' => l.purposeCommunity,
  'COMMERCIAL_OFFER' => l.purposeOffer,
  _ => l.purposeOfficial,
};

String kindLabel(L10n l, String kind) => switch (kind) {
  'PHONE' => l.kindPhone,
  'WHATSAPP' => 'WhatsApp',
  _ => l.kindEmail,
};

IconData kindIcon(String kind) => switch (kind) {
  'PHONE' => Icons.call_outlined,
  'WHATSAPP' => Icons.chat_outlined,
  _ => Icons.mail_outline,
};

/// The parts of a profile that have their own setting, in the order of the form.
const profileFields = [
  'PROFESSION',
  'SKILLS',
  'QUALIFICATIONS',
  'EXPERIENCE',
  'LANGUAGES',
  'LOCATION',
  'AVAILABILITY',
  'PRICING',
];

String fieldLabel(L10n l, String field) => switch (field) {
  'DISPLAY_NAME' => l.fieldName,
  'PROFESSION' => l.fieldWork,
  'SKILLS' => l.fieldSkills,
  'QUALIFICATIONS' => l.fieldQualifications,
  'EXPERIENCE' => l.fieldExperience,
  'LANGUAGES' => l.fieldLanguages,
  'LOCATION' => l.fieldPlace,
  'AVAILABILITY' => l.fieldAvailability,
  'PRICING' => l.fieldPrices,
  _ => field,
};
