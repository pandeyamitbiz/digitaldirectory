import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'app_localizations_en.dart';
import 'app_localizations_hi.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of L10n
/// returned by `L10n.of(context)`.
///
/// Applications need to include `L10n.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: L10n.localizationsDelegates,
///   supportedLocales: L10n.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the L10n.supportedLocales
/// property.
abstract class L10n {
  L10n(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static L10n of(BuildContext context) {
    return Localizations.of<L10n>(context, L10n)!;
  }

  static const LocalizationsDelegate<L10n> delegate = _L10nDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegates.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        ...GlobalMaterialLocalizations.delegates,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('en'),
    Locale('hi'),
  ];

  /// No description provided for @appTitle.
  ///
  /// In en, this message translates to:
  /// **'Digital Directory'**
  String get appTitle;

  /// No description provided for @navHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get navHome;

  /// No description provided for @navSearch.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get navSearch;

  /// No description provided for @navResponsible.
  ///
  /// In en, this message translates to:
  /// **'Offices'**
  String get navResponsible;

  /// No description provided for @navEmergency.
  ///
  /// In en, this message translates to:
  /// **'Emergency'**
  String get navEmergency;

  /// No description provided for @language.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get language;

  /// No description provided for @sampleBanner.
  ///
  /// In en, this message translates to:
  /// **'Sample data. Do not use these numbers.'**
  String get sampleBanner;

  /// No description provided for @retry.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get retry;

  /// No description provided for @offlineTitle.
  ///
  /// In en, this message translates to:
  /// **'You are offline'**
  String get offlineTitle;

  /// No description provided for @offlineBody.
  ///
  /// In en, this message translates to:
  /// **'Check your connection and try again.'**
  String get offlineBody;

  /// No description provided for @errorTitle.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong'**
  String get errorTitle;

  /// No description provided for @errorBody.
  ///
  /// In en, this message translates to:
  /// **'Please try again in a moment.'**
  String get errorBody;

  /// No description provided for @rateLimited.
  ///
  /// In en, this message translates to:
  /// **'Too many requests. Wait a minute and try again.'**
  String get rateLimited;

  /// No description provided for @notAvailable.
  ///
  /// In en, this message translates to:
  /// **'This listing is not available.'**
  String get notAvailable;

  /// No description provided for @searchHint.
  ///
  /// In en, this message translates to:
  /// **'Search a service, office or problem'**
  String get searchHint;

  /// No description provided for @choosePlace.
  ///
  /// In en, this message translates to:
  /// **'Choose your place'**
  String get choosePlace;

  /// No description provided for @changePlace.
  ///
  /// In en, this message translates to:
  /// **'Change place'**
  String get changePlace;

  /// No description provided for @useThisPlace.
  ///
  /// In en, this message translates to:
  /// **'Use {place}'**
  String useThisPlace(String place);

  /// No description provided for @categories.
  ///
  /// In en, this message translates to:
  /// **'Categories'**
  String get categories;

  /// No description provided for @emergencyCardTitle.
  ///
  /// In en, this message translates to:
  /// **'Emergency contacts'**
  String get emergencyCardTitle;

  /// No description provided for @emergencyCardBody.
  ///
  /// In en, this message translates to:
  /// **'Saved on this phone for offline use'**
  String get emergencyCardBody;

  /// No description provided for @responsibleCardTitle.
  ///
  /// In en, this message translates to:
  /// **'Who is responsible?'**
  String get responsibleCardTitle;

  /// No description provided for @responsibleCardBody.
  ///
  /// In en, this message translates to:
  /// **'Find the office for streetlights, water, pensions and more'**
  String get responsibleCardBody;

  /// No description provided for @checkCardTitle.
  ///
  /// In en, this message translates to:
  /// **'Check an official contact'**
  String get checkCardTitle;

  /// No description provided for @checkCardBody.
  ///
  /// In en, this message translates to:
  /// **'See if a number, email or website is in the official directory'**
  String get checkCardBody;

  /// No description provided for @recentSearches.
  ///
  /// In en, this message translates to:
  /// **'Recent searches'**
  String get recentSearches;

