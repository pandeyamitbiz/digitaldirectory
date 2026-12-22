import 'package:material_ui/material_ui.dart';

/// Colours from PRD section 10. The "strong" shades carry text, because the
/// plain Trust and Action shades are too light on white for WCAG AA.
abstract final class AppColors {
  static const primary = Color(0xFF142D38);
  static const trust = Color(0xFF16866F);
  static const trustStrong = Color(0xFF127560);
  static const action = Color(0xFF3478F6);
  static const actionStrong = Color(0xFF1F5FD6);
  static const surface = Color(0xFFF5F7FA);

  /// A background for [primary] text only.
  static const attention = Color(0xFFF59E0B);
  static const outline = Color(0xFFD5DCE1);
}

ThemeData buildTheme() {
  final scheme = ColorScheme.fromSeed(
    seedColor: AppColors.actionStrong,
    primary: AppColors.actionStrong,
    onPrimary: Colors.white,
    secondary: AppColors.trustStrong,
    surface: AppColors.surface,
    onSurface: AppColors.primary,
    outlineVariant: AppColors.outline,
  );
  final base = ThemeData(colorScheme: scheme);
  return base.copyWith(
    scaffoldBackgroundColor: AppColors.surface,
    materialTapTargetSize: MaterialTapTargetSize.padded,
    textTheme: base.textTheme.apply(
      bodyColor: AppColors.primary,
      displayColor: AppColors.primary,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: AppColors.primary,
      foregroundColor: Colors.white,
    ),
    cardTheme: const CardThemeData(
      color: Colors.white,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        side: BorderSide(color: AppColors.outline),
        borderRadius: BorderRadius.all(Radius.circular(12)),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
    ),
    inputDecorationTheme: const InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.all(Radius.circular(12)),
      ),
    ),
  );
}
