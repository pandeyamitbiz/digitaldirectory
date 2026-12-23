import 'package:dio/dio.dart';

import 'account_models.dart';
import 'business_models.dart';
import 'models.dart';
import 'session.dart';

enum ApiFailure { offline, notFound, rateLimited, signedOut, server }

class ApiException implements Exception {
  const ApiException(this.failure, {this.code, this.field, this.retryAfter});

  final ApiFailure failure;

  /// The server's name for the reason, such as COOLDOWN_ACTIVE.
  final String? code;

  /// The part of a form that was refused.
  final String? field;
  final Duration? retryAfter;

  @override
  String toString() => 'ApiException(${failure.name})';
}

/// What a report is about: a listing, a contact request or one message.
typedef ReportSubject = ({String kind, String id});

/// A bundle download: the raw answer, or null when our copy is still current.
typedef BundleAnswer = ({Json? bundle, String? etag});

class Api {
  Api(this._dio, {required this.languageCode});

  final Dio _dio;
  final String languageCode;

  Future<RemoteConfig> config() async =>
      RemoteConfig.fromJson(await _get('/app-config'));

  Future<List<Category>> categories(String kind) async {
    final body = await _get('/categories', {'kind': kind});
    return [
      for (final c in body['items'] as List) Category.fromJson(c as Json),
    ];
  }

  /// The live districts, or the places directly inside [parentId].
  Future<List<Place>> places({String? parentId}) async {
    final body = await _get('/locations', {'parentId': ?parentId});
    return [for (final p in body['items'] as List) Place.fromJson(p as Json)];
  }

  /// People are found only by someone who is signed in.
  Future<SearchPage> search({
    String? text,
    String? categoryId,
    String? placeId,
    bool verifiedOnly = false,
    bool openNow = false,
    String path = '/directory/search',
    String? cursor,
  }) async => SearchPage.fromJson(
    await _get(path, {
      'q': ?text,
      'categoryId': ?categoryId,
      'locationId': ?placeId,
      if (verifiedOnly) 'verifiedOnly': true,
      if (openNow) 'openNow': true,
      'cursor': ?cursor,
    }),
  );

  /// Helps measure search quality. A failure here must never disturb the person.
  Future<void> searchClicked(String searchId, int position) async {
    try {
      await _dio.post<void>(
        '/directory/search/$searchId/feedback',
        data: {'clickedPosition': position},
      );
    } on DioException {
      return;
    }
  }

  Future<EntityDetail> entity(String id) async =>
      EntityDetail.fromJson(await _get('/directory/entities/$id'));

  Future<ResponsibilityPage> responsibilities({
    String? text,
    String? categoryId,
    String? placeId,
  }) async => ResponsibilityPage.fromJson(
    await _get('/responsibilities/search', {
      'q': ?text,
      'categoryId': ?categoryId,
      'locationId': ?placeId,
    }),
  );

  Future<Responsibility> responsibility(String id) async =>
      Responsibility.fromJson(await _get('/responsibilities/$id'));

  Future<List<EmergencyItem>> emergency({String? placeId}) async =>
      EmergencyItem.listFrom(
        await _get('/emergency', {'locationId': ?placeId}),
      );

  Future<BundleAnswer> emergencyBundle({String? placeId, String? etag}) =>
      _guard(() async {
        final response = await _dio.get<Json>(
          '/emergency/offline-bundle',
          queryParameters: {'locationId': ?placeId},
          options: Options(
            headers: {'If-None-Match': ?etag},
            validateStatus: (status) => status == 200 || status == 304,
          ),
        );
        if (response.statusCode == 304) return (bundle: null, etag: etag);
        return (bundle: response.data, etag: response.headers.value('etag'));
      });

  Future<ChannelCheck> checkChannel(String value) => _guard(() async {
    final response = await _dio.post<Json>(
      '/official-channels/check',
      data: {'value': value},
    );
    return ChannelCheck.fromJson(response.data!);
  });

  // ---------- Signing in ----------