  /// No description provided for @clearHistory.
  ///
  /// In en, this message translates to:
  /// **'Clear'**
  String get clearHistory;

  /// No description provided for @recentPrivacy.
  ///
  /// In en, this message translates to:
  /// **'Recent searches stay on this phone.'**
  String get recentPrivacy;

  /// No description provided for @noResultsTitle.
  ///
  /// In en, this message translates to:
  /// **'No results'**
  String get noResultsTitle;

  /// No description provided for @noResultsBody.
  ///
  /// In en, this message translates to:
  /// **'Try other words or a wider place.'**
  String get noResultsBody;

  /// No description provided for @contactPatternBody.
  ///
  /// In en, this message translates to:
  /// **'Search does not look up phone numbers, emails or ID numbers. To check an official contact, use the check screen.'**
  String get contactPatternBody;

  /// No description provided for @understoodAs.
  ///
  /// In en, this message translates to:
  /// **'Showing: {what}'**
  String understoodAs(String what);

  /// No description provided for @filterVerified.
  ///
  /// In en, this message translates to:
  /// **'Verified'**
  String get filterVerified;

  /// No description provided for @filterOpenNow.
  ///
  /// In en, this message translates to:
  /// **'Open now'**
  String get filterOpenNow;

  /// No description provided for @filterAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get filterAll;

  /// No description provided for @filterBusinesses.
  ///
  /// In en, this message translates to:
  /// **'Businesses'**
  String get filterBusinesses;

  /// No description provided for @filterOffices.
  ///
  /// In en, this message translates to:
  /// **'Offices'**
  String get filterOffices;

  /// No description provided for @loadMore.
  ///
  /// In en, this message translates to:
  /// **'Show more'**
  String get loadMore;

  /// No description provided for @openNow.
  ///
  /// In en, this message translates to:
  /// **'Open now'**
  String get openNow;

  /// No description provided for @closedNow.
  ///
  /// In en, this message translates to:
  /// **'Closed now'**
  String get closedNow;

  /// No description provided for @verifiedOn.
  ///
  /// In en, this message translates to:
  /// **'Verified {date}'**
  String verifiedOn(String date);

  /// No description provided for @checkedOn.
  ///
  /// In en, this message translates to:
  /// **'Last checked {date}'**
  String checkedOn(String date);

  /// No description provided for @dueForReview.
  ///
  /// In en, this message translates to:
  /// **'Due for a new check'**
  String get dueForReview;

  /// No description provided for @expiredInfo.
  ///
  /// In en, this message translates to:
  /// **'May be out of date. Confirm before you rely on it.'**
  String get expiredInfo;

  /// No description provided for @source.
  ///
  /// In en, this message translates to:
  /// **'Source: {name}'**
  String source(String name);

  /// No description provided for @contact.
  ///
  /// In en, this message translates to:
  /// **'Contact'**
  String get contact;

  /// No description provided for @call.
  ///
  /// In en, this message translates to:
  /// **'Call'**
  String get call;

  /// No description provided for @callName.
  ///
  /// In en, this message translates to:
  /// **'Call {name}, {number}'**
  String callName(String name, String number);

  /// No description provided for @openWebsite.
  ///
  /// In en, this message translates to:
  /// **'Open website'**
  String get openWebsite;

  /// No description provided for @sendEmail.
  ///
  /// In en, this message translates to:
  /// **'Send email'**
  String get sendEmail;

  /// No description provided for @couldNotOpen.
  ///
  /// In en, this message translates to:
  /// **'No app on this phone can open this: {value}'**
  String couldNotOpen(String value);

  /// No description provided for @services.
  ///
  /// In en, this message translates to:
  /// **'Services'**
  String get services;

  /// No description provided for @priceFrom.
  ///
  /// In en, this message translates to:
  /// **'From {min}'**
  String priceFrom(String min);

  /// No description provided for @priceRange.
  ///
  /// In en, this message translates to:
  /// **'{min} to {max}'**
  String priceRange(String min, String max);

  /// No description provided for @hours.
  ///
  /// In en, this message translates to:
  /// **'Opening hours'**
  String get hours;

