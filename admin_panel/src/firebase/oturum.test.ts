import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OturumDurumu } from './oturum';

// firebase/auth ve firebase/firestore taklit edilir; gerçek ağ veya emülatör kullanılmaz.
const m = vi.hoisted(() => ({
  signIn: vi.fn(),
  signOut: vi.fn(),
  onAuth: vi.fn(),
  getDoc: vi.fn(),
  doc: vi.fn((_db: unknown, ...yol: string[]) => ({ yol: yol.join('/') })),
}));

vi.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: m.signIn,
  signOut: m.signOut,
  onAuthStateChanged: m.onAuth,
}));
vi.mock('firebase/firestore', () => ({ doc: m.doc, getDoc: m.getDoc }));
vi.mock('./app', () => ({ auth: { ad: 'auth' }, db: { ad: 'db' } }));

const HAM_METIN = 'HAM-HATA-METNI-GORUNMEMELI';
const firebaseHatasi = (code: string) => Object.assign(new Error(HAM_METIN), { code });
const belge = (veri?: Record<string, unknown>) => ({
  exists: () => veri !== undefined,
  data: () => veri,
});
const yonetici = { role: 'admin', mp: 'OFİS', adi: 'Demo', soyadi: 'Yönetici' };
const bekle = () => new Promise((r) => setTimeout(r, 0));

type Modul = typeof import('./oturum');
let oturum: Modul;

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  m.signIn.mockResolvedValue({ user: { uid: 'u1' } });
  m.signOut.mockResolvedValue(undefined);
  m.getDoc.mockResolvedValue(belge(yonetici));
  oturum = await import('./oturum');
});

describe('girisYap: istek biçimi', () => {
  it('kullanıcı adı trim + küçük harfle e-postaya çevrilir, şifre trim edilir, users/{uid} okunur', async () => {
    const sonuc = await oturum.girisYap('  Demo.OFIS ', ' sifre ');
    expect(m.signIn).toHaveBeenCalledWith(
      { ad: 'auth' },
      'demo.ofis@mesaitakip.com',
      'sifre',
    );
    expect(m.doc).toHaveBeenCalledWith({ ad: 'db' }, 'users', 'u1');
    expect(sonuc).toEqual({
      tamam: true,
      kullanici: {
        uid: 'u1',
        kullaniciAdi: 'demo.ofis',
        adSoyad: 'Demo Yönetici',
        mp: 'OFİS',
        rol: 'admin',
      },
    });
    expect(m.signOut).not.toHaveBeenCalled();
  });

  it.each([
    ['ali@mesaitakip.com', 'eposta_girilmis'],
    ['', 'bos_ad'],
    ['   ', 'bos_ad'],
    ['ali veli', 'gecersiz_ad'],
  ])('kullanıcı adı %j → %s ve Firebase çağrılmaz', async (ad, hata) => {
    expect(await oturum.girisYap(ad, 'sifre')).toEqual({ tamam: false, hata });
    expect(m.signIn).not.toHaveBeenCalled();
    expect(m.getDoc).not.toHaveBeenCalled();
  });

  it('boş şifre → bos_sifre ve Firebase çağrılmaz', async () => {
    expect(await oturum.girisYap('demo.ofis', '   ')).toEqual({ tamam: false, hata: 'bos_sifre' });
    expect(m.signIn).not.toHaveBeenCalled();
  });
});

describe('girisYap: kimlik doğrulama hataları', () => {
  it.each([
    ['auth/invalid-credential', 'kimlik'],
    ['auth/wrong-password', 'kimlik'],
    ['auth/user-not-found', 'kimlik'],
    ['auth/invalid-email', 'kimlik'],
    ['auth/user-disabled', 'kimlik'],
    ['auth/network-request-failed', 'ag'],
    ['auth/too-many-requests', 'cok_deneme'],
    ['auth/internal-error', 'bilinmeyen'],
  ])('%s → %s; ham hata metni sonuca sızmaz, Firestore okunmaz', async (kod, beklenen) => {
    m.signIn.mockRejectedValue(firebaseHatasi(kod));
    const sonuc = await oturum.girisYap('demo.ofis', 'yanlis');
    expect(sonuc).toEqual({ tamam: false, hata: beklenen });
    expect(JSON.stringify(sonuc)).not.toContain(HAM_METIN);
    expect(m.getDoc).not.toHaveBeenCalled();
  });

  it('kod taşımayan hata da güvenle bilinmeyen sayılır', async () => {
    m.signIn.mockRejectedValue(new Error(HAM_METIN));
    expect(await oturum.girisYap('demo.ofis', 'x')).toEqual({ tamam: false, hata: 'bilinmeyen' });
  });
});

