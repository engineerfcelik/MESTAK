import { describe, expect, it } from 'vitest';
import {
  authHatasiniCevir,
  firestoreHatasiniCevir,
  girisHataMetni,
  kullaniciAdiniEpostadanAl,
  kullaniciAdiniEpostayaCevir,
  yetkiDegerlendir,
  type GirisHataKodu,
} from './oturum';

describe('kullaniciAdiniEpostayaCevir', () => {
  it('trim + küçük harf yapıp @mesaitakip.com ekler', () => {
    expect(kullaniciAdiniEpostayaCevir('demo.ofis')).toEqual({
      tamam: true,
      kullaniciAdi: 'demo.ofis',
      eposta: 'demo.ofis@mesaitakip.com',
    });
    expect(kullaniciAdiniEpostayaCevir('  Demo.OFIS \n')).toMatchObject({
      tamam: true,
      eposta: 'demo.ofis@mesaitakip.com',
    });
  });

  it('Türkçe karakterler mobil uygulamadaki gibi olduğu gibi kalır (yalnızca A–Z küçülür)', () => {
    const sonuc = (g: string) => (kullaniciAdiniEpostayaCevir(g) as { kullaniciAdi: string }).kullaniciAdi;
    expect(sonuc('ALİ')).toBe('alİ');
    expect(sonuc('ÇAĞLA.Demo')).toBe('ÇaĞla.demo');
    expect(sonuc('Işıl')).toBe('işıl');
    // 'İ' iki karaktere ayrışmaz: mobilin gönderdiği tek karakterlik değerle aynı kalır
    expect([...sonuc('İ')]).toHaveLength(1);
  });

  it.each(['', '   ', '\n\t'])('%j → bos_ad', (girdi) =>
    expect(kullaniciAdiniEpostayaCevir(girdi)).toEqual({ tamam: false, hata: 'bos_ad' }),
  );

  it.each(['ali@mesaitakip.com', 'ali@', '@ali', ' a@b '])('%j → eposta_girilmis', (girdi) =>
    expect(kullaniciAdiniEpostayaCevir(girdi)).toEqual({ tamam: false, hata: 'eposta_girilmis' }),
  );

  it('iç boşluk içeren ad geçersiz sayılır', () => {
    expect(kullaniciAdiniEpostayaCevir('ali veli')).toEqual({ tamam: false, hata: 'gecersiz_ad' });
  });
});

describe('kullaniciAdiniEpostadanAl', () => {
  it('@ öncesini döndürür; boş değerde boş metin', () => {
    expect(kullaniciAdiniEpostadanAl('demo.ofis@mesaitakip.com')).toBe('demo.ofis');
    expect(kullaniciAdiniEpostadanAl(null)).toBe('');
    expect(kullaniciAdiniEpostadanAl(undefined)).toBe('');
  });
});

describe('yetkiDegerlendir', () => {
  const gecerli = { role: 'admin', mp: 'OFİS', adi: 'Demo', soyadi: 'Yönetici' };

  it('admin + tanınan MP → yetkili; ad soyad birleştirilir, MP normalize edilir', () => {
    expect(yetkiDegerlendir('u1', 'demo.ofis', { ...gecerli, mp: 'ofis\n' })).toEqual({
      uid: 'u1',
      kullaniciAdi: 'demo.ofis',
      adSoyad: 'Demo Yönetici',
      mp: 'OFİS',
      rol: 'admin',
    });
  });

  it('"ADMİN" yazımlı rol de yetkilidir', () => {
    expect(yetkiDegerlendir('u1', 'x', { ...gecerli, role: 'ADMİN' })).not.toBeNull();
  });

  it('ad soyad yoksa kullanıcı adına düşer', () => {
    expect(yetkiDegerlendir('u1', 'demo.ofis', { role: 'admin', mp: 'OFİS' })?.adSoyad).toBe(
      'demo.ofis',
    );
  });

  it('belge yoksa null', () => {
    expect(yetkiDegerlendir('u1', 'x', undefined)).toBeNull();
  });

  it.each([undefined, null, '', 'user', 'moderator', 5])('rol %j → null', (role) =>
    expect(yetkiDegerlendir('u1', 'x', { ...gecerli, role })).toBeNull(),
  );

  it.each([undefined, null, '', 'BİLİNMEYEN', 7])('mp %j → null', (mp) =>
    expect(yetkiDegerlendir('u1', 'x', { ...gecerli, mp })).toBeNull(),
  );

  it('uid boşsa null', () => {
    expect(yetkiDegerlendir('', 'x', gecerli)).toBeNull();
  });
});

describe('hata eşlemeleri', () => {
  it.each([
    'auth/invalid-credential',
    'auth/invalid-login-credentials',
    'auth/wrong-password',
    'auth/user-not-found',
    'auth/invalid-email',
    'auth/user-disabled',
  ])('%s → kimlik (hesabın varlığı belli edilmez)', (kod) =>
    expect(authHatasiniCevir(kod)).toBe('kimlik'),
  );

  it('ağ, çok deneme ve bilinmeyen kodlar', () => {
    expect(authHatasiniCevir('auth/network-request-failed')).toBe('ag');
    expect(authHatasiniCevir('auth/too-many-requests')).toBe('cok_deneme');
    expect(authHatasiniCevir('auth/internal-error')).toBe('bilinmeyen');
    expect(authHatasiniCevir(undefined)).toBe('bilinmeyen');
  });

  it('Firestore kural reddi yetkisizlik, bağlantı sorunu ağ hatası sayılır', () => {
    expect(firestoreHatasiniCevir('permission-denied')).toBe('yetkisiz');
    expect(firestoreHatasiniCevir('unauthenticated')).toBe('yetkisiz');
    expect(firestoreHatasiniCevir('unavailable')).toBe('ag');
    expect(firestoreHatasiniCevir('deadline-exceeded')).toBe('ag');
    expect(firestoreHatasiniCevir('internal')).toBe('yetki_kontrol_edilemedi');
    expect(firestoreHatasiniCevir(undefined)).toBe('yetki_kontrol_edilemedi');
  });
});

describe('girisHataMetni', () => {
  const kodlar: GirisHataKodu[] = [
    'bos_ad',
    'eposta_girilmis',
    'gecersiz_ad',
    'bos_sifre',
    'kimlik',
    'yetkisiz',
    'ag',
    'cok_deneme',
    'yetki_kontrol_edilemedi',
    'bilinmeyen',
  ];

  it.each(kodlar)('%s için Türkçe, ham hata içermeyen metin vardır', (kod) => {
    const { baslik, ayrinti } = girisHataMetni(kod);
    expect(baslik.length).toBeGreaterThan(0);
    expect(`${baslik} ${ayrinti}`).not.toMatch(/auth\/|firebase|exception|error|permission/i);
  });

  it('yanlış şifre ve yetkisiz hesap için gösterilen metinler ayrıdır', () => {
    expect(girisHataMetni('kimlik').baslik).toBe('Kullanıcı adı veya şifre hatalı');
    expect(girisHataMetni('yetkisiz').baslik).toBe('Bu hesabın panele erişim yetkisi yok');
    expect(girisHataMetni('kimlik')).not.toEqual(girisHataMetni('yetkisiz'));
  });

  it('kimlik mesajı hesabın varlığına dair ipucu vermez', () => {
    const { baslik, ayrinti } = girisHataMetni('kimlik');
    expect(`${baslik} ${ayrinti}`).not.toMatch(/bulunamad|kayıtlı değil|yok/i);
  });
});
