// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Hindi (`hi`).
class L10nHi extends L10n {
  L10nHi([String locale = 'hi']) : super(locale);

  @override
  String get appTitle => 'डिजिटल डायरेक्टरी';

  @override
  String get navHome => 'होम';

  @override
  String get navSearch => 'खोज';

  @override
  String get navResponsible => 'कार्यालय';

  @override
  String get navEmergency => 'आपातकाल';

  @override
  String get language => 'भाषा';

  @override
  String get sampleBanner => 'नमूना डेटा। इन नंबरों का उपयोग न करें।';

  @override
  String get retry => 'फिर कोशिश करें';

  @override
  String get offlineTitle => 'आप ऑफ़लाइन हैं';

  @override
  String get offlineBody => 'अपना इंटरनेट देखें और फिर कोशिश करें।';

  @override
  String get errorTitle => 'कुछ गड़बड़ हो गई';

  @override
  String get errorBody => 'कृपया थोड़ी देर में फिर कोशिश करें।';

  @override
  String get rateLimited =>
      'बहुत ज़्यादा अनुरोध हुए। एक मिनट रुककर फिर कोशिश करें।';

  @override
  String get notAvailable => 'यह जानकारी उपलब्ध नहीं है।';

  @override
  String get searchHint => 'सेवा, कार्यालय या समस्या खोजें';

  @override
  String get choosePlace => 'अपनी जगह चुनें';

  @override
  String get changePlace => 'जगह बदलें';

  @override
  String useThisPlace(String place) {
    return '$place चुनें';
  }

  @override
  String get categories => 'श्रेणियाँ';

  @override
  String get emergencyCardTitle => 'आपातकालीन संपर्क';

  @override
  String get emergencyCardBody => 'ऑफ़लाइन के लिए इस फ़ोन में सहेजे जाते हैं';

  @override
  String get responsibleCardTitle => 'कौन ज़िम्मेदार है?';

  @override
  String get responsibleCardBody =>
      'स्ट्रीट लाइट, पानी, पेंशन आदि का कार्यालय खोजें';

  @override
  String get checkCardTitle => 'आधिकारिक संपर्क जाँचें';

  @override
  String get checkCardBody =>
      'देखें कि नंबर, ईमेल या वेबसाइट आधिकारिक डायरेक्टरी में है या नहीं';

  @override
  String get recentSearches => 'हाल की खोजें';

  @override
  String get clearHistory => 'मिटाएँ';

  @override
  String get recentPrivacy => 'हाल की खोजें इसी फ़ोन में रहती हैं।';

  @override
  String get noResultsTitle => 'कोई परिणाम नहीं';

  @override
  String get noResultsBody => 'दूसरे शब्द या बड़ी जगह चुनकर देखें।';

  @override
  String get contactPatternBody =>
      'खोज में फ़ोन नंबर, ईमेल या पहचान नंबर नहीं खोजे जाते। आधिकारिक संपर्क जाँचने के लिए जाँच स्क्रीन का उपयोग करें।';

  @override
  String understoodAs(String what) {
    return 'दिखा रहे हैं: $what';
  }

  @override
  String get filterVerified => 'सत्यापित';

  @override
  String get filterOpenNow => 'अभी खुला';

  @override
  String get filterAll => 'सभी';

  @override
  String get filterBusinesses => 'व्यवसाय';

  @override
  String get filterOffices => 'कार्यालय';

  @override
  String get loadMore => 'और दिखाएँ';

  @override
  String get openNow => 'अभी खुला';

  @override
  String get closedNow => 'अभी बंद';

  @override
  String verifiedOn(String date) {
    return 'सत्यापित $date';
  }

  @override
  String checkedOn(String date) {
    return 'पिछली जाँच $date';
  }

  @override
  String get dueForReview => 'नई जाँच बाकी है';

  @override
  String get expiredInfo =>
      'जानकारी पुरानी हो सकती है। भरोसा करने से पहले पुष्टि करें।';

  @override
  String source(String name) {
    return 'स्रोत: $name';
  }

  @override
  String get contact => 'संपर्क';

  @override
  String get call => 'कॉल करें';

  @override
  String callName(String name, String number) {
    return '$name को कॉल करें, $number';
  }

  @override
  String get openWebsite => 'वेबसाइट खोलें';

  @override
  String get sendEmail => 'ईमेल भेजें';

  @override
  String couldNotOpen(String value) {
    return 'इस फ़ोन का कोई ऐप इसे नहीं खोल सका: $value';
  }

  @override
  String get services => 'सेवाएँ';

  @override
  String priceFrom(String min) {
    return '$min से';
  }

  @override
  String priceRange(String min, String max) {
    return '$min से $max';
  }

  @override
  String get hours => 'खुलने का समय';

  @override
  String get closed => 'बंद';

