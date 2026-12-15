import { BELGE_YOK, listelerAyniMi, type Madde } from './nedenler';

// Neden listesi ekranının taslak durumu: kullanıcı değişiklikleri taslakta biriktirir, "Kaydet" ile tek
// transaction'da yazılır. Sunucudaki değişiklikler ve çakışma burada saf bir indirgeyiciyle yönetilir.

export type Surumlu = { maddeler: Madde[]; surum: string };

export type TaslakDurumu = {
  /** Kullanıcının açtığı (veya son kaydettiği) sunucu hali; çakışma denetimi bu sürüme göre yapılır. */
  temel: Surumlu | null;
  taslak: Madde[];
  /** Dinleyicinin son bildirdiği sunucu hali (belge yoksa surum = BELGE_YOK). */
  canli: Surumlu | null;
  /** Az önce kaydettiğimiz liste: sunucudan aynısı gelince temel olarak benimsenir. */
  bekleyen: Madde[] | null;
  /** Kayıt sırasında transaction çakışma bildirdi. */
  kayitCakisti: boolean;
};

export type TaslakIslemi =
  | { tur: 'canli'; canli: Surumlu }
  | { tur: 'duzenle'; maddeler: Madde[] }
  | { tur: 'at' }
  | { tur: 'guncelHaliYukle' }
  | { tur: 'kaydedildi'; maddeler: Madde[] }
  | { tur: 'kayitCakisti' };

export const ILK_DURUM: TaslakDurumu = { temel: null, taslak: [], canli: null, bekleyen: null, kayitCakisti: false };

export function taslakIndirgeyici(d: TaslakDurumu, i: TaslakIslemi): TaslakDurumu {
  switch (i.tur) {
    case 'canli': {
      const durum = { ...d, canli: i.canli };
      const { temel } = d;
      if (!temel) return { ...durum, temel: i.canli, taslak: i.canli.maddeler };
      if (i.canli.surum === temel.surum) return durum;
      if (d.bekleyen) {
        // Kendi kaydımız mı geldi, yoksa başkası mı yazdı?
        return listelerAyniMi(i.canli.maddeler, d.bekleyen)
          ? { ...durum, temel: i.canli, bekleyen: null }
          : { ...durum, bekleyen: null };
      }
      // Taslakta değişiklik yoksa sunucudaki yeni hali sessizce benimse.
      if (listelerAyniMi(d.taslak, temel.maddeler)) return { ...durum, temel: i.canli, taslak: i.canli.maddeler };
      return durum;
    }
    case 'duzenle':
      return { ...d, taslak: i.maddeler };
    case 'at':
      return d.temel ? { ...d, taslak: d.temel.maddeler, kayitCakisti: false } : d;
    case 'guncelHaliYukle':
      return d.canli
        ? { ...d, temel: d.canli, taslak: d.canli.maddeler, bekleyen: null, kayitCakisti: false }
        : d;
    case 'kaydedildi':
      return d.temel
        ? { ...d, temel: { ...d.temel, maddeler: i.maddeler }, taslak: i.maddeler, bekleyen: i.maddeler, kayitCakisti: false }
        : d;
    case 'kayitCakisti':
      return { ...d, kayitCakisti: true };
  }
}

export const kirliMi = (d: TaslakDurumu): boolean => d.temel !== null && !listelerAyniMi(d.taslak, d.temel.maddeler);

/** Sunucudaki liste, kullanıcı açtıktan sonra başkası tarafından değiştirildi mi? */
export function sunucuDegistiMi(d: TaslakDurumu): boolean {
  if (d.kayitCakisti) return true;
  return d.temel !== null && d.canli !== null && d.bekleyen === null && d.canli.surum !== d.temel.surum;
}

export { BELGE_YOK };