  /// No description provided for @closed.
  ///
  /// In en, this message translates to:
  /// **'Closed'**
  String get closed;

  /// No description provided for @closesNextDay.
  ///
  /// In en, this message translates to:
  /// **'{time} next day'**
  String closesNextDay(String time);

  /// No description provided for @allDay.
  ///
  /// In en, this message translates to:
  /// **'Open 24 hours'**
  String get allDay;

  /// No description provided for @address.
  ///
  /// In en, this message translates to:
  /// **'Address'**
  String get address;

  /// No description provided for @posts.
  ///
  /// In en, this message translates to:
  /// **'Official posts'**
  String get posts;

  /// No description provided for @currentOfficer.
  ///
  /// In en, this message translates to:
  /// **'Current holder: {name}'**
  String currentOfficer(String name);

  /// No description provided for @howToComplain.
  ///
  /// In en, this message translates to:
  /// **'How to complain'**
  String get howToComplain;

  /// No description provided for @escalation.
  ///
  /// In en, this message translates to:
  /// **'If it is not solved'**
  String get escalation;

  /// No description provided for @escalationStart.
  ///
  /// In en, this message translates to:
  /// **'Start here'**
  String get escalationStart;

  /// No description provided for @escalationAfter.
  ///
  /// In en, this message translates to:
  /// **'{days, plural, =1{After 1 day} other{After {days} days}}'**
  String escalationAfter(int days);

  /// No description provided for @chooseProblem.
  ///
  /// In en, this message translates to:
  /// **'What is the problem?'**
  String get chooseProblem;

  /// No description provided for @problemHint.
  ///
  /// In en, this message translates to:
  /// **'Describe it, such as \"streetlight not working\"'**
  String get problemHint;

  /// No description provided for @needsPlaceTitle.
  ///
  /// In en, this message translates to:
  /// **'Which place?'**
  String get needsPlaceTitle;

  /// No description provided for @needsPlaceBody.
  ///
  /// In en, this message translates to:
  /// **'The office depends on the place. Choose your town, village or ward.'**
  String get needsPlaceBody;

  /// No description provided for @noOfficeTitle.
  ///
  /// In en, this message translates to:
  /// **'No office listed yet'**
  String get noOfficeTitle;

  /// No description provided for @noOfficeBody.
  ///
  /// In en, this message translates to:
  /// **'We do not have a checked record for this problem and place.'**
  String get noOfficeBody;

  /// No description provided for @officialContacts.
  ///
  /// In en, this message translates to:
  /// **'Official'**
  String get officialContacts;

  /// No description provided for @commercialContacts.
  ///
  /// In en, this message translates to:
  /// **'Private providers'**
  String get commercialContacts;

  /// No description provided for @commercialNote.
  ///
  /// In en, this message translates to:
  /// **'These are businesses, not government services. Ask the price first.'**
  String get commercialNote;

  /// No description provided for @offlineCopy.
  ///
  /// In en, this message translates to:
  /// **'Offline copy saved {date}'**
  String offlineCopy(String date);

  /// No description provided for @offlineStale.
  ///
  /// In en, this message translates to:
  /// **'This copy is more than 30 days old. Numbers may have changed.'**
  String get offlineStale;

  /// No description provided for @noEmergencyTitle.
  ///
  /// In en, this message translates to:
  /// **'No emergency contacts yet'**
  String get noEmergencyTitle;

  /// No description provided for @noEmergencyBody.
  ///
  /// In en, this message translates to:
  /// **'No checked numbers are available for this place.'**
  String get noEmergencyBody;

  /// No description provided for @available24x7.
  ///
  /// In en, this message translates to:
  /// **'24 hours'**
  String get available24x7;

  /// No description provided for @checkHint.
  ///
  /// In en, this message translates to:
  /// **'Phone number, email or website'**
  String get checkHint;

  /// No description provided for @check.
  ///
  /// In en, this message translates to:
  /// **'Check'**
  String get check;

  /// No description provided for @isOfficial.
  ///
  /// In en, this message translates to:
  /// **'In the official directory'**
  String get isOfficial;

  /// No description provided for @notOfficial.
  ///
  /// In en, this message translates to:
  /// **'Not in the official directory'**
  String get notOfficial;

