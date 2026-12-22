import 'package:dio/dio.dart';

import 'models.dart';

enum ApiFailure { offline, notFound, rateLimited, server }

class ApiException implements Exception {
  const ApiException(this.failure);

  final ApiFailure failure;

  @override
  String toString() => 'ApiException(${failure.name})';
}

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

  Future<Json> _get(String path, [Json query = const {}]) => _guard(() async {
    final response = await _dio.get<Json>(path, queryParameters: query);
    return response.data!;
  });

  Future<T> _guard<T>(Future<T> Function() call) async {
    try {
      return await call();
    } on DioException catch (e) {
      throw ApiException(switch (e.response?.statusCode) {
        404 => ApiFailure.notFound,
        429 => ApiFailure.rateLimited,
        null when e.type != DioExceptionType.badCertificate =>
          ApiFailure.offline,
        _ => ApiFailure.server,
      });
    }
  }
}
