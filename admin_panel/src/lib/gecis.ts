/** Kaydedilmemiş değişiklik varken başka bir kayda geçiş kararı: 'gec' veya 'sor' (onay penceresi). */
export function gecisKarari(kirli: boolean, mevcutId: string | null, hedefId: string | null): 'gec' | 'sor' {
  if (!kirli) return 'gec';
  return mevcutId === hedefId ? 'gec' : 'sor';
}

/** Sayfadan ayrılma (rota değişimi) kararı: yalnızca yol gerçekten değişiyorsa ve kirliyse engellenir. */
export function ayrilmaKarari(kirli: boolean, simdikiYol: string, hedefYol: string): 'gec' | 'sor' {
  return kirli && simdikiYol !== hedefYol ? 'sor' : 'gec';
}

/** "Çıkış yap" kararı: kaydedilmemiş değişiklik varsa oturumu kapatmadan ÖNCE sorulur. */
export function cikisKarari(kirli: boolean): 'cik' | 'sor' {
  return kirli ? 'sor' : 'cik';
}
