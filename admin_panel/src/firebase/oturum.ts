// Veri katmanı: Firebase Auth ve users/{uid} okuması yalnızca burada yapılır.
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  authHatasiniCevir,
  firestoreHatasiniCevir,
  kullaniciAdiniEpostadanAl,
  kullaniciAdiniEpostayaCevir,
  yetkiDegerlendir,
  type GirisHataKodu,
  type PanelKullanicisi,
} from '../lib/oturum';
import { auth, db } from './app';

export type OturumDurumu =
  | { durum: 'yukleniyor' }
  | { durum: 'girissiz'; neden?: 'yetkisiz' | 'kontrol_edilemedi' }
  | { durum: 'yetkili'; kullanici: PanelKullanicisi };

export type GirisSonucu =
  | { tamam: true; kullanici: PanelKullanicisi }
  | { tamam: false; hata: GirisHataKodu };

type YetkiSonucu =
  | { tur: 'yetkili'; kullanici: PanelKullanicisi }
  | { tur: 'yetkisiz' }
  | { tur: 'hata'; kod: GirisHataKodu };

function hataKodu(hata: unknown): string | undefined {
  const kod = (hata as { code?: unknown } | null)?.code;
  return typeof kod === 'string' ? kod : undefined;
}

/** users/{uid} belgesini okuyup panele girebilir mi diye değerlendirir. Her çağrıda yeniden okunur. */
async function yetkiOku(uid: string, eposta: string | null): Promise<YetkiSonucu> {
  try {
    const belge = await getDoc(doc(db, 'users', uid));
    const kullanici = yetkiDegerlendir(
      uid,
      kullaniciAdiniEpostadanAl(eposta),
      belge.exists() ? (belge.data() as Record<string, unknown>) : undefined,
    );
    return kullanici ? { tur: 'yetkili', kullanici } : { tur: 'yetkisiz' };
  } catch (hata) {
    const kod = firestoreHatasiniCevir(hataKodu(hata));
    return kod === 'yetkisiz' ? { tur: 'yetkisiz' } : { tur: 'hata', kod };
  }
}

async function sessizCikis(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // Çıkış hatası kullanıcıya gösterilmez; oturum dinleyicisi durumu zaten düzeltir.
  }
}

// girisYap sürerken oturum dinleyicisi aynı kullanıcıyı ikinci kez değerlendirmesin.
let girisSuruyor = false;
// Kendi kapattığımız oturumun nedeni; çıkış olayı geldiğinde girişsiz durumuna eklenir.
let bekleyenNeden: 'yetkisiz' | 'kontrol_edilemedi' | undefined;

export async function girisYap(kullaniciAdi: string, sifre: string): Promise<GirisSonucu> {
  const ad = kullaniciAdiniEpostayaCevir(kullaniciAdi);
  if (!ad.tamam) return { tamam: false, hata: ad.hata };
  // Mobil uygulamadaki gibi şifrenin baş ve sonundaki boşluklar atılır.
  const parola = sifre.trim();
  if (parola === '') return { tamam: false, hata: 'bos_sifre' };

  girisSuruyor = true;
  bekleyenNeden = undefined;
  try {
    let uid: string;
    try {
      uid = (await signInWithEmailAndPassword(auth, ad.eposta, parola)).user.uid;
    } catch (hata) {
      return { tamam: false, hata: authHatasiniCevir(hataKodu(hata)) };
    }

    const sonuc = await yetkiOku(uid, ad.eposta);
    if (sonuc.tur === 'yetkili') return { tamam: true, kullanici: sonuc.kullanici };

    await sessizCikis();
    return { tamam: false, hata: sonuc.tur === 'yetkisiz' ? 'yetkisiz' : sonuc.kod };
  } finally {
    girisSuruyor = false;
  }
}

export async function cikisYap(): Promise<void> {
  bekleyenNeden = undefined;
  await signOut(auth);
}

/**
 * Oturum durumunu izler. Sayfa her açıldığında kayıtlı oturum bulunursa yetki
 * users/{uid} belgesinden yeniden denetlenir; yetki yoksa oturum kapatılır.
 */
export function oturumuDinle(bildir: (durum: OturumDurumu) => void): () => void {
  let sira = 0;
  return onAuthStateChanged(auth, (kullanici) => {
    if (girisSuruyor) return;
    const buSira = ++sira;

    if (!kullanici) {
      bildir({ durum: 'girissiz', neden: bekleyenNeden });
      return;
    }
    bekleyenNeden = undefined;

    void (async () => {
      const sonuc = await yetkiOku(kullanici.uid, kullanici.email);
      if (buSira !== sira) return; // daha yeni bir olay geldi
      if (sonuc.tur === 'yetkili') {
        bildir({ durum: 'yetkili', kullanici: sonuc.kullanici });
        return;
      }
      if (sonuc.tur === 'yetkisiz') {
        bekleyenNeden = 'yetkisiz';
        bildir({ durum: 'girissiz', neden: 'yetkisiz' });
        await sessizCikis();
      } else {
        // Geçici bir okuma hatası (ör. bağlantı kesintisi) oturumu kapatmaz; panel yine de açılmaz.
        bildir({ durum: 'girissiz', neden: 'kontrol_edilemedi' });
      }
    })();
  });
}
