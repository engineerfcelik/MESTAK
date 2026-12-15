import { ALAN_SEMALARI, telefonuSadelestir, type AlanHatalari, type FormAlani } from './personelDuzenle';
import type { PersonelKaydi } from './personel';
import { yeniKisiKontrol, type Ihlal, type Yonetici } from './yetki';

// Hesapsız kişi ekleme (yalnızca users belgesi; Auth hesabı yok). Alan seti, mobil uygulamadaki
// lib/home_page.dart "Kullanıcı ekle" yazımıyla birebir aynıdır:
// adi, soyadi, sicil(int), phone, unvan, mp, bölge, dom, om, role:'user', yaka:'MAVİ', createdAt(serverTimestamp).

export type YeniKisiFormu = {
  adi: string;
  soyadi: string;
  sicil: string;
  phone: string;
  unvan: string;
  mp: string;
  om: string;
  bolge: string;
  dom: string;
};

export const BOS_YENI_KISI: YeniKisiFormu = {
  adi: '',
  soyadi: '',
  sicil: '',
  phone: '',
  unvan: '',
  mp: '',
  om: '',
  bolge: '',
  dom: '',
};

/** Mobil uygulamadaki gibi: yeni kişi her zaman 'user' rolüyle ve 'MAVİ' yaka ile eklenir. */
export const YENI_KISI_ROL = 'user';
export const YENI_KISI_YAKA = 'MAVİ';

/** Firestore'a yazılacak belge (createdAt veri katmanında serverTimestamp olarak eklenir). */
export type YeniKisiBelgesi = {
  adi: string;
  soyadi: string;
  sicil: number;
  phone: string;
  unvan: string;
  mp: string;
  'bölge': string;
  dom: string;
  om: string;
  role: 'user';
  yaka: 'MAVİ';
};

export type YeniKisiSonucu =
  | { tamam: true; belge: YeniKisiBelgesi }
  | { tamam: false; hatalar: AlanHatalari; ihlaller: Ihlal[] };

/**
 * Aynı sicil, VERİLEN kayıtlar içinde var mı? Sınır: panel yalnızca yöneticinin kapsamındaki kayıtları
 * okuyabildiği için kapsam dışındaki bir kayıttaki aynı sicil BURADA GÖRÜLMEZ. Gerçek benzersizlik
 * güvencesi (tüm koleksiyon) Firestore kuralları/sunucu tarafı gerektirir; bu yalnızca arayüz uyarısıdır.
 */
export function sicilKayitlidaVarMi(kayitlar: PersonelKaydi[], sicil: number): PersonelKaydi | null {
  return kayitlar.find((k) => k.sicil.trim() !== '' && Number(k.sicil) === sicil) ?? null;
}

const ZORUNLU: FormAlani[] = ['adi', 'soyadi', 'sicil', 'mp', 'om'];

/**
 * Formu doğrular, yeniKisiKontrol ile yetkiyi (MP yalnızca atanabilir MP'lerden, rol 'user') ve yinelenen
 * sicili denetler; tamamsa yazılacak belgeyi döndürür. Boş isteğe bağlı alanlar (ünvan dahil) '' olarak yazılır.
 */
export function yeniKisiHazirla(
  yonetici: Yonetici,
  form: YeniKisiFormu,
  gorunenKayitlar: PersonelKaydi[],
): YeniKisiSonucu {
  const hatalar: AlanHatalari = {};
  const dogru: Partial<Record<FormAlani, string>> = {};
  const alanlar: [FormAlani, string][] = [
    ['adi', form.adi],
    ['soyadi', form.soyadi],
    ['sicil', form.sicil],
    ['phone', form.phone],
    ['unvan', form.unvan],
    ['mp', form.mp],
    ['om', form.om],
    ['bolge', form.bolge],
    ['dom', form.dom],
  ];
  for (const [alan, deger] of alanlar) {
    // Zorunlu olmayan boş alanlar geçerlidir ('' yazılır); dolu olanlar şemadan geçer.
    if (!ZORUNLU.includes(alan) && deger.trim() === '') {
      dogru[alan] = '';
      continue;
    }
    const s = ALAN_SEMALARI[alan].safeParse(deger);
    if (s.success) dogru[alan] = alan === 'phone' ? telefonuSadelestir(s.data as string) : (s.data as string);
    else hatalar[alan] = s.error.issues[0]?.message ?? 'Geçersiz değer.';
  }
  if (Object.keys(hatalar).length > 0) return { tamam: false, hatalar, ihlaller: [] };

  const kontrol = yeniKisiKontrol(yonetici, { mp: dogru.mp, role: YENI_KISI_ROL, om: dogru.om });
  if (!kontrol.izinli) {
    const ihlalHatalari: AlanHatalari = {};
    for (const i of kontrol.ihlaller) if (i.alan === 'mp' || i.alan === 'om') ihlalHatalari[i.alan] = i.mesaj;
    return { tamam: false, hatalar: ihlalHatalari, ihlaller: kontrol.ihlaller };
  }

  const sicil = Number(dogru.sicil);
  const ayni = sicilKayitlidaVarMi(gorunenKayitlar, sicil);
  if (ayni) {
    return {
      tamam: false,
      hatalar: { sicil: `Bu sicil zaten kayıtlı${ayni.adSoyad ? ` (${ayni.adSoyad})` : ''}.` },
      ihlaller: [],
    };
  }

  return {
    tamam: true,
    belge: {
      adi: dogru.adi ?? '',
      soyadi: dogru.soyadi ?? '',
      sicil,
      phone: dogru.phone ?? '',
      unvan: dogru.unvan ?? '',
      mp: dogru.mp ?? '',
      'bölge': dogru.bolge ?? '',
      dom: dogru.dom ?? '',
      om: dogru.om ?? '',
      role: YENI_KISI_ROL,
      yaka: YENI_KISI_YAKA,
    },
  };
}

/** Form, açıldığındaki (varsayılan) haline göre değişti mi? Boşluk farkları değişiklik sayılmaz. */
export function yeniKisiKirliMi(form: YeniKisiFormu, baslangic: YeniKisiFormu): boolean {
  return (Object.keys(baslangic) as (keyof YeniKisiFormu)[]).some((k) => form[k].trim() !== baslangic[k].trim());
}
