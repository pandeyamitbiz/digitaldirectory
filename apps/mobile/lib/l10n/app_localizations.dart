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

  /// No description provided for @aboutYou.
  ///
  /// In en, this message translates to:
  /// **'About you'**
  String get aboutYou;

  /// No description provided for @accept.
  ///
  /// In en, this message translates to:
  /// **'Accept'**
  String get accept;

  /// No description provided for @account.
  ///
  /// In en, this message translates to:
  /// **'Your account'**
  String get account;

  /// No description provided for @addArea.
  ///
  /// In en, this message translates to:
  /// **'Add an area'**
  String get addArea;

  /// No description provided for @addContactDetail.
  ///
  /// In en, this message translates to:
  /// **'Add a number or email'**
  String get addContactDetail;

  /// No description provided for @addService.
  ///
  /// In en, this message translates to:
  /// **'Add a service'**
  String get addService;

  /// No description provided for @addSkill.
  ///
  /// In en, this message translates to:
  /// **'Add a skill'**
  String get addSkill;

  /// No description provided for @agreeAndSave.
  ///
  /// In en, this message translates to:
  /// **'Agree and save'**
  String get agreeAndSave;

  /// No description provided for @allowMessages.
  ///
  /// In en, this message translates to:
  /// **'Allow messages in the app'**
  String get allowMessages;

  /// No description provided for @allowMessagesBody.
  ///
  /// In en, this message translates to:
  /// **'You can write to each other without sharing a number.'**
  String get allowMessagesBody;

  /// No description provided for @alsoBlock.
  ///
  /// In en, this message translates to:
  /// **'Also block this person'**
  String get alsoBlock;

  /// No description provided for @answerBy.
  ///
  /// In en, this message translates to:
  /// **'Answer due by {date}'**
  String answerBy(String date);

  /// No description provided for @askExplained.
  ///
  /// In en, this message translates to:
  /// **'They will see the name \"{name}\" and your message. Your number is not shown.'**
  String askExplained(String name);

  /// No description provided for @askTitle.
  ///
  /// In en, this message translates to:
  /// **'Ask {name} for contact'**
  String askTitle(String name);

  /// No description provided for @askToContact.
  ///
  /// In en, this message translates to:
  /// **'Ask to contact'**
  String get askToContact;

  /// No description provided for @audienceContacts.
  ///
  /// In en, this message translates to:
  /// **'My contacts'**
  String get audienceContacts;

  /// No description provided for @audienceEveryone.
  ///
  /// In en, this message translates to:
  /// **'Anyone signed in'**
  String get audienceEveryone;

  /// No description provided for @audienceOnlyMe.
  ///
  /// In en, this message translates to:
  /// **'Only me'**
  String get audienceOnlyMe;

  /// No description provided for @block.
  ///
  /// In en, this message translates to:
  /// **'Block'**
  String get block;

  /// No description provided for @blockBody.
  ///
  /// In en, this message translates to:
  /// **'You will not see each other, and anything you shared stops. They are not told.'**
  String get blockBody;

  /// No description provided for @blockTitle.
  ///
  /// In en, this message translates to:
  /// **'Block this person?'**
  String get blockTitle;

  /// No description provided for @blockedDone.
  ///
  /// In en, this message translates to:
  /// **'Blocked'**
  String get blockedDone;

  /// No description provided for @blockedTitle.
  ///
  /// In en, this message translates to:
  /// **'Blocked people'**
  String get blockedTitle;

  /// No description provided for @browser.
  ///
  /// In en, this message translates to:
  /// **'Browser'**
  String get browser;

  /// No description provided for @cancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancel;

  /// No description provided for @changeNumber.
  ///
  /// In en, this message translates to:
  /// **'Change number'**
  String get changeNumber;

  /// No description provided for @codeLabel.
  ///
  /// In en, this message translates to:
  /// **'6-digit code'**
  String get codeLabel;

  /// No description provided for @codeSecret.
  ///
  /// In en, this message translates to:
  /// **'Never tell this code to anyone. Our team will not ask for it.'**
  String get codeSecret;

  /// No description provided for @codeSent.
  ///
  /// In en, this message translates to:
  /// **'We sent a code to {phone}. It works for 5 minutes.'**
  String codeSent(String phone);

  /// No description provided for @consentField.
  ///
  /// In en, this message translates to:
  /// **'{field} is visible to others'**
  String consentField(String field);

  /// No description provided for @consentFindable.
  ///
  /// In en, this message translates to:
  /// **'People can find your profile'**
  String get consentFindable;

  /// No description provided for @consentLine.
  ///
  /// In en, this message translates to:
  /// **'By saving, you agree that the parts you opened are shown to the people you chose. You can take this back at any time.'**
  String get consentLine;

  /// No description provided for @consentOther.
  ///
  /// In en, this message translates to:
  /// **'Another agreement'**
  String get consentOther;

  /// No description provided for @consentSharing.
  ///
  /// In en, this message translates to:
  /// **'A contact detail is shared with someone'**
  String get consentSharing;

  /// No description provided for @consentsBody.
  ///
  /// In en, this message translates to:
  /// **'Taking one back works at once.'**
  String get consentsBody;

  /// No description provided for @consentsTitle.
  ///
  /// In en, this message translates to:
  /// **'What you agreed to'**
  String get consentsTitle;

  /// No description provided for @contactAndRequests.
  ///
  /// In en, this message translates to:
  /// **'Contact'**
  String get contactAndRequests;

  /// No description provided for @contactDetailsPrivate.
  ///
  /// In en, this message translates to:
  /// **'Nobody sees these in your profile. You choose what to share each time you accept a request.'**
  String get contactDetailsPrivate;

  /// No description provided for @contactNeverShown.
  ///
  /// In en, this message translates to:
  /// **'Your phone number and email are never part of your profile.'**
  String get contactNeverShown;

  /// No description provided for @contactRequest.
  ///
  /// In en, this message translates to:
  /// **'Contact request'**
  String get contactRequest;

  /// No description provided for @contactSince.
  ///
  /// In en, this message translates to:
  /// **'Contact since {date}'**
  String contactSince(String date);

  /// No description provided for @conversationClosed.
  ///
  /// In en, this message translates to:
  /// **'This conversation is closed.'**
  String get conversationClosed;

  /// No description provided for @createProfile.
  ///
  /// In en, this message translates to:
  /// **'Create a profile'**
  String get createProfile;

  /// No description provided for @dataAccess.
  ///
  /// In en, this message translates to:
  /// **'A copy of my data'**
  String get dataAccess;

  /// No description provided for @dataAnswered.
  ///
  /// In en, this message translates to:
  /// **'Answered'**
  String get dataAnswered;

  /// No description provided for @dataAsk.
  ///
  /// In en, this message translates to:
  /// **'Make a data request'**
  String get dataAsk;

  /// No description provided for @dataBody.
  ///
  /// In en, this message translates to:
  /// **'Ask for a copy of your data, a correction, or make a complaint. A person will answer.'**
  String get dataBody;

  /// No description provided for @dataCorrection.
  ///
  /// In en, this message translates to:
  /// **'Correct something'**
  String get dataCorrection;

  /// No description provided for @dataDetails.
  ///
  /// In en, this message translates to:
  /// **'Details (optional)'**
  String get dataDetails;

  /// No description provided for @dataErasure.
  ///
  /// In en, this message translates to:
  /// **'Erase my data'**
  String get dataErasure;

  /// No description provided for @dataGrievance.
  ///
  /// In en, this message translates to:
  /// **'A complaint'**
  String get dataGrievance;

  /// No description provided for @dataNomination.
  ///
  /// In en, this message translates to:
  /// **'Name someone to act for me'**
  String get dataNomination;

  /// No description provided for @dataTitle.
  ///
  /// In en, this message translates to:
  /// **'Your data'**
  String get dataTitle;

  /// No description provided for @deleteAccount.
  ///
  /// In en, this message translates to:
  /// **'Delete account'**
  String get deleteAccount;

  /// No description provided for @deleteConfirm.
  ///
  /// In en, this message translates to:
  /// **'Confirm with a code'**
  String get deleteConfirm;

  /// No description provided for @deleteDone.
  ///
  /// In en, this message translates to:
  /// **'Your account is hidden'**
  String get deleteDone;

  /// No description provided for @deleteDoneBody.
  ///
  /// In en, this message translates to:
  /// **'It will be erased on {date}. To keep it, sign in before then.'**
  String deleteDoneBody(String date);

  /// No description provided for @deleteKept.
  ///
  /// In en, this message translates to:
  /// **'We keep a record of your agreements, the security log and reported messages, as the law requires.'**
  String get deleteKept;

  /// No description provided for @deleteLater.
  ///
  /// In en, this message translates to:
  /// **'After 7 days your profiles, contacts and messages are erased. Sign in before then to keep the account.'**
  String get deleteLater;

  /// No description provided for @deleteNow.
  ///
  /// In en, this message translates to:
  /// **'Your profiles disappear at once and everything you shared stops.'**
  String get deleteNow;

  /// No description provided for @devices.
  ///
  /// In en, this message translates to:
  /// **'Signed-in devices'**
  String get devices;

  /// No description provided for @devicesBody.
  ///
  /// In en, this message translates to:
  /// **'Sign out a device you do not use or do not know.'**
  String get devicesBody;

  /// No description provided for @edit.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get edit;

  /// No description provided for @emailInvalid.
  ///
  /// In en, this message translates to:
  /// **'Check the email address.'**
  String get emailInvalid;

  /// No description provided for @endedConsents.
  ///
  /// In en, this message translates to:
  /// **'Taken back ({count})'**
  String endedConsents(int count);

  /// No description provided for @endedOn.
  ///
  /// In en, this message translates to:
  /// **'Ended {date}'**
  String endedOn(String date);

  /// No description provided for @fieldAbout.
  ///
  /// In en, this message translates to:
  /// **'More about your work'**
  String get fieldAbout;

  /// No description provided for @fieldAvailability.
  ///
  /// In en, this message translates to:
  /// **'Working hours and mode'**
  String get fieldAvailability;

  /// No description provided for @fieldExperience.
  ///
  /// In en, this message translates to:
  /// **'Experience'**
  String get fieldExperience;

  /// No description provided for @fieldHeadline.
  ///
  /// In en, this message translates to:
  /// **'One line about you'**
  String get fieldHeadline;

  /// No description provided for @fieldInvalid.
  ///
  /// In en, this message translates to:
  /// **'Check this field.'**
  String get fieldInvalid;

  /// No description provided for @fieldLanguages.
  ///
  /// In en, this message translates to:
  /// **'Languages'**
  String get fieldLanguages;

  /// No description provided for @fieldName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get fieldName;

  /// No description provided for @fieldPlace.
  ///
  /// In en, this message translates to:
  /// **'Place'**
  String get fieldPlace;

  /// No description provided for @fieldPrices.
  ///
  /// In en, this message translates to:
  /// **'Prices'**
  String get fieldPrices;

  /// No description provided for @fieldProfession.
  ///
  /// In en, this message translates to:
  /// **'Your work, such as electrician'**
  String get fieldProfession;

  /// No description provided for @fieldQualifications.
  ///
  /// In en, this message translates to:
  /// **'Qualifications'**
  String get fieldQualifications;

  /// No description provided for @fieldSkills.
  ///
  /// In en, this message translates to:
  /// **'Skills'**
  String get fieldSkills;

  /// No description provided for @fieldWork.
  ///
  /// In en, this message translates to:
  /// **'Work and about'**
  String get fieldWork;

  /// No description provided for @filterPeople.
  ///
  /// In en, this message translates to:
  /// **'People'**
  String get filterPeople;

  /// No description provided for @findSkill.
  ///
  /// In en, this message translates to:
  /// **'Find a skill'**
  String get findSkill;

  /// No description provided for @forDays.
  ///
  /// In en, this message translates to:
  /// **'{days, plural, other{For {days} days}}'**
  String forDays(int days);

  /// No description provided for @fromTime.
  ///
  /// In en, this message translates to:
  /// **'From {time}'**
  String fromTime(String time);

  /// No description provided for @fromYou.
  ///
  /// In en, this message translates to:
  /// **'From you'**
  String get fromYou;

  /// No description provided for @givenOn.
  ///
  /// In en, this message translates to:
  /// **'Given {date}'**
  String givenOn(String date);

  /// No description provided for @iAmAdult.
  ///
  /// In en, this message translates to:
  /// **'I am 18 or older'**
  String get iAmAdult;

  /// No description provided for @inbox.
  ///
  /// In en, this message translates to:
  /// **'Requests and contacts'**
  String get inbox;

  /// No description provided for @inboxBody.
  ///
  /// In en, this message translates to:
  /// **'Requests, shared details and messages'**
  String get inboxBody;

  /// No description provided for @kindEmail.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get kindEmail;

  /// No description provided for @kindPhone.
  ///
  /// In en, this message translates to:
  /// **'Phone'**
  String get kindPhone;

  /// No description provided for @labelOptional.
  ///
  /// In en, this message translates to:
  /// **'Label, such as shop (optional)'**
  String get labelOptional;

  /// No description provided for @languageAwadhi.
  ///
  /// In en, this message translates to:
  /// **'Awadhi'**
  String get languageAwadhi;

  /// No description provided for @languageBengali.
  ///
  /// In en, this message translates to:
  /// **'Bengali'**
  String get languageBengali;

  /// No description provided for @languageBhojpuri.
  ///
  /// In en, this message translates to:
  /// **'Bhojpuri'**
  String get languageBhojpuri;

  /// No description provided for @languageEnglish.
  ///
  /// In en, this message translates to:
  /// **'English'**
  String get languageEnglish;

  /// No description provided for @languageHindi.
  ///
  /// In en, this message translates to:
  /// **'Hindi'**
  String get languageHindi;

  /// No description provided for @languageMarathi.
  ///
  /// In en, this message translates to:
  /// **'Marathi'**
  String get languageMarathi;

  /// No description provided for @languagePunjabi.
  ///
  /// In en, this message translates to:
  /// **'Punjabi'**
  String get languagePunjabi;

  /// No description provided for @languageUrdu.
  ///
  /// In en, this message translates to:
  /// **'Urdu'**
  String get languageUrdu;

  /// No description provided for @lastUsed.
  ///
  /// In en, this message translates to:
  /// **'Last used {date}'**
  String lastUsed(String date);

  /// No description provided for @letPeopleFindMe.
  ///
  /// In en, this message translates to:
  /// **'Let people find me'**
  String get letPeopleFindMe;

  /// No description provided for @letPeopleFindMeBody.
  ///
  /// In en, this message translates to:
  /// **'Your name and the parts you open appear in search for people who are signed in.'**
  String get letPeopleFindMeBody;

  /// No description provided for @messageOptional.
  ///
  /// In en, this message translates to:
  /// **'Message (optional)'**
  String get messageOptional;

  /// No description provided for @messageRemoved.
  ///
  /// In en, this message translates to:
  /// **'This message was removed.'**
  String get messageRemoved;

  /// No description provided for @messageSafety.
  ///
  /// In en, this message translates to:
  /// **'Never send a code, a PIN or money in advance. Hold a message to report it.'**
  String get messageSafety;

  /// No description provided for @modeBoth.
  ///
  /// In en, this message translates to:
  /// **'Visits and remote'**
  String get modeBoth;

  /// No description provided for @modeOnSite.
  ///
  /// In en, this message translates to:
  /// **'In person'**
  String get modeOnSite;

  /// No description provided for @modeRemote.
  ///
  /// In en, this message translates to:
  /// **'Remote'**
  String get modeRemote;

  /// No description provided for @moreActions.
  ///
  /// In en, this message translates to:
  /// **'More'**
  String get moreActions;

  /// No description provided for @myContactDetails.
  ///
  /// In en, this message translates to:
  /// **'My numbers and email'**
  String get myContactDetails;

  /// No description provided for @myContactDetailsBody.
  ///
  /// In en, this message translates to:
  /// **'Private until you share them'**
  String get myContactDetailsBody;

  /// No description provided for @myProfiles.
  ///
  /// In en, this message translates to:
  /// **'Your profiles'**
  String get myProfiles;

  /// No description provided for @newAccountWarning.
  ///
  /// In en, this message translates to:
  /// **'This account is new. Be careful with money and personal details.'**
  String get newAccountWarning;

  /// No description provided for @noConsents.
  ///
  /// In en, this message translates to:
  /// **'You have not agreed to anything yet. Everything is private.'**
  String get noConsents;

  /// No description provided for @noContactInText.
  ///
  /// In en, this message translates to:
  /// **'Do not write phone numbers, emails or links here.'**
  String get noContactInText;

  /// No description provided for @noContactsBody.
  ///
  /// In en, this message translates to:
  /// **'People appear here after a request is accepted.'**
  String get noContactsBody;

  /// No description provided for @noContactsTitle.
  ///
  /// In en, this message translates to:
  /// **'No contacts yet'**
  String get noContactsTitle;

  /// No description provided for @noIncomingBody.
  ///
  /// In en, this message translates to:
  /// **'When someone asks to contact you, you decide here.'**
  String get noIncomingBody;

  /// No description provided for @noIncomingTitle.
  ///
  /// In en, this message translates to:
  /// **'No requests'**
  String get noIncomingTitle;

  /// No description provided for @noMessagesBody.
  ///
  /// In en, this message translates to:
  /// **'You can write to people after a request is accepted.'**
  String get noMessagesBody;

  /// No description provided for @noMessagesTitle.
  ///
  /// In en, this message translates to:
  /// **'No messages yet'**
  String get noMessagesTitle;

  /// No description provided for @noNotificationsBody.
  ///
  /// In en, this message translates to:
  /// **'New requests and messages are announced here.'**
  String get noNotificationsBody;

  /// No description provided for @noNotificationsTitle.
  ///
  /// In en, this message translates to:
  /// **'Nothing new'**
  String get noNotificationsTitle;

  /// No description provided for @noOutgoingBody.
  ///
  /// In en, this message translates to:
  /// **'Find a person in search and ask to contact them.'**
  String get noOutgoingBody;

  /// No description provided for @noOutgoingTitle.
  ///
  /// In en, this message translates to:
  /// **'You have not asked anyone'**
  String get noOutgoingTitle;

  /// No description provided for @noProfileBody.
  ///
  /// In en, this message translates to:
  /// **'Create a profile first. It starts private.'**
  String get noProfileBody;

  /// No description provided for @noProfileTitle.
  ///
  /// In en, this message translates to:
  /// **'No profile yet'**
  String get noProfileTitle;

  /// No description provided for @noSkill.
  ///
  /// In en, this message translates to:
  /// **'No skill with this name. Try another word.'**
  String get noSkill;

  /// No description provided for @nobodyBlocked.
  ///
  /// In en, this message translates to:
  /// **'You have not blocked anyone.'**
  String get nobodyBlocked;

  /// No description provided for @nothingShared.
  ///
  /// In en, this message translates to:
  /// **'No number or email is shared with you.'**
  String get nothingShared;

  /// No description provided for @noticeVersion.
  ///
  /// In en, this message translates to:
  /// **'Version {version}, in force since {date}'**
  String noticeVersion(String version, String date);

  /// No description provided for @notifications.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get notifications;

  /// No description provided for @offersBody.
  ///
  /// In en, this message translates to:
  /// **'Off means nobody may write to you to sell something.'**
  String get offersBody;

  /// No description provided for @offersSwitch.
  ///
  /// In en, this message translates to:
  /// **'Accept sales offers'**
  String get offersSwitch;

  /// No description provided for @offersTitle.
  ///
  /// In en, this message translates to:
  /// **'Sales offers'**
  String get offersTitle;

  /// No description provided for @ok.
  ///
  /// In en, this message translates to:
  /// **'OK'**
  String get ok;

  /// No description provided for @oneForEachLine.
  ///
  /// In en, this message translates to:
  /// **'Write one on each line.'**
  String get oneForEachLine;

  /// No description provided for @openContacts.
  ///
  /// In en, this message translates to:
  /// **'Open contacts'**
  String get openContacts;

  /// No description provided for @openMessages.
  ///
  /// In en, this message translates to:
  /// **'Messages'**
  String get openMessages;

  /// No description provided for @openProfile.
  ///
  /// In en, this message translates to:
  /// **'Open profile'**
  String get openProfile;

  /// No description provided for @personalProfile.
  ///
  /// In en, this message translates to:
  /// **'Personal profile'**
  String get personalProfile;

  /// No description provided for @personalProfileBody.
  ///
  /// In en, this message translates to:
  /// **'For friends, neighbours and community'**
  String get personalProfileBody;

  /// No description provided for @phoneInvalid.
  ///
  /// In en, this message translates to:
  /// **'Enter a 10-digit mobile number.'**
  String get phoneInvalid;

  /// No description provided for @phoneLabel.
  ///
  /// In en, this message translates to:
  /// **'Mobile number'**
  String get phoneLabel;

  /// No description provided for @placeHelp.
  ///
  /// In en, this message translates to:
  /// **'Choose a ward, town or tehsil. Do not give your exact address.'**
  String get placeHelp;

  /// No description provided for @preview.
  ///
  /// In en, this message translates to:
  /// **'Preview'**
  String get preview;

  /// No description provided for @priceHighest.
  ///
  /// In en, this message translates to:
  /// **'Up to'**
  String get priceHighest;

  /// No description provided for @priceLowest.
  ///
  /// In en, this message translates to:
  /// **'From'**
  String get priceLowest;

  /// No description provided for @priceUnitLabel.
  ///
  /// In en, this message translates to:
  /// **'For each, such as visit or month'**
  String get priceUnitLabel;

  /// No description provided for @priceUpTo.
  ///
  /// In en, this message translates to:
  /// **'Up to {max}'**
  String priceUpTo(String max);

  /// No description provided for @privacyAndSafety.
  ///
  /// In en, this message translates to:
  /// **'Privacy and safety'**
  String get privacyAndSafety;

  /// No description provided for @privacyCentre.
  ///
  /// In en, this message translates to:
  /// **'Privacy centre'**
  String get privacyCentre;

  /// No description provided for @privacyCentreBody.
  ///
  /// In en, this message translates to:
  /// **'Agreements, blocked people and your data'**
  String get privacyCentreBody;

  /// No description provided for @privacyNotice.
  ///
  /// In en, this message translates to:
  /// **'Privacy notice'**
  String get privacyNotice;

  /// No description provided for @problemAccountsClosed.
  ///
  /// In en, this message translates to:
  /// **'Accounts are not open yet.'**
  String get problemAccountsClosed;

  /// No description provided for @problemAdult.
  ///
  /// In en, this message translates to:
  /// **'Confirm first that you are 18 or older.'**
  String get problemAdult;

  /// No description provided for @problemAlreadyConnected.
  ///
  /// In en, this message translates to:
  /// **'You are already in contact with this person.'**
  String get problemAlreadyConnected;

  /// No description provided for @problemAlreadyOpen.
  ///
  /// In en, this message translates to:
  /// **'You already have an open request of this kind.'**
  String get problemAlreadyOpen;

  /// No description provided for @problemAlreadyPending.
  ///
  /// In en, this message translates to:
  /// **'There is already an open request between you.'**
  String get problemAlreadyPending;

  /// No description provided for @problemCheckForm.
  ///
  /// In en, this message translates to:
  /// **'Something in the form is not right. Check it and try again.'**
  String get problemCheckForm;

  /// No description provided for @problemCodeExpired.
  ///
  /// In en, this message translates to:
  /// **'This code no longer works. Ask for a new one.'**
  String get problemCodeExpired;

  /// No description provided for @problemCodeWrong.
  ///
  /// In en, this message translates to:
  /// **'The code is wrong.'**
  String get problemCodeWrong;

  /// No description provided for @problemContactInText.
  ///
  /// In en, this message translates to:
  /// **'Remove phone numbers and emails from the text.'**
  String get problemContactInText;

  /// No description provided for @problemCooldown.
  ///
  /// In en, this message translates to:
  /// **'{days, plural, =1{You can ask this person again tomorrow.} other{You can ask this person again in {days} days.}}'**
  String problemCooldown(int days);

  /// No description provided for @problemDuplicate.
  ///
  /// In en, this message translates to:
  /// **'You already added this.'**
  String get problemDuplicate;

  /// No description provided for @problemGone.
  ///
  /// In en, this message translates to:
  /// **'This is no longer available.'**
  String get problemGone;

  /// No description provided for @problemLinkInText.
  ///
  /// In en, this message translates to:
  /// **'Remove web addresses from the text.'**
  String get problemLinkInText;

  /// No description provided for @problemNotAccepting.
  ///
  /// In en, this message translates to:
  /// **'This person is not taking requests.'**
  String get problemNotAccepting;

  /// No description provided for @problemNoticeChanged.
  ///
  /// In en, this message translates to:
  /// **'The privacy notice has changed. Read it and save again.'**
  String get problemNoticeChanged;

  /// No description provided for @problemPeopleLimit.
  ///
  /// In en, this message translates to:
  /// **'You have looked at many people today. Try again tomorrow.'**
  String get problemPeopleLimit;

  /// No description provided for @problemProfileReview.
  ///
  /// In en, this message translates to:
  /// **'This profile is hidden while our team checks it.'**
  String get problemProfileReview;

  /// No description provided for @problemQuota.
  ///
  /// In en, this message translates to:
  /// **'You have used all your requests for now. Try again tomorrow.'**
  String get problemQuota;

  /// No description provided for @problemRequestClosed.
  ///
  /// In en, this message translates to:
  /// **'This request is already closed.'**
  String get problemRequestClosed;

  /// No description provided for @problemRestricted.
  ///
  /// In en, this message translates to:
  /// **'Your account is restricted, so you cannot do this now.'**
  String get problemRestricted;

  /// No description provided for @problemSuspended.
  ///
  /// In en, this message translates to:
  /// **'This account is suspended.'**
  String get problemSuspended;

  /// No description provided for @problemTooManyMethods.
  ///
  /// In en, this message translates to:
  /// **'You can keep 5 contact details. Remove one first.'**
  String get problemTooManyMethods;

  /// No description provided for @problemWaitMinutes.
  ///
  /// In en, this message translates to:
  /// **'{minutes, plural, other{Too many tries. Wait {minutes} minutes.}}'**
  String problemWaitMinutes(int minutes);

  /// No description provided for @profileFindable.
  ///
  /// In en, this message translates to:
  /// **'People can find this profile'**
  String get profileFindable;

  /// No description provided for @profileHidden.
  ///
  /// In en, this message translates to:
  /// **'Hidden from search'**
  String get profileHidden;

  /// No description provided for @profileStartsHidden.
  ///
  /// In en, this message translates to:
  /// **'What you write here stays private until you open it to others.'**
  String get profileStartsHidden;

  /// No description provided for @purposeCommunity.
  ///
  /// In en, this message translates to:
  /// **'Community or neighbourhood'**
  String get purposeCommunity;

  /// No description provided for @purposeHire.
  ///
  /// In en, this message translates to:
  /// **'Hire for a service'**
  String get purposeHire;

  /// No description provided for @purposeMentorship.
  ///
  /// In en, this message translates to:
  /// **'Advice or mentoring'**
  String get purposeMentorship;

  /// No description provided for @purposeOffer.
  ///
  /// In en, this message translates to:
  /// **'Sales offer'**
  String get purposeOffer;

  /// No description provided for @purposeOfficial.
  ///
  /// In en, this message translates to:
  /// **'Official matter'**
  String get purposeOfficial;

  /// No description provided for @purposeProfessional.
  ///
  /// In en, this message translates to:
  /// **'Work enquiry'**
  String get purposeProfessional;

  /// No description provided for @purposeReconnect.
  ///
  /// In en, this message translates to:
  /// **'We know each other'**
  String get purposeReconnect;

  /// No description provided for @readNotice.
  ///
  /// In en, this message translates to:
  /// **'Read the privacy notice'**
  String get readNotice;

  /// No description provided for @reasonChild.
  ///
  /// In en, this message translates to:
  /// **'A child\'s safety, or someone under 18'**
  String get reasonChild;

  /// No description provided for @reasonFraud.
  ///
  /// In en, this message translates to:
  /// **'Fraud or asking for money'**
  String get reasonFraud;

  /// No description provided for @reasonHarassment.
  ///
  /// In en, this message translates to:
  /// **'Harassment or threats'**
  String get reasonHarassment;

  /// No description provided for @reasonImpersonation.
  ///
  /// In en, this message translates to:
  /// **'Pretends to be someone else'**
  String get reasonImpersonation;

  /// No description provided for @reasonOther.
  ///
  /// In en, this message translates to:
  /// **'Something else'**
  String get reasonOther;

  /// No description provided for @reasonPrivacy.
  ///
  /// In en, this message translates to:
  /// **'Shows private information'**
  String get reasonPrivacy;

  /// No description provided for @reasonSpam.
  ///
  /// In en, this message translates to:
  /// **'Spam or advertising'**
  String get reasonSpam;

  /// No description provided for @reasonWrong.
  ///
  /// In en, this message translates to:
  /// **'Wrong information'**
  String get reasonWrong;

  /// No description provided for @reject.
  ///
  /// In en, this message translates to:
  /// **'Reject'**
  String get reject;

  /// No description provided for @rejectBody.
  ///
  /// In en, this message translates to:
  /// **'Nothing is shared. They cannot ask again for 30 days.'**
  String get rejectBody;

  /// No description provided for @rejectTitle.
  ///
  /// In en, this message translates to:
  /// **'Reject this request?'**
  String get rejectTitle;

  /// No description provided for @remove.
  ///
  /// In en, this message translates to:
  /// **'Remove'**
  String get remove;

  /// No description provided for @removeContact.
  ///
  /// In en, this message translates to:
  /// **'Remove contact'**
  String get removeContact;

  /// No description provided for @removeContactBody.
  ///
  /// In en, this message translates to:
  /// **'Sharing stops both ways and the conversation closes.'**
  String get removeContactBody;

  /// No description provided for @removeContactTitle.
  ///
  /// In en, this message translates to:
  /// **'Remove this contact?'**
  String get removeContactTitle;

  /// No description provided for @removeDetailBody.
  ///
  /// In en, this message translates to:
  /// **'Everyone you shared it with loses access to it.'**
  String get removeDetailBody;

  /// No description provided for @removeDetailTitle.
  ///
  /// In en, this message translates to:
  /// **'Remove this contact detail?'**
  String get removeDetailTitle;

  /// No description provided for @report.
  ///
  /// In en, this message translates to:
  /// **'Report'**
  String get report;

  /// No description provided for @reportBody.
  ///
  /// In en, this message translates to:
  /// **'Our team will look at it. The other person is not told who reported.'**
  String get reportBody;

  /// No description provided for @reportDetails.
  ///
  /// In en, this message translates to:
  /// **'What happened? (optional)'**
  String get reportDetails;

  /// No description provided for @reportSent.
  ///
  /// In en, this message translates to:
  /// **'Report sent. Thank you.'**
  String get reportSent;

  /// No description provided for @reportTitle.
  ///
  /// In en, this message translates to:
  /// **'What is wrong?'**
  String get reportTitle;

  /// No description provided for @requestSent.
  ///
  /// In en, this message translates to:
  /// **'Request sent'**
  String get requestSent;

  /// No description provided for @requestsLeft.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 request left today} other{{count} requests left today}}'**
  String requestsLeft(int count);

  /// No description provided for @requestsTitle.
  ///
  /// In en, this message translates to:
  /// **'Contact requests'**
  String get requestsTitle;

  /// No description provided for @saidByPerson.
  ///
  /// In en, this message translates to:
  /// **'Written by this person. Only the marks above were checked.'**
  String get saidByPerson;

  /// No description provided for @save.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get save;

  /// No description provided for @saved.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get saved;

  /// No description provided for @savedFindable.
  ///
  /// In en, this message translates to:
  /// **'Saved. People can find you now.'**
  String get savedFindable;

  /// No description provided for @savedHidden.
  ///
  /// In en, this message translates to:
  /// **'Saved. You are hidden from search.'**
  String get savedHidden;

  /// No description provided for @send.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get send;

  /// No description provided for @sendAgain.
  ///
  /// In en, this message translates to:
  /// **'Send a new code'**
  String get sendAgain;

  /// No description provided for @sendCode.
  ///
  /// In en, this message translates to:
  /// **'Send code'**
  String get sendCode;

  /// No description provided for @sendReport.
  ///
  /// In en, this message translates to:
  /// **'Send report'**
  String get sendReport;

  /// No description provided for @sendRequest.
  ///
  /// In en, this message translates to:
  /// **'Send request'**
  String get sendRequest;

  /// No description provided for @serviceAreas.
  ///
  /// In en, this message translates to:
  /// **'Where you work'**
  String get serviceAreas;

  /// No description provided for @serviceName.
  ///
  /// In en, this message translates to:
  /// **'Service'**
  String get serviceName;

  /// No description provided for @shareHowLong.
  ///
  /// In en, this message translates to:
  /// **'For how long?'**
  String get shareHowLong;

  /// No description provided for @shareNote.
  ///
  /// In en, this message translates to:
  /// **'You can stop sharing at any time. A number that someone has already written down cannot be taken back.'**
  String get shareNote;

  /// No description provided for @show.
  ///
  /// In en, this message translates to:
  /// **'Show'**
  String get show;

  /// No description provided for @signIn.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get signIn;

  /// No description provided for @signInBody.
  ///
  /// In en, this message translates to:
  /// **'We send a code to your mobile. If you are new, this creates your account.'**
  String get signInBody;

  /// No description provided for @signInNeededBody.
  ///
  /// In en, this message translates to:
  /// **'This part needs an account. Search, offices and emergency contacts work without one.'**
  String get signInNeededBody;

  /// No description provided for @signInNeededTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in to continue'**
  String get signInNeededTitle;

  /// No description provided for @signInPrivate.
  ///
  /// In en, this message translates to:
  /// **'Your number stays private. Nobody can search for it.'**
  String get signInPrivate;

  /// No description provided for @signInTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in with your mobile number'**
  String get signInTitle;

  /// No description provided for @signOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get signOut;

  /// No description provided for @signedInAs.
  ///
  /// In en, this message translates to:
  /// **'Signed in with {phone}'**
  String signedInAs(String phone);

  /// No description provided for @statusAccepted.
  ///
  /// In en, this message translates to:
  /// **'Accepted'**
  String get statusAccepted;

  /// No description provided for @statusExpired.
  ///
  /// In en, this message translates to:
  /// **'Expired'**
  String get statusExpired;

  /// No description provided for @statusPending.
  ///
  /// In en, this message translates to:
  /// **'Waiting for an answer'**
  String get statusPending;

  /// No description provided for @statusRejected.
  ///
  /// In en, this message translates to:
  /// **'Not accepted'**
  String get statusRejected;

  /// No description provided for @statusWithdrawn.
  ///
  /// In en, this message translates to:
  /// **'Withdrawn'**
  String get statusWithdrawn;

  /// No description provided for @stopSharing.
  ///
  /// In en, this message translates to:
  /// **'Stop'**
  String get stopSharing;

  /// No description provided for @tabContacts.
  ///
  /// In en, this message translates to:
  /// **'Contacts'**
  String get tabContacts;

  /// No description provided for @tabIncoming.
  ///
  /// In en, this message translates to:
  /// **'Received'**
  String get tabIncoming;

  /// No description provided for @tabMessages.
  ///
  /// In en, this message translates to:
  /// **'Messages'**
  String get tabMessages;

  /// No description provided for @tabOutgoing.
  ///
  /// In en, this message translates to:
  /// **'Sent'**
  String get tabOutgoing;

  /// No description provided for @takeRequests.
  ///
  /// In en, this message translates to:
  /// **'Accept contact requests'**
  String get takeRequests;

  /// No description provided for @takeRequestsBody.
  ///
  /// In en, this message translates to:
  /// **'People can ask. You decide each time.'**
  String get takeRequestsBody;

  /// No description provided for @thisDevice.
  ///
  /// In en, this message translates to:
  /// **'This device'**
  String get thisDevice;

  /// No description provided for @toTime.
  ///
  /// In en, this message translates to:
  /// **'To {time}'**
  String toTime(String time);

  /// No description provided for @trustNoteAccounts.
  ///
  /// In en, this message translates to:
  /// **'Public listings need no account and show when they were last checked.'**
  String get trustNoteAccounts;

  /// No description provided for @unblock.
  ///
  /// In en, this message translates to:
  /// **'Unblock'**
  String get unblock;

  /// No description provided for @unknownPerson.
  ///
  /// In en, this message translates to:
  /// **'Someone without a profile'**
  String get unknownPerson;

  /// No description provided for @untilDate.
  ///
  /// In en, this message translates to:
  /// **'until {date}'**
  String untilDate(String date);

  /// No description provided for @untilIStop.
  ///
  /// In en, this message translates to:
  /// **'Until I stop it'**
  String get untilIStop;

  /// No description provided for @wantsToContactYou.
  ///
  /// In en, this message translates to:
  /// **'wants to contact you'**
  String get wantsToContactYou;

  /// No description provided for @whatToShare.
  ///
  /// In en, this message translates to:
  /// **'What do you want to share?'**
  String get whatToShare;

  /// No description provided for @whereWorks.
  ///
  /// In en, this message translates to:
  /// **'How they work'**
  String get whereWorks;

  /// No description provided for @whoSeesEach.
  ///
  /// In en, this message translates to:
  /// **'Who sees each part?'**
  String get whoSeesEach;

  /// No description provided for @whoSeesEachBody.
  ///
  /// In en, this message translates to:
  /// **'Everything starts with \"Only me\".'**
  String get whoSeesEachBody;

  /// No description provided for @whoSeesWhat.
  ///
  /// In en, this message translates to:
  /// **'Who sees what'**
  String get whoSeesWhat;

  /// No description provided for @whyContact.
  ///
  /// In en, this message translates to:
  /// **'Why do you want to contact them?'**
  String get whyContact;

  /// No description provided for @withdraw.
  ///
  /// In en, this message translates to:
  /// **'Take back'**
  String get withdraw;

  /// No description provided for @withdrawRequest.
  ///
  /// In en, this message translates to:
  /// **'Withdraw request'**
  String get withdrawRequest;

  /// No description provided for @withdrawTitle.
  ///
  /// In en, this message translates to:
  /// **'Take back this agreement?'**
  String get withdrawTitle;

  /// No description provided for @workProfile.
  ///
  /// In en, this message translates to:
  /// **'Work profile'**
  String get workProfile;

  /// No description provided for @workProfileBody.
  ///
  /// In en, this message translates to:
  /// **'For people who need your skill or service'**
  String get workProfileBody;

  /// No description provided for @workingHours.
  ///
  /// In en, this message translates to:
  /// **'Working hours'**
  String get workingHours;

  /// No description provided for @writeMessage.
  ///
  /// In en, this message translates to:
  /// **'Write a message'**
  String get writeMessage;

  /// No description provided for @years.
  ///
  /// In en, this message translates to:
  /// **'{years, plural, =1{1 year} other{{years} years}}'**
  String years(int years);

  /// No description provided for @yearsLabel.
  ///
  /// In en, this message translates to:
  /// **'Years of experience'**
  String get yearsLabel;

  /// No description provided for @youAsked.
  ///
  /// In en, this message translates to:
  /// **'You asked to contact them'**
  String get youAsked;

  /// No description provided for @youShare.
  ///
  /// In en, this message translates to:
  /// **'You share with them'**
  String get youShare;

  /// No description provided for @yourName.
  ///
  /// In en, this message translates to:
  /// **'Your name'**
  String get yourName;

  /// No description provided for @yourNameHelp.
  ///
  /// In en, this message translates to:
  /// **'This creates a personal profile that nobody can find.'**
  String get yourNameHelp;

  /// No description provided for @badgePhone.
  ///
  /// In en, this message translates to:
  /// **'Phone number'**
  String get badgePhone;

  /// No description provided for @askExplainedNoName.
  ///
  /// In en, this message translates to:
  /// **'They will see your name and your message. Your number is not shown.'**
  String get askExplainedNoName;

  /// No description provided for @messageBusiness.
  ///
  /// In en, this message translates to:
  /// **'Send a message'**
  String get messageBusiness;

  /// No description provided for @messageBusinessTitle.
  ///
  /// In en, this message translates to:
  /// **'Write to {name}'**
  String messageBusinessTitle(String name);

  /// No description provided for @messageBusinessExplained.
  ///
  /// In en, this message translates to:
  /// **'They will see the name \"{name}\" and your message. Your number is not shown unless you share it below.'**
  String messageBusinessExplained(String name);

  /// No description provided for @messageBusinessNoName.
  ///
  /// In en, this message translates to:
  /// **'They will see your name and your message. Your number is not shown unless you share it below.'**
  String get messageBusinessNoName;

  /// No description provided for @messageNeeded.
  ///
  /// In en, this message translates to:
  /// **'What do you need?'**
  String get messageNeeded;

  /// No description provided for @sharePhone.
  ///
  /// In en, this message translates to:
  /// **'Also share my number, {phone}'**
  String sharePhone(String phone);

  /// No description provided for @sharePhoneBody.
  ///
  /// In en, this message translates to:
  /// **'Only this business can see it. You can stop at any time.'**
  String get sharePhoneBody;

  /// No description provided for @phoneIsShared.
  ///
  /// In en, this message translates to:
  /// **'This business can see your number.'**
  String get phoneIsShared;

  /// No description provided for @phoneNotShared.
  ///
  /// In en, this message translates to:
  /// **'This business cannot see your number.'**
  String get phoneNotShared;

  /// No description provided for @shareNumber.
  ///
  /// In en, this message translates to:
  /// **'Share my number'**
  String get shareNumber;

  /// No description provided for @messageSent.
  ///
  /// In en, this message translates to:
  /// **'Message sent'**
  String get messageSent;

  /// No description provided for @youWrote.
  ///
  /// In en, this message translates to:
  /// **'You wrote to this business'**
  String get youWrote;

  /// No description provided for @closeEnquiryAsk.
  ///
  /// In en, this message translates to:
  /// **'End this conversation?'**
  String get closeEnquiryAsk;

  /// No description provided for @closeEnquiry.
  ///
  /// In en, this message translates to:
  /// **'End conversation'**
  String get closeEnquiry;

  /// No description provided for @closeEnquiryBody.
  ///
  /// In en, this message translates to:
  /// **'You can no longer see their number. They can write to you again after 30 days.'**
  String get closeEnquiryBody;

  /// No description provided for @endMyEnquiry.
  ///
  /// In en, this message translates to:
  /// **'End this conversation'**
  String get endMyEnquiry;

  /// No description provided for @customerNumber.
  ///
  /// In en, this message translates to:
  /// **'The customer shared a number'**
  String get customerNumber;

  /// No description provided for @problemWaitForReply.
  ///
  /// In en, this message translates to:
  /// **'Wait until the business answers.'**
  String get problemWaitForReply;

  /// No description provided for @problemRole.
  ///
  /// In en, this message translates to:
  /// **'Your role in this business does not allow this.'**
  String get problemRole;

  /// No description provided for @problemListingSuspended.
  ///
  /// In en, this message translates to:
  /// **'This listing was taken down. Write to support.'**
  String get problemListingSuspended;

  /// No description provided for @problemOfficial.
  ///
  /// In en, this message translates to:
  /// **'Our team keeps this listing, so it cannot be changed here.'**
  String get problemOfficial;

  /// No description provided for @problemClaimed.
  ///
  /// In en, this message translates to:
  /// **'This business already has an owner in the app.'**
  String get problemClaimed;

  /// No description provided for @problemLastOwner.
  ///
  /// In en, this message translates to:
  /// **'A business needs an owner. Add another owner first.'**
  String get problemLastOwner;

  /// No description provided for @problemAlreadyChecking.
  ///
  /// In en, this message translates to:
  /// **'We are already checking this.'**
  String get problemAlreadyChecking;

  /// No description provided for @problemTooManyWaiting.
  ///
  /// In en, this message translates to:
  /// **'You have reached the limit. Wait for our check, or remove something first.'**
  String get problemTooManyWaiting;

  /// No description provided for @problemOpenEnquiry.
  ///
  /// In en, this message translates to:
  /// **'You already have an open conversation with this business.'**
  String get problemOpenEnquiry;

  /// No description provided for @problemBusinessNotAccepting.
  ///
  /// In en, this message translates to:
  /// **'This business does not take messages here.'**
  String get problemBusinessNotAccepting;

  /// No description provided for @myBusinesses.
  ///
  /// In en, this message translates to:
  /// **'Your businesses'**
  String get myBusinesses;

  /// No description provided for @myBusinessesBody.
  ///
  /// In en, this message translates to:
  /// **'Your listing, customers and team'**
  String get myBusinessesBody;

  /// No description provided for @noBusinessTitle.
  ///
  /// In en, this message translates to:
  /// **'No business yet'**
  String get noBusinessTitle;

  /// No description provided for @noBusinessBody.
  ///
  /// In en, this message translates to:
  /// **'If your business is already in the directory, open its page and choose \"Is this your business?\". If not, add it here.'**
  String get noBusinessBody;

  /// No description provided for @addBusiness.
  ///
  /// In en, this message translates to:
  /// **'Add a business'**
  String get addBusiness;

  /// No description provided for @findBusiness.
  ///
  /// In en, this message translates to:
  /// **'Find it in the directory'**
  String get findBusiness;

  /// No description provided for @invitedAs.
  ///
  /// In en, this message translates to:
  /// **'Invited as {role}. Answer by {date}.'**
  String invitedAs(String role, String date);

  /// No description provided for @invitations.
  ///
  /// In en, this message translates to:
  /// **'Invitations'**
  String get invitations;

  /// No description provided for @join.
  ///
  /// In en, this message translates to:
  /// **'Join'**
  String get join;

  /// No description provided for @decline.
  ///
  /// In en, this message translates to:
  /// **'Decline'**
  String get decline;

  /// No description provided for @claimsTitle.
  ///
  /// In en, this message translates to:
  /// **'Businesses you claimed'**
  String get claimsTitle;

  /// No description provided for @claimChecking.
  ///
  /// In en, this message translates to:
  /// **'We are checking your claim.'**
  String get claimChecking;

  /// No description provided for @claimApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get claimApproved;

  /// No description provided for @claimRejected.
  ///
  /// In en, this message translates to:
  /// **'Not approved'**
  String get claimRejected;

  /// No description provided for @isThisYours.
  ///
  /// In en, this message translates to:
  /// **'Is this your business?'**
  String get isThisYours;

  /// No description provided for @isThisYoursBody.
  ///
  /// In en, this message translates to:
  /// **'Claim it to correct the details and answer customers.'**
  String get isThisYoursBody;

  /// No description provided for @claimTitle.
  ///
  /// In en, this message translates to:
  /// **'Claim {name}'**
  String claimTitle(String name);

  /// No description provided for @claimBody.
  ///
  /// In en, this message translates to:
  /// **'Our team checks every claim before you can change anything.'**
  String get claimBody;

  /// No description provided for @claimHow.
  ///
  /// In en, this message translates to:
  /// **'How can we check it?'**
  String get claimHow;

  /// No description provided for @claimByPhone.
  ///
  /// In en, this message translates to:
  /// **'Call the number on the listing'**
  String get claimByPhone;

  /// No description provided for @claimByPhoneBody.
  ///
  /// In en, this message translates to:
  /// **'You or someone there must answer.'**
  String get claimByPhoneBody;

  /// No description provided for @claimByNumber.
  ///
  /// In en, this message translates to:
  /// **'Look up a registration number'**
  String get claimByNumber;

  /// No description provided for @claimByNumberBody.
  ///
  /// In en, this message translates to:
  /// **'GST, Udyam or shop licence'**
  String get claimByNumberBody;

  /// No description provided for @claimOther.
  ///
  /// In en, this message translates to:
  /// **'Another way'**
  String get claimOther;

  /// No description provided for @registrationNumber.
  ///
  /// In en, this message translates to:
  /// **'Registration number'**
  String get registrationNumber;

  /// No description provided for @claimNote.
  ///
  /// In en, this message translates to:
  /// **'Tell us more'**
  String get claimNote;

  /// No description provided for @claimNoteHelp.
  ///
  /// In en, this message translates to:
  /// **'Only our team sees this. We remove it 90 days after the decision.'**
  String get claimNoteHelp;

  /// No description provided for @claimSend.
  ///
  /// In en, this message translates to:
  /// **'Send claim'**
  String get claimSend;

  /// No description provided for @claimSent.
  ///
  /// In en, this message translates to:
  /// **'Claim sent. We will tell you here.'**
  String get claimSent;

  /// No description provided for @adultAsk.
  ///
  /// In en, this message translates to:
  /// **'Are you 18 or older?'**
  String get adultAsk;

  /// No description provided for @adultAskBody.
  ///
  /// In en, this message translates to:
  /// **'Only adults can speak for a business.'**
  String get adultAskBody;

  /// No description provided for @roleOwner.
  ///
  /// In en, this message translates to:
  /// **'Owner'**
  String get roleOwner;

  /// No description provided for @roleManager.
  ///
  /// In en, this message translates to:
  /// **'Manager'**
  String get roleManager;

  /// No description provided for @roleStaff.
  ///
  /// In en, this message translates to:
  /// **'Staff'**
  String get roleStaff;

  /// No description provided for @roleOwnerBody.
  ///
  /// In en, this message translates to:
  /// **'Everything, also the team'**
  String get roleOwnerBody;

  /// No description provided for @roleManagerBody.
  ///
  /// In en, this message translates to:
  /// **'Changes the listing and answers customers'**
  String get roleManagerBody;

  /// No description provided for @roleStaffBody.
  ///
  /// In en, this message translates to:
  /// **'Answers customers only'**
  String get roleStaffBody;

  /// No description provided for @listingPublic.
  ///
  /// In en, this message translates to:
  /// **'Public'**
  String get listingPublic;

  /// No description provided for @listingChecking.
  ///
  /// In en, this message translates to:
  /// **'Being checked'**
  String get listingChecking;

  /// No description provided for @listingCheckingBody.
  ///
  /// In en, this message translates to:
  /// **'Our team checks a new business before others can see it.'**
  String get listingCheckingBody;

  /// No description provided for @listingReturned.
  ///
  /// In en, this message translates to:
  /// **'Needs a change'**
  String get listingReturned;

  /// No description provided for @listingReturnedBody.
  ///
  /// In en, this message translates to:
  /// **'Our team sent it back: {reason}'**
  String listingReturnedBody(String reason);

  /// No description provided for @listingFixAndSave.
  ///
  /// In en, this message translates to:
  /// **'Correct it and save. We will check it again.'**
  String get listingFixAndSave;

  /// No description provided for @listingDown.
  ///
  /// In en, this message translates to:
  /// **'Taken down'**
  String get listingDown;

  /// No description provided for @changeWaiting.
  ///
  /// In en, this message translates to:
  /// **'Your last change is being checked. Until then people see the old version.'**
  String get changeWaiting;

  /// No description provided for @enquiries.
  ///
  /// In en, this message translates to:
  /// **'Customer messages'**
  String get enquiries;

  /// No description provided for @newCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 new} other{{count} new}}'**
  String newCount(int count);

  /// No description provided for @noEnquiriesTitle.
  ///
  /// In en, this message translates to:
  /// **'No messages yet'**
  String get noEnquiriesTitle;

  /// No description provided for @noEnquiriesBody.
  ///
  /// In en, this message translates to:
  /// **'Customers can write from your public page.'**
  String get noEnquiriesBody;

  /// No description provided for @enquiryNew.
  ///
  /// In en, this message translates to:
  /// **'New'**
  String get enquiryNew;

  /// No description provided for @enquiryAnswered.
  ///
  /// In en, this message translates to:
  /// **'Answered'**
  String get enquiryAnswered;

  /// No description provided for @enquiryClosed.
  ///
  /// In en, this message translates to:
  /// **'Closed'**
  String get enquiryClosed;

  /// No description provided for @enquiriesAnswerNote.
  ///
  /// In en, this message translates to:
  /// **'You answer as the business. Customers do not see your name.'**
  String get enquiriesAnswerNote;

  /// No description provided for @businessDetails.
  ///
  /// In en, this message translates to:
  /// **'Details, services and hours'**
  String get businessDetails;

  /// No description provided for @branches.
  ///
  /// In en, this message translates to:
  /// **'Branches'**
  String get branches;

  /// No description provided for @team.
  ///
  /// In en, this message translates to:
  /// **'Team'**
  String get team;

  /// No description provided for @statistics.
  ///
  /// In en, this message translates to:
  /// **'Visits and messages'**
  String get statistics;

  /// No description provided for @qrCode.
  ///
  /// In en, this message translates to:
  /// **'QR code'**
  String get qrCode;

  /// No description provided for @publicPage.
  ///
  /// In en, this message translates to:
  /// **'Public page'**
  String get publicPage;

  /// No description provided for @badges.
  ///
  /// In en, this message translates to:
  /// **'Verified badges'**
  String get badges;

  /// No description provided for @badgesBody.
  ///
  /// In en, this message translates to:
  /// **'Show that we checked a registration or licence'**
  String get badgesBody;

  /// No description provided for @fieldNameHi.
  ///
  /// In en, this message translates to:
  /// **'Name in Hindi (optional)'**
  String get fieldNameHi;

  /// No description provided for @businessKind.
  ///
  /// In en, this message translates to:
  /// **'What the business does'**
  String get businessKind;

  /// No description provided for @addCategory.
  ///
  /// In en, this message translates to:
  /// **'Choose a category'**
  String get addCategory;

  /// No description provided for @publicContact.
  ///
  /// In en, this message translates to:
  /// **'Shown to everyone'**
  String get publicContact;

  /// No description provided for @businessPhone.
  ///
  /// In en, this message translates to:
  /// **'Business phone (optional)'**
  String get businessPhone;

  /// No description provided for @businessPhoneInvalid.
  ///
  /// In en, this message translates to:
  /// **'Enter the full number, with the area code for a landline.'**
  String get businessPhoneInvalid;

  /// No description provided for @businessEmail.
  ///
  /// In en, this message translates to:
  /// **'Business email (optional)'**
  String get businessEmail;

  /// No description provided for @website.
  ///
  /// In en, this message translates to:
  /// **'Website (optional)'**
  String get website;

  /// No description provided for @businessAbout.
  ///
  /// In en, this message translates to:
  /// **'About the business'**
  String get businessAbout;

  /// No description provided for @appointmentOnly.
  ///
  /// In en, this message translates to:
  /// **'By appointment only'**
  String get appointmentOnly;

  /// No description provided for @reviewedNote.
  ///
  /// In en, this message translates to:
  /// **'A change of name, category, phone, email or website is checked before people see it. The rest changes at once.'**
  String get reviewedNote;

  /// No description provided for @savedWaiting.
  ///
  /// In en, this message translates to:
  /// **'Saved. We check the change before people see it.'**
  String get savedWaiting;

  /// No description provided for @businessPlace.
  ///
  /// In en, this message translates to:
  /// **'Town, ward or village'**
  String get businessPlace;

  /// No description provided for @addressLine.
  ///
  /// In en, this message translates to:
  /// **'Shop number and street (optional)'**
  String get addressLine;

  /// No description provided for @mainBranch.
  ///
  /// In en, this message translates to:
  /// **'Main branch'**
  String get mainBranch;

  /// No description provided for @makeMain.
  ///
  /// In en, this message translates to:
  /// **'Make this the main branch'**
  String get makeMain;

  /// No description provided for @addBranch.
  ///
  /// In en, this message translates to:
  /// **'Add a branch'**
  String get addBranch;

  /// No description provided for @noBranches.
  ///
  /// In en, this message translates to:
  /// **'No branch yet. Add one so people can find you.'**
  String get noBranches;

  /// No description provided for @removeBranchTitle.
  ///
  /// In en, this message translates to:
  /// **'Remove this branch?'**
  String get removeBranchTitle;

  /// No description provided for @removeBranchBody.
  ///
  /// In en, this message translates to:
  /// **'Its address disappears from your public page.'**
  String get removeBranchBody;

  /// No description provided for @inviteMember.
  ///
  /// In en, this message translates to:
  /// **'Invite someone'**
  String get inviteMember;

  /// No description provided for @inviteExplained.
  ///
  /// In en, this message translates to:
  /// **'They see the invitation when they sign in with this number. It ends after 14 days.'**
  String get inviteExplained;

  /// No description provided for @inviteSend.
  ///
  /// In en, this message translates to:
  /// **'Send invitation'**
  String get inviteSend;

  /// No description provided for @inviteSaved.
  ///
  /// In en, this message translates to:
  /// **'Invitation saved. Tell them to open the app.'**
  String get inviteSaved;

  /// No description provided for @invited.
  ///
  /// In en, this message translates to:
  /// **'Invited'**
  String get invited;

  /// No description provided for @itsYou.
  ///
  /// In en, this message translates to:
  /// **'You'**
  String get itsYou;

  /// No description provided for @leaveTeam.
  ///
  /// In en, this message translates to:
  /// **'Leave'**
  String get leaveTeam;

  /// No description provided for @leaveTeamTitle.
  ///
  /// In en, this message translates to:
  /// **'Leave this business?'**
  String get leaveTeamTitle;

  /// No description provided for @removeMemberTitle.
  ///
  /// In en, this message translates to:
  /// **'Remove {name}?'**
  String removeMemberTitle(String name);

  /// No description provided for @removeMemberBody.
  ///
  /// In en, this message translates to:
  /// **'Access ends at once.'**
  String get removeMemberBody;

  /// No description provided for @statsPeriod.
  ///
  /// In en, this message translates to:
  /// **'{from} to {to}'**
  String statsPeriod(String from, String to);

  /// No description provided for @statsViews.
  ///
  /// In en, this message translates to:
  /// **'Visits to your page'**
  String get statsViews;

  /// No description provided for @statsEnquiries.
  ///
  /// In en, this message translates to:
  /// **'Messages from customers'**
  String get statsEnquiries;

  /// No description provided for @fewerThanFive.
  ///
  /// In en, this message translates to:
  /// **'Fewer than 5'**
  String get fewerThanFive;

  /// No description provided for @statsNote.
  ///
  /// In en, this message translates to:
  /// **'We do not show who visited. Counts below 5 are not given exactly.'**
  String get statsNote;

  /// No description provided for @qrBody.
  ///
  /// In en, this message translates to:
  /// **'People who scan this open your public page. Take a screenshot to print it.'**
  String get qrBody;

  /// No description provided for @qrLabel.
  ///
  /// In en, this message translates to:
  /// **'QR code for {name}'**
  String qrLabel(String name);

  /// No description provided for @badgeAsk.
  ///
  /// In en, this message translates to:
  /// **'Ask for a badge'**
  String get badgeAsk;

  /// No description provided for @badgeFor.
  ///
  /// In en, this message translates to:
  /// **'For whom?'**
  String get badgeFor;

  /// No description provided for @badgeNeedsSubject.
  ///
  /// In en, this message translates to:
  /// **'Create a profile or a business first.'**
  String get badgeNeedsSubject;

  /// No description provided for @badgeKind.
  ///
  /// In en, this message translates to:
  /// **'What should we check?'**
  String get badgeKind;

  /// No description provided for @badgeRegistration.
  ///
  /// In en, this message translates to:
  /// **'Business registration'**
  String get badgeRegistration;

  /// No description provided for @badgeLicence.
  ///
  /// In en, this message translates to:
  /// **'Licence or qualification'**
  String get badgeLicence;

  /// No description provided for @badgeScope.
  ///
  /// In en, this message translates to:
  /// **'What the badge says, such as \"Nursing registration\"'**
  String get badgeScope;

  /// No description provided for @badgeIssuer.
  ///
  /// In en, this message translates to:
  /// **'Who issued it'**
  String get badgeIssuer;

  /// No description provided for @badgeReference.
  ///
  /// In en, this message translates to:
  /// **'Its number'**
  String get badgeReference;

  /// No description provided for @badgeNote.
  ///
  /// In en, this message translates to:
  /// **'Anything else we need to know (optional)'**
  String get badgeNote;

  /// No description provided for @badgePrivate.
  ///
  /// In en, this message translates to:
  /// **'Only the officer who checks it sees the number. We remove it 90 days after the decision.'**
  String get badgePrivate;

  /// No description provided for @badgeSend.
  ///
  /// In en, this message translates to:
  /// **'Send for checking'**
  String get badgeSend;

  /// No description provided for @badgeSent.
  ///
  /// In en, this message translates to:
  /// **'Sent. We will tell you here.'**
  String get badgeSent;

  /// No description provided for @badgeEmpty.
  ///
  /// In en, this message translates to:
  /// **'You have not asked for a badge yet.'**
  String get badgeEmpty;

  /// No description provided for @badgeEnds.
  ///
  /// In en, this message translates to:
  /// **'Valid until {date}'**
  String badgeEnds(String date);

  /// No description provided for @badgeExpired.
  ///
  /// In en, this message translates to:
  /// **'Expired'**
  String get badgeExpired;

  /// No description provided for @badgeRevoked.
  ///
  /// In en, this message translates to:
  /// **'Taken back by our team'**
  String get badgeRevoked;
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
