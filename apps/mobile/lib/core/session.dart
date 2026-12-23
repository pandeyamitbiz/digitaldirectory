import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'models.dart';

class Tokens {
  const Tokens({required this.access, required this.refresh});

  Tokens.fromJson(Json j)
    : access = j['accessToken'] as String,
      refresh = j['refreshToken'] as String;

  final String access;
  final String refresh;

  Json toJson() => {'accessToken': access, 'refreshToken': refresh};
}

/// Keeps the sign-in of this phone in the system's encrypted storage.
class TokenStore {
  TokenStore([this.saved]);

  static const _key = 'session';
  static const _storage = FlutterSecureStorage();

  /// What was stored when the app started.
  final Tokens? saved;

  static Future<TokenStore> open() async {
    try {
      final text = await _storage.read(key: _key);
      return TokenStore(
        text == null ? null : Tokens.fromJson(jsonDecode(text) as Json),
      );
    } on Exception {
      // A phone restored from a copy cannot read the old key. Signing in again fixes it.
      return TokenStore();
    }
  }

  Future<void> write(Tokens? tokens) async {
    try {
      await (tokens == null
          ? _storage.delete(key: _key)
          : _storage.write(key: _key, value: jsonEncode(tokens)));
    } on PlatformException {
      return; // The person stays signed in until the app closes.
    }
  }
}

/// Set in main() once the encrypted storage is open.
final tokenStoreProvider = Provider<TokenStore>(
  (ref) => throw UnimplementedError(),
);

/// Null while nobody is signed in.
final sessionProvider = NotifierProvider<SessionNotifier, Tokens?>(
  SessionNotifier.new,
);

/// Changes only when someone signs in or out, not when a token is renewed.
final signedInProvider = Provider(
  (ref) => ref.watch(sessionProvider.select((tokens) => tokens != null)),
);

class SessionNotifier extends Notifier<Tokens?> {
  Future<void>? _renewal;

  @override
  Tokens? build() => ref.watch(tokenStoreProvider).saved;

  Future<void> set(Tokens? tokens) {
    state = tokens;
    return ref.read(tokenStoreProvider).write(tokens);
  }

  /// Replaces [used], which the server no longer accepts. Calls that fail together
  /// share one renewal, because a second use of a refresh token ends the session.
  Future<void> renew(String used, Dio dio) async {
    final tokens = state;
    if (tokens == null || tokens.access != used) return;
    await (_renewal ??= _renew(tokens, dio).whenComplete(() {
      _renewal = null;
    }));
  }

  Future<void> _renew(Tokens old, Dio dio) async {
    Tokens? next;
    try {
      final response = await dio.post<Json>(
        '/auth/refresh',
        data: {'refreshToken': old.refresh},
        options: Options(extra: {SessionInterceptor.anonymous: true}),
      );
      next = Tokens.fromJson(response.data!);
    } on DioException catch (e) {
      // Without a connection nobody is signed out.
      if (e.response?.statusCode != 401) rethrow;
    }
    // The person may have signed out in the meantime.
    if (identical(state, old)) await set(next);
  }
}

/// Adds the sign-in to each call and renews it once when it has run out.
class SessionInterceptor extends Interceptor {
  SessionInterceptor(this._ref, this._dio);

  final Ref _ref;
  final Dio _dio;

  /// Marks a call that must not carry the sign-in.
  static const anonymous = 'anonymous';
  static const _again = 'again';

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    final tokens = _ref.read(sessionProvider);
    if (tokens != null && options.extra[anonymous] != true) {
      options.headers['Authorization'] = 'Bearer ${tokens.access}';
    } else {
      options.headers.remove('Authorization');
    }
    handler.next(options);
  }

  @override
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    final options = err.requestOptions;
    final sent = options.headers['Authorization'] as String?;
    if (err.response?.statusCode != 401 ||
        sent == null ||
        options.extra[_again] == true) {
      return handler.next(err);
    }
    try {
      await _ref
          .read(sessionProvider.notifier)
          .renew(sent.substring('Bearer '.length), _dio);
      // When the sign-in has ended, public answers still work without it.
      options.extra[_again] = true;
      handler.resolve(await _dio.fetch<Object?>(options));
    } on DioException catch (e) {
      handler.next(e);
    }
  }
}