  @override
  String closesNextDay(String time) {
    return 'अगले दिन $time';
  }

  @override
  String get allDay => '24 घंटे खुला';

  @override
  String get address => 'पता';

  @override
  String get posts => 'आधिकारिक पद';

  @override
  String currentOfficer(String name) {
    return 'वर्तमान पदाधिकारी: $name';
  }

  @override
  String get howToComplain => 'शिकायत कैसे करें';

  @override
  String get escalation => 'अगर हल न हो';

  @override
  String get escalationStart => 'यहाँ से शुरू करें';

  @override
  String escalationAfter(int days) {
    String _temp0 = intl.Intl.pluralLogic(
      days,
      locale: localeName,
      other: '$days दिन बाद',
      one: '1 दिन बाद',
    );
    return '$_temp0';
  }

  @override
  String get chooseProblem => 'समस्या क्या है?';

  @override
  String get problemHint => 'लिखें, जैसे \"स्ट्रीट लाइट खराब है\"';

  @override
  String get needsPlaceTitle => 'कौन सी जगह?';

  @override
  String get needsPlaceBody =>
      'कार्यालय जगह पर निर्भर करता है। अपना शहर, गाँव या वार्ड चुनें।';

  @override
  String get noOfficeTitle => 'अभी कोई कार्यालय दर्ज नहीं';

  @override
  String get noOfficeBody =>
      'इस समस्या और जगह के लिए हमारे पास जाँचा हुआ रिकॉर्ड नहीं है।';

  @override
  String get officialContacts => 'आधिकारिक';

  @override
  String get commercialContacts => 'निजी सेवाएँ';

  @override
  String get commercialNote =>
      'ये व्यवसाय हैं, सरकारी सेवाएँ नहीं। पहले कीमत पूछें।';

  @override
  String offlineCopy(String date) {
    return 'ऑफ़लाइन प्रति, $date को सहेजी गई';
  }

  @override
  String get offlineStale =>
      'यह प्रति 30 दिन से पुरानी है। नंबर बदल गए हो सकते हैं।';

  @override
  String get noEmergencyTitle => 'अभी कोई आपातकालीन संपर्क नहीं';

  @override
  String get noEmergencyBody => 'इस जगह के लिए जाँचे हुए नंबर उपलब्ध नहीं हैं।';

  @override
  String get available24x7 => '24 घंटे';

  @override
  String get checkHint => 'फ़ोन नंबर, ईमेल या वेबसाइट';

  @override
  String get check => 'जाँचें';

  @override
  String get isOfficial => 'आधिकारिक डायरेक्टरी में है';

  @override
  String get notOfficial => 'आधिकारिक डायरेक्टरी में नहीं है';

  @override
  String get updateTitle => 'अपडेट ज़रूरी है';

  @override
  String get updateBody =>
      'यह संस्करण अब समर्थित नहीं है। स्टोर से ऐप अपडेट करें।';

  @override
  String get appTagline => 'आपके आस-पास की सरकारी सेवाएँ, कार्यालय और व्यवसाय';

  @override
  String get chooseLanguage => 'अपनी भाषा चुनें';

  @override
  String get languageLater => 'इसे बाद में होम स्क्रीन पर बदल सकते हैं।';

  @override
  String get homeTitle => 'आपको किस काम में मदद चाहिए?';

  @override
  String get homeProblems => 'यह समस्या कौन सुलझाएगा?';

  @override
  String get seeAll => 'सभी देखें';

  @override
  String get allCategories => 'सभी श्रेणियाँ';

  @override
  String get trustNote =>
      'खाता बनाने की ज़रूरत नहीं। जानकारी के साथ पिछली जाँच की तारीख दिखती है।';

  @override
  String searchFor(String text) {
    return '\"$text\" खोजें';
  }

  @override
  String get suggestionProblem => 'ज़िम्मेदार कार्यालय खोजें';

  @override
  String get suggestionCategory => 'श्रेणी';

  @override
  String get clearText => 'लिखा हुआ मिटाएँ';

  @override
  String get clearFilters => 'फ़िल्टर हटाएँ';

  @override
  String get loading => 'लोड हो रहा है';

  @override
  String copyValue(String value) {
    return '$value कॉपी करें';
  }

  @override
  String get copied => 'कॉपी हो गया';

  @override
  String get paste => 'पेस्ट करें';

  @override
  String get today => 'आज';

  @override
  String get openMap => 'नक्शे में खोलें';

  @override
  String get savedOffline =>
      'आधिकारिक संपर्क इस फ़ोन में सहेजे गए हैं और बिना इंटरनेट भी दिखेंगे।';

  @override
  String get findPlace => 'जगह खोजें';

  @override
  String get noPlaceMatch => 'यहाँ इस नाम की कोई जगह नहीं है';

  @override
  String get responsibleOffice => 'ज़िम्मेदार कार्यालय';
}
