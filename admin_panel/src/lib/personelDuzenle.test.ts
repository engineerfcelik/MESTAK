import { describe, expect, it } from 'vitest';
import {
  degisenAlanlar,
  formuOlustur,
  kaydetmeHazirla,
  mpKilidi,
  rolKilidi,
  type FormDegerleri,
} from './personelDuzenle';
import { personelKaydiOlustur } from './personel';

const ofis = { uid: 'u-ofis', role: 'admin', mp: 'OFİS' };
const merkez = { uid: 'u-merkez', role: 'admin', mp: 'MERKEZ' };
const bakim = { uid: 'u-bakim', role: 'admin', mp: 'BAKIM' };

const veri = (ek: Record<string, unknown> = {}) => ({
  adi: 'Deneme',
  soyadi: 'Kişi',
  sicil: 800001,
  phone: '05000001001',
  unvan: 'TEKNİSYEN',
  'bölge': 'KARABÜK',
  dom: 'DOM-1',
  mp: 'MERKEZ',
  om: 'KARABÜK OM',
  role: 'user',
  yaka: 'mavi',
  ...ek,
});
const kayit = (ek: Record<string, unknown> = {}, id = 'k1') => personelKaydiOlustur(id, veri(ek));

/** Formu açar, verilen alanları değiştirir. */
function dene(
  yonetici: typeof ofis,
  k: ReturnType<typeof kayit>,
  degisim: Partial<FormDegerleri>,
) {
  const bas = formuOlustur(k);
  return kaydetmeHazirla(yonetici, k, bas, { ...bas, ...degisim });
}

describe('formuOlustur', () => {
  it('kayıttaki değerleri metin olarak getirir; tanınmayan MP/OM/rol boş kalır', () => {
    const f = formuOlustur(kayit({ mp: 'BİLİNMEYEN MP', om: 'X', role: 'misafir' }));
    expect(f.sicil).toBe('800001');
    expect(f.bolge).toBe('KARABÜK');
    expect(f.mp).toBe('');
    expect(f.om).toBe('');
    expect(f.role).toBe('');
  });
  it('"OVACIK MP" ve sonu satır sonlu OM standart değere çevrilir', () => {
    const f = formuOlustur(kayit({ mp: 'OVACIK MP', om: 'KARABÜK OM\n' }));
    expect(f.mp).toBe('OVACIK');
    expect(f.om).toBe('KARABÜK OM');
  });
});

describe('değişiklik yok', () => {
  it('formu değiştirmeden kaydedilemez', () => {
    const k = kayit();
    const s = kaydetmeHazirla(ofis, k, formuOlustur(k), formuOlustur(k));
    expect(s).toMatchObject({ tamam: false, neden: 'degisiklik-yok' });
  });
  it('yalnızca boşluk farkı ve yazım farkı (OVACIK MP → OVACIK) değişiklik sayılmaz', () => {
    const k = kayit({ mp: 'OVACIK MP', om: 'KARABÜK OM\n' });
    const bas = formuOlustur(k);
    expect(degisenAlanlar(bas, { ...bas, adi: ' Deneme ', mp: 'OVACIK MP', om: 'KARABÜK OM' })).toEqual([]);
  });
});