describe('girisYap: yetki denetimi', () => {
  it('belge yoksa oturum kapatılır ve yetkisiz döner', async () => {
    m.getDoc.mockResolvedValue(belge(undefined));
    expect(await oturum.girisYap('demo.belgesiz', 'x')).toEqual({ tamam: false, hata: 'yetkisiz' });
    expect(m.signOut).toHaveBeenCalledTimes(1);
  });

  it('rol admin değilse oturum kapatılır', async () => {
    m.getDoc.mockResolvedValue(belge({ ...yonetici, role: 'user' }));
    expect(await oturum.girisYap('demo.kullanici', 'x')).toEqual({ tamam: false, hata: 'yetkisiz' });
    expect(m.signOut).toHaveBeenCalledTimes(1);
  });

  it.each([undefined, '', 'BİLİNMEYEN'])('mp %j tanınmıyorsa oturum kapatılır', async (mp) => {
    m.getDoc.mockResolvedValue(belge({ ...yonetici, mp }));
    expect(await oturum.girisYap('demo.mpsiz', 'x')).toEqual({ tamam: false, hata: 'yetkisiz' });
    expect(m.signOut).toHaveBeenCalledTimes(1);
  });

  it('rol alanı hiç yoksa oturum kapatılır', async () => {
    m.getDoc.mockResolvedValue(belge({ mp: 'OFİS' }));
    expect(await oturum.girisYap('x', 'x')).toEqual({ tamam: false, hata: 'yetkisiz' });
  });

  it('"ADMİN" yazımlı rol girebilir', async () => {
    m.getDoc.mockResolvedValue(belge({ ...yonetici, role: 'ADMİN', mp: 'MERKEZ' }));
    const sonuc = await oturum.girisYap('demo.adminbuyuk', 'x');
    expect(sonuc).toMatchObject({ tamam: true, kullanici: { mp: 'MERKEZ', rol: 'admin' } });
    expect(m.signOut).not.toHaveBeenCalled();
  });

  it('Firestore kural reddi → yetkisiz, oturum kapatılır', async () => {
    m.getDoc.mockRejectedValue(firebaseHatasi('permission-denied'));
    const sonuc = await oturum.girisYap('demo.ofis', 'x');
    expect(sonuc).toEqual({ tamam: false, hata: 'yetkisiz' });
    expect(JSON.stringify(sonuc)).not.toContain(HAM_METIN);
    expect(m.signOut).toHaveBeenCalledTimes(1);
  });

  it('Firestore bağlantı hatası → ag, diğer hatalar → yetki_kontrol_edilemedi; ikisinde de oturum kapatılır', async () => {
    m.getDoc.mockRejectedValueOnce(firebaseHatasi('unavailable'));
    expect(await oturum.girisYap('demo.ofis', 'x')).toEqual({ tamam: false, hata: 'ag' });
    m.getDoc.mockRejectedValueOnce(firebaseHatasi('internal'));
    expect(await oturum.girisYap('demo.ofis', 'x')).toEqual({
      tamam: false,
      hata: 'yetki_kontrol_edilemedi',
    });
    expect(m.signOut).toHaveBeenCalledTimes(2);
  });

  it('oturum kapatma hata verse bile sonuç döner, hata fırlatılmaz', async () => {
    m.getDoc.mockResolvedValue(belge(undefined));
    m.signOut.mockRejectedValue(firebaseHatasi('auth/internal-error'));
    await expect(oturum.girisYap('demo.belgesiz', 'x')).resolves.toEqual({
      tamam: false,
      hata: 'yetkisiz',
    });
  });

  it('yanlış şifre ve yetkisiz hesap farklı hata türü döndürür', async () => {
    m.signIn.mockRejectedValueOnce(firebaseHatasi('auth/invalid-credential'));
    const yanlisSifre = await oturum.girisYap('demo.ofis', 'yanlis');
    m.getDoc.mockResolvedValue(belge(undefined));
    const yetkisiz = await oturum.girisYap('demo.belgesiz', 'dogru');
    expect(yanlisSifre).toEqual({ tamam: false, hata: 'kimlik' });
    expect(yetkisiz).toEqual({ tamam: false, hata: 'yetkisiz' });
  });
});

