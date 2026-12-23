/// The parts of openapi.yaml that need an account.
library;

import 'models.dart';

class Account {
  Account.fromJson(Json j)
    : phoneMasked = j['phoneMasked'] as String? ?? '',
      adultDeclared = j['adultDeclared'] as bool,
      requestsLeftToday = j['requestsLeftToday'] as int;

  final String phoneMasked;
  final bool adultDeclared;
  final int requestsLeftToday;
}

class Skill {
  Skill.fromJson(Json j)
    : id = j['id'] as String,
      name = LocalName(j['name'] as String, j['nameHi'] as String?);

  final String id;
  final LocalName name;
}

/// What a person tells others about their work. Holds only what the reader may see.
class ProfileFacts {
  ProfileFacts.fromJson(Json j)
    : headline = j['headline'] as String?,
      profession = j['profession'] as String?,
      skills = listOf(j['skills'], Skill.fromJson),
      qualifications = textsOf(j['qualifications']),
      experienceYears = j['experienceYears'] as int?,
      languages = textsOf(j['languages']),
      serviceMode = j['serviceMode'] as String?,
      priceMinPaise = j['priceMinPaise'] as int?,
      priceMaxPaise = j['priceMaxPaise'] as int?,
      priceUnit = j['priceUnit'] as String?,
      areas = listOf(j['serviceAreas'], Place.fromJson);

  final String? headline;
  final String? profession;
  final List<Skill> skills;
  final List<String> qualifications;
  final int? experienceYears;
  final List<String> languages;
  final String? serviceMode;
  final int? priceMinPaise;
  final int? priceMaxPaise;
  final String? priceUnit;
  final List<Place> areas;
}

enum Audience {
  onlyMe('PRIVATE'),
  contacts('CONNECTIONS'),
  everyone('DISCOVERABLE');

  const Audience(this.code);

  factory Audience.of(String code) => values.firstWhere((a) => a.code == code);

  final String code;
}

class OwnProfile {
  OwnProfile.fromJson(Json j)
    : id = j['id'] as String,
      type = j['type'] as String,
      isSuspended = j['status'] == 'SUSPENDED',
      displayName = j['displayName'] as String,
      isDiscoverable = j['isDiscoverable'] as bool,
      about = j['about'] as String?,
      place = maybe(j['location'], Place.fromJson),
      services = listOf(j['services'], ServiceItem.fromJson),
      hours = listOf(j['hours'], Hours.fromJson),
      facts = ProfileFacts.fromJson(j['details'] as Json),
      audience = {
        for (final f in (j['fieldVisibility'] as List).cast<Json>())
          f['field'] as String: Audience.of(f['visibility'] as String),
      },
      acceptsRequests = j['acceptsRequests'] as bool,
      acceptedPurposes = textsOf(j['acceptedPurposes']),
      areas = listOf(j['serviceAreas'], Place.fromJson);

  final String id;
  final String type;
  final bool isSuspended;
  final String displayName;
  final bool isDiscoverable;
  final String? about;
  final Place? place;
  final List<ServiceItem> services;
  final List<Hours> hours;
  final ProfileFacts facts;
  final Map<String, Audience> audience;
  final bool acceptsRequests;
  final List<String> acceptedPurposes;
  final List<Place> areas;

  bool get isWork => type == 'PROFESSIONAL';
}

/// A phone number or email that this person can share. Only its end is shown.
class ContactMethod {
  ContactMethod.fromJson(Json j)
    : id = j['id'] as String,
      kind = j['kind'] as String,
      label = j['label'] as String?,
      masked = j['maskedValue'] as String,
      isVerified = j['verifiedAt'] != null;

  final String id;
  final String kind;
  final String? label;
  final String masked;
  final bool isVerified;
}

/// Someone else, or a business, as named in requests, contacts and messages.
class PersonRef {
  PersonRef.fromJson(Json j)
    : id = j['id'] as String?,
      name = j['displayName'] as String,
      isNew = j['isNewAccount'] == true,
      isBusiness = j['isBusiness'] == true;

  final String? id;
  final String name;
  final bool isNew;
  final bool isBusiness;
}

class ContactRequest {
  ContactRequest.fromJson(Json j)
    : id = j['id'] as String,
      status = j['status'] as String,
      purpose = j['purpose'] as String,
      message = j['message'] as String?,
      requester = PersonRef.fromJson(j['requester'] as Json),
      target = PersonRef.fromJson(j['target'] as Json),
      createdAt = j['createdAt'] as String,
      expiresAt = j['expiresAt'] as String,
      conversationId = j['conversationId'] as String?,
      phoneShared = j['phoneShared'] == true,
      unread = j['unreadCount'] as int? ?? 0;

