import 'dart:ui';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'api.dart';
import 'config.dart';
import 'device_store.dart';
import 'emergency_bundle.dart';
import 'models.dart';
import 'session.dart';

/// Set in main() once the phone's storage is open.
final deviceStoreProvider = Provider<DeviceStore>(
  (ref) => throw UnimplementedError(),
);

final bundlePublicKeyProvider = Provider((ref) => AppConfig.bundlePublicKey);

final dioProvider = Provider(
  (ref) => Dio(
    BaseOptions(
      baseUrl: AppConfig.apiBaseUrl,
      connectTimeout: const Duration(seconds: 8),
      receiveTimeout: const Duration(seconds: 15),
    ),
  ),
);

/// The same connection, with the sign-in of this phone on each call.
final _signedDioProvider = Provider((ref) {
  final dio = ref.watch(dioProvider);
  return dio..interceptors.add(SessionInterceptor(ref, dio));
});

final languageProvider = NotifierProvider<LanguageNotifier, String>(
  LanguageNotifier.new,
);

class LanguageNotifier extends Notifier<String> {
  @override
  String build() =>
      ref.watch(deviceStoreProvider).languageCode ??
      (PlatformDispatcher.instance.locale.languageCode == 'hi' ? 'hi' : 'en');

  void change(String code) {
    state = code;
    ref.read(deviceStoreProvider).setLanguageCode(code);
  }
}

final apiProvider = Provider((ref) {
  final language = ref.watch(languageProvider);
  final dio = ref.watch(_signedDioProvider);
  dio.options.headers['Accept-Language'] = language;
  return Api(dio, languageCode: language);
});

final configProvider = FutureProvider((ref) => ref.watch(apiProvider).config());

/// The place the person chose. Before that, the only live district, if there is just one.
final placeProvider = NotifierProvider<PlaceNotifier, Place?>(
  PlaceNotifier.new,
);

class PlaceNotifier extends Notifier<Place?> {
  @override
  Place? build() {
    final saved = ref.watch(deviceStoreProvider).place;
    if (saved != null) return saved;
    final districts = ref.watch(placesProvider(null)).value;
    return districts?.length == 1 ? districts!.single : null;
  }

  void choose(Place place) {
    state = place;
    ref.read(deviceStoreProvider).setPlace(place);
  }
}

final placesProvider = FutureProvider.family<List<Place>, String?>(
  (ref, parentId) => ref.watch(apiProvider).places(parentId: parentId),
);

final categoriesProvider = FutureProvider.family<List<Category>, String>(
  (ref, kind) => ref.watch(apiProvider).categories(kind),
);

final entityProvider = FutureProvider.autoDispose.family<EntityDetail, String>((
  ref,
  id,
) {
  ref.watch(signedInProvider);
  return ref.watch(apiProvider).entity(id);
});

final responsibilityProvider = FutureProvider.autoDispose
    .family<Responsibility, String>(
      (ref, id) => ref.watch(apiProvider).responsibility(id),
    );

typedef EmergencyView = ({List<EmergencyItem> items, EmergencyBundle? offline});

/// Live contacts, or the saved official copy when the server cannot be reached.
final emergencyProvider = FutureProvider.autoDispose<EmergencyView>((
  ref,
) async {
  final api = ref.watch(apiProvider);
  final placeId = ref.watch(placeProvider)?.id;
  try {
    final items = await api.emergency(placeId: placeId);
    return (items: items, offline: null);
  } on ApiException {
    final saved = ref.read(deviceStoreProvider).emergencyBundle;
    final bundle = saved == null
        ? null
        : await EmergencyBundle.verify(
            saved.bundle,
            ref.read(bundlePublicKeyProvider),
          );
    if (bundle == null) rethrow;
    return (items: bundle.items, offline: bundle);
  }
});

/// Refreshes the offline copy when the app opens and when the place changes.
final emergencySyncProvider = FutureProvider<void>((ref) async {
  final api = ref.watch(apiProvider);
  final placeId = ref.watch(placeProvider)?.id;
  final store = ref.read(deviceStoreProvider);
  final saved = store.emergencyBundle;
  try {
    final answer = await api.emergencyBundle(
      placeId: placeId,
      etag: saved?.placeId == placeId ? saved?.etag : null,
    );
    final bundle = answer.bundle;
    if (bundle == null) return;
    final verified = await EmergencyBundle.verify(
      bundle,
      ref.read(bundlePublicKeyProvider),
    );
    if (verified != null) {
      await store.setEmergencyBundle(bundle, answer.etag, placeId);
    }
  } on ApiException {
    return; // The copy already on the phone stays in place.
  }
});
