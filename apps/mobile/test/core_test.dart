import 'dart:convert';
import 'dart:io';

import 'package:digitaldirectory/core/config.dart';
import 'package:digitaldirectory/core/emergency_bundle.dart';
import 'package:digitaldirectory/core/models.dart';
import 'package:digitaldirectory/core/suggestions.dart';
import 'package:digitaldirectory/core/version.dart';
import 'package:digitaldirectory/widgets/category_icons.dart';
import 'package:digitaldirectory/widgets/listing.dart';
import 'package:flutter_test/flutter_test.dart';

import 'support.dart';

void main() {
  group('emergency copy', () {
    Json copy() => jsonDecode(jsonEncode(recordedBundle)) as Json;

    test('accepts a copy signed by the API', () async {
      final bundle = await EmergencyBundle.verify(
        copy(),
        AppConfig.bundlePublicKey,
      );
      expect(bundle!.items, hasLength(3));
      expect(bundle.items.every((i) => i.isOfficial), isTrue);
    });

    test(
      'refuses a changed number, a moved date and a missing signature',
      () async {
        final number = copy();
        ((number['items'] as List).first as Json)['channels'][0]['value'] =
            '9999999999';
        final date = copy()..['staleAfter'] = '2099-01-01T00:00:00.000Z';
        final unsigned = copy()..remove('signature');
        for (final bad in [number, date, unsigned]) {
          expect(
            await EmergencyBundle.verify(bad, AppConfig.bundlePublicKey),
            isNull,
          );
        }
      },
    );
  });

  test('matches typed text with the start of a word in either language', () {
    final categories = [
      for (final c in recorded['/categories?BUSINESS']['items'] as List)
        Category.fromJson(c as Json),
    ];
    List<String> match(String typed) => [
      for (final c in matchCategories(categories, typed)) c.slug,
    ];
    expect(match(' plumb'), ['plumber']);
    expect(match('tuition'), ['education']);
    expect(match('प्लम्ब'), ['plumber']);
    expect(match('lumber'), isEmpty);
    expect(match('  '), isEmpty);
  });

  test('compares versions as numbers', () {
    expect(isOlder('1.9.0', '1.10.0'), isTrue);
    expect(isOlder('1.0.0', '1.0'), isFalse);
    expect(isOlder('2.0.0', '1.9.9'), isFalse);
  });

  test('opens only safe addresses', () {
    Uri? uri(String kind, String value) =>
        channelUri(Channel.fromJson({'kind': kind, 'value': value}));
    expect(uri('PHONE', '00000 00301').toString(), 'tel:0000000301');
    expect(uri('PHONE', 'n/a'), isNull);
    expect(
      uri('WEBSITE', 'https://example.gov.in').toString(),
      'https://example.gov.in',
    );
    expect(uri('WEBSITE', 'javascript:alert(1)'), isNull);
  });

  test('has an icon for every category', () {
    final kinds = jsonDecode(
      File('../../data/taxonomy/categories.json').readAsStringSync(),
    ) as Json;
    final missing = [
      for (final categories in kinds.values)
        for (final c in categories as List)
          if (categoryIcon(c['icon'] as String?) == categoryIcon(null))
            '${c['slug']}: ${c['icon']}',
    ];
    expect(missing, isEmpty);
  });

  test('has every text in English and Hindi', () {
    Set<String> keys(String code) =>
        (jsonDecode(File('lib/l10n/app_$code.arb').readAsStringSync()) as Json)
            .keys
            .where((k) => !k.startsWith('@'))
            .toSet();
    expect(keys('hi'), keys('en'));
  });
}
