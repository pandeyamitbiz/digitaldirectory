/// The parts of openapi.yaml for people who run a business, and for badges.
library;

import 'models.dart';

/// Staff answer customers. Managers also change the listing. Owners also choose the team.
enum BusinessRole {
  owner('OWNER'),
  manager('MANAGER'),
  staff('STAFF');

  const BusinessRole(this.code);

  factory BusinessRole.of(Object? code) =>
      values.firstWhere((r) => r.code == code, orElse: () => staff);

  final String code;

  bool get canEdit => this != staff;
}

/// One line in the list of businesses this person works for.
class MyBusiness {
  MyBusiness.fromJson(Json j)
    : id = j['id'] as String,
      name = LocalName(
        j['displayName'] as String,
        j['displayNameHi'] as String?,
      ),
      status = j['status'] as String,
      role = BusinessRole.of(j['role']),
      hasPendingChange = j['hasPendingChange'] as bool,
      newEnquiries = j['newEnquiries'] as int;

  final String id;
  final LocalName name;
  final String status;
  final BusinessRole role;
  final bool hasPendingChange;
  final int newEnquiries;
}

class Branch {
  Branch.fromJson(Json j)
    : id = j['id'] as String,
      name = j['name'] as String,
      placeId = j['locationId'] as String,
      placeName = j['locationName'] as String? ?? '',
      address = j['addressLine'] as String?,
      isPrimary = j['isPrimary'] as bool;

  final String id;
  final String name;
  final String placeId;
  final String placeName;
  final String? address;
  final bool isPrimary;
}

class OwnBusiness {
  OwnBusiness.fromJson(Json j)
    : id = j['id'] as String,
      status = j['status'] as String,
      role = BusinessRole.of(j['role']),
      publicName = LocalName(
        j['name'] as String,
        j['nameHi'] == '' ? null : j['nameHi'] as String?,
      ),
      // What waits for a check is what the owner last wrote, so the form shows that.
      _latest = {...j, ...?(j['pendingChange'] as Json?)},
      hasPendingChange = j['pendingChange'] != null,
      summary = j['summary'] as String,
      isAppointmentOnly = j['isAppointmentOnly'] as bool,
      services = listOf(j['services'], ServiceItem.fromJson),
      hours = listOf(j['hours'], Hours.fromJson),
      branches = listOf(j['branches'], Branch.fromJson),
      returnedBecause = j['returnedBecause'] as String?;

  final String id;
  final String status;
  final BusinessRole role;
  final LocalName publicName;
  final Json _latest;
  final bool hasPendingChange;
  final String summary;
  final bool isAppointmentOnly;
  final List<ServiceItem> services;
  final List<Hours> hours;
  final List<Branch> branches;

  /// Why a new listing was sent back.
  final String? returnedBecause;

  String get name => _latest['name'] as String;
  String get nameHi => _latest['nameHi'] as String;
  String get phone => _latest['publicPhone'] as String;
  String get email => _latest['publicEmail'] as String;
  String get website => _latest['website'] as String;
  List<String> get categoryIds => textsOf(_latest['categoryIds']);

  bool get isPublic => status == 'PUBLISHED';
}

class TeamMember {
  TeamMember.fromJson(Json j)
    : id = j['id'] as String,
      name = j['displayName'] as String,
      role = BusinessRole.of(j['role']),
      isInvited = j['status'] == 'INVITED',
      isMe = j['isMe'] as bool;

  final String id;
  final String name;
  final BusinessRole role;
  final bool isInvited;
  final bool isMe;
}

class BusinessInvite {
  BusinessInvite.fromJson(Json j)
    : id = j['id'] as String,
      businessName = j['businessName'] as String,
      role = BusinessRole.of(j['role']),
      expiresAt = j['expiresAt'] as String;

  final String id;
  final String businessName;
  final BusinessRole role;
  final String expiresAt;
}

class BusinessClaim {
  BusinessClaim.fromJson(Json j)
    : id = j['id'] as String,
      businessName = j['businessName'] as String,
      status = j['status'] as String,
      note = j['decisionNote'] as String?,
      createdAt = j['createdAt'] as String;

  final String id;
  final String businessName;
  final String status;
  final String? note;
  final String createdAt;

  bool get isOpen =>
      !const {'APPROVED', 'REJECTED', 'WITHDRAWN'}.contains(status);
}

/// Null means fewer than five, which is not counted out so nobody can be guessed.
class BusinessStats {
  BusinessStats.fromJson(Json j)
    : from = j['from'] as String,
      to = j['to'] as String,
      views = j['views'] as int?,
      enquiries = j['enquiries'] as int?;

  final String from;
  final String to;
  final int? views;
  final int? enquiries;
}

/// A badge this person asked for.
class Verification {
  Verification.fromJson(Json j)
    : id = j['id'] as String,
      entityName = j['entityName'] as String? ?? '',
      scope = j['scope'] as String,
      status = j['status'] as String,
      reason = j['decisionReason'] as String?,
      expiresAt = j['expiresAt'] as String?;

  final String id;
  final String entityName;
  final String scope;
  final String status;
  final String? reason;
  final String? expiresAt;
}