describe('yalnızca değişen alanlar yazılır', () => {
  it('tek alan değişince yalnızca o alan döner (setDoc benzeri tam belge yok)', () => {
    const s = dene(ofis, kayit(), { adi: 'Yeni' });
    expect(s).toMatchObject({ tamam: true, alanlar: { adi: 'Yeni' } });
    if (s.tamam) expect(Object.keys(s.alanlar)).toEqual(['adi']);
  });
  it('createdAt, yaka, aktif ve bilinmeyen alanlar hiçbir zaman yazılacaklar arasında olmaz', () => {
    const s = dene(ofis, kayit({ createdAt: 1, aktif: false, tuhaf: 'x' }), { adi: 'Yeni', soyadi: 'Y', unvan: 'Z' });
    if (!s.tamam) throw new Error('hazır olmalı');
    for (const yasak of ['createdAt', 'yaka', 'aktif', 'tuhaf', 'id']) expect(s.alanlar).not.toHaveProperty(yasak);
  });
  it('"bölge" Türkçe ö ile yazılır', () => {
    const s = dene(ofis, kayit(), { bolge: 'EFLANİ' });
    if (!s.tamam) throw new Error('hazır olmalı');
    expect(s.alanlar).toEqual({ 'bölge': 'EFLANİ' });
    expect(Object.keys(s.alanlar)).not.toContain('bolge');
  });
  it('alan değerleri kırpılır', () => {
    const s = dene(ofis, kayit(), { adi: '  Ali  ' });
    expect(s).toMatchObject({ tamam: true, alanlar: { adi: 'Ali' } });
  });
});

describe('sicil', () => {
  it('sayı olarak kayıtlı sicil SAYI (int) olarak yazılır', () => {
    const s = dene(ofis, kayit(), { sicil: ' 800123 ' });
    if (!s.tamam) throw new Error('hazır olmalı');
    expect(s.alanlar.sicil).toBe(800123);
    expect(typeof s.alanlar.sicil).toBe('number');
  });
  it('belgede metin olarak duran sicil metin kalır (tip korunur)', () => {
    const s = dene(ofis, kayit({ sicil: '800001' }), { sicil: '800123' });
    if (!s.tamam) throw new Error('hazır olmalı');
    expect(s.alanlar.sicil).toBe('800123');
  });
  it('belgede sicil yoksa sayı olarak yazılır', () => {
    const k = personelKaydiOlustur('k9', { adi: 'A', soyadi: 'B', mp: 'MERKEZ' });
    const s = dene(ofis, k, { sicil: '42' });
    if (!s.tamam) throw new Error('hazır olmalı');
    expect(s.alanlar.sicil).toBe(42);
  });
  it.each(['abc', '12a', '-5', '0', '1.5', '', '1e3', '99999999999999999999'])('"%s" reddedilir', (g) => {
    const s = dene(ofis, kayit(), { sicil: g });
    expect(s).toMatchObject({ tamam: false, neden: 'dogrulama' });
    if (!s.tamam) expect(s.hatalar.sicil).toBeTruthy();
  });
});

describe('ad, soyad, telefon', () => {
  it('boş ad veya soyad reddedilir', () => {
    expect(dene(ofis, kayit(), { adi: '   ' })).toMatchObject({ tamam: false, neden: 'dogrulama' });
    const s = dene(ofis, kayit(), { soyadi: '' });
    if (s.tamam) throw new Error('reddedilmeli');
    expect(s.hatalar.soyadi).toBe('Soyad boş olamaz.');
  });
  it('telefon boş olabilir ve boş yazılır', () => {
    const s = dene(ofis, kayit(), { phone: '' });
    expect(s).toMatchObject({ tamam: true, alanlar: { phone: '' } });
  });
  it('telefon ayraçlardan arındırılarak yazılır', () => {
    const s = dene(ofis, kayit(), { phone: '0500 000 10 03' });
    expect(s).toMatchObject({ tamam: true, alanlar: { phone: '05000001003' } });
    expect(dene(ofis, kayit(), { phone: '+90 (500) 000-10-03' })).toMatchObject({
      tamam: true,
      alanlar: { phone: '+905000001003' },
    });
  });
  it.each(['123', 'abcdefghijk', '0500 000 10 0x', '05000001003123456'])('geçersiz telefon "%s" reddedilir', (g) => {
    expect(dene(ofis, kayit(), { phone: g })).toMatchObject({ tamam: false, neden: 'dogrulama' });
  });
  it('değişmeyen geçersiz alan kaydı engellemez (eski bozuk kayıtlar düzenlenebilir)', () => {
    const k = personelKaydiOlustur('k9', { adi: 'Eksik', mp: 'BAKIM' });
    const s = dene(bakim, k, { unvan: 'ŞEF' });
    expect(s.tamam).toBe(true);
  });
});

