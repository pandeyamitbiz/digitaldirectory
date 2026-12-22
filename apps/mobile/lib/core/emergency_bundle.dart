import 'dart:convert';

import 'package:cryptography/cryptography.dart';

import 'models.dart';

/// The saved copy of the official emergency contacts.
class EmergencyBundle {
  EmergencyBundle._(Json j)
    : generatedAt = DateTime.parse(j['generatedAt'] as String),
      staleAfter = DateTime.parse(j['staleAfter'] as String),
      items = EmergencyItem.listFrom(j);

  final DateTime generatedAt;
  final DateTime staleAfter;
  final List<EmergencyItem> items;

  /// Returns null unless the server's signature matches every byte of content,
  /// so an altered number can never be shown.
  static Future<EmergencyBundle?> verify(
    Json json,
    String publicKeyBase64,
  ) async {
    try {
      final unsigned = Json.of(json);
      final signature = base64Decode(unsigned.remove('signature') as String);
      final valid = await Ed25519().verify(
        utf8.encode(canonicalJson(unsigned)),
        signature: Signature(
          signature,
          publicKey: SimplePublicKey(
            base64Decode(publicKeyBase64),
            type: KeyPairType.ed25519,
          ),
        ),
      );
      return valid ? EmergencyBundle._(json) : null;
    } on Object {
      return null;
    }
  }
}

/// JSON with sorted keys and no spaces. Must match canonicalJson in the API.
String canonicalJson(Object? value) => switch (value) {
  final Map<String, dynamic> map =>
    '{${(map.keys.toList()..sort()).map((k) => '${jsonEncode(k)}:${canonicalJson(map[k])}').join(',')}}',
  final List<dynamic> list => '[${list.map(canonicalJson).join(',')}]',
  _ => jsonEncode(value),
};
