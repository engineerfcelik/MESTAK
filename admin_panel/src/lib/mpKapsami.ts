import { karsilastirmaAnahtari } from './normalize';
import { MP_LISTESI, OFIS, OM_LISTESI, type Mp, type Om } from './sabitler';

/** "YENİCE MP", "Yenice", "OVACIK MP" → ortak anahtar ("YENICE", "OVACIK"). */
function mpAnahtari(deger: unknown): string {
  return karsilastirmaAnahtari(deger)
    .replace(/(^| )MP$/, '')
    .trim();
}

const MP_ANAHTARLARI = new Map<string, Mp>(MP_LISTESI.map((mp) => [mpAnahtari(mp), mp]));
const OM_ANAHTARLARI = new Map<string, Om>(
  OM_LISTESI.map((om) => [karsilastirmaAnahtari(om), om]),
);

/** Yazım farklarını (büyük/küçük harf, Türkçe karakter, " MP" eki, satır sonu) tek biçime çevirir; bilinmiyorsa null. */
export function mpNormalize(deger: unknown): Mp | null {
  const anahtar = mpAnahtari(deger);
  return anahtar ? (MP_ANAHTARLARI.get(anahtar) ?? null) : null;
}

export function omNormalize(deger: unknown): Om | null {
  const anahtar = karsilastirmaAnahtari(deger);
  return anahtar ? (OM_ANAHTARLARI.get(anahtar) ?? null) : null;
}

/**
 * Bir yöneticinin görebileceği MP'ler (mobil uygulamadaki kuralla aynı):
 * OFİS hepsi, MERKEZ → MERKEZ + OVACIK, diğerleri yalnız kendi MP'si.
 * MP'si boş veya bilinmeyen yönetici hiçbir şey göremez.
 */
export function kapsamMpler(yoneticiMp: unknown): Mp[] {
  const mp = mpNormalize(yoneticiMp);
  if (mp === null) return [];
  if (mp === OFIS) return [...MP_LISTESI];
  if (mp === 'MERKEZ') return ['MERKEZ', 'OVACIK'];
  return [mp];
}

/**
 * Kişi kaydı yöneticinin kapsamında mı?
 * OFİS, MP'si bilinmeyen veya boş kayıtları da görür (düzeltebilsin diye); diğerleri görmez.
 */
export function mpGorulebilir(yoneticiMp: unknown, kisiMp: unknown): boolean {
  const yonetici = mpNormalize(yoneticiMp);
  if (yonetici === null) return false;
  if (yonetici === OFIS) return true;
  const kisi = mpNormalize(kisiMp);
  return kisi !== null && kapsamMpler(yonetici).includes(kisi);
}

/** Başlık bandındaki "Kapsam: …" etiketi. */
export function kapsamEtiketi(yoneticiMp: unknown): string {
  const mp = mpNormalize(yoneticiMp);
  if (mp === null) return 'Kapsam: yok';
  if (mp === OFIS) return "Kapsam: tüm MP'ler";
  return `Kapsam: ${kapsamMpler(mp).join(', ')}`;
}

/**
 * Firestore where('mp','in',…) sorgusunda kullanılacak ham değerler. OFİS için null (filtre yok).
 * Kayıtlarda " MP" ekli/eksiz yazımlar bulunabildiği için her MP'nin iki yazımı da eklenir
 * ("OVACIK" ve "OVACIK MP"). Boş liste: yönetici hiçbir şey göremez, sorgu atılmamalı.
 */
export function mpSorguDegerleri(yoneticiMp: unknown): string[] | null {
  const mp = mpNormalize(yoneticiMp);
  if (mp === OFIS) return null;
  const degerler = new Set<string>();
  for (const m of kapsamMpler(mp)) {
    degerler.add(m);
    degerler.add(m.endsWith(' MP') ? m.slice(0, -3) : `${m} MP`);
  }
  return [...degerler];
}