describe('unvan', () => {
  it('belgede unvan yoksa ve boş bırakılırsa bile başka bir kayıtla birlikte boş metin yazılır', () => {
    const k = personelKaydiOlustur('k9', { adi: 'Eksik', soyadi: 'Kayıt', mp: 'BAKIM' });
    expect(k.unvanVar).toBe(false);
    const s = dene(bakim, k, { adi: 'Yeni' });
    if (!s.tamam) throw new Error('hazır olmalı');
    expect(s.alanlar).toEqual({ adi: 'Yeni', unvan: '' });
  });
  it('belgede unvan varsa kendiliğinden eklenmez', () => {
    const s = dene(ofis, kayit(), { adi: 'Yeni' });
    if (!s.tamam) throw new Error('hazır olmalı');
    expect(s.alanlar).not.toHaveProperty('unvan');
  });
  it('unvan boş metne çekilebilir; alan silinmez, "" yazılır', () => {
    const s = dene(ofis, kayit(), { unvan: '' });
    if (!s.tamam) throw new Error('hazır olmalı');
    expect(s.alanlar).toEqual({ unvan: '' });
  });
  it('unvan yoksa ve kullanıcı unvan yazarsa yazdığı değer gider', () => {
    const k = personelKaydiOlustur('k9', { adi: 'A', soyadi: 'B', mp: 'BAKIM' });
    const s = dene(bakim, k, { unvan: 'ŞEF' });
    if (!s.tamam) throw new Error('hazır olmalı');
    expect(s.alanlar).toEqual({ unvan: 'ŞEF' });
  });
});

describe('MP, OM ve rol: standart değer', () => {
  it('"OVACIK MP" kaydı başka MP\'ye alınırken standart değer yazılır', () => {
    const s = dene(ofis, kayit({ mp: 'OVACIK MP' }), { mp: 'YENİCE MP' });
    expect(s).toMatchObject({ tamam: true, alanlar: { mp: 'YENİCE MP' } });
  });
  it('listede olmayan MP, OM ve rol reddedilir', () => {
    expect(dene(ofis, kayit(), { mp: 'BAŞKA' })).toMatchObject({ tamam: false });
    expect(dene(ofis, kayit(), { om: 'DENEME OM' })).toMatchObject({ tamam: false });
    expect(dene(ofis, kayit(), { role: 'ADMİN' })).toMatchObject({ tamam: false });
    expect(dene(ofis, kayit(), { role: 'Admin ' })).toMatchObject({ tamam: false });
  });
  it('rol küçük harfle (user/admin) yazılır', () => {
    const s = dene(ofis, kayit(), { role: 'admin' });
    expect(s).toMatchObject({ tamam: true, alanlar: { role: 'admin' } });
  });
  it('tanınmayan MP\'li kayıtta MP seçilirse standart değer yazılır', () => {
    const s = dene(ofis, kayit({ mp: 'BİLİNMEYEN MP' }), { mp: 'BAKIM' });
    expect(s).toMatchObject({ tamam: true, alanlar: { mp: 'BAKIM' } });
  });
});

