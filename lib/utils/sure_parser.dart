/// Firestore'daki "calismaSuresi" alanını (ör. "8", "1,5", "1:30") saat
/// cinsinden double değere çevirir. "saat:dakika" formatı ve virgüllü
/// ondalık girişler için destek sağlar.
double sureStringToDouble(String? raw) {
  final trimmed = raw?.trim() ?? '';
  if (trimmed.isEmpty) return 0.0;

  if (trimmed.contains(':')) {
    final parts = trimmed.split(':');
    final saat = int.tryParse(parts[0].trim()) ?? 0;
    final dakika = parts.length > 1 ? (int.tryParse(parts[1].trim()) ?? 0) : 0;
    return saat + dakika / 60.0;
  }

  return double.tryParse(trimmed.replaceAll(',', '.')) ?? 0.0;
}
