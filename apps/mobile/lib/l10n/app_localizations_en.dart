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
}