describe('yetki', () => {
  it('MERKEZ yöneticisi birini OFİS yapamaz', () => {
    const s = dene(merkez, kayit({ mp: 'MERKEZ' }), { mp: 'OFİS' });
    expect(s).toMatchObject({ tamam: false, neden: 'yetki' });
    if (!s.tamam) expect(s.ihlaller.map((i) => i.kod)).toContain('MP_ATANAMAZ');
  });
  it('MERKEZ yöneticisi MERKEZ ↔ OVACIK atayabilir, BAKIM atayamaz', () => {
    expect(dene(merkez, kayit({ mp: 'MERKEZ' }), { mp: 'OVACIK' }).tamam).toBe(true);
    expect(dene(merkez, kayit({ mp: 'MERKEZ' }), { mp: 'BAKIM' }).tamam).toBe(false);
  });
  it('OFİS dışı yönetici rol değiştiremez', () => {
    const s = dene(merkez, kayit({ mp: 'MERKEZ' }), { role: 'admin' });
    expect(s).toMatchObject({ tamam: false, neden: 'yetki' });
    if (!s.tamam) expect(s.ihlaller.map((i) => i.kod)).toEqual(['ROL_YETKISI_YOK']);
  });
  it('OFİS yöneticisi rol değiştirebilir', () => {
    expect(dene(ofis, kayit({ mp: 'BAKIM' }), { role: 'admin' }).tamam).toBe(true);
  });
  it('kapsam dışı kayıt düzenlenemez', () => {
    expect(dene(bakim, kayit({ mp: 'MERKEZ' }), { adi: 'Yeni' })).toMatchObject({ tamam: false, neden: 'yetki' });
  });
  it('kimse kendi rol ve MP bilgisini değiştiremez (OFİS dahil)', () => {
    const kendi = kayit({ mp: 'OFİS', role: 'admin' }, ofis.uid);
    expect(dene(ofis, kendi, { role: 'user' })).toMatchObject({ tamam: false, neden: 'yetki' });
    expect(dene(ofis, kendi, { mp: 'BAKIM' })).toMatchObject({ tamam: false, neden: 'yetki' });
  });
  it('kendi kaydında ad gibi diğer alanlar değiştirilebilir', () => {
    const kendi = kayit({ mp: 'OFİS', role: 'admin' }, ofis.uid);
    expect(dene(ofis, kendi, { adi: 'Yeni' }).tamam).toBe(true);
  });
  it('yönetici olmayan hiçbir şey kaydedemez', () => {
    const kullanici = { uid: 'x', role: 'user', mp: 'MERKEZ' };
    expect(dene(kullanici, kayit(), { adi: 'Yeni' })).toMatchObject({ tamam: false, neden: 'yetki' });
  });
});

describe('onaylar', () => {
  it('MP değişince eski → yeni ve yeni kapsam ile onay istenir', () => {
    const s = dene(ofis, kayit({ mp: 'BAKIM' }), { mp: 'MERKEZ' });
    if (!s.tamam) throw new Error('hazır olmalı');
    expect(s.onaylar).toEqual([{ tur: 'mp', eski: 'BAKIM', yeni: 'MERKEZ', yeniKapsam: ['MERKEZ', 'OVACIK'] }]);
  });
  it('rol değişikliği ayrı onay üretir; ikisi birlikte değişirse iki onay vardır', () => {
    const s = dene(ofis, kayit({ mp: 'BAKIM' }), { mp: 'EFLANİ MP', role: 'admin' });
    if (!s.tamam) throw new Error('hazır olmalı');
    expect(s.onaylar.map((o) => o.tur)).toEqual(['mp', 'role']);
  });
  it('MP/rol dışı değişiklikte onay yoktur', () => {
    const s = dene(ofis, kayit(), { adi: 'Yeni' });
    if (!s.tamam) throw new Error('hazır olmalı');
    expect(s.onaylar).toEqual([]);
  });
});

describe('alan kilitleri', () => {
  it('OFİS dışı: rol kilitli ve neden yazılı', () => {
    expect(rolKilidi(merkez, { id: 'k1' })).toEqual({
      kilitli: true,
      neden: 'Rolü yalnızca OFİS yöneticisi değiştirebilir.',
    });
  });
  it('OFİS: başkasının rolü açık, kendi rolü kilitli', () => {
    expect(rolKilidi(ofis, { id: 'k1' }).kilitli).toBe(false);
    expect(rolKilidi(ofis, { id: ofis.uid }).kilitli).toBe(true);
  });
  it('kendi MP bilgisi kilitli, başkasınınki açık', () => {
    expect(mpKilidi(merkez, { id: merkez.uid }).kilitli).toBe(true);
    expect(mpKilidi(merkez, { id: 'k1' }).kilitli).toBe(false);
  });
});
