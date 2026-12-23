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

  @override
  String get aboutYou => 'आपके बारे में';

  @override
  String get accept => 'स्वीकार करें';

  @override
  String get account => 'आपका खाता';

  @override
  String get addArea => 'इलाका जोड़ें';

  @override
  String get addContactDetail => 'नंबर या ईमेल जोड़ें';

  @override
  String get addService => 'सेवा जोड़ें';

  @override
  String get addSkill => 'हुनर जोड़ें';

  @override
  String get agreeAndSave => 'सहमत हूँ, सहेजें';

  @override
  String get allowMessages => 'ऐप में संदेश की अनुमति दें';

  @override
  String get allowMessagesBody => 'नंबर दिए बिना आप एक-दूसरे को लिख सकते हैं।';

  @override
  String get alsoBlock => 'इस व्यक्ति को ब्लॉक भी करें';

  @override
  String answerBy(String date) {
    return 'जवाब की आख़िरी तारीख $date';
  }

  @override
  String askExplained(String name) {
    return 'उन्हें \"$name\" नाम और आपका संदेश दिखेगा। आपका नंबर नहीं दिखेगा।';
  }

  @override
  String askTitle(String name) {
    return '$name से संपर्क की अनुमति माँगें';
  }

  @override
  String get askToContact => 'संपर्क की अनुमति माँगें';

  @override
  String get audienceContacts => 'मेरे संपर्क';

  @override
  String get audienceEveryone => 'साइन इन किया कोई भी';

  @override
  String get audienceOnlyMe => 'सिर्फ़ मैं';

  @override
  String get block => 'ब्लॉक करें';

  @override
  String get blockBody =>
      'आप एक-दूसरे को नहीं देखेंगे और साझा की गई जानकारी बंद हो जाएगी। उन्हें बताया नहीं जाएगा।';

  @override
  String get blockTitle => 'इस व्यक्ति को ब्लॉक करें?';

  @override
  String get blockedDone => 'ब्लॉक किया गया';

  @override
  String get blockedTitle => 'ब्लॉक किए गए लोग';

  @override
  String get browser => 'ब्राउज़र';

  @override
  String get cancel => 'रद्द करें';

  @override
  String get changeNumber => 'नंबर बदलें';

  @override
  String get codeLabel => '6 अंकों का कोड';

  @override
  String get codeSecret =>
      'यह कोड किसी को न बताएँ। हमारी टीम इसे कभी नहीं माँगेगी।';

  @override
  String codeSent(String phone) {
    return '$phone पर कोड भेजा गया है। यह 5 मिनट तक चलेगा।';
  }

  @override
  String consentField(String field) {
    return '$field दूसरों को दिखता है';
  }

  @override
  String get consentFindable => 'लोग आपकी प्रोफ़ाइल खोज सकते हैं';

  @override
  String get consentLine =>
      'सहेजने पर आप सहमत होते हैं कि खोले गए हिस्से आपके चुने हुए लोगों को दिखें। आप यह सहमति कभी भी वापस ले सकते हैं।';

  @override
  String get consentOther => 'दूसरी सहमति';

  @override
  String get consentSharing => 'किसी के साथ संपर्क जानकारी साझा है';

  @override
  String get consentsBody => 'वापस लेने पर तुरंत असर होता है।';

  @override
  String get consentsTitle => 'आपकी सहमतियाँ';

  @override
  String get contactAndRequests => 'संपर्क';

  @override
  String get contactDetailsPrivate =>
      'ये आपकी प्रोफ़ाइल में किसी को नहीं दिखते। हर अनुरोध स्वीकार करते समय आप चुनते हैं कि क्या साझा करना है।';

  @override
  String get contactNeverShown =>
      'आपका फ़ोन नंबर और ईमेल कभी प्रोफ़ाइल में नहीं दिखते।';

  @override
  String get contactRequest => 'संपर्क अनुरोध';

  @override
  String contactSince(String date) {
    return '$date से संपर्क में';
  }

  @override
  String get conversationClosed => 'यह बातचीत बंद हो चुकी है।';

  @override
  String get createProfile => 'प्रोफ़ाइल बनाएँ';

  @override
  String get dataAccess => 'मेरे डेटा की कॉपी';

  @override
  String get dataAnswered => 'जवाब दिया गया';

  @override
  String get dataAsk => 'डेटा अनुरोध करें';

  @override
  String get dataBody =>
      'अपने डेटा की कॉपी या सुधार माँगें, या शिकायत करें। हमारी टीम का कोई व्यक्ति जवाब देगा।';

  @override
  String get dataCorrection => 'कुछ सुधारें';

  @override
  String get dataDetails => 'विवरण (ज़रूरी नहीं)';

  @override
  String get dataErasure => 'मेरा डेटा मिटाएँ';

  @override
  String get dataGrievance => 'शिकायत';

  @override
  String get dataNomination => 'मेरी ओर से किसी को नामित करें';

  @override
  String get dataTitle => 'आपका डेटा';

  @override
  String get deleteAccount => 'खाता हटाएँ';

  @override
  String get deleteConfirm => 'कोड से पुष्टि करें';

  @override
  String get deleteDone => 'आपका खाता छिपा दिया गया है';

  @override
  String deleteDoneBody(String date) {
    return 'यह $date को मिटा दिया जाएगा। इसे रखने के लिए उससे पहले साइन इन करें।';
  }

  @override
  String get deleteKept =>
      'कानून के अनुसार हम आपकी सहमतियों, सुरक्षा लॉग और रिपोर्ट किए गए संदेशों का रिकॉर्ड रखते हैं।';

  @override
  String get deleteLater =>
      '7 दिन बाद आपकी प्रोफ़ाइल, संपर्क और संदेश मिटा दिए जाते हैं। खाता रखने के लिए उससे पहले साइन इन करें।';

  @override
  String get deleteNow =>
      'आपकी प्रोफ़ाइल तुरंत हट जाएगी और साझा की गई हर जानकारी बंद हो जाएगी।';

  @override
  String get devices => 'साइन इन किए हुए डिवाइस';

  @override
  String get devicesBody =>
      'जो डिवाइस आपका नहीं है या जिसे आप इस्तेमाल नहीं करते, उससे साइन आउट करें।';

  @override
  String get edit => 'बदलें';

  @override
  String get emailInvalid => 'ईमेल पता जाँचें।';

  @override
  String endedConsents(int count) {
    return 'वापस ली गईं ($count)';
  }

  @override
  String endedOn(String date) {
    return '$date को समाप्त';
  }

  @override
  String get fieldAbout => 'अपने काम के बारे में और';

  @override
  String get fieldAvailability => 'काम का समय और तरीका';

  @override
  String get fieldExperience => 'अनुभव';

  @override
  String get fieldHeadline => 'आपके बारे में एक पंक्ति';

  @override
  String get fieldInvalid => 'यह जानकारी जाँचें।';

  @override
  String get fieldLanguages => 'भाषाएँ';

  @override
  String get fieldName => 'नाम';

  @override
  String get fieldPlace => 'जगह';

  @override
  String get fieldPrices => 'कीमत';

  @override
  String get fieldProfession => 'आपका काम, जैसे इलेक्ट्रीशियन';

  @override
  String get fieldQualifications => 'योग्यता';

  @override
  String get fieldSkills => 'हुनर';

  @override
  String get fieldWork => 'काम और परिचय';

  @override
  String get filterPeople => 'लोग';

  @override
  String get findSkill => 'हुनर खोजें';

  @override
  String forDays(int days) {
    String _temp0 = intl.Intl.pluralLogic(
      days,
      locale: localeName,
      other: '$days दिन के लिए',
    );
    return '$_temp0';
  }

  @override
  String fromTime(String time) {
    return '$time से';
  }

  @override
  String get fromYou => 'आपकी ओर से';

  @override
  String givenOn(String date) {
    return '$date को दी गई';
  }

  @override
  String get iAmAdult => 'मेरी उम्र 18 साल या उससे ज़्यादा है';

  @override
  String get inbox => 'अनुरोध और संपर्क';

  @override
  String get inboxBody => 'अनुरोध, साझा जानकारी और संदेश';

  @override
  String get kindEmail => 'ईमेल';

  @override
  String get kindPhone => 'फ़ोन';

  @override
  String get labelOptional => 'लेबल, जैसे दुकान (ज़रूरी नहीं)';

  @override
  String get languageAwadhi => 'अवधी';

  @override
  String get languageBengali => 'बांग्ला';

  @override
  String get languageBhojpuri => 'भोजपुरी';

  @override
  String get languageEnglish => 'अंग्रेज़ी';

  @override
  String get languageHindi => 'हिन्दी';

  @override
  String get languageMarathi => 'मराठी';

  @override
  String get languagePunjabi => 'पंजाबी';

  @override
  String get languageUrdu => 'उर्दू';

  @override
  String lastUsed(String date) {
    return 'पिछली बार $date';
  }

  @override
  String get letPeopleFindMe => 'लोग मुझे खोज सकें';

  @override
  String get letPeopleFindMeBody =>
      'आपका नाम और खोले गए हिस्से साइन इन किए लोगों को खोज में दिखेंगे।';

  @override
  String get messageOptional => 'संदेश (ज़रूरी नहीं)';

  @override
  String get messageRemoved => 'यह संदेश हटा दिया गया।';

  @override
  String get messageSafety =>
      'कोड, पिन या पहले से पैसे कभी न भेजें। रिपोर्ट करने के लिए संदेश को दबाकर रखें।';

  @override
  String get modeBoth => 'जाकर और दूर से';

  @override
  String get modeOnSite => 'मिलकर';

  @override
  String get modeRemote => 'दूर से';

  @override
  String get moreActions => 'और';

  @override
  String get myContactDetails => 'मेरे नंबर और ईमेल';

  @override
  String get myContactDetailsBody => 'आपके साझा करने तक निजी';

  @override
  String get myProfiles => 'आपकी प्रोफ़ाइल';

  @override
  String get newAccountWarning =>
      'यह खाता नया है। पैसे और निजी जानकारी के मामले में सावधान रहें।';

  @override
  String get noConsents => 'आपने अभी कोई सहमति नहीं दी है। सब कुछ निजी है।';

  @override
  String get noContactInText => 'यहाँ फ़ोन नंबर, ईमेल या लिंक न लिखें।';

  @override
  String get noContactsBody => 'अनुरोध स्वीकार होने पर लोग यहाँ दिखेंगे।';

  @override
  String get noContactsTitle => 'अभी कोई संपर्क नहीं';

  @override
  String get noIncomingBody =>
      'जब कोई आपसे संपर्क करना चाहेगा, तो फ़ैसला आप यहाँ करेंगे।';

  @override
  String get noIncomingTitle => 'कोई अनुरोध नहीं';

  @override
  String get noMessagesBody =>
      'अनुरोध स्वीकार होने के बाद आप संदेश भेज सकते हैं।';

  @override
  String get noMessagesTitle => 'अभी कोई संदेश नहीं';

  @override
  String get noNotificationsBody => 'नए अनुरोध और संदेश की सूचना यहाँ मिलेगी।';

  @override
  String get noNotificationsTitle => 'कुछ नया नहीं';

  @override
  String get noOutgoingBody =>
      'खोज में किसी व्यक्ति को ढूँढें और संपर्क की अनुमति माँगें।';

  @override
  String get noOutgoingTitle => 'आपने किसी से अनुमति नहीं माँगी है';

  @override
  String get noProfileBody => 'पहले प्रोफ़ाइल बनाएँ। शुरू में वह निजी रहती है।';

  @override
  String get noProfileTitle => 'अभी कोई प्रोफ़ाइल नहीं';

  @override
  String get noSkill => 'इस नाम का कोई हुनर नहीं मिला। दूसरा शब्द लिखें।';

  @override
  String get nobodyBlocked => 'आपने किसी को ब्लॉक नहीं किया है।';

  @override
  String get nothingShared => 'आपके साथ कोई नंबर या ईमेल साझा नहीं है।';

  @override
  String noticeVersion(String version, String date) {
    return 'संस्करण $version, $date से लागू';
  }

  @override
  String get notifications => 'सूचनाएँ';

  @override
  String get offersBody =>
      'बंद रहने पर कोई आपको कुछ बेचने के लिए नहीं लिख सकता।';

  @override
  String get offersSwitch => 'बिक्री के प्रस्ताव स्वीकार करें';

  @override
  String get offersTitle => 'बिक्री के प्रस्ताव';

  @override
  String get ok => 'ठीक है';

  @override
  String get oneForEachLine => 'हर पंक्ति में एक लिखें।';

  @override
  String get openContacts => 'संपर्क खोलें';

  @override
  String get openMessages => 'संदेश';

  @override
  String get openProfile => 'प्रोफ़ाइल खोलें';

  @override
  String get personalProfile => 'निजी प्रोफ़ाइल';

  @override
  String get personalProfileBody => 'दोस्तों, पड़ोसियों और समुदाय के लिए';

  @override
  String get phoneInvalid => '10 अंकों का मोबाइल नंबर लिखें।';

  @override
  String get phoneLabel => 'मोबाइल नंबर';

  @override
  String get placeHelp => 'वार्ड, कस्बा या तहसील चुनें। अपना पूरा पता न दें।';

  @override
  String get preview => 'कैसा दिखता है';

  @override
  String get priceHighest => 'अधिकतम';

  @override
  String get priceLowest => 'शुरुआती कीमत';

  @override
  String get priceUnitLabel => 'किसके लिए, जैसे प्रति विज़िट या महीना';

  @override
  String priceUpTo(String max) {
    return '$max तक';
  }

  @override
  String get privacyAndSafety => 'निजता और सुरक्षा';

  @override
  String get privacyCentre => 'निजता केंद्र';

  @override
  String get privacyCentreBody => 'सहमतियाँ, ब्लॉक किए लोग और आपका डेटा';

  @override
  String get privacyNotice => 'निजता सूचना';

  @override
  String get problemAccountsClosed => 'खाते अभी शुरू नहीं हुए हैं।';

  @override
  String get problemAdult =>
      'पहले पुष्टि करें कि आपकी उम्र 18 साल या ज़्यादा है।';

  @override
  String get problemAlreadyConnected =>
      'आप इस व्यक्ति के संपर्क में पहले से हैं।';

  @override
  String get problemAlreadyOpen => 'इस तरह का आपका एक अनुरोध पहले से खुला है।';

  @override
  String get problemAlreadyPending =>
      'आप दोनों के बीच एक अनुरोध पहले से खुला है।';

  @override
  String get problemCheckForm =>
      'फ़ॉर्म में कुछ ठीक नहीं है। जाँचकर फिर कोशिश करें।';

  @override
  String get problemCodeExpired => 'यह कोड अब काम नहीं करता। नया कोड माँगें।';

  @override
  String get problemCodeWrong => 'कोड गलत है।';

  @override
  String get problemContactInText => 'लिखे हुए से फ़ोन नंबर और ईमेल हटाएँ।';

  @override
  String problemCooldown(int days) {
    String _temp0 = intl.Intl.pluralLogic(
      days,
      locale: localeName,
      other: 'आप इनसे $days दिन बाद फिर अनुमति माँग सकते हैं।',
      one: 'आप इनसे कल फिर अनुमति माँग सकते हैं।',
    );
    return '$_temp0';
  }

  @override
  String get problemDuplicate => 'यह पहले से जोड़ा हुआ है।';

  @override
  String get problemGone => 'यह अब उपलब्ध नहीं है।';

  @override
  String get problemLinkInText => 'लिखे हुए से वेब पते हटाएँ।';

  @override
  String get problemNotAccepting => 'यह व्यक्ति अनुरोध नहीं ले रहा है।';

  @override
  String get problemNoticeChanged =>
      'निजता सूचना बदल गई है। उसे पढ़कर फिर सहेजें।';

  @override
  String get problemPeopleLimit =>
      'आज आपने बहुत से लोगों को देखा है। कल फिर कोशिश करें।';

  @override
  String get problemProfileReview =>
      'हमारी टीम की जाँच तक यह प्रोफ़ाइल छिपी हुई है।';

  @override
  String get problemQuota =>
      'आपके सभी अनुरोध अभी पूरे हो गए हैं। कल फिर कोशिश करें।';

  @override
  String get problemRequestClosed => 'यह अनुरोध पहले ही बंद हो चुका है।';

  @override
  String get problemRestricted =>
      'आपके खाते पर रोक है, इसलिए अभी यह नहीं हो सकता।';

  @override
  String get problemSuspended => 'यह खाता निलंबित है।';

  @override
  String get problemTooManyMethods =>
      'आप 5 संपर्क जानकारी रख सकते हैं। पहले एक हटाएँ।';

  @override
  String problemWaitMinutes(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other: 'बहुत कोशिशें हुईं। $minutes मिनट रुकें।',
    );
    return '$_temp0';
  }

  @override
  String get profileFindable => 'लोग यह प्रोफ़ाइल खोज सकते हैं';

  @override
  String get profileHidden => 'खोज में नहीं दिखती';

  @override
  String get profileStartsHidden =>
      'यहाँ लिखी बातें तब तक निजी रहती हैं जब तक आप उन्हें दूसरों के लिए न खोलें।';

  @override
  String get purposeCommunity => 'समुदाय या पड़ोस';

  @override
  String get purposeHire => 'सेवा के लिए बुलाना';

  @override
  String get purposeMentorship => 'सलाह या मार्गदर्शन';

  @override
  String get purposeOffer => 'बिक्री का प्रस्ताव';

  @override
  String get purposeOfficial => 'सरकारी काम';

  @override
  String get purposeProfessional => 'काम के बारे में पूछताछ';

  @override
  String get purposeReconnect => 'हम एक-दूसरे को जानते हैं';

  @override
  String get readNotice => 'निजता सूचना पढ़ें';

  @override
  String get reasonChild => 'बच्चे की सुरक्षा या 18 से कम उम्र';

  @override
  String get reasonFraud => 'धोखाधड़ी या पैसे माँगना';

  @override
  String get reasonHarassment => 'परेशान करना या धमकी';

  @override
  String get reasonImpersonation => 'किसी और का रूप लेना';

  @override
  String get reasonOther => 'कुछ और';

  @override
  String get reasonPrivacy => 'निजी जानकारी दिखाना';

  @override
  String get reasonSpam => 'स्पैम या विज्ञापन';

  @override
  String get reasonWrong => 'गलत जानकारी';

  @override
  String get reject => 'अस्वीकार करें';

  @override
  String get rejectBody =>
      'कुछ भी साझा नहीं होगा। वे 30 दिन तक फिर नहीं पूछ सकेंगे।';

  @override
  String get rejectTitle => 'यह अनुरोध अस्वीकार करें?';

  @override
  String get remove => 'हटाएँ';

  @override
  String get removeContact => 'संपर्क हटाएँ';

  @override
  String get removeContactBody =>
      'दोनों ओर से साझा करना बंद होगा और बातचीत बंद हो जाएगी।';

  @override
  String get removeContactTitle => 'यह संपर्क हटाएँ?';

  @override
  String get removeDetailBody =>
      'जिनके साथ आपने इसे साझा किया है, वे इसे नहीं देख पाएँगे।';

  @override
  String get removeDetailTitle => 'यह संपर्क जानकारी हटाएँ?';

  @override
  String get report => 'रिपोर्ट करें';

  @override
  String get reportBody =>
      'हमारी टीम इसे देखेगी। दूसरे व्यक्ति को नहीं बताया जाएगा कि रिपोर्ट किसने की।';

  @override
  String get reportDetails => 'क्या हुआ? (ज़रूरी नहीं)';

  @override
  String get reportSent => 'रिपोर्ट भेज दी गई। धन्यवाद।';

  @override
  String get reportTitle => 'क्या गलत है?';

  @override
  String get requestSent => 'अनुरोध भेजा गया';

  @override
  String requestsLeft(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'आज $count अनुरोध बाकी हैं',
    );
    return '$_temp0';
  }

  @override
  String get requestsTitle => 'संपर्क अनुरोध';

  @override
  String get saidByPerson =>
      'यह इस व्यक्ति ने खुद लिखा है। सिर्फ़ ऊपर दिए निशान जाँचे गए हैं।';

  @override
  String get save => 'सहेजें';

  @override
  String get saved => 'सहेजा गया';

  @override
  String get savedFindable => 'सहेजा गया। अब लोग आपको खोज सकते हैं।';

  @override
  String get savedHidden => 'सहेजा गया। आप खोज में नहीं दिखेंगे।';

  @override
  String get send => 'भेजें';

  @override
  String get sendAgain => 'नया कोड भेजें';

  @override
  String get sendCode => 'कोड भेजें';

  @override
  String get sendReport => 'रिपोर्ट भेजें';

  @override
  String get sendRequest => 'अनुरोध भेजें';

  @override
  String get serviceAreas => 'काम के इलाके';

  @override
  String get serviceName => 'सेवा';

  @override
  String get shareHowLong => 'कितने समय के लिए?';

  @override
  String get shareNote =>
      'आप साझा करना कभी भी बंद कर सकते हैं। पर जो नंबर किसी ने लिख लिया, उसे वापस नहीं लिया जा सकता।';

  @override
  String get show => 'दिखाएँ';

  @override
  String get signIn => 'साइन इन';

  @override
  String get signInBody =>
      'हम आपके मोबाइल पर कोड भेजेंगे। अगर आप नए हैं, तो इससे आपका खाता बन जाएगा।';

  @override
  String get signInNeededBody =>
      'इस हिस्से के लिए खाता चाहिए। खोज, कार्यालय और आपातकालीन संपर्क बिना खाते के चलते हैं।';

  @override
  String get signInNeededTitle => 'आगे बढ़ने के लिए साइन इन करें';

  @override
  String get signInPrivate => 'आपका नंबर निजी रहता है। कोई उसे खोज नहीं सकता।';

  @override
  String get signInTitle => 'मोबाइल नंबर से साइन इन करें';

  @override
  String get signOut => 'साइन आउट';

  @override
  String signedInAs(String phone) {
    return '$phone से साइन इन';
  }

  @override
  String get statusAccepted => 'स्वीकार हुआ';

  @override
  String get statusExpired => 'समय समाप्त';

  @override
  String get statusPending => 'जवाब का इंतज़ार';

  @override
  String get statusRejected => 'स्वीकार नहीं हुआ';

  @override
  String get statusWithdrawn => 'वापस लिया गया';

  @override
  String get stopSharing => 'रोकें';

  @override
  String get tabContacts => 'संपर्क';

  @override
  String get tabIncoming => 'मिले';

  @override
  String get tabMessages => 'संदेश';

  @override
  String get tabOutgoing => 'भेजे';

  @override
  String get takeRequests => 'संपर्क अनुरोध लें';

  @override
  String get takeRequestsBody => 'लोग पूछ सकते हैं। हर बार फ़ैसला आपका है।';

  @override
  String get thisDevice => 'यह डिवाइस';

  @override
  String toTime(String time) {
    return '$time तक';
  }

  @override
  String get trustNoteAccounts =>
      'सार्वजनिक जानकारी के लिए खाता ज़रूरी नहीं। हर जानकारी की पिछली जाँच की तारीख दिखती है।';

  @override
  String get unblock => 'ब्लॉक हटाएँ';

  @override
  String get unknownPerson => 'बिना प्रोफ़ाइल का व्यक्ति';

  @override
  String untilDate(String date) {
    return '$date तक';
  }

  @override
  String get untilIStop => 'जब तक मैं न रोकूँ';

  @override
  String get wantsToContactYou => 'आपसे संपर्क करना चाहते हैं';

  @override
  String get whatToShare => 'आप क्या साझा करना चाहते हैं?';

  @override
  String get whereWorks => 'काम का तरीका';

  @override
  String get whoSeesEach => 'कौन सा हिस्सा किसे दिखे?';

  @override
  String get whoSeesEachBody => 'शुरू में सब कुछ \"सिर्फ़ मैं\" पर रहता है।';

  @override
  String get whoSeesWhat => 'किसे क्या दिखे';

  @override
  String get whyContact => 'आप क्यों संपर्क करना चाहते हैं?';

  @override
  String get withdraw => 'वापस लें';

  @override
  String get withdrawRequest => 'अनुरोध वापस लें';

  @override
  String get withdrawTitle => 'यह सहमति वापस लें?';

  @override
  String get workProfile => 'काम की प्रोफ़ाइल';

  @override
  String get workProfileBody => 'जिन्हें आपके हुनर या सेवा की ज़रूरत है';

  @override
  String get workingHours => 'काम का समय';

  @override
  String get writeMessage => 'संदेश लिखें';

  @override
  String years(int years) {
    String _temp0 = intl.Intl.pluralLogic(
      years,
      locale: localeName,
      other: '$years साल',
    );
    return '$_temp0';
  }

  @override
  String get yearsLabel => 'कितने साल का अनुभव';

  @override
  String get youAsked => 'आपने संपर्क की अनुमति माँगी है';

  @override
  String get youShare => 'आप उनके साथ साझा करते हैं';

  @override
  String get yourName => 'आपका नाम';

  @override
  String get yourNameHelp =>
      'इससे एक निजी प्रोफ़ाइल बनेगी जिसे कोई खोज नहीं सकेगा।';

  @override
  String get badgePhone => 'फ़ोन नंबर';

  @override
  String get askExplainedNoName =>
      'उन्हें आपका नाम और संदेश दिखेगा। आपका नंबर नहीं दिखेगा।';

  @override
  String get messageBusiness => 'संदेश भेजें';

  @override
  String messageBusinessTitle(String name) {
    return '$name को लिखें';
  }

  @override
  String messageBusinessExplained(String name) {
    return 'उन्हें \"$name\" नाम और आपका संदेश दिखेगा। आपका नंबर तभी दिखेगा जब आप नीचे उसे साझा करेंगे।';
  }

  @override
  String get messageBusinessNoName =>
      'उन्हें आपका नाम और संदेश दिखेगा। आपका नंबर तभी दिखेगा जब आप नीचे उसे साझा करेंगे।';

  @override
  String get messageNeeded => 'आपको क्या चाहिए?';

  @override
  String sharePhone(String phone) {
    return 'मेरा नंबर $phone भी साझा करें';
  }

  @override
  String get sharePhoneBody =>
      'यह सिर्फ़ इस व्यवसाय को दिखेगा। आप कभी भी रोक सकते हैं।';

  @override
  String get phoneIsShared => 'यह व्यवसाय आपका नंबर देख सकता है।';

  @override
  String get phoneNotShared => 'यह व्यवसाय आपका नंबर नहीं देख सकता।';

  @override
  String get shareNumber => 'मेरा नंबर साझा करें';

  @override
  String get messageSent => 'संदेश भेजा गया';

  @override
  String get youWrote => 'आपने इस व्यवसाय को लिखा';

  @override
  String get closeEnquiryAsk => 'यह बातचीत समाप्त करें?';

  @override
  String get closeEnquiry => 'बातचीत समाप्त करें';

  @override
  String get closeEnquiryBody =>
      'अब आप उनका नंबर नहीं देख सकेंगे। वे 30 दिन बाद फिर लिख सकते हैं।';

  @override
  String get endMyEnquiry => 'यह बातचीत समाप्त करें';

  @override
  String get customerNumber => 'ग्राहक ने नंबर साझा किया है';

  @override
  String get problemWaitForReply => 'व्यवसाय के जवाब का इंतज़ार करें।';

  @override
  String get problemRole => 'इस व्यवसाय में आपकी भूमिका से यह नहीं हो सकता।';

  @override
  String get problemListingSuspended =>
      'यह जानकारी हटा दी गई है। सहायता टीम को लिखें।';

  @override
  String get problemOfficial =>
      'यह जानकारी हमारी टीम सँभालती है, इसलिए इसे यहाँ नहीं बदला जा सकता।';

  @override
  String get problemClaimed => 'इस व्यवसाय का मालिक ऐप में पहले से दर्ज है।';

  @override
  String get problemLastOwner =>
      'हर व्यवसाय का एक मालिक ज़रूरी है। पहले दूसरा मालिक जोड़ें।';

  @override
  String get problemAlreadyChecking => 'हम इसकी जाँच पहले से कर रहे हैं।';

  @override
  String get problemTooManyWaiting =>
      'सीमा पूरी हो गई है। हमारी जाँच का इंतज़ार करें या पहले कुछ हटाएँ।';

  @override
  String get problemOpenEnquiry =>
      'इस व्यवसाय से आपकी बातचीत पहले से चल रही है।';

  @override
  String get problemBusinessNotAccepting => 'यह व्यवसाय यहाँ संदेश नहीं लेता।';

  @override
  String get myBusinesses => 'आपके व्यवसाय';

  @override
  String get myBusinessesBody => 'आपकी जानकारी, ग्राहक और टीम';

  @override
  String get noBusinessTitle => 'अभी कोई व्यवसाय नहीं';

  @override
  String get noBusinessBody =>
      'अगर आपका व्यवसाय डायरेक्टरी में है, तो उसका पेज खोलें और \"क्या यह आपका व्यवसाय है?\" चुनें। नहीं तो यहाँ जोड़ें।';

  @override
  String get addBusiness => 'व्यवसाय जोड़ें';

  @override
  String get findBusiness => 'डायरेक्टरी में खोजें';

  @override
  String invitedAs(String role, String date) {
    return '$role के रूप में बुलाया गया है। $date तक जवाब दें।';
  }

  @override
  String get invitations => 'निमंत्रण';

  @override
  String get join => 'शामिल हों';

  @override
  String get decline => 'मना करें';

  @override
  String get claimsTitle => 'आपके दावे';

  @override
  String get claimChecking => 'हम आपके दावे की जाँच कर रहे हैं।';

  @override
  String get claimApproved => 'मंज़ूर';

  @override
  String get claimRejected => 'मंज़ूर नहीं';

  @override
  String get isThisYours => 'क्या यह आपका व्यवसाय है?';

  @override
  String get isThisYoursBody =>
      'जानकारी ठीक करने और ग्राहकों को जवाब देने के लिए दावा करें।';

  @override
  String claimTitle(String name) {
    return '$name पर दावा करें';
  }

  @override
  String get claimBody =>
      'कुछ भी बदलने से पहले हमारी टीम हर दावे की जाँच करती है।';

  @override
  String get claimHow => 'हम इसकी जाँच कैसे करें?';

  @override
  String get claimByPhone => 'जानकारी में दिए नंबर पर कॉल करें';

  @override
  String get claimByPhoneBody => 'आप या वहाँ का कोई व्यक्ति फ़ोन उठाए।';

  @override
  String get claimByNumber => 'पंजीकरण नंबर देखें';

  @override
  String get claimByNumberBody => 'जीएसटी, उद्यम या दुकान का लाइसेंस';

  @override
  String get claimOther => 'दूसरा तरीका';

  @override
  String get registrationNumber => 'पंजीकरण नंबर';

  @override
  String get claimNote => 'और बताएँ';

  @override
  String get claimNoteHelp =>
      'यह सिर्फ़ हमारी टीम देखती है। फ़ैसले के 90 दिन बाद हम इसे मिटा देते हैं।';

  @override
  String get claimSend => 'दावा भेजें';

  @override
  String get claimSent => 'दावा भेजा गया। हम यहीं बताएँगे।';

  @override
  String get adultAsk => 'क्या आपकी उम्र 18 साल या ज़्यादा है?';

  @override
  String get adultAskBody =>
      'सिर्फ़ वयस्क ही किसी व्यवसाय की ओर से बोल सकते हैं।';

  @override
  String get roleOwner => 'मालिक';

  @override
  String get roleManager => 'मैनेजर';

  @override
  String get roleStaff => 'कर्मचारी';

  @override
  String get roleOwnerBody => 'सब कुछ, टीम भी';

  @override
  String get roleManagerBody => 'जानकारी बदलना और ग्राहकों को जवाब देना';

  @override
  String get roleStaffBody => 'सिर्फ़ ग्राहकों को जवाब देना';

  @override
  String get listingPublic => 'सार्वजनिक';

  @override
  String get listingChecking => 'जाँच जारी है';

  @override
  String get listingCheckingBody =>
      'नया व्यवसाय दूसरों को दिखने से पहले हमारी टीम उसकी जाँच करती है।';

  @override
  String get listingReturned => 'बदलाव चाहिए';

  @override
  String listingReturnedBody(String reason) {
    return 'हमारी टीम ने इसे वापस भेजा: $reason';
  }

  @override
  String get listingFixAndSave => 'इसे ठीक करके सहेजें। हम फिर जाँच करेंगे।';

  @override
  String get listingDown => 'हटाया गया';

  @override
  String get changeWaiting =>
      'आपके पिछले बदलाव की जाँच हो रही है। तब तक लोगों को पुरानी जानकारी दिखेगी।';

  @override
  String get enquiries => 'ग्राहकों के संदेश';

  @override
  String newCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count नए',
    );
    return '$_temp0';
  }

  @override
  String get noEnquiriesTitle => 'अभी कोई संदेश नहीं';

  @override
  String get noEnquiriesBody => 'ग्राहक आपके सार्वजनिक पेज से लिख सकते हैं।';

  @override
  String get enquiryNew => 'नया';

  @override
  String get enquiryAnswered => 'जवाब दिया';

  @override
  String get enquiryClosed => 'बंद';

  @override
  String get enquiriesAnswerNote =>
      'आप व्यवसाय की ओर से जवाब देते हैं। ग्राहकों को आपका नाम नहीं दिखता।';

  @override
  String get businessDetails => 'जानकारी, सेवाएँ और समय';

  @override
  String get branches => 'शाखाएँ';

  @override
  String get team => 'टीम';

  @override
  String get statistics => 'विज़िट और संदेश';

  @override
  String get qrCode => 'क्यूआर कोड';

  @override
  String get publicPage => 'सार्वजनिक पेज';

  @override
  String get badges => 'सत्यापन के निशान';

  @override
  String get badgesBody => 'दिखाएँ कि हमने पंजीकरण या लाइसेंस जाँचा है';

  @override
  String get fieldNameHi => 'हिन्दी में नाम (ज़रूरी नहीं)';

  @override
  String get businessKind => 'व्यवसाय क्या करता है';

  @override
  String get addCategory => 'श्रेणी चुनें';

  @override
  String get publicContact => 'सबको दिखता है';

  @override
  String get businessPhone => 'व्यवसाय का फ़ोन (ज़रूरी नहीं)';

  @override
  String get businessPhoneInvalid =>
      'पूरा नंबर लिखें। लैंडलाइन हो तो एसटीडी कोड के साथ।';

  @override
  String get businessEmail => 'व्यवसाय का ईमेल (ज़रूरी नहीं)';

  @override
  String get website => 'वेबसाइट (ज़रूरी नहीं)';

  @override
  String get businessAbout => 'व्यवसाय के बारे में';

  @override
  String get appointmentOnly => 'सिर्फ़ पहले से समय लेकर';

  @override
  String get reviewedNote =>
      'नाम, श्रेणी, फ़ोन, ईमेल या वेबसाइट का बदलाव जाँच के बाद दिखता है। बाकी तुरंत बदल जाता है।';

  @override
  String get savedWaiting =>
      'सहेजा गया। लोगों को दिखने से पहले हम बदलाव की जाँच करेंगे।';

  @override
  String get businessPlace => 'शहर, वार्ड या गाँव';

  @override
  String get addressLine => 'दुकान नंबर और सड़क (ज़रूरी नहीं)';

  @override
  String get mainBranch => 'मुख्य शाखा';

  @override
  String get makeMain => 'इसे मुख्य शाखा बनाएँ';

  @override
  String get addBranch => 'शाखा जोड़ें';

  @override
  String get noBranches =>
      'अभी कोई शाखा नहीं है। एक जोड़ें ताकि लोग आप तक पहुँच सकें।';

  @override
  String get removeBranchTitle => 'यह शाखा हटाएँ?';

  @override
  String get removeBranchBody => 'इसका पता आपके सार्वजनिक पेज से हट जाएगा।';

  @override
  String get inviteMember => 'किसी को बुलाएँ';

  @override
  String get inviteExplained =>
      'इस नंबर से साइन इन करने पर उन्हें निमंत्रण दिखेगा। यह 14 दिन बाद ख़त्म हो जाता है।';

  @override
  String get inviteSend => 'निमंत्रण भेजें';

  @override
  String get inviteSaved => 'निमंत्रण सहेजा गया। उन्हें ऐप खोलने को कहें।';

  @override
  String get invited => 'बुलाया गया';

  @override
  String get itsYou => 'आप';

  @override
  String get leaveTeam => 'छोड़ें';

  @override
  String get leaveTeamTitle => 'यह व्यवसाय छोड़ें?';

  @override
  String removeMemberTitle(String name) {
    return '$name को हटाएँ?';
  }

  @override
  String get removeMemberBody => 'पहुँच तुरंत बंद हो जाएगी।';

  @override
  String statsPeriod(String from, String to) {
    return '$from से $to';
  }

  @override
  String get statsViews => 'आपके पेज पर विज़िट';

  @override
  String get statsEnquiries => 'ग्राहकों के संदेश';

  @override
  String get fewerThanFive => '5 से कम';

  @override
  String get statsNote =>
      'हम यह नहीं दिखाते कि कौन आया। 5 से कम की सही गिनती नहीं दी जाती।';

  @override
  String get qrBody =>
      'इसे स्कैन करने पर आपका सार्वजनिक पेज खुलता है। प्रिंट करने के लिए स्क्रीनशॉट लें।';

  @override
  String qrLabel(String name) {
    return '$name का क्यूआर कोड';
  }

  @override
  String get badgeAsk => 'निशान के लिए अनुरोध करें';

  @override
  String get badgeFor => 'किसके लिए?';

  @override
  String get badgeNeedsSubject => 'पहले प्रोफ़ाइल या व्यवसाय बनाएँ।';

  @override
  String get badgeKind => 'हम क्या जाँचें?';

  @override
  String get badgeRegistration => 'व्यवसाय का पंजीकरण';

  @override
  String get badgeLicence => 'लाइसेंस या योग्यता';

  @override
  String get badgeScope => 'निशान पर क्या लिखा हो, जैसे \"नर्सिंग पंजीकरण\"';

  @override
  String get badgeIssuer => 'किसने जारी किया';

  @override
  String get badgeReference => 'उसका नंबर';

  @override
  String get badgeNote => 'और कुछ जो हमें जानना चाहिए (ज़रूरी नहीं)';

  @override
  String get badgePrivate =>
      'नंबर सिर्फ़ जाँच करने वाला अधिकारी देखता है। फ़ैसले के 90 दिन बाद हम इसे मिटा देते हैं।';

  @override
  String get badgeSend => 'जाँच के लिए भेजें';

  @override
  String get badgeSent => 'भेजा गया। हम यहीं बताएँगे।';

  @override
  String get badgeEmpty => 'आपने अभी किसी निशान के लिए अनुरोध नहीं किया है।';

  @override
  String badgeEnds(String date) {
    return '$date तक मान्य';
  }

  @override
  String get badgeExpired => 'समय पूरा';

  @override
  String get badgeRevoked => 'हमारी टीम ने वापस लिया';
}
