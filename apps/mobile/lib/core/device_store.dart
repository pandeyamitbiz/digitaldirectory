import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import 'models.dart';

/// Everything this app keeps on the phone. None of it is sent to the server.
class DeviceStore {
  DeviceStore(this._prefs);

  final SharedPreferences _prefs;

  static const _maxRecent = 8;

  String? get languageCode => _prefs.getString('language');
  Future<void> setLanguageCode(String code) =>
      _prefs.setString('language', code);

  Place? get place => switch (_prefs.getString('place')) {
    null => null,
    final text => Place.fromJson(jsonDecode(text) as Json),
  };
  Future<void> setPlace(Place place) =>
      _prefs.setString('place', jsonEncode(place));

  List<String> get recentSearches => _prefs.getStringList('recent') ?? const [];
  Future<void> addRecentSearch(String text) => _prefs.setStringList(
    'recent',
    [text, ...recentSearches.where((r) => r != text)].take(_maxRecent).toList(),
  );
  Future<void> clearRecentSearches() => _prefs.remove('recent');

  /// The last emergency copy, with the place it was made for.
  ({Json bundle, String? etag, String? placeId})? get emergencyBundle {
    final text = _prefs.getString('emergency');
    if (text == null) return null;
    final saved = jsonDecode(text) as Json;
    return (
      bundle: saved['bundle'] as Json,
      etag: saved['etag'] as String?,
      placeId: saved['placeId'] as String?,
    );
  }

  Future<void> setEmergencyBundle(Json bundle, String? etag, String? placeId) =>
      _prefs.setString(
        'emergency',
        jsonEncode({'bundle': bundle, 'etag': etag, 'placeId': placeId}),
      );
}
