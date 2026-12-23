/// The parts of openapi.yaml that this release shows.
library;

import 'account_models.dart';

typedef Json = Map<String, dynamic>;

List<T> listOf<T>(Object? value, T Function(Json) parse) => [
  for (final item in value as List? ?? const []) parse(item as Json),
];

List<String> textsOf(Object? value) => [...?(value as List?)?.cast<String>()];

T? maybe<T>(Object? value, T Function(Json) parse) =>
    value == null ? null : parse(value as Json);

/// A name in English and, when we have one, in Hindi.
class LocalName {
  const LocalName(this.en, [this.hi]);

  final String en;
  final String? hi;

  String of(String languageCode) => languageCode == 'hi' ? hi ?? en : en;
}

class Category {
  Category.fromJson(Json j)
    : id = j['id'] as String,
      slug = j['slug'] as String,
      name = LocalName(j['name'] as String, j['nameHi'] as String?),
      icon = j['icon'] as String?,
      children = listOf(j['children'], Category.fromJson);

  final String id;
  final String slug;
  final LocalName name;
  final String? icon;
  final List<Category> children;
}

class Place {
  Place.fromJson(Json j)
    : id = j['id'] as String,
      type = j['type'] as String,
      name = LocalName(j['name'] as String, j['nameHi'] as String?),
      hasChildren = j['hasChildren'] as bool? ?? false;

  final String id;
  final String type;
  final LocalName name;
  final bool hasChildren;

  Json toJson() => {
    'id': id,
    'type': type,
    'name': name.en,
    if (name.hi != null) 'nameHi': name.hi,
  };
}

enum FreshnessState { fresh, dueForReview, expired }

class Freshness {
  Freshness.fromJson(Json j)
    : state = switch (j['state']) {
        'FRESH' => FreshnessState.fresh,
        'EXPIRED' => FreshnessState.expired,
        _ => FreshnessState.dueForReview,
      },
      lastVerifiedAt = j['lastVerifiedAt'] as String?,
      sourceName = j['sourceName'] as String?;

  final FreshnessState state;
  final String? lastVerifiedAt;
  final String? sourceName;
}

class Badge {
  Badge.fromJson(Json j)
    : isPhone = j['type'] == 'PHONE',
      scope = j['scope'] as String,
      verifiedAt = j['verifiedAt'] as String;

  final bool isPhone;
  final String scope;
  final String verifiedAt;
}

class Channel {
  const Channel({required this.kind, this.label, required this.value});

  Channel.fromJson(Json j)
    : kind = j['kind'] as String,
      label = j['label'] as String?,
      value = j['value'] as String;

  final String kind;
  final String? label;
  final String value;
}

class EntitySummary {
  EntitySummary.fromJson(Json j)
    : id = j['id'] as String,
      type = j['type'] as String,
      name = LocalName(
        j['displayName'] as String,
        j['displayNameHi'] as String?,
      ),
      summary = j['summary'] as String?,
      category = maybe(j['category'], Category.fromJson),
      place = maybe(j['location'], Place.fromJson),
      badges = listOf(j['badges'], Badge.fromJson),
      openNow = j['openNow'] as bool?,
      freshness = Freshness.fromJson(j['freshness'] as Json);

  final String id;
  final String type;
  final LocalName name;
  final String? summary;
  final Category? category;
  final Place? place;
  final List<Badge> badges;
  final bool? openNow;
  final Freshness freshness;
}

class SearchPage {
  SearchPage.fromJson(Json j)
    : searchId = j['searchId'] as String,
      interpretedAs = [...(j['interpretedAs'] as List).cast<String>()],
      restricted = j['restrictedReason'] != null,
      items = listOf(j['items'], EntitySummary.fromJson),
      nextCursor = j['nextCursor'] as String?;

  final String searchId;
  final List<String> interpretedAs;
  final bool restricted;
  final List<EntitySummary> items;
  final String? nextCursor;
}

class ServiceItem {
  ServiceItem.fromJson(Json j)
    : name = LocalName(j['name'] as String, j['nameHi'] as String?),
      minPaise = j['priceMinPaise'] as int?,
      maxPaise = j['priceMaxPaise'] as int?,
      isActive = j['isActive'] as bool? ?? true;

  final LocalName name;
  final int? minPaise;
  final int? maxPaise;

  /// False for a service the business has switched off for now.
  final bool isActive;
}

class Hours {
  Hours.fromJson(Json j)
    : dayOfWeek = j['dayOfWeek'] as int?,
      specialDate = j['specialDate'] as String?,
      opens = j['opensMinute'] as int?,
      closes = j['closesMinute'] as int?,
      isClosed = j['isClosed'] as bool;

  /// 0 is Sunday.
  final int? dayOfWeek;
  final String? specialDate;
  final int? opens;
  final int? closes;
  final bool isClosed;
}

class Designation {
  Designation.fromJson(Json j)
    : id = j['id'] as String,
      title = LocalName(j['title'] as String, j['titleHi'] as String?),
      officer = j['currentOfficer'] as String?,
      channels = listOf(j['publicChannels'], Channel.fromJson);