  /// Sends a code and answers the id of this try.
  Future<String> requestCode(String phone, {bool toDelete = false}) async {
    final body = await _send('POST', '/auth/otp/request', {
      'phone': phone,
      'purpose': toDelete ? 'ACCOUNT_DELETION' : 'LOGIN',
    });
    return body['challengeId'] as String;
  }

  Future<Tokens> signIn(
    String challengeId,
    String code,
    String platform,
  ) async => Tokens.fromJson(
    await _send('POST', '/auth/otp/verify', {
      'challengeId': challengeId,
      'code': code,
      'platform': platform,
    }),
  );

  Future<void> signOut() => _send('POST', '/auth/logout');

  Future<List<Device>> devices() => _items('/auth/sessions', Device.fromJson);

  Future<void> signOutDevice(String id) =>
      _send('DELETE', '/auth/sessions/$id');

  // ---------- Account and privacy ----------

  Future<Account> account() async => Account.fromJson(await _get('/account'));

  Future<void> declareAdult() =>
      _send('PATCH', '/account', {'adultDeclared': true});

  /// Answers the day on which everything is erased.
  Future<String> deleteAccount(String challengeId, String code) async {
    final receipt = await _send('DELETE', '/account', {
      'challengeId': challengeId,
      'code': code,
    });
    return receipt['scheduledFor'] as String;
  }

  Future<Policy> privacyNotice() async =>
      Policy.fromJson(await _get('/policies/privacy-notice'));

  Future<List<Consent>> consents() => _items('/consents', Consent.fromJson);

  Future<void> giveConsent(String purpose, String policyVersion) =>
      _send('POST', '/consents', {
        'purpose': purpose,
        'policyVersion': policyVersion,
        'locale': languageCode,
      });

  Future<void> withdrawConsent(String id) => _send('DELETE', '/consents/$id');

  Future<List<PrivacyRequest>> privacyRequests() =>
      _items('/privacy/requests', PrivacyRequest.fromJson);

  Future<void> askPrivacy(String type, String details) => _send(
    'POST',
    '/privacy/requests',
    {'type': type, if (details.isNotEmpty) 'details': details},
  );

  // ---------- Own profile ----------

  Future<List<OwnProfile>> profiles() =>
      _items('/profiles/me', OwnProfile.fromJson);

  Future<OwnProfile> saveProfile(String type, Json changes) async =>
      OwnProfile.fromJson(
        await _send('PATCH', '/profiles/me', changes, {'type': type}),
      );

  Future<OwnProfile> saveAudience(Json settings) async => OwnProfile.fromJson(
    await _send('PATCH', '/profiles/me/visibility', settings),
  );

  Future<EntityDetail> previewProfile(
    String type, {
    required bool asContact,
  }) async => EntityDetail.fromJson(
    await _get('/profiles/me/preview', {
      'type': type,
      'as': asContact ? 'CONNECTION' : 'REGISTERED',
    }),
  );

  Future<List<Skill>> skills(String text) =>
      _items('/skills', Skill.fromJson, {if (text.isNotEmpty) 'q': text});

  Future<List<ContactMethod>> contactMethods() =>
      _items('/profiles/me/contact-methods', ContactMethod.fromJson);

  Future<void> addContactMethod(String kind, String value, String label) =>
      _send('POST', '/profiles/me/contact-methods', {
        'kind': kind,
        'value': value,
        if (label.isNotEmpty) 'label': label,
      });

  Future<void> removeContactMethod(String id) =>
      _send('DELETE', '/profiles/me/contact-methods/$id');

  // ---------- Requests, contacts and messages ----------

  /// [key] stays the same when one request is sent again after a lost answer.
  Future<ContactRequest> askToContact(
    String entityId, {
    required String purpose,
    required String message,
    required String key,
  }) async => ContactRequest.fromJson(
    await _send(
      'POST',
      '/contact-requests',
      {
        'targetEntityId': entityId,
        'purpose': purpose,
        if (message.isNotEmpty) 'message': message,
      },
      const {},
      {'Idempotency-Key': key},
    ),
  );

  /// Lets one business see the number this person signs in with.
  Future<void> sharePhone(String requestId, String policyVersion) => _send(
    'PUT',
    '/contact-requests/$requestId/phone',
    {'policyVersion': policyVersion},
  );

