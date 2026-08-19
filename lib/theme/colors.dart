import 'package:flutter/material.dart';

class AppColors {
  // ========================================
  // ANA RENK PALETİ (Kullanıcı renkleri)
  // ========================================
  static const Color palette1 = Color(0xFFFBF5A0); // Açık sarı/krem
  static const Color palette2 = Color(0xFF9B9897); // Koyu gri
  static const Color palette3 = Color(0xFFBCB4B4); // Orta gri
  static const Color palette4 = Color(0xFFD4D4D4); // Açık gri
  static const Color palette5 = Color(0xFFFBF3F3); // Çok açık pembe/beyaz
  static const Color palette6 = Color(0xFFFACA0F); // Altın sarısı

  // ========================================
  // ANA RENKLER (Yeni palet ile)
  // ========================================
  static const Color primary = Color(0xFFFACA0F); // Altın sarısı
  static const Color primaryLight = Color(0xFFFBF5A0); // Açık sarı
  static const Color primaryDark = Color(0xFFD4A000); // Koyu altın

  static const Color background = Color(0xFFFBF3F3); // Çok açık pembe/beyaz
  static const Color surface = Color(0xFFFFFFFF); // Beyaz
  static const Color surfaceLight = Color(0xFFFBF3F3); // Açık pembe ton

  // ========================================
  // APPBAR & NAVIGATION
  // ========================================
  static const Color appBar = Color(0xFF9B9897); // Koyu gri
  static const Color appBarGradientStart = Color(0xFF9B9897); // Koyu gri
  static const Color appBarGradientEnd = Color(0xFFBCB4B4); // Orta gri

  // ========================================
  // BUTON RENKLERİ
  // ========================================
  static const Color button = Color(0xFFFACA0F); // Altın sarısı
  static const Color buttonHover = Color(0xFFFBF5A0); // Açık sarı
  static const Color buttonDisabled = Color(0xFFD4D4D4); // Açık gri

  // ========================================
  // MENÜ İKONLARI (Yeni palet ile)
  // ========================================
  static const Color mesaiSaatlerimIcon = Color(0xFFFACA0F); // Altın sarısı
  static const Color gunlukPlanIcon = Color(0xFFFBF5A0); // Açık sarı
  static const Color siparisDetayIcon = Color(0xFF9B9897); // Koyu gri
  static const Color raporlarIcon = Color(0xFFFACA0F); // Altın sarısı
  static const Color ayarlarIcon = Color(0xFFBCB4B4); // Orta gri
  static const Color cikisIcon = Color(0xFF9B9897); // Koyu gri

  // ========================================
  // GRADIENT RENKLERI
  // ========================================
  static const List<Color> goldGradient = [
    Color(0xFFFACA0F), // Altın
    Color(0xFFFBF5A0), // Açık sarı
  ];

  static const List<Color> greyGradient = [
    Color(0xFF9B9897), // Koyu gri
    Color(0xFFBCB4B4), // Orta gri
  ];

  static const List<Color> lightGradient = [
    Color(0xFFD4D4D4), // Açık gri
    Color(0xFFFBF3F3), // Çok açık pembe
  ];

  // ========================================
  // DURUM RENKLERİ (Palet ile uyumlu)
  // ========================================
  static const Color success = Color(0xFFFACA0F); // Altın sarısı (onay)
  static const Color successLight = Color(0xFFFBF5A0); // Açık sarı
  static const Color successDark = Color(0xFFD4A000); // Koyu altın

  static const Color warning = Color(0xFFFBF5A0); // Açık sarı (uyarı)
  static const Color warningLight = Color(0xFFFBF3F3); // Çok açık
  static const Color warningDark = Color(0xFFFACA0F); // Altın

  static const Color error = Color(0xFF9B9897); // Koyu gri (hata)
  static const Color errorLight = Color(0xFFBCB4B4); // Orta gri
  static const Color errorDark = Color(0xFF6B6867); // Çok koyu gri

  static const Color info = Color(0xFFBCB4B4); // Orta gri (bilgi)
  static const Color infoLight = Color(0xFFD4D4D4); // Açık gri
  static const Color infoDark = Color(0xFF9B9897); // Koyu gri

  // ========================================
  // ONAY DURUMLARI
  // ========================================
  static const Color onaylandi = Color(0xFFFACA0F); // Altın sarısı ✓
  static const Color kayit = Color(0xFFFBF5A0); // Açık sarı ⏳
  static const Color reddedildi = Color(0xFF9B9897); // Koyu gri ✗
  static const Color beklemede = Color(0xFFD4D4D4); // Açık gri ⏸

  // ========================================
  // METİN RENKLERİ
  // ========================================
  static const Color textPrimary = Color(0xFF3D3D3D); // Çok koyu gri
  static const Color textSecondary = Color(0xFF9B9897); // Koyu gri
  static const Color textHint = Color(0xFFBCB4B4); // Orta gri
  static const Color textDisabled = Color(0xFFD4D4D4); // Açık gri
  static const Color textWhite = Color(0xFFFFFFFF); // Beyaz
  static const Color textOnGold = Color(0xFF3D3D3D); // Altın üzerinde koyu yazı

