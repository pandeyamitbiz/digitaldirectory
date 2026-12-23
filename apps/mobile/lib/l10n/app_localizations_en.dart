// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class L10nEn extends L10n {
  L10nEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'Digital Directory';

  @override
  String get navHome => 'Home';

  @override
  String get navSearch => 'Search';

  @override
  String get navResponsible => 'Offices';

  @override
  String get navEmergency => 'Emergency';

  @override
  String get language => 'Language';

  @override
  String get sampleBanner => 'Sample data. Do not use these numbers.';

  @override
  String get retry => 'Try again';

  @override
  String get offlineTitle => 'You are offline';

  @override
  String get offlineBody => 'Check your connection and try again.';

  @override
  String get errorTitle => 'Something went wrong';

  @override
  String get errorBody => 'Please try again in a moment.';

  @override
  String get rateLimited => 'Too many requests. Wait a minute and try again.';

  @override
  String get notAvailable => 'This listing is not available.';

  @override
  String get searchHint => 'Search a service, office or problem';

  @override
  String get choosePlace => 'Choose your place';

  @override
  String get changePlace => 'Change place';

  @override
  String useThisPlace(String place) {
    return 'Use $place';
  }

  @override
  String get categories => 'Categories';

  @override
  String get emergencyCardTitle => 'Emergency contacts';

  @override
  String get emergencyCardBody => 'Saved on this phone for offline use';

  @override
  String get responsibleCardTitle => 'Who is responsible?';

  @override
  String get responsibleCardBody =>
      'Find the office for streetlights, water, pensions and more';

  @override
  String get checkCardTitle => 'Check an official contact';

  @override
  String get checkCardBody =>
      'See if a number, email or website is in the official directory';

  @override
  String get recentSearches => 'Recent searches';

  @override
  String get clearHistory => 'Clear';

  @override
  String get recentPrivacy => 'Recent searches stay on this phone.';

  @override
  String get noResultsTitle => 'No results';

  @override
  String get noResultsBody => 'Try other words or a wider place.';

  @override
  String get contactPatternBody =>
      'Search does not look up phone numbers, emails or ID numbers. To check an official contact, use the check screen.';

  @override
  String understoodAs(String what) {
    return 'Showing: $what';
  }

  @override
  String get filterVerified => 'Verified';

  @override
  String get filterOpenNow => 'Open now';

  @override
  String get filterAll => 'All';

  @override
  String get filterBusinesses => 'Businesses';

  @override
  String get filterOffices => 'Offices';

  @override
  String get loadMore => 'Show more';

  @override
  String get openNow => 'Open now';

  @override
  String get closedNow => 'Closed now';

  @override
  String verifiedOn(String date) {
    return 'Verified $date';
  }

  @override
  String checkedOn(String date) {
    return 'Last checked $date';
  }

  @override
  String get dueForReview => 'Due for a new check';

  @override
  String get expiredInfo =>
      'May be out of date. Confirm before you rely on it.';

  @override
  String source(String name) {
    return 'Source: $name';
  }

  @override
  String get contact => 'Contact';

  @override
  String get call => 'Call';

  @override
  String callName(String name, String number) {
    return 'Call $name, $number';
  }

  @override
  String get openWebsite => 'Open website';

  @override
  String get sendEmail => 'Send email';

  @override
  String couldNotOpen(String value) {
    return 'No app on this phone can open this: $value';
  }

  @override
  String get services => 'Services';

  @override
  String priceFrom(String min) {
    return 'From $min';
  }

  @override
  String priceRange(String min, String max) {
    return '$min to $max';
  }

  @override
  String get hours => 'Opening hours';

  @override
  String get closed => 'Closed';

  @override
  String closesNextDay(String time) {
    return '$time next day';
  }

  @override
  String get allDay => 'Open 24 hours';

  @override
  String get address => 'Address';

  @override
  String get posts => 'Official posts';

  @override
  String currentOfficer(String name) {
    return 'Current holder: $name';
  }

  @override
  String get howToComplain => 'How to complain';

  @override
  String get escalation => 'If it is not solved';

  @override
  String get escalationStart => 'Start here';

  @override
  String escalationAfter(int days) {
    String _temp0 = intl.Intl.pluralLogic(
      days,
      locale: localeName,
      other: 'After $days days',
      one: 'After 1 day',
    );
    return '$_temp0';
  }

  @override
  String get chooseProblem => 'What is the problem?';

  @override
  String get problemHint => 'Describe it, such as \"streetlight not working\"';

  @override
  String get needsPlaceTitle => 'Which place?';

  @override
  String get needsPlaceBody =>
      'The office depends on the place. Choose your town, village or ward.';

  @override
  String get noOfficeTitle => 'No office listed yet';

  @override
  String get noOfficeBody =>
      'We do not have a checked record for this problem and place.';

  @override
  String get officialContacts => 'Official';

  @override
  String get commercialContacts => 'Private providers';

  @override
  String get commercialNote =>
      'These are businesses, not government services. Ask the price first.';

  @override
  String offlineCopy(String date) {
    return 'Offline copy saved $date';
  }

  @override
  String get offlineStale =>
      'This copy is more than 30 days old. Numbers may have changed.';

  @override
  String get noEmergencyTitle => 'No emergency contacts yet';

  @override
  String get noEmergencyBody =>
      'No checked numbers are available for this place.';

  @override
  String get available24x7 => '24 hours';

  @override
  String get checkHint => 'Phone number, email or website';

  @override
  String get check => 'Check';

  @override
  String get isOfficial => 'In the official directory';

  @override
  String get notOfficial => 'Not in the official directory';

  @override
  String get updateTitle => 'Update needed';

  @override
  String get updateBody =>
      'This version is no longer supported. Update the app from the store.';

  @override
  String get appTagline => 'Public services, offices and businesses near you';

  @override
  String get chooseLanguage => 'Choose your language';

  @override
  String get languageLater => 'You can change this later on the home screen.';

  @override
  String get homeTitle => 'What do you need help with?';

  @override
  String get homeProblems => 'Who handles this problem?';

  @override
  String get seeAll => 'See all';

  @override
  String get allCategories => 'All categories';

  @override
  String get trustNote =>
      'No account needed. Listings show when they were last checked.';

  @override
  String searchFor(String text) {
    return 'Search for \"$text\"';
  }

  @override
  String get suggestionProblem => 'Find the responsible office';

  @override
  String get suggestionCategory => 'Category';

  @override
  String get clearText => 'Clear text';

  @override
  String get clearFilters => 'Clear filters';

  @override
  String get loading => 'Loading';

  @override
  String copyValue(String value) {
    return 'Copy $value';
  }

  @override
  String get copied => 'Copied';

  @override
  String get paste => 'Paste';

  @override
  String get today => 'Today';

  @override
  String get openMap => 'Open in maps';

  @override
  String get savedOffline =>
      'Official contacts are saved on this phone and work without internet.';

  @override
  String get findPlace => 'Find a place';

  @override
  String get noPlaceMatch => 'No place with this name here';

  @override
  String get responsibleOffice => 'Responsible office';

  @override
  String get aboutYou => 'About you';

  @override
  String get accept => 'Accept';

  @override
  String get account => 'Your account';

  @override
  String get addArea => 'Add an area';

  @override
  String get addContactDetail => 'Add a number or email';

  @override
  String get addService => 'Add a service';

  @override
  String get addSkill => 'Add a skill';

  @override
  String get agreeAndSave => 'Agree and save';

  @override
  String get allowMessages => 'Allow messages in the app';

  @override
  String get allowMessagesBody =>
      'You can write to each other without sharing a number.';

  @override
  String get alsoBlock => 'Also block this person';

  @override
  String answerBy(String date) {
    return 'Answer due by $date';
  }

  @override
  String askExplained(String name) {
    return 'They will see the name \"$name\" and your message. Your number is not shown.';
  }

  @override
  String askTitle(String name) {
    return 'Ask $name for contact';
  }

  @override
  String get askToContact => 'Ask to contact';

  @override
  String get audienceContacts => 'My contacts';

  @override
  String get audienceEveryone => 'Anyone signed in';

  @override
  String get audienceOnlyMe => 'Only me';

  @override
  String get block => 'Block';

  @override
  String get blockBody =>
      'You will not see each other, and anything you shared stops. They are not told.';

  @override
  String get blockTitle => 'Block this person?';

  @override
  String get blockedDone => 'Blocked';

  @override
  String get blockedTitle => 'Blocked people';

  @override
  String get browser => 'Browser';

  @override
  String get cancel => 'Cancel';

  @override
  String get changeNumber => 'Change number';

  @override
  String get codeLabel => '6-digit code';

  @override
  String get codeSecret =>
      'Never tell this code to anyone. Our team will not ask for it.';

  @override
  String codeSent(String phone) {
    return 'We sent a code to $phone. It works for 5 minutes.';
  }

  @override
  String consentField(String field) {
    return '$field is visible to others';
  }

  @override
  String get consentFindable => 'People can find your profile';

  @override
  String get consentLine =>
      'By saving, you agree that the parts you opened are shown to the people you chose. You can take this back at any time.';

  @override
  String get consentOther => 'Another agreement';

  @override
  String get consentSharing => 'A contact detail is shared with someone';

  @override
  String get consentsBody => 'Taking one back works at once.';

  @override
  String get consentsTitle => 'What you agreed to';

  @override
  String get contactAndRequests => 'Contact';

  @override
  String get contactDetailsPrivate =>
      'Nobody sees these in your profile. You choose what to share each time you accept a request.';

  @override
  String get contactNeverShown =>
      'Your phone number and email are never part of your profile.';

  @override
  String get contactRequest => 'Contact request';

  @override
  String contactSince(String date) {
    return 'Contact since $date';
  }

  @override
  String get conversationClosed => 'This conversation is closed.';

  @override
  String get createProfile => 'Create a profile';

  @override
  String get dataAccess => 'A copy of my data';

  @override
  String get dataAnswered => 'Answered';

  @override
  String get dataAsk => 'Make a data request';

  @override
  String get dataBody =>
      'Ask for a copy of your data, a correction, or make a complaint. A person will answer.';

  @override
  String get dataCorrection => 'Correct something';

  @override
  String get dataDetails => 'Details (optional)';

  @override
  String get dataErasure => 'Erase my data';

  @override
  String get dataGrievance => 'A complaint';

  @override
  String get dataNomination => 'Name someone to act for me';

  @override
  String get dataTitle => 'Your data';

  @override
  String get deleteAccount => 'Delete account';

  @override
  String get deleteConfirm => 'Confirm with a code';

  @override
  String get deleteDone => 'Your account is hidden';

  @override
  String deleteDoneBody(String date) {
    return 'It will be erased on $date. To keep it, sign in before then.';
  }

  @override
  String get deleteKept =>
      'We keep a record of your agreements, the security log and reported messages, as the law requires.';

  @override
  String get deleteLater =>
      'After 7 days your profiles, contacts and messages are erased. Sign in before then to keep the account.';

  @override
  String get deleteNow =>
      'Your profiles disappear at once and everything you shared stops.';

  @override
  String get devices => 'Signed-in devices';

  @override
  String get devicesBody => 'Sign out a device you do not use or do not know.';

  @override
  String get edit => 'Edit';

  @override
  String get emailInvalid => 'Check the email address.';

  @override
  String endedConsents(int count) {
    return 'Taken back ($count)';
  }

  @override
  String endedOn(String date) {
    return 'Ended $date';
  }

  @override
  String get fieldAbout => 'More about your work';

  @override
  String get fieldAvailability => 'Working hours and mode';

  @override
  String get fieldExperience => 'Experience';

  @override
  String get fieldHeadline => 'One line about you';

  @override
  String get fieldInvalid => 'Check this field.';

  @override
  String get fieldLanguages => 'Languages';

  @override
  String get fieldName => 'Name';

  @override
  String get fieldPlace => 'Place';

  @override
  String get fieldPrices => 'Prices';

  @override
  String get fieldProfession => 'Your work, such as electrician';

  @override
  String get fieldQualifications => 'Qualifications';

  @override
  String get fieldSkills => 'Skills';

  @override
  String get fieldWork => 'Work and about';

  @override
  String get filterPeople => 'People';

  @override
  String get findSkill => 'Find a skill';

  @override
  String forDays(int days) {
    String _temp0 = intl.Intl.pluralLogic(
      days,
      locale: localeName,
      other: 'For $days days',
    );
    return '$_temp0';
  }

  @override
  String fromTime(String time) {
    return 'From $time';
  }

  @override
  String get fromYou => 'From you';

  @override
  String givenOn(String date) {
    return 'Given $date';
  }

  @override
  String get iAmAdult => 'I am 18 or older';

  @override
  String get inbox => 'Requests and contacts';

  @override
  String get inboxBody => 'Requests, shared details and messages';

  @override
  String get kindEmail => 'Email';

  @override
  String get kindPhone => 'Phone';

  @override
  String get labelOptional => 'Label, such as shop (optional)';

  @override
  String get languageAwadhi => 'Awadhi';

  @override
  String get languageBengali => 'Bengali';

  @override
  String get languageBhojpuri => 'Bhojpuri';

  @override
  String get languageEnglish => 'English';

  @override
  String get languageHindi => 'Hindi';

  @override
  String get languageMarathi => 'Marathi';

  @override
  String get languagePunjabi => 'Punjabi';

  @override
  String get languageUrdu => 'Urdu';

  @override
  String lastUsed(String date) {
    return 'Last used $date';
  }

  @override
  String get letPeopleFindMe => 'Let people find me';

  @override
  String get letPeopleFindMeBody =>
      'Your name and the parts you open appear in search for people who are signed in.';

  @override
  String get messageOptional => 'Message (optional)';

  @override
  String get messageRemoved => 'This message was removed.';

  @override
  String get messageSafety =>
      'Never send a code, a PIN or money in advance. Hold a message to report it.';

  @override
  String get modeBoth => 'Visits and remote';

  @override
  String get modeOnSite => 'In person';

  @override
  String get modeRemote => 'Remote';

  @override
  String get moreActions => 'More';

  @override
  String get myContactDetails => 'My numbers and email';

  @override
  String get myContactDetailsBody => 'Private until you share them';

  @override
  String get myProfiles => 'Your profiles';

  @override
  String get newAccountWarning =>
      'This account is new. Be careful with money and personal details.';

  @override
  String get noConsents =>
      'You have not agreed to anything yet. Everything is private.';

  @override
  String get noContactInText =>
      'Do not write phone numbers, emails or links here.';

  @override
  String get noContactsBody =>
      'People appear here after a request is accepted.';

  @override
  String get noContactsTitle => 'No contacts yet';

  @override
  String get noIncomingBody =>
      'When someone asks to contact you, you decide here.';

  @override
  String get noIncomingTitle => 'No requests';

  @override
  String get noMessagesBody =>
      'You can write to people after a request is accepted.';

  @override
  String get noMessagesTitle => 'No messages yet';

  @override
  String get noNotificationsBody =>
      'New requests and messages are announced here.';

  @override
  String get noNotificationsTitle => 'Nothing new';

  @override
  String get noOutgoingBody =>
      'Find a person in search and ask to contact them.';

  @override
  String get noOutgoingTitle => 'You have not asked anyone';

  @override
  String get noProfileBody => 'Create a profile first. It starts private.';

  @override
  String get noProfileTitle => 'No profile yet';

  @override
  String get noSkill => 'No skill with this name. Try another word.';

  @override
  String get nobodyBlocked => 'You have not blocked anyone.';

  @override
  String get nothingShared => 'No number or email is shared with you.';

  @override
  String noticeVersion(String version, String date) {
    return 'Version $version, in force since $date';
  }

  @override
  String get notifications => 'Notifications';

  @override
  String get offersBody =>
      'Off means nobody may write to you to sell something.';

  @override
  String get offersSwitch => 'Accept sales offers';

  @override
  String get offersTitle => 'Sales offers';

  @override
  String get ok => 'OK';

  @override
  String get oneForEachLine => 'Write one on each line.';

  @override
  String get openContacts => 'Open contacts';

  @override
  String get openMessages => 'Messages';

  @override
  String get openProfile => 'Open profile';

  @override
  String get personalProfile => 'Personal profile';

  @override
  String get personalProfileBody => 'For friends, neighbours and community';

  @override
  String get phoneInvalid => 'Enter a 10-digit mobile number.';

  @override
  String get phoneLabel => 'Mobile number';

  @override
  String get placeHelp =>
      'Choose a ward, town or tehsil. Do not give your exact address.';

  @override
  String get preview => 'Preview';

  @override
  String get priceHighest => 'Up to';

  @override
  String get priceLowest => 'From';

  @override
  String get priceUnitLabel => 'For each, such as visit or month';

  @override
  String priceUpTo(String max) {
    return 'Up to $max';
  }

  @override
  String get privacyAndSafety => 'Privacy and safety';

  @override
  String get privacyCentre => 'Privacy centre';

  @override
  String get privacyCentreBody => 'Agreements, blocked people and your data';

  @override
  String get privacyNotice => 'Privacy notice';

  @override
  String get problemAccountsClosed => 'Accounts are not open yet.';

  @override
  String get problemAdult => 'Confirm first that you are 18 or older.';

  @override
  String get problemAlreadyConnected =>
      'You are already in contact with this person.';

  @override
  String get problemAlreadyOpen =>
      'You already have an open request of this kind.';

  @override
  String get problemAlreadyPending =>
      'There is already an open request between you.';

  @override
  String get problemCheckForm =>
      'Something in the form is not right. Check it and try again.';

  @override
  String get problemCodeExpired =>
      'This code no longer works. Ask for a new one.';

  @override
  String get problemCodeWrong => 'The code is wrong.';

  @override
  String get problemContactInText =>
      'Remove phone numbers and emails from the text.';

  @override
  String problemCooldown(int days) {
    String _temp0 = intl.Intl.pluralLogic(
      days,
      locale: localeName,
      other: 'You can ask this person again in $days days.',
      one: 'You can ask this person again tomorrow.',
    );
    return '$_temp0';
  }

  @override
  String get problemDuplicate => 'You already added this.';

  @override
  String get problemGone => 'This is no longer available.';

  @override
  String get problemLinkInText => 'Remove web addresses from the text.';

  @override
  String get problemNotAccepting => 'This person is not taking requests.';

  @override
  String get problemNoticeChanged =>
      'The privacy notice has changed. Read it and save again.';

  @override
  String get problemPeopleLimit =>
      'You have looked at many people today. Try again tomorrow.';

  @override
  String get problemProfileReview =>
      'This profile is hidden while our team checks it.';

  @override
  String get problemQuota =>
      'You have used all your requests for now. Try again tomorrow.';

  @override
  String get problemRequestClosed => 'This request is already closed.';

  @override
  String get problemRestricted =>
      'Your account is restricted, so you cannot do this now.';

  @override
  String get problemSuspended => 'This account is suspended.';

  @override
  String get problemTooManyMethods =>
      'You can keep 5 contact details. Remove one first.';

  @override
  String problemWaitMinutes(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other: 'Too many tries. Wait $minutes minutes.',
    );
    return '$_temp0';
  }

  @override
  String get profileFindable => 'People can find this profile';

  @override
  String get profileHidden => 'Hidden from search';

  @override
  String get profileStartsHidden =>
      'What you write here stays private until you open it to others.';

  @override
  String get purposeCommunity => 'Community or neighbourhood';

  @override
  String get purposeHire => 'Hire for a service';

  @override
  String get purposeMentorship => 'Advice or mentoring';

  @override
  String get purposeOffer => 'Sales offer';

  @override
  String get purposeOfficial => 'Official matter';

  @override
  String get purposeProfessional => 'Work enquiry';

  @override
  String get purposeReconnect => 'We know each other';

  @override
  String get readNotice => 'Read the privacy notice';

  @override
  String get reasonChild => 'A child\'s safety, or someone under 18';

  @override
  String get reasonFraud => 'Fraud or asking for money';

  @override
  String get reasonHarassment => 'Harassment or threats';

  @override
  String get reasonImpersonation => 'Pretends to be someone else';

  @override
  String get reasonOther => 'Something else';

  @override
  String get reasonPrivacy => 'Shows private information';

  @override
  String get reasonSpam => 'Spam or advertising';

  @override
  String get reasonWrong => 'Wrong information';

  @override
  String get reject => 'Reject';

  @override
  String get rejectBody =>
      'Nothing is shared. They cannot ask again for 30 days.';

  @override
  String get rejectTitle => 'Reject this request?';

  @override
  String get remove => 'Remove';

  @override
  String get removeContact => 'Remove contact';

  @override
  String get removeContactBody =>
      'Sharing stops both ways and the conversation closes.';

  @override
  String get removeContactTitle => 'Remove this contact?';

  @override
  String get removeDetailBody =>
      'Everyone you shared it with loses access to it.';

  @override
  String get removeDetailTitle => 'Remove this contact detail?';

  @override
  String get report => 'Report';

  @override
  String get reportBody =>
      'Our team will look at it. The other person is not told who reported.';

  @override
  String get reportDetails => 'What happened? (optional)';

  @override
  String get reportSent => 'Report sent. Thank you.';

  @override
  String get reportTitle => 'What is wrong?';

  @override
  String get requestSent => 'Request sent';

  @override
  String requestsLeft(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count requests left today',
      one: '1 request left today',
    );
    return '$_temp0';
  }

  @override
  String get requestsTitle => 'Contact requests';

  @override
  String get saidByPerson =>
      'Written by this person. Only the marks above were checked.';

  @override
  String get save => 'Save';

  @override
  String get saved => 'Saved';

  @override
  String get savedFindable => 'Saved. People can find you now.';

  @override
  String get savedHidden => 'Saved. You are hidden from search.';

  @override
  String get send => 'Send';

  @override
  String get sendAgain => 'Send a new code';

  @override
  String get sendCode => 'Send code';

  @override
  String get sendReport => 'Send report';

  @override
  String get sendRequest => 'Send request';

  @override
  String get serviceAreas => 'Where you work';

  @override
  String get serviceName => 'Service';

  @override
  String get shareHowLong => 'For how long?';

  @override
  String get shareNote =>
      'You can stop sharing at any time. A number that someone has already written down cannot be taken back.';

  @override
  String get show => 'Show';

  @override
  String get signIn => 'Sign in';

  @override
  String get signInBody =>
      'We send a code to your mobile. If you are new, this creates your account.';

  @override
  String get signInNeededBody =>
      'This part needs an account. Search, offices and emergency contacts work without one.';

  @override
  String get signInNeededTitle => 'Sign in to continue';

  @override
  String get signInPrivate =>
      'Your number stays private. Nobody can search for it.';

  @override
  String get signInTitle => 'Sign in with your mobile number';

  @override
  String get signOut => 'Sign out';

  @override
  String signedInAs(String phone) {
    return 'Signed in with $phone';
  }

  @override
  String get statusAccepted => 'Accepted';

  @override
  String get statusExpired => 'Expired';

  @override
  String get statusPending => 'Waiting for an answer';

  @override
  String get statusRejected => 'Not accepted';

  @override
  String get statusWithdrawn => 'Withdrawn';

  @override
  String get stopSharing => 'Stop';

  @override
  String get tabContacts => 'Contacts';

  @override
  String get tabIncoming => 'Received';

  @override
  String get tabMessages => 'Messages';

  @override
  String get tabOutgoing => 'Sent';

  @override
  String get takeRequests => 'Accept contact requests';

  @override
  String get takeRequestsBody => 'People can ask. You decide each time.';

  @override
  String get thisDevice => 'This device';

  @override
  String toTime(String time) {
    return 'To $time';
  }

  @override
  String get trustNoteAccounts =>
      'Public listings need no account and show when they were last checked.';

  @override
  String get unblock => 'Unblock';

  @override
  String get unknownPerson => 'Someone without a profile';

  @override
  String untilDate(String date) {
    return 'until $date';
  }

  @override
  String get untilIStop => 'Until I stop it';

  @override
  String get wantsToContactYou => 'wants to contact you';

  @override
  String get whatToShare => 'What do you want to share?';

  @override
  String get whereWorks => 'How they work';

  @override
  String get whoSeesEach => 'Who sees each part?';

  @override
  String get whoSeesEachBody => 'Everything starts with \"Only me\".';

  @override
  String get whoSeesWhat => 'Who sees what';

  @override
  String get whyContact => 'Why do you want to contact them?';

  @override
  String get withdraw => 'Take back';

  @override
  String get withdrawRequest => 'Withdraw request';

  @override
  String get withdrawTitle => 'Take back this agreement?';

  @override
  String get workProfile => 'Work profile';

  @override
  String get workProfileBody => 'For people who need your skill or service';

  @override
  String get workingHours => 'Working hours';

  @override
  String get writeMessage => 'Write a message';

  @override
  String years(int years) {
    String _temp0 = intl.Intl.pluralLogic(
      years,
      locale: localeName,
      other: '$years years',
      one: '1 year',
    );
    return '$_temp0';
  }

  @override
  String get yearsLabel => 'Years of experience';

  @override
  String get youAsked => 'You asked to contact them';

  @override
  String get youShare => 'You share with them';

  @override
  String get yourName => 'Your name';

  @override
  String get yourNameHelp =>
      'This creates a personal profile that nobody can find.';

  @override
  String get badgePhone => 'Phone number';

  @override
  String get askExplainedNoName =>
      'They will see your name and your message. Your number is not shown.';

  @override
  String get messageBusiness => 'Send a message';

  @override
  String messageBusinessTitle(String name) {
    return 'Write to $name';
  }

  @override
  String messageBusinessExplained(String name) {
    return 'They will see the name \"$name\" and your message. Your number is not shown unless you share it below.';
  }

  @override
  String get messageBusinessNoName =>
      'They will see your name and your message. Your number is not shown unless you share it below.';

  @override
  String get messageNeeded => 'What do you need?';

  @override
  String sharePhone(String phone) {
    return 'Also share my number, $phone';
  }

  @override
  String get sharePhoneBody =>
      'Only this business can see it. You can stop at any time.';

  @override
  String get phoneIsShared => 'This business can see your number.';

  @override
  String get phoneNotShared => 'This business cannot see your number.';

  @override
  String get shareNumber => 'Share my number';

  @override
  String get messageSent => 'Message sent';

  @override
  String get youWrote => 'You wrote to this business';

  @override
  String get closeEnquiryAsk => 'End this conversation?';

  @override
  String get closeEnquiry => 'End conversation';

  @override
  String get closeEnquiryBody =>
      'You can no longer see their number. They can write to you again after 30 days.';

  @override
  String get endMyEnquiry => 'End this conversation';

  @override
  String get customerNumber => 'The customer shared a number';

  @override
  String get problemWaitForReply => 'Wait until the business answers.';

  @override
  String get problemRole => 'Your role in this business does not allow this.';

  @override
  String get problemListingSuspended =>
      'This listing was taken down. Write to support.';

  @override
  String get problemOfficial =>
      'Our team keeps this listing, so it cannot be changed here.';

  @override
  String get problemClaimed => 'This business already has an owner in the app.';

  @override
  String get problemLastOwner =>
      'A business needs an owner. Add another owner first.';

  @override
  String get problemAlreadyChecking => 'We are already checking this.';

  @override
  String get problemTooManyWaiting =>
      'You have reached the limit. Wait for our check, or remove something first.';

  @override
  String get problemOpenEnquiry =>
      'You already have an open conversation with this business.';

  @override
  String get problemBusinessNotAccepting =>
      'This business does not take messages here.';

  @override
  String get myBusinesses => 'Your businesses';

  @override
  String get myBusinessesBody => 'Your listing, customers and team';

  @override
  String get noBusinessTitle => 'No business yet';

  @override
  String get noBusinessBody =>
      'If your business is already in the directory, open its page and choose \"Is this your business?\". If not, add it here.';

  @override
  String get addBusiness => 'Add a business';

  @override
  String get findBusiness => 'Find it in the directory';

  @override
  String invitedAs(String role, String date) {
    return 'Invited as $role. Answer by $date.';
  }

  @override
  String get invitations => 'Invitations';

  @override
  String get join => 'Join';

  @override
  String get decline => 'Decline';

  @override
  String get claimsTitle => 'Businesses you claimed';

  @override
  String get claimChecking => 'We are checking your claim.';

  @override
  String get claimApproved => 'Approved';

  @override
  String get claimRejected => 'Not approved';

  @override
  String get isThisYours => 'Is this your business?';

  @override
  String get isThisYoursBody =>
      'Claim it to correct the details and answer customers.';

  @override
  String claimTitle(String name) {
    return 'Claim $name';
  }

  @override
  String get claimBody =>
      'Our team checks every claim before you can change anything.';

  @override
  String get claimHow => 'How can we check it?';

  @override
  String get claimByPhone => 'Call the number on the listing';

  @override
  String get claimByPhoneBody => 'You or someone there must answer.';

  @override
  String get claimByNumber => 'Look up a registration number';

  @override
  String get claimByNumberBody => 'GST, Udyam or shop licence';

  @override
  String get claimOther => 'Another way';

  @override
  String get registrationNumber => 'Registration number';

  @override
  String get claimNote => 'Tell us more';

  @override
  String get claimNoteHelp =>
      'Only our team sees this. We remove it 90 days after the decision.';

  @override
  String get claimSend => 'Send claim';

  @override
  String get claimSent => 'Claim sent. We will tell you here.';

  @override
  String get adultAsk => 'Are you 18 or older?';

  @override
  String get adultAskBody => 'Only adults can speak for a business.';

  @override
  String get roleOwner => 'Owner';

  @override
  String get roleManager => 'Manager';

  @override
  String get roleStaff => 'Staff';

  @override
  String get roleOwnerBody => 'Everything, also the team';

  @override
  String get roleManagerBody => 'Changes the listing and answers customers';

  @override
  String get roleStaffBody => 'Answers customers only';

  @override
  String get listingPublic => 'Public';

  @override
  String get listingChecking => 'Being checked';

  @override
  String get listingCheckingBody =>
      'Our team checks a new business before others can see it.';

  @override
  String get listingReturned => 'Needs a change';

  @override
  String listingReturnedBody(String reason) {
    return 'Our team sent it back: $reason';
  }

  @override
  String get listingFixAndSave =>
      'Correct it and save. We will check it again.';

  @override
  String get listingDown => 'Taken down';

  @override
  String get changeWaiting =>
      'Your last change is being checked. Until then people see the old version.';

  @override
  String get enquiries => 'Customer messages';

  @override
  String newCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count new',
      one: '1 new',
    );
    return '$_temp0';
  }

  @override
  String get noEnquiriesTitle => 'No messages yet';

  @override
  String get noEnquiriesBody => 'Customers can write from your public page.';

  @override
  String get enquiryNew => 'New';

  @override
  String get enquiryAnswered => 'Answered';

  @override
  String get enquiryClosed => 'Closed';

  @override
  String get enquiriesAnswerNote =>
      'You answer as the business. Customers do not see your name.';

  @override
  String get businessDetails => 'Details, services and hours';

  @override
  String get branches => 'Branches';

  @override
  String get team => 'Team';

  @override
  String get statistics => 'Visits and messages';

  @override
  String get qrCode => 'QR code';

  @override
  String get publicPage => 'Public page';

  @override
  String get badges => 'Verified badges';

  @override
  String get badgesBody => 'Show that we checked a registration or licence';

  @override
  String get fieldNameHi => 'Name in Hindi (optional)';

  @override
  String get businessKind => 'What the business does';

  @override
  String get addCategory => 'Choose a category';

  @override
  String get publicContact => 'Shown to everyone';

  @override
  String get businessPhone => 'Business phone (optional)';

  @override
  String get businessPhoneInvalid =>
      'Enter the full number, with the area code for a landline.';

  @override
  String get businessEmail => 'Business email (optional)';

  @override
  String get website => 'Website (optional)';

  @override
  String get businessAbout => 'About the business';

  @override
  String get appointmentOnly => 'By appointment only';

  @override
  String get reviewedNote =>
      'A change of name, category, phone, email or website is checked before people see it. The rest changes at once.';

  @override
  String get savedWaiting => 'Saved. We check the change before people see it.';

  @override
  String get businessPlace => 'Town, ward or village';

  @override
  String get addressLine => 'Shop number and street (optional)';

  @override
  String get mainBranch => 'Main branch';

  @override
  String get makeMain => 'Make this the main branch';

  @override
  String get addBranch => 'Add a branch';

  @override
  String get noBranches => 'No branch yet. Add one so people can find you.';

  @override
  String get removeBranchTitle => 'Remove this branch?';

  @override
  String get removeBranchBody =>
      'Its address disappears from your public page.';

  @override
  String get inviteMember => 'Invite someone';

  @override
  String get inviteExplained =>
      'They see the invitation when they sign in with this number. It ends after 14 days.';

  @override
  String get inviteSend => 'Send invitation';

  @override
  String get inviteSaved => 'Invitation saved. Tell them to open the app.';

  @override
  String get invited => 'Invited';

  @override
  String get itsYou => 'You';

  @override
  String get leaveTeam => 'Leave';

  @override
  String get leaveTeamTitle => 'Leave this business?';

  @override
  String removeMemberTitle(String name) {
    return 'Remove $name?';
  }

  @override
  String get removeMemberBody => 'Access ends at once.';

  @override
  String statsPeriod(String from, String to) {
    return '$from to $to';
  }

  @override
  String get statsViews => 'Visits to your page';

  @override
  String get statsEnquiries => 'Messages from customers';

  @override
  String get fewerThanFive => 'Fewer than 5';

  @override
  String get statsNote =>
      'We do not show who visited. Counts below 5 are not given exactly.';

  @override
  String get qrBody =>
      'People who scan this open your public page. Take a screenshot to print it.';

  @override
  String qrLabel(String name) {
    return 'QR code for $name';
  }

  @override
  String get badgeAsk => 'Ask for a badge';

  @override
  String get badgeFor => 'For whom?';

  @override
  String get badgeNeedsSubject => 'Create a profile or a business first.';

  @override
  String get badgeKind => 'What should we check?';

  @override
  String get badgeRegistration => 'Business registration';

  @override
  String get badgeLicence => 'Licence or qualification';

  @override
  String get badgeScope =>
      'What the badge says, such as \"Nursing registration\"';

  @override
  String get badgeIssuer => 'Who issued it';

  @override
  String get badgeReference => 'Its number';

  @override
  String get badgeNote => 'Anything else we need to know (optional)';

  @override
  String get badgePrivate =>
      'Only the officer who checks it sees the number. We remove it 90 days after the decision.';

  @override
  String get badgeSend => 'Send for checking';

  @override
  String get badgeSent => 'Sent. We will tell you here.';

  @override
  String get badgeEmpty => 'You have not asked for a badge yet.';

  @override
  String badgeEnds(String date) {
    return 'Valid until $date';
  }

  @override
  String get badgeExpired => 'Expired';

  @override
  String get badgeRevoked => 'Taken back by our team';
}
