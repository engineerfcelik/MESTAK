/** Metni baştan ve sondan temizler (satır sonu dahil), iç boşlukları teke indirir. Metin değilse ''. */
export function temizle(deger: unknown): string {
  return typeof deger === 'string' ? deger.replace(/\s+/g, ' ').trim() : '';
}

/**
 * Karşılaştırma anahtarı: temizle → Türkçe büyük harf (i→İ, ı→I) → aksanları at.
 * "ADMİN", "ADMIN", "Admin\n" ve "admin" aynı anahtarı verir; "OFİS" ile "ofis" de.
 * Yalnızca karşılaştırma içindir, kaydedilecek değer olarak kullanılmaz.
 */
export function karsilastirmaAnahtari(deger: unknown): string {
  return temizle(deger)
    .toLocaleUpperCase('tr-TR')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}