  Future<void> hidePhone(String requestId) =>
      _send('DELETE', '/contact-requests/$requestId/phone');

  Future<Paged<ContactRequest>> requests({
    required bool incoming,
    String? cursor,
  }) => _page(
    '/contact-requests/${incoming ? 'incoming' : 'outgoing'}',
    ContactRequest.fromJson,
    cursor,
  );

  Future<ContactRequest> request(String id) async =>
      ContactRequest.fromJson(await _get('/contact-requests/$id'));

  Future<Connection> acceptRequest(
    String id, {
    required List<String> channelIds,
    required bool allowMessages,
    required String policyVersion,
    DateTime? until,
  }) async => Connection.fromJson(
    await _send('POST', '/contact-requests/$id/accept', {
      'shareChannelIds': channelIds,
      'allowMessaging': allowMessages,
      'policyVersion': policyVersion,
      'expiresAt': ?until?.toUtc().toIso8601String(),
    }),
  );

  Future<void> rejectRequest(String id) =>
      _send('POST', '/contact-requests/$id/reject', const {});

  Future<void> withdrawRequest(String id) =>
      _send('POST', '/contact-requests/$id/withdraw');

  Future<Paged<Connection>> contacts({String? cursor}) =>
      _page('/contacts', Connection.fromJson, cursor);

  /// The full number or address. The server keeps a record of each time.
  Future<String> reveal(String permissionId) async {
    final body = await _send('POST', '/contacts/$permissionId/reveal');
    return body['value'] as String;
  }

  Future<void> stopSharing(String permissionId) =>
      _send('DELETE', '/contact-permissions/$permissionId');

  Future<void> removeContact(String connectionId) =>
      _send('DELETE', '/connections/$connectionId');

  Future<Paged<Conversation>> conversations({String? cursor}) =>
      _page('/conversations', Conversation.fromJson, cursor);

  /// Newest first.
  Future<Paged<Message>> messages(String conversationId, {String? cursor}) =>
      _page(
        '/conversations/$conversationId/messages',
        Message.fromJson,
        cursor,
      );

  Future<void> sendMessage(String conversationId, String body) =>
      _send('POST', '/conversations/$conversationId/messages', {'body': body});

  Future<Paged<Notice>> notices({String? cursor}) =>
      _page('/notifications', Notice.fromJson, cursor);

  Future<void> markNoticesRead() => _send('POST', '/notifications/read');

  // ---------- Businesses ----------

  Future<List<MyBusiness>> businesses() =>
      _items('/businesses/mine', MyBusiness.fromJson);

  Future<OwnBusiness> business(String id) async =>
      OwnBusiness.fromJson(await _get('/businesses/$id'));

  Future<OwnBusiness> addBusiness(Json values) async =>
      OwnBusiness.fromJson(await _send('POST', '/businesses', values));

  Future<OwnBusiness> saveBusiness(String id, Json changes) async =>
      OwnBusiness.fromJson(await _send('PATCH', '/businesses/$id', changes));

  Future<void> saveBranch(String businessId, String? branchId, Json values) =>
      branchId == null
      ? _send('POST', '/businesses/$businessId/branches', values)
      : _send('PATCH', '/businesses/$businessId/branches/$branchId', values);

  Future<void> removeBranch(String businessId, String branchId) =>
      _send('DELETE', '/businesses/$businessId/branches/$branchId');

  Future<BusinessStats> businessStats(String id) async =>
      BusinessStats.fromJson(await _get('/businesses/$id/stats'));

  Future<void> claimBusiness(
    String id, {
    required String method,
    required String reference,
    required String note,
  }) => _send('POST', '/businesses/claim', {
    'organizationId': id,
    'method': method,
    if (reference.isNotEmpty) 'reference': reference,
    if (note.isNotEmpty) 'note': note,
  });

  Future<List<BusinessClaim>> claims() =>
      _items('/businesses/claims', BusinessClaim.fromJson);

  Future<void> withdrawClaim(String id) =>
      _send('POST', '/businesses/claims/$id/withdraw');