describe('oturumuDinle', () => {
  let tetikle: (kullanici: { uid: string; email: string } | null) => void;
  const olaylar: OturumDurumu[] = [];
  const bildir = (d: OturumDurumu) => olaylar.push(d);

  beforeEach(() => {
    olaylar.length = 0;
    m.onAuth.mockImplementation((_auth, cb) => {
      tetikle = cb;
      return vi.fn();
    });
  });

  const kullanici = { uid: 'u1', email: 'demo.ofis@mesaitakip.com' };

  it('kayıtlı oturum yoksa girişsiz bildirilir', () => {
    oturum.oturumuDinle(bildir);
    tetikle(null);
    expect(olaylar).toEqual([{ durum: 'girissiz', neden: undefined }]);
    expect(m.getDoc).not.toHaveBeenCalled();
  });

  it('kayıtlı oturum varsa users/{uid} yeniden okunur ve yetkili bildirilir', async () => {
    oturum.oturumuDinle(bildir);
    tetikle(kullanici);
    await bekle();
    expect(m.doc).toHaveBeenCalledWith({ ad: 'db' }, 'users', 'u1');
    expect(olaylar).toEqual([
      {
        durum: 'yetkili',
        kullanici: { uid: 'u1', kullaniciAdi: 'demo.ofis', adSoyad: 'Demo Yönetici', mp: 'OFİS', rol: 'admin' },
      },
    ]);
  });

  it('yetki her açılışta yeniden denetlenir: rol sonradan user yapılmışsa oturum kapatılır', async () => {
    oturum.oturumuDinle(bildir);
    tetikle(kullanici);
    await bekle();
    expect(olaylar.at(-1)?.durum).toBe('yetkili');

    m.getDoc.mockResolvedValue(belge({ ...yonetici, role: 'user' }));
    tetikle(kullanici); // sayfa yenilendi
    await bekle();
    expect(m.getDoc).toHaveBeenCalledTimes(2);
    expect(olaylar.at(-1)).toEqual({ durum: 'girissiz', neden: 'yetkisiz' });
    expect(m.signOut).toHaveBeenCalledTimes(1);
  });

  it('kendi kapattığımız oturumun nedeni çıkış olayında korunur', async () => {
    m.getDoc.mockResolvedValue(belge(undefined));
    oturum.oturumuDinle(bildir);
    tetikle(kullanici);
    await bekle();
    tetikle(null); // signOut sonrası Firebase'in gönderdiği olay
    expect(olaylar.at(-1)).toEqual({ durum: 'girissiz', neden: 'yetkisiz' });
  });

  it('kullanıcı çıkış yaparsa neden temizlenir', async () => {
    m.getDoc.mockResolvedValue(belge(undefined));
    oturum.oturumuDinle(bildir);
    tetikle(kullanici);
    await bekle();
    await oturum.cikisYap();
    tetikle(null);
    expect(olaylar.at(-1)).toEqual({ durum: 'girissiz', neden: undefined });
  });

  it('geçici okuma hatasında oturum kapatılmaz ama panel açılmaz', async () => {
    m.getDoc.mockRejectedValue(firebaseHatasi('unavailable'));
    oturum.oturumuDinle(bildir);
    tetikle(kullanici);
    await bekle();
    expect(olaylar.at(-1)).toEqual({ durum: 'girissiz', neden: 'kontrol_edilemedi' });
    expect(m.signOut).not.toHaveBeenCalled();
  });

  it('girisYap sürerken gelen olay yok sayılır (çift okuma ve titreme olmaz)', async () => {
    let bitir!: (v: unknown) => void;
    m.signIn.mockReturnValue(new Promise((r) => (bitir = r)));
    oturum.oturumuDinle(bildir);
    const giris = oturum.girisYap('demo.ofis', 'x');
    tetikle(kullanici);
    await bekle();
    expect(olaylar).toEqual([]);
    expect(m.getDoc).not.toHaveBeenCalled();
    bitir({ user: { uid: 'u1' } });
    await giris;
    expect(m.getDoc).toHaveBeenCalledTimes(1);
  });

  it('eski bir olayın geç biten okuması yeni olayın sonucunu ezmez', async () => {
    let eskiBitir!: (v: unknown) => void;
    m.getDoc
      .mockReturnValueOnce(new Promise((r) => (eskiBitir = r)))
      .mockResolvedValueOnce(belge({ ...yonetici, role: 'user' }));
    oturum.oturumuDinle(bildir);
    tetikle(kullanici);
    tetikle(kullanici);
    await bekle();
    eskiBitir(belge(yonetici)); // eski okuma "yetkili" derdi
    await bekle();
    expect(olaylar.map((o) => o.durum)).toEqual(['girissiz']);
  });
});
