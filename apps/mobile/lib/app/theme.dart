import 'package:flutter/services.dart';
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

  /// Refused input and other problems, as text. 6.2 to 1 on white.
  static const attentionStrong = Color(0xFF8A5300);
  static const outline = Color(0xFFD5DCE1);

  /// Second-level text. 6.6 to 1 on white.
  static const muted = Color(0xFF4A616C);

  /// Pale backgrounds. The matching strong shade is readable on each.
  static const trustSoft = Color(0xFFE4F3EF);
  static const actionSoft = Color(0xFFE8EFFD);
  static const attentionSoft = Color(0xFFFEF1D8);

  /// A raised area on a [primary] background.
  static const primaryRaised = Color(0xFF27434F);
}

abstract final class AppRadius {
  static const card = BorderRadius.all(Radius.circular(16));
  static const control = BorderRadius.all(Radius.circular(12));
  static const small = BorderRadius.all(Radius.circular(8));
}

ThemeData buildTheme() {
  final scheme = ColorScheme.fromSeed(
    seedColor: AppColors.actionStrong,
    primary: AppColors.actionStrong,
    onPrimary: Colors.white,
    secondary: AppColors.trustStrong,
    secondaryContainer: AppColors.actionSoft,
    onSecondaryContainer: AppColors.primary,
    surface: AppColors.surface,
    onSurface: AppColors.primary,
    error: AppColors.attentionStrong,
    onError: Colors.white,
    onSurfaceVariant: AppColors.muted,
    outline: AppColors.muted,
    outlineVariant: AppColors.outline,
  );
  TextStyle text(
    double size,
    double height, {
    FontWeight weight = FontWeight.w400,
    Color color = AppColors.primary,
  }) => TextStyle(
    fontFamily: 'Mukta',
    fontSize: size,
    height: height,
    // Mukta leaves more room above than below, so share the line height evenly.
    leadingDistribution: TextLeadingDistribution.even,
    letterSpacing: 0,
    fontWeight: weight,
    color: color,
  );
  const semiBold = FontWeight.w600, bold = FontWeight.w700;
  final base = ThemeData(colorScheme: scheme, fontFamily: 'Mukta');
  final label = text(16, 1.3, weight: semiBold);
  return base.copyWith(
    scaffoldBackgroundColor: AppColors.surface,
    materialTapTargetSize: MaterialTapTargetSize.padded,
    textTheme: base.textTheme.copyWith(
      headlineMedium: text(28, 1.25, weight: bold),
      headlineSmall: text(24, 1.25, weight: bold),
      titleLarge: text(20, 1.3, weight: bold),
      titleMedium: text(17, 1.35, weight: semiBold),
      titleSmall: text(15, 1.35, weight: semiBold),
      bodyLarge: text(16, 1.5),
      bodyMedium: text(15, 1.5),
      bodySmall: text(14, 1.4, color: AppColors.muted),
      labelLarge: label,
      labelMedium: text(13, 1.3, weight: semiBold),
      labelSmall: text(12, 1.3, weight: semiBold),
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: AppColors.primary,
      foregroundColor: Colors.white,
      elevation: 0,
      scrolledUnderElevation: 0,
      titleTextStyle: text(20, 1.3, weight: bold, color: Colors.white),
      systemOverlayStyle: SystemUiOverlayStyle.light,
    ),
    cardTheme: const CardThemeData(
      color: Colors.white,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        side: BorderSide(color: AppColors.outline),
        borderRadius: AppRadius.card,
      ),
    ),
    badgeTheme: const BadgeThemeData(
      backgroundColor: AppColors.attention,
      textColor: AppColors.primary,
    ),
    dialogTheme: const DialogThemeData(backgroundColor: Colors.white),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: AppColors.surface,
    ),
    popupMenuTheme: const PopupMenuThemeData(color: Colors.white),
    dividerTheme: const DividerThemeData(
      color: AppColors.outline,
      thickness: 1,
      space: 1,
    ),
    listTileTheme: ListTileThemeData(
      iconColor: AppColors.muted,
      titleTextStyle: text(16, 1.35, weight: semiBold),
      subtitleTextStyle: text(14, 1.4, color: AppColors.muted),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(48, 52),
        textStyle: label,
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.control),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(48, 52),
        textStyle: label,
        backgroundColor: Colors.white,
        side: const BorderSide(color: AppColors.outline),
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.control),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        minimumSize: const Size(48, 48),
        textStyle: label,
      ),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: Colors.white,
      selectedColor: AppColors.actionSoft,
      side: const BorderSide(color: AppColors.outline),
      shape: const RoundedRectangleBorder(borderRadius: AppRadius.small),
      labelStyle: text(15, 1.3, weight: semiBold),
      secondaryLabelStyle: text(15, 1.3, weight: semiBold),
      checkmarkColor: AppColors.actionStrong,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      hintStyle: text(16, 1.4, color: AppColors.muted),
      prefixIconColor: AppColors.muted,
      suffixIconColor: AppColors.muted,
      border: const OutlineInputBorder(
        borderRadius: AppRadius.control,
        borderSide: BorderSide(color: AppColors.muted),
      ),
      enabledBorder: const OutlineInputBorder(
        borderRadius: AppRadius.control,
        borderSide: BorderSide(color: AppColors.muted),
      ),
      focusedBorder: const OutlineInputBorder(
        borderRadius: AppRadius.control,
        borderSide: BorderSide(color: AppColors.action, width: 3),
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      indicatorColor: AppColors.actionSoft,
      iconTheme: WidgetStateProperty.resolveWith(
        (states) => IconThemeData(
          color: states.contains(WidgetState.selected)
              ? AppColors.actionStrong
              : AppColors.muted,
        ),
      ),
      labelTextStyle: WidgetStateProperty.resolveWith(
        (states) => text(
          13,
          1.3,
          weight: semiBold,
          color: states.contains(WidgetState.selected)
              ? AppColors.actionStrong
              : AppColors.muted,
        ),
      ),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: AppColors.primary,
      contentTextStyle: text(15, 1.4, color: Colors.white),
    ),
  );
}