  Future<List<BusinessInvite>> businessInvites() =>
      _items('/businesses/invites', BusinessInvite.fromJson);

  Future<void> answerInvite(String id, {required bool accept}) =>
      _send('POST', '/businesses/invites/$id/${accept ? 'accept' : 'decline'}');

  Future<List<TeamMember>> team(String businessId) =>
      _items('/businesses/$businessId/members', TeamMember.fromJson);

  Future<void> inviteMember(
    String businessId,
    String phone,
    BusinessRole role,
  ) => _send('POST', '/businesses/$businessId/members', {
    'phone': phone,
    'role': role.code,
  });

  Future<void> removeMember(String businessId, String memberId) =>
      _send('DELETE', '/businesses/$businessId/members/$memberId');

  Future<Paged<ContactRequest>> enquiries(
    String businessId, {
    String? cursor,
  }) => _page(
    '/businesses/$businessId/enquiries',
    ContactRequest.fromJson,
    cursor,
  );

  Future<ContactRequest> enquiry(String businessId, String id) async =>
      ContactRequest.fromJson(
        await _get('/businesses/$businessId/enquiries/$id'),
      );

  Future<void> closeEnquiry(String businessId, String id) =>
      _send('POST', '/businesses/$businessId/enquiries/$id/close');

  /// The customer's number. The server keeps a record of each time.
  Future<String> revealCustomer(String businessId, String id) async {
    final body = await _send(
      'POST',
      '/businesses/$businessId/enquiries/$id/reveal-phone',
    );
    return body['value'] as String;
  }

  Future<List<Verification>> verifications() =>
      _items('/verification', Verification.fromJson);

  Future<void> askVerification(Json values) =>
      _send('POST', '/verification/submit', values);

  // ---------- Safety ----------

  Future<void> report(
    ReportSubject subject, {
    required String reason,
    required String details,
    required bool alsoBlock,
  }) => _send('POST', '/reports', {
    subject.kind: subject.id,
    'reason': reason,
    if (details.isNotEmpty) 'details': details,
    'alsoBlock': alsoBlock,
  });

  Future<List<BlockedPerson>> blocked() =>
      _items('/users/blocked', BlockedPerson.fromJson);

  Future<void> block(String profileId) =>
      _send('POST', '/users/$profileId/block');

  Future<void> unblock(String profileId) =>
      _send('DELETE', '/users/$profileId/block');

  Future<List<T>> _items<T>(
    String path,
    T Function(Json) parse, [
    Json query = const {},
  ]) async => listOf((await _get(path, query))['items'], parse);

  Future<Paged<T>> _page<T>(
    String path,
    T Function(Json) parse,
    String? cursor,
  ) async => Paged.fromJson(await _get(path, {'cursor': ?cursor}), parse);

  Future<Json> _send(
    String method,
    String path, [
    Json? body,
    Json query = const {},
    Json headers = const {},
  ]) => _guard(() async {
    final response = await _dio.request<Object?>(
      path,
      data: body,
      queryParameters: query,
      options: Options(method: method, headers: headers),
    );
    final data = response.data;
    return data is Json ? data : const {};
  });

  Future<Json> _get(String path, [Json query = const {}]) => _guard(() async {
    final response = await _dio.get<Json>(path, queryParameters: query);
    return response.data!;
  });

  Future<T> _guard<T>(Future<T> Function() call) async {
    try {
      return await call();
    } on DioException catch (e) {
      final problem = switch (e.response?.data) {
        final Json j => j,
        _ => const <String, dynamic>{},
      };
      final wait = int.tryParse(e.response?.headers.value('retry-after') ?? '');
      throw ApiException(
        switch (e.response?.statusCode) {
          401 => ApiFailure.signedOut,
          404 => ApiFailure.notFound,
          429 => ApiFailure.rateLimited,
          null when e.type != DioExceptionType.badCertificate =>
            ApiFailure.offline,
          _ => ApiFailure.server,
        },
        code: problem['code'] as String?,
        field: switch (problem['fields']) {
          [{'path': final String path}, ...] => path,
          _ => null,
        },
        retryAfter: wait == null ? null : Duration(seconds: wait),
      );
    }
  }
}
