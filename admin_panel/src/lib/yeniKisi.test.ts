import { describe, expect, it } from 'vitest';
import { BOS_YENI_KISI, sicilKayitlidaVarMi, yeniKisiHazirla, yeniKisiKirliMi, type YeniKisiFormu } from './yeniKisi';
import { personelKaydiOlustur } from './personel';

const ofis = { uid: 'u-ofis', role: 'admin', mp: 'OFİS' };
const merkez = { uid: 'u-merkez', role: 'admin', mp: 'MERKEZ' };
const bakim = { uid: 'u-bakim', role: 'admin', mp: 'BAKIM' };

const form = (ek: Partial<YeniKisiFormu> = {}): YeniKisiFormu => ({
  ...BOS_YENI_KISI,
  adi: 'Yeni',
  soyadi: 'Kişi',
  sicil: '900001',
  mp: 'MERKEZ',
  om: 'KARABÜK OM',
  ...ek,
});
const kayit = (id: string, veri: Record<string, unknown>) => personelKaydiOlustur(id, veri);

function hazir(yonetici = ofis, f = form(), kayitlar = [] as ReturnType<typeof kayit>[]) {
  const s = yeniKisiHazirla(yonetici, f, kayitlar);
  if (!s.tamam) throw new Error(`hazır olmalıydı: ${JSON.stringify(s.hatalar)}`);
  return s.belge;
}

describe('yeniKisiHazirla: alan seti (lib/home_page.dart ile birebir)', () => {
  it('tam olarak mobildeki 11 alan yazılır (createdAt veri katmanında eklenir)', () => {
    const b = hazir();
    expect(Object.keys(b).sort()).toEqual(
      ['adi', 'soyadi', 'sicil', 'phone', 'unvan', 'mp', 'bölge', 'dom', 'om', 'role', 'yaka'].sort(),
    );
  });
  it('tüm değerler doğru: rol user, yaka MAVİ, "bölge" ö ile', () => {
    const b = hazir(ofis, form({ phone: '0500 000 10 03', unvan: 'TEKNİSYEN', bolge: 'KARABÜK', dom: 'DOM-1' }));
    expect(b).toEqual({
      adi: 'Yeni',
      soyadi: 'Kişi',
      sicil: 900001,
      phone: '05000001003',
      unvan: 'TEKNİSYEN',
      mp: 'MERKEZ',
      'bölge': 'KARABÜK',
      dom: 'DOM-1',
      om: 'KARABÜK OM',
      role: 'user',
      yaka: 'MAVİ',
    });
  });
  it('isteğe bağlı alanlar boşsa bile (ünvan dahil) boş metin olarak yazılır, alan eksik kalmaz', () => {
    const b = hazir();
    expect(b.unvan).toBe('');
    expect(b.phone).toBe('');
    expect(b['bölge']).toBe('');
    expect(b.dom).toBe('');
    for (const v of Object.values(b)) expect(v).not.toBeUndefined();
  });
  it('sicil SAYI olarak yazılır', () => {
    const b = hazir(ofis, form({ sicil: ' 900123 ' }));
    expect(b.sicil).toBe(900123);
    expect(typeof b.sicil).toBe('number');
  });
  it('metinler kırpılır', () => {
    expect(hazir(ofis, form({ adi: '  Ali  ', unvan: ' ŞEF ' }))).toMatchObject({ adi: 'Ali', unvan: 'ŞEF' });
  });
});

describe('rol sabit: admin verilemez', () => {
  it('form rol alanı içermez; belge her zaman role:"user"', () => {
    expect(Object.keys(BOS_YENI_KISI)).not.toContain('role');
    expect(hazir(ofis).role).toBe('user');
    expect(hazir(merkez).role).toBe('user');
  });
});

describe('doğrulama', () => {
  it.each([
    ['adi', ''],
    ['soyadi', '  '],
    ['sicil', ''],
    ['sicil', 'abc'],
    ['sicil', '0'],
    ['sicil', '-3'],
    ['sicil', '1.5'],
    ['mp', ''],
    ['om', ''],
    ['phone', '12'],
  ] as const)('%s = "%s" reddedilir', (alan, deger) => {
    const s = yeniKisiHazirla(ofis, form({ [alan]: deger }), []);
    expect(s.tamam).toBe(false);
    if (!s.tamam) expect(Object.keys(s.hatalar).length).toBeGreaterThan(0);
  });
  it('listede olmayan MP ve OM reddedilir', () => {
    expect(yeniKisiHazirla(ofis, form({ mp: 'BAŞKA' }), []).tamam).toBe(false);
    expect(yeniKisiHazirla(ofis, form({ om: 'X OM' }), []).tamam).toBe(false);
    expect(yeniKisiHazirla(ofis, form({ mp: 'OVACIK MP' }), []).tamam).toBe(false);
  });
});

