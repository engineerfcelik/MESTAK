import { mpNormalize } from './mpKapsami';
import { temizle } from './normalize';
import { adminMi } from './rol';
import type { Mp } from './sabitler';

// Saf giriş mantığı: Firebase'e bağımlılık yoktur, doğrudan test edilir.

export const EPOSTA_ALAN_ADI = 'mesaitakip.com';

export type KullaniciAdiSonucu =
  | { tamam: true; kullaniciAdi: string; eposta: string }
  | { tamam: false; hata: 'bos_ad' | 'eposta_girilmis' | 'gecersiz_ad' };

/**
 * Kullanıcı adını trim edip kullanici@mesaitakip.com e-postasına çevirir (mobil uygulamayla aynı).
 * Küçük harfe yalnızca ASCII A–Z çevrilir; Türkçe karakterler (İ, Ş, Ğ…) mobildeki gibi olduğu
 * gibi gönderilir. Aksi halde 'İ' → 'i̇' (iki karakter) olur ve mobilden farklı bir e-posta üretilir.
 */
export function kullaniciAdiniEpostayaCevir(girdi: string): KullaniciAdiSonucu {
  const ad = temizle(girdi).replace(/[A-Z]/g, (h) => h.toLowerCase());
  if (ad === '') return { tamam: false, hata: 'bos_ad' };
  if (ad.includes('@')) return { tamam: false, hata: 'eposta_girilmis' };
  if (/\s/.test(ad)) return { tamam: false, hata: 'gecersiz_ad' };
  return { tamam: true, kullaniciAdi: ad, eposta: `${ad}@${EPOSTA_ALAN_ADI}` };
}

export type PanelKullanicisi = {
  uid: string;
  kullaniciAdi: string;
  adSoyad: string;
  mp: Mp;
  rol: 'admin';
};

/**
 * users/{uid} belgesine göre panele girebilir mi? Belge yoksa, rol admin değilse
 * veya MP tanınmıyorsa null. Rol ve MP her seferinde belgeden okunur; önbelleğe güvenilmez.
 */
export function yetkiDegerlendir(
  uid: string,
  kullaniciAdi: string,
  veri: Record<string, unknown> | undefined,
): PanelKullanicisi | null {
  if (!veri || !uid) return null;
  if (!adminMi(veri.role)) return null;
  const mp = mpNormalize(veri.mp);
  if (mp === null) return null;
  const adSoyad = [temizle(veri.adi), temizle(veri.soyadi)].filter(Boolean).join(' ');
  return { uid, kullaniciAdi, adSoyad: adSoyad || kullaniciAdi, mp, rol: 'admin' };
}

/** E-posta adresinin @ öncesi kısmı (kullanıcı adı). */
export function kullaniciAdiniEpostadanAl(eposta: string | null | undefined): string {
  return (eposta ?? '').split('@')[0] ?? '';
}

export type GirisHataKodu =
  | 'bos_ad'
  | 'eposta_girilmis'
  | 'gecersiz_ad'
  | 'bos_sifre'
  | 'kimlik'
  | 'yetkisiz'
  | 'ag'
  | 'cok_deneme'
  | 'yetki_kontrol_edilemedi'
  | 'bilinmeyen';

/** Firebase Auth hata kodu → kullanıcıya gösterilecek hata türü. Ham metin asla taşınmaz. */
export function authHatasiniCevir(kod: string | undefined): GirisHataKodu {
  switch (kod) {
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
    case 'auth/user-disabled':
      // Hesabın var olup olmadığı belli edilmez: hepsi aynı mesaj.
      return 'kimlik';
    case 'auth/network-request-failed':
      return 'ag';
    case 'auth/too-many-requests':
      return 'cok_deneme';
    default:
      return 'bilinmeyen';
  }
}

/** Firestore okuma hatası → hata türü. Kural reddi yetkisizlik sayılır. */
export function firestoreHatasiniCevir(kod: string | undefined): GirisHataKodu {
  switch (kod) {
    case 'permission-denied':
    case 'unauthenticated':
      return 'yetkisiz';
    case 'unavailable':
    case 'deadline-exceeded':
      return 'ag';
    default:
      return 'yetki_kontrol_edilemedi';
  }
}

export type HataMetni = { baslik: string; ayrinti: string };

/** Hata türüne göre kullanıcıya gösterilen sabit Türkçe metinler. */
export function girisHataMetni(kod: GirisHataKodu): HataMetni {
  switch (kod) {
    case 'bos_ad':
      return { baslik: 'Kullanıcı adını yazın', ayrinti: '' };
    case 'eposta_girilmis':
      return {
        baslik: 'Kullanıcı adını e-posta olmadan yazın',
        ayrinti: 'Yalnızca kullanıcı adınızı yazın; @ işareti kullanmayın.',
      };
    case 'gecersiz_ad':
      return { baslik: 'Kullanıcı adı boşluk içeremez', ayrinti: '' };
    case 'bos_sifre':
      return { baslik: 'Şifrenizi yazın', ayrinti: '' };
    case 'kimlik':
      return {
        baslik: 'Kullanıcı adı veya şifre hatalı',
        ayrinti: 'Bilgilerinizi kontrol edip yeniden deneyin.',
      };
    case 'yetkisiz':
      return {
        baslik: 'Bu hesabın panele erişim yetkisi yok',
        ayrinti: 'Yönetici yetkisi olan bir hesapla giriş yapın.',
      };
    case 'ag':
      return {
        baslik: 'Bağlantı kurulamadı',
        ayrinti: 'İnternet bağlantınızı kontrol edip yeniden deneyin.',
      };
    case 'cok_deneme':
      return {
        baslik: 'Çok fazla deneme yapıldı',
        ayrinti: 'Bir süre bekleyip yeniden deneyin.',
      };
    case 'yetki_kontrol_edilemedi':
      return {
        baslik: 'Yetki kontrolü yapılamadı',
        ayrinti: 'Biraz sonra yeniden giriş yapmayı deneyin.',
      };
    case 'bilinmeyen':
      return { baslik: 'Giriş yapılamadı', ayrinti: 'Biraz sonra yeniden deneyin.' };
  }
}