  // ========================================
  // DIALOG RENKLERİ
  // ========================================
  static const Color dialogBackground = Color(0xFFFBF3F3); // Açık pembe
  static const Color dialogTitle = Color(0xFF9B9897); // Koyu gri
  static const Color dialogContent = Color(0xFF3D3D3D); // Koyu yazı
  static const Color dialogButtonText = Color(0xFFFACA0F); // Altın sarısı
  static const Color dialogCancelButtonText = Color(0xFFBCB4B4); // Orta gri

  // ========================================
  // CARD & SHADOW
  // ========================================
  static const Color cardBackground = Color(0xFFFFFFFF); // Beyaz
  static const Color cardShadow = Color(0x1A9B9897); // Koyu gri shadow
  static const Color cardBorder = Color(0xFFD4D4D4); // Açık gri border

  // ========================================
  // DIVIDER & BORDER
  // ========================================
  static const Color divider = Color(0xFFD4D4D4); // Açık gri
  static const Color border = Color(0xFFBCB4B4); // Orta gri
  static const Color borderLight = Color(0xFFD4D4D4); // Açık gri
  static const Color borderDark = Color(0xFF9B9897); // Koyu gri

  // ========================================
  // OVERLAY & SCRIM
  // ========================================
  static const Color overlay = Color(0x669B9897); // Koyu gri overlay
  static const Color scrim = Color(0x999B9897); // Koyu gri scrim

  // ========================================
  // GRADIENT HELPERS
  // ========================================

  static LinearGradient get primaryGradient => const LinearGradient(
    colors: goldGradient,
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  static LinearGradient get secondaryGradient => const LinearGradient(
    colors: greyGradient, // ✅ Koyu gri → Orta gri
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  static LinearGradient get successGradient => const LinearGradient(
    colors: goldGradient,
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  static LinearGradient get warningGradient => const LinearGradient(
    colors: [Color(0xFFFBF5A0), Color(0xFFFACA0F)],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  static LinearGradient get errorGradient => const LinearGradient(
    colors: greyGradient,
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  static LinearGradient get infoGradient => const LinearGradient(
    colors: lightGradient,
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  static LinearGradient get appBarGradient => const LinearGradient(
    colors: greyGradient,
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  // ========================================
  // SHIMMER EFFECT
  // ========================================
  static const Color shimmerBase = Color(0xFFD4D4D4); // Açık gri
  static const Color shimmerHighlight = Color(0xFFFBF3F3); // Çok açık

  // ========================================
  // CHART COLORS (Palet renkleri)
  // ========================================
  static const List<Color> chartColors = [
    Color(0xFFFACA0F), // Altın sarısı
    Color(0xFFFBF5A0), // Açık sarı
    Color(0xFF9B9897), // Koyu gri
    Color(0xFFBCB4B4), // Orta gri
    Color(0xFFD4D4D4), // Açık gri
    Color(0xFFFBF3F3), // Çok açık
    Color(0xFFD4A000), // Koyu altın
    Color(0xFF6B6867), // Çok koyu gri
  ];

  // ========================================
  // SOSYAL MEDYA RENKLERİ
  // ========================================
  static const Color whatsapp = Color(0xFFFACA0F); // Altın yerine WhatsApp'ta
  static const Color facebook = Color(0xFF9B9897); // Koyu gri
  static const Color instagram = Color(0xFFFBF5A0); // Açık sarı
  static const Color twitter = Color(0xFFBCB4B4); // Orta gri

  // ========================================
  // ÖZEL DURUMLAR
  // ========================================

  // Seçili durum rengi
  static const Color selected = Color(0xFFFACA0F); // Altın sarısı
  static const Color selectedLight = Color(0xFFFBF5A0); // Açık sarı

  // Hover durumu
  static const Color hover = Color(0xFFFBF5A0); // Açık sarı

  // Pressed durumu
  static const Color pressed = Color(0xFFD4A000); // Koyu altın

  // Disabled durumu
  static const Color disabled = Color(0xFFD4D4D4); // Açık gri

  // ========================================
  // GRAFIK ÖZEL RENKLERİ
  // ========================================

  // Çubuk grafik için gradient renkler
  static const List<Color> barChartGradient = [
    Color(0xFFFACA0F), // Altın
    Color(0xFFFBF5A0), // Açık sarı
  ];

  // Leaderboard için renkler
  static const Color leaderboardFirst = Color(0xFFFACA0F); // 1. sıra - Altın
  static const Color leaderboardSecond = Color(
    0xFFBCB4B4,
  ); // 2. sıra - Gümüş (gri)
  static const Color leaderboardThird = Color(
    0xFF9B9897,
  ); // 3. sıra - Bronz (koyu gri)
  static const Color leaderboardOther = Color(0xFFD4D4D4);
}