describe('kapsam: MP yalnızca atanabilir MP\'lerden', () => {
  it('MERKEZ yöneticisi BAKIM\'a veya OFİS\'e kişi ekleyemez', () => {
    for (const mp of ['BAKIM', 'OFİS', 'YENİCE MP']) {
      const s = yeniKisiHazirla(merkez, form({ mp }), []);
      expect(s.tamam, mp).toBe(false);
      if (!s.tamam) {
        expect(s.ihlaller.map((i) => i.kod)).toContain('MP_ATANAMAZ');
        expect(s.hatalar.mp).toBeTruthy();
      }
    }
  });
  it('MERKEZ yöneticisi MERKEZ ve OVACIK\'a ekleyebilir', () => {
    expect(yeniKisiHazirla(merkez, form({ mp: 'MERKEZ' }), []).tamam).toBe(true);
    expect(yeniKisiHazirla(merkez, form({ mp: 'OVACIK' }), []).tamam).toBe(true);
  });
  it('BAKIM yalnızca BAKIM\'a; OFİS her MP\'ye ekleyebilir', () => {
    expect(yeniKisiHazirla(bakim, form({ mp: 'BAKIM' }), []).tamam).toBe(true);
    expect(yeniKisiHazirla(bakim, form({ mp: 'MERKEZ' }), []).tamam).toBe(false);
    for (const mp of ['MERKEZ', 'BAKIM', 'OFİS', 'OVACIK', 'EFLANİ MP']) {
      expect(yeniKisiHazirla(ofis, form({ mp }), []).tamam, mp).toBe(true);
    }
  });
  it('yönetici olmayan ekleyemez', () => {
    expect(yeniKisiHazirla({ uid: 'x', role: 'user', mp: 'OFİS' }, form(), []).tamam).toBe(false);
  });
});

describe('yinelenen sicil', () => {
  const liste = [
    kayit('a', { adi: 'Var', soyadi: 'Olan', sicil: 800001, mp: 'MERKEZ' }),
    kayit('b', { adi: 'Metin', soyadi: 'Sicil', sicil: '800002', mp: 'MERKEZ' }),
    kayit('c', { adi: 'Eksik', mp: 'MERKEZ' }),
  ];
  it('listedeki sicil (sayı ya da metin olarak kayıtlı) engellenir ve kişinin adı uyarıda yer alır', () => {
    for (const sicil of ['800001', '800002']) {
      const s = yeniKisiHazirla(ofis, form({ sicil }), liste);
      expect(s.tamam).toBe(false);
      if (!s.tamam) expect(s.hatalar.sicil).toContain('zaten kayıtlı');
    }
    const s = yeniKisiHazirla(ofis, form({ sicil: '800001' }), liste);
    if (!s.tamam) expect(s.hatalar.sicil).toContain('Var Olan');
  });
  it('sicili olmayan kayıt hiçbir sicille eşleşmez', () => {
    expect(sicilKayitlidaVarMi(liste, 0)).toBeNull();
    expect(yeniKisiHazirla(ofis, form({ sicil: '900001' }), liste).tamam).toBe(true);
  });
  it('SINIR: yalnızca verilen (panelin görebildiği) kayıtlara bakar; kapsam dışı kayıttaki aynı sicil yakalanmaz', () => {
    const gorulenler = [liste[0]]; // örn. MERKEZ yöneticisinin görebildikleri
    const gorulmeyen = kayit('z', { adi: 'Kapsam', soyadi: 'Dışı', sicil: 777777, mp: 'BAKIM' });
    expect(sicilKayitlidaVarMi([gorulmeyen], 777777)).not.toBeNull();
    expect(sicilKayitlidaVarMi(gorulenler, 777777)).toBeNull();
    expect(yeniKisiHazirla(merkez, form({ sicil: '777777', mp: 'MERKEZ' }), gorulenler).tamam).toBe(true);
  });
});

describe('yeniKisiKirliMi (pencere kapatılırken onay)', () => {
  const baslangic: YeniKisiFormu = { ...BOS_YENI_KISI, mp: 'BAKIM', om: 'KARABÜK OM' };
  it('açıldığındaki haliyle aynıysa temiz (önceden seçili MP/OM değişiklik sayılmaz)', () => {
    expect(yeniKisiKirliMi({ ...baslangic }, baslangic)).toBe(false);
  });
  it('yalnızca boşluk eklenmişse temiz', () => {
    expect(yeniKisiKirliMi({ ...baslangic, adi: '   ' }, baslangic)).toBe(false);
  });
  it('herhangi bir alan yarım doluysa kirli', () => {
    for (const alan of ['adi', 'soyadi', 'sicil', 'phone', 'unvan', 'bolge', 'dom'] as const) {
      expect(yeniKisiKirliMi({ ...baslangic, [alan]: 'x' }, baslangic), alan).toBe(true);
    }
  });
  it('MP veya OM seçimi değiştiyse kirli', () => {
    expect(yeniKisiKirliMi({ ...baslangic, mp: 'MERKEZ' }, baslangic)).toBe(true);
    expect(yeniKisiKirliMi({ ...baslangic, om: '' }, baslangic)).toBe(true);
  });
  it('doldurulup silinen alan tekrar temiz', () => {
    expect(yeniKisiKirliMi({ ...baslangic, adi: '' }, baslangic)).toBe(false);
  });
});
