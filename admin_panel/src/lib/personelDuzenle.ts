import { z } from 'zod';
import { kapsamMpler, mpNormalize, omNormalize } from './mpKapsami';
import type { PersonelKaydi } from './personel';
import { rolNormalize } from './rol';
import { MP_LISTESI, OM_LISTESI, ROLLER, type Mp } from './sabitler';
import { degisiklikKontrol, rolDegistirebilirMi, type Ihlal, type Yonetici } from './yetki';

// Düzenleme formunun saf mantığı: alan dönüşümü, doğrulama, yalnızca değişenleri bulma, yetki.
// Firebase'e bağımlılık yoktur; yazma işini src/firebase/personel.ts yapar.

/** Formdaki alanlar (hepsi metin). Anahtarlar form içindir; Firestore adı ALAN_ADI'nda. */
export const FORM_ALANLARI = [
  'adi',
  'soyadi',
  'sicil',
  'phone',
  'mp',
  'om',
  'role',
  'unvan',
  'bolge',
  'dom',
] as const;
export type FormAlani = (typeof FORM_ALANLARI)[number];
export type FormDegerleri = Record<FormAlani, string>;

/** Form alanı → Firestore alan adı. Mobil uygulamayla uyum için "bölge" Türkçe ö ile yazılır. */
export const ALAN_ADI: Record<FormAlani, string> = {
  adi: 'adi',
  soyadi: 'soyadi',
  sicil: 'sicil',
  phone: 'phone',
  mp: 'mp',
  om: 'om',
  role: 'role',
  unvan: 'unvan',
  bolge: 'bölge',
  dom: 'dom',
};

export type YazilacakDeger = string | number;
export type Alanlar = Partial<Record<string, YazilacakDeger>>;

/** Kayıttaki değerlerle formu doldurur. Tanınmayan MP/OM/rol için boş bırakılır (seçilmedi). */
export function formuOlustur(kayit: PersonelKaydi): FormDegerleri {
  return {
    adi: kayit.adi,
    soyadi: kayit.soyadi,
    sicil: kayit.sicil,
    phone: kayit.telefon,
    mp: kayit.mp ?? '',
    om: kayit.om ?? '',
    role: kayit.rol ?? '',
    unvan: kayit.unvan,
    bolge: kayit.bolge,
    dom: kayit.dom,
  };
}

const kirp = (d: string) => d.trim();

/** Telefon: yalnızca rakam, boşluk, ( ) - ve baştaki +; 10–13 rakam. */
const TELEFON_BICIMI = /^\+?[\d\s()-]+$/;
const rakamSayisi = (d: string) => d.replace(/\D/g, '').length;

const ad = (alan: string) =>
  z.string().transform(kirp).pipe(z.string().min(1, `${alan} boş olamaz.`).max(80, `${alan} çok uzun.`));
const serbest = (alan: string) => z.string().transform(kirp).pipe(z.string().max(120, `${alan} çok uzun.`));

export const ALAN_SEMALARI = {
  adi: ad('Ad'),
  soyadi: ad('Soyad'),
  sicil: z
    .string()
    .transform(kirp)
    .pipe(
      z
        .string()
        .regex(/^\d+$/, 'Sicil yalnızca rakamlardan oluşmalı.')
        .refine((d) => Number.isSafeInteger(Number(d)) && Number(d) > 0, 'Sicil, sıfırdan büyük bir sayı olmalı.'),
    ),
  phone: z
    .string()
    .transform(kirp)
    .pipe(
      z
        .string()
        .refine((d) => d === '' || TELEFON_BICIMI.test(d), 'Telefon yalnızca rakam, boşluk ve + içerebilir.')
        .refine((d) => d === '' || (rakamSayisi(d) >= 10 && rakamSayisi(d) <= 13), 'Telefon 10–13 haneli olmalı.'),
    ),
  mp: z.enum(MP_LISTESI, { error: 'MP, listeden seçilmeli.' }),
  om: z.enum(OM_LISTESI, { error: 'OM, listeden seçilmeli.' }),
  role: z.enum(ROLLER, { error: 'Rol, listeden seçilmeli.' }),
  unvan: serbest('Ünvan'),
  bolge: serbest('Bölge'),
  dom: serbest('DOM'),
} satisfies Record<FormAlani, z.ZodType>;

/** Telefonu kayıt biçimine getirir: ayraçlar atılır ("0500 000 10 03" → "05000001003"). */
export const telefonuSadelestir = (d: string) => d.replace(/[\s()-]/g, '');

/** Karşılaştırma için formu tek biçime getirir (boşluk kırpma; MP/OM/rol standart değere). */
function karsilastirmaDegeri(alan: FormAlani, deger: string): string {
  switch (alan) {
    case 'mp':
      return mpNormalize(deger) ?? deger.trim();
    case 'om':
      return omNormalize(deger) ?? deger.trim();
    case 'role':
      return rolNormalize(deger) ?? deger.trim();
    case 'phone':
      return telefonuSadelestir(deger.trim());
    default:
      return kirp(deger);
  }
}

/** Başlangıca göre değişen form alanları. */
export function degisenAlanlar(baslangic: FormDegerleri, simdiki: FormDegerleri): FormAlani[] {
  return FORM_ALANLARI.filter(
    (a) => karsilastirmaDegeri(a, baslangic[a]) !== karsilastirmaDegeri(a, simdiki[a]),
  );
}

