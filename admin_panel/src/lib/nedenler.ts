import { z } from 'zod';
import { karsilastirmaAnahtari, temizle } from './normalize';

// Mesai neden listesi (config/mesai_nedenleri) için saf mantık. Firebase'e bağımlılık yoktur.

export const METIN_EN_FAZLA = 150;

/** Listedeki en çok madde sayısı. Firestore kuralı (rules/firestore.rules.onerisi) aynı sınırı uygular; ikisi birlikte değişmeli. */
export const MADDE_EN_FAZLA = 60;

export const maddeEklenebilirMi = (maddeler: readonly unknown[]): boolean => maddeler.length < MADDE_EN_FAZLA;

/** Belge henüz yokken kullanılan sürüm değeri (çakışma denetiminde "yok" anlamına gelir). */
export const BELGE_YOK = '__belge_yok__';

export type Madde = {
  /** Sabit, benzersiz kimlik. Metinden türetilmez (ad değişebilir). */
  id: string;
  metin: string;
  aktif: boolean;
  /** 1..n ardışık. */
  sira: number;
};

// --- Metin doğrulama ---------------------------------------------------------------------------

/** İç boşlukları teke indirip kırpar; parantez ve noktalama aynen kalır. */
export const metniNormalize = (metin: string): string => temizle(metin);

const metinSemasi = z
  .string()
  .transform(metniNormalize)
  .pipe(
    z
      .string()
      .min(1, 'Madde metni boş olamaz.')
      .max(METIN_EN_FAZLA, `Madde metni en fazla ${METIN_EN_FAZLA} karakter olabilir.`),
  );

export type MetinSonucu = { tamam: true; metin: string } | { tamam: false; hata: string };

/**
 * Madde metnini doğrular. Aynı metin (Türkçe harf ve büyük/küçük harf duyarsız) iki kez olamaz;
 * düzenlenen maddenin kendisi `haricId` ile karşılaştırmadan çıkarılır.
 */
export function metinDogrula(girdi: string, maddeler: Madde[], haricId?: string): MetinSonucu {
  const sonuc = metinSemasi.safeParse(girdi);
  if (!sonuc.success) return { tamam: false, hata: sonuc.error.issues[0]?.message ?? 'Geçersiz metin.' };
  const anahtar = karsilastirmaAnahtari(sonuc.data);
  const ayni = maddeler.some((m) => m.id !== haricId && karsilastirmaAnahtari(m.metin) === anahtar);
  if (ayni) return { tamam: false, hata: 'Bu madde listede zaten var.' };
  return { tamam: true, metin: sonuc.data };
}

// --- Kimlik ---------------------------------------------------------------------------------------

const ALFABE = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** 8 karakterlik rastgele kısa kimlik; mevcut kimliklerle çakışmaz. `rastgele` testler için değiştirilebilir. */
export function yeniId(
  mevcutlar: Iterable<string>,
  rastgele: (n: number) => number[] = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n))),
): string {
  const var_ = new Set(mevcutlar);
  for (;;) {
    const id = rastgele(8)
      .map((b) => ALFABE[b % ALFABE.length])
      .join('');
    if (!var_.has(id)) return id;
  }
}

// --- Liste işlemleri (hepsi yeni dizi döndürür; sira her seferinde 1..n yeniden hesaplanır) ---------

/** Dizideki sıraya göre sira alanını 1..n yapar. */
export function siralariYenile(maddeler: Madde[]): Madde[] {
  return maddeler.map((m, i) => ({ ...m, sira: i + 1 }));
}

export function siraliListe(maddeler: Madde[]): Madde[] {
  return [...maddeler].sort((a, b) => a.sira - b.sira);
}

export function maddeEkle(maddeler: Madde[], metin: string, id: string): Madde[] {
  return siralariYenile([...maddeler, { id, metin, aktif: true, sira: maddeler.length + 1 }]);
}

export function metniDegistir(maddeler: Madde[], id: string, metin: string): Madde[] {
  return maddeler.map((m) => (m.id === id ? { ...m, metin } : m));
}

export function aktifDegistir(maddeler: Madde[], id: string, aktif: boolean): Madde[] {
  return maddeler.map((m) => (m.id === id ? { ...m, aktif } : m));
}

export function maddeSil(maddeler: Madde[], id: string): Madde[] {
  return siralariYenile(maddeler.filter((m) => m.id !== id));
}

/** `kimlik` maddesini `hedefKimlik` maddesinin yerine taşır (sürükle-bırak). */
export function maddeTasi(maddeler: Madde[], kimlik: string, hedefKimlik: string): Madde[] {
  const bas = maddeler.findIndex((m) => m.id === kimlik);
  const son = maddeler.findIndex((m) => m.id === hedefKimlik);
  if (bas < 0 || son < 0 || bas === son) return maddeler;
  const kopya = [...maddeler];
  const [madde] = kopya.splice(bas, 1);
  kopya.splice(son, 0, madde);
  return siralariYenile(kopya);
}

/** Yukarı/aşağı düğmeleri: bir basamak taşır; baştaki yukarı, sondaki aşağı gidemez. */
export function birBasamakTasi(maddeler: Madde[], id: string, yon: 'yukari' | 'asagi'): Madde[] {
  const i = maddeler.findIndex((m) => m.id === id);
  const j = yon === 'yukari' ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= maddeler.length) return maddeler;
  return maddeTasi(maddeler, id, maddeler[j].id);
}

/** İki liste aynı mı (kimlik, metin, aktif, sıra)? Kaydedilmemiş değişiklik denetimi için. */
export function listelerAyniMi(a: Madde[], b: Madde[]): boolean {
  return (
    a.length === b.length &&
    a.every((m, i) => m.id === b[i].id && m.metin === b[i].metin && m.aktif === b[i].aktif && m.sira === b[i].sira)
  );
}

// --- Belgeden okuma ---------------------------------------------------------------------------------

const maddeSemasi = z.object({
  id: z.string().min(1),
  metin: z.string(),
  aktif: z.boolean().optional(),
  sira: z.number().optional(),
});

/**
 * config/mesai_nedenleri belgesindeki `maddeler` dizisini güvenle okur: geçersiz öğeler atlanır,
 * aktif alanı yoksa aktif sayılır, sıraya göre dizilir ve sira 1..n yeniden numaralanır.
 */
export function maddeleriOku(ham: unknown): Madde[] {
  if (!Array.isArray(ham)) return [];
  const goruldu = new Set<string>();
  const okunan: { madde: Omit<Madde, 'sira'>; sira: number; indeks: number }[] = [];
  ham.forEach((oge, indeks) => {
    const s = maddeSemasi.safeParse(oge);
    if (!s.success || goruldu.has(s.data.id)) return;
    goruldu.add(s.data.id);
    okunan.push({
      madde: { id: s.data.id, metin: temizle(s.data.metin), aktif: s.data.aktif !== false },
      sira: s.data.sira ?? Number.MAX_SAFE_INTEGER,
      indeks,
    });
  });
  okunan.sort((a, b) => a.sira - b.sira || a.indeks - b.indeks);
  return siralariYenile(okunan.map((o) => ({ ...o.madde, sira: 0 })));
}

/** Seed JSON'undaki düz metin listesinden (28 madde) kimlikli maddeler üretir. */
export function metinlerdenMaddeler(metinler: string[], rastgele?: Parameters<typeof yeniId>[1]): Madde[] {
  const maddeler: Madde[] = [];
  for (const metin of metinler) {
    maddeler.push({ id: yeniId(maddeler.map((m) => m.id), rastgele), metin, aktif: true, sira: maddeler.length + 1 });
  }
  return maddeler;
}