  /// No description provided for @updateTitle.
  ///
  /// In en, this message translates to:
  /// **'Update needed'**
  String get updateTitle;

  /// No description provided for @updateBody.
  ///
  /// In en, this message translates to:
  /// **'This version is no longer supported. Update the app from the store.'**
  String get updateBody;

  /// No description provided for @appTagline.
  ///
  /// In en, this message translates to:
  /// **'Public services, offices and businesses near you'**
  String get appTagline;

  /// No description provided for @chooseLanguage.
  ///
  /// In en, this message translates to:
  /// **'Choose your language'**
  String get chooseLanguage;

  /// No description provided for @languageLater.
  ///
  /// In en, this message translates to:
  /// **'You can change this later on the home screen.'**
  String get languageLater;

  /// No description provided for @homeTitle.
  ///
  /// In en, this message translates to:
  /// **'What do you need help with?'**
  String get homeTitle;

  /// No description provided for @homeProblems.
  ///
  /// In en, this message translates to:
  /// **'Who handles this problem?'**
  String get homeProblems;

  /// No description provided for @seeAll.
  ///
  /// In en, this message translates to:
  /// **'See all'**
  String get seeAll;

  /// No description provided for @allCategories.
  ///
  /// In en, this message translates to:
  /// **'All categories'**
  String get allCategories;

  /// No description provided for @trustNote.
  ///
  /// In en, this message translates to:
  /// **'No account needed. Listings show when they were last checked.'**
  String get trustNote;

  /// No description provided for @searchFor.
  ///
  /// In en, this message translates to:
  /// **'Search for \"{text}\"'**
  String searchFor(String text);

  /// No description provided for @suggestionProblem.
  ///
  /// In en, this message translates to:
  /// **'Find the responsible office'**
  String get suggestionProblem;

  /// No description provided for @suggestionCategory.
  ///
  /// In en, this message translates to:
  /// **'Category'**
  String get suggestionCategory;

  /// No description provided for @clearText.
  ///
  /// In en, this message translates to:
  /// **'Clear text'**
  String get clearText;

  /// No description provided for @clearFilters.
  ///
  /// In en, this message translates to:
  /// **'Clear filters'**
  String get clearFilters;

  /// No description provided for @loading.
  ///
  /// In en, this message translates to:
  /// **'Loading'**
  String get loading;

  /// No description provided for @copyValue.
  ///
  /// In en, this message translates to:
  /// **'Copy {value}'**
  String copyValue(String value);

  /// No description provided for @copied.
  ///
  /// In en, this message translates to:
  /// **'Copied'**
  String get copied;

  /// No description provided for @paste.
  ///
  /// In en, this message translates to:
  /// **'Paste'**
  String get paste;

  /// No description provided for @today.
  ///
  /// In en, this message translates to:
  /// **'Today'**
  String get today;

  /// No description provided for @openMap.
  ///
  /// In en, this message translates to:
  /// **'Open in maps'**
  String get openMap;

  /// No description provided for @savedOffline.
  ///
  /// In en, this message translates to:
  /// **'Official contacts are saved on this phone and work without internet.'**
  String get savedOffline;

  /// No description provided for @findPlace.
  ///
  /// In en, this message translates to:
  /// **'Find a place'**
  String get findPlace;

  /// No description provided for @noPlaceMatch.
  ///
  /// In en, this message translates to:
  /// **'No place with this name here'**
  String get noPlaceMatch;

  /// No description provided for @responsibleOffice.
  ///
  /// In en, this message translates to:
  /// **'Responsible office'**
  String get responsibleOffice;
}

class _L10nDelegate extends LocalizationsDelegate<L10n> {
  const _L10nDelegate();

  @override
  Future<L10n> load(Locale locale) {
    return SynchronousFuture<L10n>(lookupL10n(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['en', 'hi'].contains(locale.languageCode);

  @override
  bool shouldReload(_L10nDelegate old) => false;
}

L10n lookupL10n(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return L10nEn();
    case 'hi':
      return L10nHi();
  }

  throw FlutterError(
    'L10n.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
