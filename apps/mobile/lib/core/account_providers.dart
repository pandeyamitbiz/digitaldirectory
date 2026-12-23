import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'account_models.dart';
import 'api.dart';
import 'business_models.dart';
import 'providers.dart';
import 'session.dart';

/// The parts of the app that need an account stay out of sight until it can have any.
final hasAccountsProvider = Provider(
  (ref) => ref.watch(configProvider).value?.hasAccounts ?? false,
);

/// Loaded for the person who is signed in, and forgotten when they sign out.
FutureProvider<T> _mine<T>(Future<T> Function(Api) load) =>
    FutureProvider.autoDispose((ref) {
      if (!ref.watch(signedInProvider)) {
        throw const ApiException(ApiFailure.signedOut);
      }
      return load(ref.watch(apiProvider));
    });

final accountProvider = _mine((api) => api.account());
final profilesProvider = _mine((api) => api.profiles());
final contactMethodsProvider = _mine((api) => api.contactMethods());
final consentsProvider = _mine((api) => api.consents());
final blockedProvider = _mine((api) => api.blocked());
final privacyRequestsProvider = _mine((api) => api.privacyRequests());
final devicesProvider = _mine((api) => api.devices());

final businessesProvider = _mine((api) => api.businesses());
final claimsProvider = _mine((api) => api.claims());
final businessInvitesProvider = _mine((api) => api.businessInvites());
final verificationsProvider = _mine((api) => api.verifications());

final businessProvider = FutureProvider.autoDispose.family<OwnBusiness, String>(
  (ref, id) => ref.watch(apiProvider).business(id),
);
final teamProvider = FutureProvider.autoDispose
    .family<List<TeamMember>, String>(
      (ref, id) => ref.watch(apiProvider).team(id),
    );
final businessStatsProvider = FutureProvider.autoDispose
    .family<BusinessStats, String>(
      (ref, id) => ref.watch(apiProvider).businessStats(id),
    );

final requestProvider = FutureProvider.autoDispose
    .family<ContactRequest, String>(
      (ref, id) => ref.watch(apiProvider).request(id),
    );

/// How many notices nobody has looked at yet. Zero while signed out.
final unreadProvider = FutureProvider.autoDispose<int>((ref) async {
  if (!ref.watch(signedInProvider)) return 0;
  final page = await ref.watch(apiProvider).notices();
  return page.items.where((n) => !n.isRead).length;
});

final privacyNoticeProvider = FutureProvider.autoDispose(
  (ref) => ref.watch(apiProvider).privacyNotice(),
);

final previewProvider = FutureProvider.autoDispose.family(
  (ref, ({String type, bool asContact}) view) => ref
      .watch(apiProvider)
      .previewProfile(view.type, asContact: view.asContact),
);

/// The name the server uses for the kind of device this is.
String get platformName => kIsWeb
    ? 'web'
    : defaultTargetPlatform == TargetPlatform.iOS
    ? 'ios'
    : 'android';
