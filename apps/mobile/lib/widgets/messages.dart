import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../app/theme.dart';
import '../core/api.dart';
import '../l10n/app_localizations.dart';
import 'people.dart';

/// A full-area message with an icon and, when it helps, one action.
class MessageView extends StatelessWidget {
  const MessageView({
    super.key,
    required this.icon,
    required this.title,
    required this.body,
    this.action,
    this.onAction,
    this.secondAction,
    this.onSecondAction,
  });

  final IconData icon;
  final String title;
  final String body;
  final String? action;
  final VoidCallback? onAction;
  final String? secondAction;
  final VoidCallback? onSecondAction;

  @override
  Widget build(BuildContext context) => Center(
    child: SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          ExcludeSemantics(
            child: Container(
              width: 80,
              height: 80,
              decoration: const BoxDecoration(
                color: AppColors.actionSoft,
                shape: BoxShape.circle,
              ),
              child: Icon(icon, size: 40, color: AppColors.actionStrong),
            ),
          ),
          const SizedBox(height: 16),
          Text(
            title,
            style: Theme.of(context).textTheme.titleLarge,
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 8),
          Text(
            body,
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodyLarge!
                .copyWith(color: AppColors.muted),
          ),
          if (action != null) ...[
            const SizedBox(height: 16),
            FilledButton(onPressed: onAction, child: Text(action!)),
          ],
          if (secondAction != null) ...[
            const SizedBox(height: 4),
            TextButton(onPressed: onSecondAction, child: Text(secondAction!)),
          ],
        ],
      ),
    ),
  );
}

class ErrorMessage extends StatelessWidget {
  const ErrorMessage(
    this.error, {
    super.key,
    required this.onRetry,
    this.offerEmergency = true,
  });

  /// Whether to point to the saved emergency contacts when there is no internet.
  final bool offerEmergency;

  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final l = L10n.of(context);
    final failure = switch (error) {
      ApiException(:final failure) => failure,
      _ => ApiFailure.server,
    };
    if (failure == ApiFailure.signedOut) {
      return MessageView(
        icon: Icons.lock_outline,
        title: l.signInNeededTitle,
        body: l.signInNeededBody,
        action: l.signIn,
        onAction: () => context.push('/sign-in'),
      );
    }
    return MessageView(
      icon: failure == ApiFailure.offline
          ? Icons.cloud_off
          : Icons.error_outline,
      title: failure == ApiFailure.offline ? l.offlineTitle : l.errorTitle,
      body: failure == ApiFailure.notFound
          ? l.notAvailable
          : problemText(context, error),
      action: failure == ApiFailure.notFound ? null : l.retry,
      onAction: onRetry,
      secondAction: offerEmergency && failure == ApiFailure.offline
          ? l.emergencyCardTitle
          : null,
      onSecondAction: () => context.go('/emergency'),
    );
  }
}

/// Loading, error with retry, and content, the same way on every screen.
class AsyncView<T> extends StatelessWidget {
  const AsyncView(
    this.value, {
    super.key,
    required this.onRetry,
    required this.builder,
    this.loading = const Center(child: CircularProgressIndicator()),
    this.offerEmergency = true,
  });

  final Widget loading;
  final bool offerEmergency;
  final AsyncValue<T> value;
  final VoidCallback onRetry;
  final Widget Function(T) builder;

  @override
  Widget build(BuildContext context) => switch (value) {
    AsyncValue(isLoading: true, hasValue: false) => loading,
    AsyncValue(:final error?) => ErrorMessage(
      error,
      onRetry: onRetry,
      offerEmergency: offerEmergency,
    ),
    AsyncValue(:final value) => builder(value as T),
  };
}
