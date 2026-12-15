import { mpGorulebilir, mpNormalize, omNormalize } from './mpKapsami';
import { karsilastirmaAnahtari, temizle } from './normalize';
import { rolNormalize } from './rol';
import type { Mp, Om, Rol } from './sabitler';

// Personel listesi mantığı: Firebase'e bağımlılık yoktur, doğrudan test edilir.

export type Durum = 'aktif' | 'pasif';

export type PersonelKaydi = {
  id: string;
  adi: string;
  soyadi: string;
  /** "Ad Soyad"; ikisi de yoksa boş. */
  adSoyad: string;
  /** users belgesinde alan varsa; Auth e-postası Firestore'da tutulmadığı için çoğu kayıtta boştur. */
  kullaniciAdi: string;
  sicil: string;
  unvan: string;
  /** Belgede unvan alanı var mı? Yoksa mobil uygulama çöktüğü için ilk kayıtta boş metinle yazılır. */
  unvanVar: boolean;
  /** Belgedeki sicilin türü: tipi korunarak yazılır. */
  sicilTipi: 'sayi' | 'metin' | 'yok';
  yaka: string;
  bolge: string;
  dom: string;
  /** Ham telefon. Listede gösterilmez; özet panelinde maskeli gösterilir. */
  telefon: string;
  /** Temizlenmiş (trim) ham değer ve tanınan karşılığı; tanınmıyorsa null. */
  mpHam: string;
  mp: Mp | null;
  omHam: string;
  om: Om | null;
  rolHam: string;
  rol: Rol | null;
  durum: Durum;
};

function metin(deger: unknown): string {
  if (typeof deger === 'number' && Number.isFinite(deger)) return String(deger);
  return temizle(deger);
}

/** users belgesini temizleyip listede kullanılacak biçime çevirir. Eksik alanlar boş metin olur. */
export function personelKaydiOlustur(id: string, veri: Record<string, unknown>): PersonelKaydi {
  const adi = metin(veri.adi);
  const soyadi = metin(veri.soyadi);
  const mpHam = metin(veri.mp);
  const omHam = metin(veri.om);
  const rolHam = metin(veri.role);
  return {
    id,
    adi,
    soyadi,
    adSoyad: [adi, soyadi].filter(Boolean).join(' '),
    kullaniciAdi: metin(veri.kullaniciAdi),
    sicil: metin(veri.sicil),
    unvan: metin(veri.unvan),
    unvanVar: typeof veri.unvan === 'string',
    sicilTipi: typeof veri.sicil === 'number' ? 'sayi' : typeof veri.sicil === 'string' ? 'metin' : 'yok',
    yaka: metin(veri.yaka),
    bolge: metin(veri['bölge']),
    dom: metin(veri.dom),
    telefon: metin(veri.phone),
    mpHam,
    mp: mpNormalize(mpHam),
    omHam,
    om: omNormalize(omHam),
    rolHam,
    rol: rolNormalize(rolHam),
    // aktif alanı olmayan kayıtlar aktif sayılır; yalnızca açıkça false olan pasiftir.
    durum: veri.aktif === false ? 'pasif' : 'aktif',
  };
}

export const ROL_ETIKETI: Record<Rol, string> = { admin: 'Yönetici', user: 'Kullanıcı' };

// --- Kapsam, arama, filtre, sıralama -------------------------------------------------------

/** Yöneticinin kapsamındaki kayıtlar (sorgu sonucuna ikinci bir güvence). */
export function kapsamdakiler(liste: PersonelKaydi[], yoneticiMp: unknown): PersonelKaydi[] {
  return liste.filter((k) => mpGorulebilir(yoneticiMp, k.mpHam));
}

/** Ad, soyad ve sicile göre arar; Türkçe harf farkı (ı/i, ş/s, ğ/g…) gözetilmez. Tüm kelimeler eşleşmelidir. */
export function ara(liste: PersonelKaydi[], sorgu: string): PersonelKaydi[] {
  const kelimeler = karsilastirmaAnahtari(sorgu).split(' ').filter(Boolean);
  if (kelimeler.length === 0) return liste;
  return liste.filter((k) => {
    const samanlik = karsilastirmaAnahtari(`${k.adi} ${k.soyadi} ${k.sicil}`);
    return kelimeler.every((kelime) => samanlik.includes(kelime));
  });
}

export type Filtreler = {
  mp: 'tumu' | Mp | 'taninmayan';
  rol: 'tumu' | Rol | 'taninmayan';
  durum: 'tumu' | Durum;
};

export const VARSAYILAN_FILTRELER: Filtreler = { mp: 'tumu', rol: 'tumu', durum: 'tumu' };

export function filtreVarMi(f: Filtreler): boolean {
  return f.mp !== 'tumu' || f.rol !== 'tumu' || f.durum !== 'tumu';
}

export function filtrele(liste: PersonelKaydi[], f: Filtreler): PersonelKaydi[] {
  return liste.filter((k) => {
    if (f.mp === 'taninmayan' ? k.mp !== null : f.mp !== 'tumu' && k.mp !== f.mp) return false;
    if (f.rol === 'taninmayan' ? k.rol !== null : f.rol !== 'tumu' && k.rol !== f.rol) return false;
    if (f.durum !== 'tumu' && k.durum !== f.durum) return false;
    return true;
  });
}

const kolasyon = new Intl.Collator('tr-TR');

/** Ad soyada göre Türkçe sıralama (Ç, Ğ, İ, Ö, Ş, Ü yerlerinde); adsız kayıtlar sona, eşitlikte sicil sırası. */
export function sirala(liste: PersonelKaydi[]): PersonelKaydi[] {
  return [...liste].sort((a, b) => {
    if (!a.adSoyad !== !b.adSoyad) return a.adSoyad ? -1 : 1;
    return (
      kolasyon.compare(a.adSoyad, b.adSoyad) ||
      a.sicil.localeCompare(b.sicil, 'tr-TR', { numeric: true }) ||
      a.id.localeCompare(b.id)
    );
  });
}

/** Kapsam → arama → filtre → sıralama. */
export function listeyiHazirla(
  kayitlar: PersonelKaydi[],
  yoneticiMp: unknown,
  sorgu: string,
  filtreler: Filtreler,
): PersonelKaydi[] {
  return sirala(filtrele(ara(kapsamdakiler(kayitlar, yoneticiMp), sorgu), filtreler));
}

// --- Telefon ---------------------------------------------------------------------------------

const rakamlar = (telefon: string) => telefon.replace(/\D/g, '');

/** "05•• ••• •• 12": ilk iki ve son iki rakam görünür. Boşsa boş metin. */
export function telefonuMaskele(telefon: unknown): string {
  const r = rakamlar(metin(telefon));
  if (r === '') return '';
  if (r.length < 6) return '•'.repeat(r.length);
  const bas = r.slice(0, 2);
  const son = r.slice(-2);
  if (r.length === 11) return `${bas}•• ••• •• ${son}`;
  return `${bas}${'•'.repeat(r.length - 4)}${son}`;
}

/** "Göster" ile açılan biçim: 11 haneli numaralar "0500 000 10 03" olarak gruplanır. */
export function telefonuBicimle(telefon: unknown): string {
  const ham = metin(telefon);
  const r = rakamlar(ham);
  if (r.length === 11) return `${r.slice(0, 4)} ${r.slice(4, 7)} ${r.slice(7, 9)} ${r.slice(9)}`;
  return ham;
}