export type AlanHatalari = Partial<Record<FormAlani, string>>;

export type HazirlamaSonucu =
  | { tamam: true; alanlar: Alanlar; degisen: FormAlani[]; onaylar: Onay[] }
  | { tamam: false; neden: 'degisiklik-yok' | 'dogrulama' | 'yetki'; hatalar: AlanHatalari; ihlaller: Ihlal[] };

export type Onay =
  | { tur: 'mp'; eski: string; yeni: Mp; yeniKapsam: Mp[] }
  | { tur: 'role'; eski: string; yeni: 'admin' | 'user' };

const BOS_HATALAR: AlanHatalari = {};

/**
 * Kaydet'e basılınca: yalnızca DEĞİŞEN alanları doğrular, yetkiyi denetler, Firestore'a yazılacak
 * alanları (updateDoc için; belge baştan yazılmaz, hiçbir alan silinmez) ve gereken onayları üretir.
 * - sicil: sayıya çevrilir; belgede metin olarak duruyorsa metin kalır.
 * - unvan: belgede hiç yoksa (mobil çöker) en az boş metin olarak eklenir.
 * - MP/OM/rol: standart değerle yazılır.
 */
export function kaydetmeHazirla(
  yonetici: Yonetici,
  kayit: PersonelKaydi,
  baslangic: FormDegerleri,
  form: FormDegerleri,
  ayrinti: { sicilTipi: PersonelKaydi['sicilTipi']; unvanVar: boolean } = kayit,
): HazirlamaSonucu {
  const degisen = degisenAlanlar(baslangic, form);
  if (degisen.length === 0) {
    return { tamam: false, neden: 'degisiklik-yok', hatalar: BOS_HATALAR, ihlaller: [] };
  }

  const hatalar: AlanHatalari = {};
  const degerler: Partial<Record<FormAlani, string>> = {};
  for (const alan of degisen) {
    const sonuc = ALAN_SEMALARI[alan].safeParse(form[alan]);
    if (!sonuc.success) hatalar[alan] = sonuc.error.issues[0]?.message ?? 'Geçersiz değer.';
    else degerler[alan] = alan === 'phone' ? telefonuSadelestir(sonuc.data as string) : (sonuc.data as string);
  }
  if (Object.keys(hatalar).length > 0) {
    return { tamam: false, neden: 'dogrulama', hatalar, ihlaller: [] };
  }

  const kontrol = degisiklikKontrol(
    yonetici,
    { uid: kayit.id, role: kayit.rolHam, mp: kayit.mpHam },
    {
      ...(degisen.includes('role') ? { role: degerler.role } : {}),
      ...(degisen.includes('mp') ? { mp: degerler.mp } : {}),
      ...(degisen.includes('om') ? { om: degerler.om } : {}),
    },
  );
  if (!kontrol.izinli) {
    const ihlalHatalari: AlanHatalari = {};
    for (const i of kontrol.ihlaller) {
      if (i.alan !== 'yonetici' && i.alan !== 'aktif') ihlalHatalari[i.alan] = i.mesaj;
    }
    return { tamam: false, neden: 'yetki', hatalar: ihlalHatalari, ihlaller: kontrol.ihlaller };
  }

  const alanlar: Alanlar = {};
  for (const alan of degisen) {
    const deger = degerler[alan] as string;
    alanlar[ALAN_ADI[alan]] = alan === 'sicil' && ayrinti.sicilTipi !== 'metin' ? Number(deger) : deger;
  }
  if (!ayrinti.unvanVar && !degisen.includes('unvan')) alanlar[ALAN_ADI.unvan] = '';

  const onaylar: Onay[] = [];
  if (degerler.mp) {
    const yeni = degerler.mp as Mp;
    onaylar.push({ tur: 'mp', eski: kayit.mp ?? (kayit.mpHam || 'belirtilmemiş'), yeni, yeniKapsam: kapsamMpler(yeni) });
  }
  if (degerler.role) {
    onaylar.push({ tur: 'role', eski: kayit.rol ?? (kayit.rolHam || 'belirtilmemiş'), yeni: degerler.role as 'admin' | 'user' });
  }
  return { tamam: true, alanlar, degisen, onaylar };
}

// --- Alan kilitleri (arayüz) -------------------------------------------------------------------

export type Kilit = { kilitli: boolean; neden: string };
const ACIK: Kilit = { kilitli: false, neden: '' };

/** Rol alanı: kendi kaydında kilitli; yalnızca OFİS yöneticisi değiştirebilir. */
export function rolKilidi(yonetici: Yonetici, kayit: Pick<PersonelKaydi, 'id'>): Kilit {
  if (yonetici.uid === kayit.id) {
    return { kilitli: true, neden: 'Kendi rolünüzü değiştiremezsiniz.' };
  }
  if (!rolDegistirebilirMi(yonetici)) {
    return { kilitli: true, neden: 'Rolü yalnızca OFİS yöneticisi değiştirebilir.' };
  }
  return ACIK;
}

/** MP alanı: kendi kaydında kilitli; atanabilir MP yoksa kilitli. */
export function mpKilidi(yonetici: Yonetici, kayit: Pick<PersonelKaydi, 'id'>): Kilit {
  if (yonetici.uid === kayit.id) {
    return { kilitli: true, neden: 'Kendi MP bilginizi değiştiremezsiniz.' };
  }
  return ACIK;
}