  final String id;
  final LocalName title;
  final String? officer;
  final List<Channel> channels;
}

class EntityDetail {
  EntityDetail.fromJson(Json j)
    : summary = EntitySummary.fromJson(j),
      categories = listOf(j['categories'], Category.fromJson),
      channels = listOf(j['publicChannels'], Channel.fromJson),
      services = listOf(j['services'], ServiceItem.fromJson),
      hours = listOf(j['hours'], Hours.fromJson),
      addresses = [
        for (final b
            in (j['organization'] as Json?)?['branches'] as List? ?? const [])
          if ((b as Json)['addressLine'] != null) b['addressLine'] as String,
        if ((j['department'] as Json?)?['officeAddress'] != null)
          (j['department'] as Json)['officeAddress'] as String,
      ],
      procedure = switch (j['department']) {
        {'complaintProcedure': final String en} && final Json d => LocalName(
          en,
          d['complaintProcedureHi'] as String?,
        ),
        _ => null,
      },
      designations = listOf(
        (j['department'] as Json?)?['designations'],
        Designation.fromJson,
      ),
      facts = maybe(j['profile'], ProfileFacts.fromJson),
      isUnclaimed = (j['organization'] as Json?)?['isClaimed'] == false,
      canAsk = j['canRequestContact'] == true,
      acceptedPurposes = textsOf(j['acceptedPurposes']);

  final EntitySummary summary;
  final List<Category> categories;
  final List<Channel> channels;
  final List<ServiceItem> services;
  final List<Hours> hours;
  final List<String> addresses;
  final LocalName? procedure;
  final List<Designation> designations;

  /// Set for a person only.
  final ProfileFacts? facts;

  /// A business that nobody speaks for yet.
  final bool isUnclaimed;
  final bool canAsk;
  final List<String> acceptedPurposes;
}

class EscalationStep {
  EscalationStep.fromJson(Json j)
    : designation = Designation.fromJson(j['designation'] as Json),
      afterDays = j['afterDays'] as int?;

  final Designation designation;
  final int? afterDays;
}

class Responsibility {
  Responsibility.fromJson(Json j)
    : id = j['id'] as String,
      title = LocalName(j['title'] as String, j['titleHi'] as String?),
      department = EntitySummary.fromJson(j['department'] as Json),
      place = Place.fromJson(j['jurisdiction'] as Json),
      procedure = j['procedure'] == null
          ? null
          : LocalName(j['procedure'] as String, j['procedureHi'] as String?),
      complaintUrl = j['complaintUrl'] as String?,
      escalation = listOf(j['escalation'], EscalationStep.fromJson),
      channels = listOf(j['publicChannels'], Channel.fromJson),
      freshness = Freshness.fromJson(j['freshness'] as Json);

  final String id;
  final LocalName title;
  final EntitySummary department;
  final Place place;
  final LocalName? procedure;
  final String? complaintUrl;
  final List<EscalationStep> escalation;
  final List<Channel> channels;
  final Freshness freshness;
}

class ResponsibilityPage {
  ResponsibilityPage.fromJson(Json j)
    : items = listOf(j['items'], Responsibility.fromJson),
      needsPlace = (j['needsLocation'] as List).isNotEmpty;

  final List<Responsibility> items;
  final bool needsPlace;
}

class EmergencyItem {
  EmergencyItem.fromJson(Json j)
    : id = j['id'] as String,
      name = LocalName(
        j['displayName'] as String,
        j['displayNameHi'] as String?,
      ),
      category = Category.fromJson(j['category'] as Json),
      isOfficial = j['serviceClass'] == 'OFFICIAL',
      is24x7 = j['is24x7'] as bool,
      channels = listOf(j['channels'], Channel.fromJson),
      freshness = Freshness.fromJson(j['freshness'] as Json);

  static List<EmergencyItem> listFrom(Json j) =>
      listOf(j['items'], EmergencyItem.fromJson);

  final String id;
  final LocalName name;
  final Category category;
  final bool isOfficial;
  final bool is24x7;
  final List<Channel> channels;
  final Freshness freshness;
}

class ChannelCheck {
  ChannelCheck.fromJson(Json j)
    : isOfficial = j['isOfficial'] as bool,
      entity = maybe(j['entity'], EntitySummary.fromJson),
      advice = j['advice'] as String;

  final bool isOfficial;
  final EntitySummary? entity;
  final String advice;
}

class RemoteConfig {
  RemoteConfig.fromJson(Json j)
    : minimumVersion = j['minimumVersion'] as String,
      sampleData = (j['features'] as Json)['sampleData'] == true,
      hasAccounts = (j['features'] as Json)['accounts'] == true,
      webUrl = j['webUrl'] as String?;

  final String minimumVersion;
  final bool sampleData;

  /// False until the service can send codes and has a privacy notice in force.
  final bool hasAccounts;

  /// The public website, when there is one.
  final String? webUrl;
}