  final String id;
  final String status;
  final String purpose;
  final String? message;
  final PersonRef requester;
  final PersonRef target;
  final String createdAt;
  final String expiresAt;

  /// Set for a message to a business, where writing starts at once.
  final String? conversationId;
  final bool phoneShared;
  final int unread;

  bool get isOpen => status == 'PENDING';
  bool get isEnquiry => conversationId != null;
}

class SharedChannel {
  SharedChannel.fromJson(Json j)
    : id = j['permissionId'] as String,
      kind = j['kind'] as String,
      label = j['label'] as String?,
      masked = j['maskedValue'] as String,
      expiresAt = j['expiresAt'] as String?;

  final String id;
  final String kind;
  final String? label;
  final String masked;
  final String? expiresAt;
}

class Connection {
  Connection.fromJson(Json j)
    : id = j['id'] as String,
      person = PersonRef.fromJson(j['person'] as Json),
      since = j['since'] as String,
      received = listOf(j['receivedPermissions'], SharedChannel.fromJson),
      given = listOf(j['grantedPermissions'], SharedChannel.fromJson),
      conversationId = j['conversationId'] as String?;

  final String id;
  final PersonRef person;
  final String since;
  final List<SharedChannel> received;
  final List<SharedChannel> given;
  final String? conversationId;
}

class Conversation {
  Conversation.fromJson(Json j)
    : id = j['id'] as String,
      person = PersonRef.fromJson(j['with'] as Json),
      purpose = j['purpose'] as String,
      lastMessageAt = j['lastMessageAt'] as String?,
      unread = j['unreadCount'] as int,
      isClosed = j['isClosed'] as bool;

  final String id;
  final PersonRef person;
  final String purpose;
  final String? lastMessageAt;
  final int unread;
  final bool isClosed;
}

class Message {
  Message.fromJson(Json j)
    : id = j['id'] as String,
      isMine = j['senderIsMe'] as bool,
      body = j['body'] as String,
      createdAt = j['createdAt'] as String,
      isRemoved = j['removed'] as bool;

  final String id;
  final bool isMine;
  final String body;
  final String createdAt;
  final bool isRemoved;
}

class Notice {
  Notice.fromJson(Json j)
    : title = j['title'] as String,
      link = j['link'] as String?,
      createdAt = j['createdAt'] as String,
      isRead = j['readAt'] != null;

  final String title;
  final String? link;
  final String createdAt;
  final bool isRead;
}

class Consent {
  Consent.fromJson(Json j)
    : id = j['id'] as String,
      purpose = j['purpose'] as String,
      field = (j['scope'] as Json)['field'] as String?,
      grantedAt = j['grantedAt'] as String,
      withdrawnAt = j['withdrawnAt'] as String?,
      isActive = j['status'] == 'GRANTED';

  final String id;
  final String purpose;
  final String? field;
  final String grantedAt;
  final String? withdrawnAt;
  final bool isActive;
}

class BlockedPerson {
  BlockedPerson.fromJson(Json j)
    : id = j['id'] as String,
      name = j['displayName'] as String;

  final String id;
  final String name;
}

class PrivacyRequest {
  PrivacyRequest.fromJson(Json j)
    : type = j['type'] as String,
      isOpen = !const {'COMPLETED', 'REJECTED'}.contains(j['status']),
      dueAt = j['dueAt'] as String,
      resolution = j['resolution'] as String?;

  final String type;
  final bool isOpen;
  final String dueAt;
  final String? resolution;
}

/// A phone or browser on which this account is signed in.
class Device {
  Device.fromJson(Json j)
    : id = j['id'] as String,
      name = j['deviceName'] as String?,
      platform = j['platform'] as String,
      lastUsedAt = j['lastUsedAt'] as String,
      isThis = j['isCurrent'] as bool;

  final String id;
  final String? name;
  final String platform;
  final String lastUsedAt;
  final bool isThis;
}

class Policy {
  Policy.fromJson(Json j)
    : version = j['version'] as String,
      body = j['body'] as String,
      effectiveAt = j['effectiveAt'] as String;

  final String version;
  final String body;
  final String effectiveAt;
}

/// One page of a list that can go on.
class Paged<T> {
  Paged.fromJson(Json j, T Function(Json) parse)
    : items = listOf(j['items'], parse),
      nextCursor = j['nextCursor'] as String?;

  final List<T> items;
  final String? nextCursor;
}
