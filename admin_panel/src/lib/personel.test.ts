import { describe, expect, it } from 'vitest';
import {
  ara,
  filtrele,
  filtreVarMi,
  kapsamdakiler,
  listeyiHazirla,
  personelKaydiOlustur,
  sirala,
  telefonuBicimle,
  telefonuMaskele,
  VARSAYILAN_FILTRELER,
  type PersonelKaydi,
} from './personel';

// Hepsi sahte (demo) veridir.
const kayit = (id: string, veri: Record<string, unknown>): PersonelKaydi => personelKaydiOlustur(id, veri);
const tam = (id: string, adi: string, soyadi: string, mp: unknown, ekstra: Record<string, unknown> = {}) =>
  kayit(id, { adi, soyadi, mp, om: 'KARABÜK OM', role: 'user', sicil: 800000 + Number(id.replace(/\D/g, '') || 0), ...ekstra });

describe('personelKaydiOlustur (veri temizleme)', () => {
  it('mp ve om değerlerini trim eder, tanınan karşılığını çıkarır', () => {
    const k = kayit('a', { adi: 'Demo', soyadi: 'Kişi', mp: ' merkez\n', om: 'KARABÜK OM\n', role: 'user' });
    expect(k.mpHam).toBe('merkez');
    expect(k.mp).toBe('MERKEZ');
    expect(k.omHam).toBe('KARABÜK OM');
    expect(k.om).toBe('KARABÜK OM');
  });

  it('"OVACIK MP" yazımı OVACIK olarak tanınır', () => {
    expect(kayit('a', { mp: 'OVACIK MP' }).mp).toBe('OVACIK');
  });

  it('tanınmayan MP ve rolü gizlemez; ham değeri korur, tanınan karşılığı null olur', () => {
    const k = kayit('a', { adi: 'Demo', mp: 'BİLİNMEYEN MP', role: 'misafir' });
    expect(k.mp).toBeNull();
    expect(k.mpHam).toBe('BİLİNMEYEN MP');
    expect(k.rol).toBeNull();
    expect(k.rolHam).toBe('misafir');
  });

  it('"ADMİN" yazımlı rol admin olarak tanınır', () => {
    expect(kayit('a', { role: 'ADMİN' }).rol).toBe('admin');
  });

  it('eksik alanlı kayıt hata vermez; alanlar boş metin olur', () => {
    const k = kayit('x', {});
    expect(k).toMatchObject({
      id: 'x',
      adSoyad: '',
      sicil: '',
      telefon: '',
      mpHam: '',
      mp: null,
      om: null,
      rol: null,
      durum: 'aktif',
    });
  });

  it('sayı olarak saklanan sicil metne çevrilir; "bölge" alanı okunur', () => {
    const k = kayit('a', { sicil: 800001, 'bölge': ' KARABÜK ', dom: 'DOM-1', phone: '05000001003' });
    expect(k.sicil).toBe('800001');
    expect(k.bolge).toBe('KARABÜK');
    expect(k.dom).toBe('DOM-1');
    expect(k.telefon).toBe('05000001003');
  });

  it('ad ve soyad temizlenip birleştirilir; biri yoksa tek parça kalır', () => {
    expect(kayit('a', { adi: ' Işıl ', soyadi: '\nDemoğlu ' }).adSoyad).toBe('Işıl Demoğlu');
    expect(kayit('a', { adi: 'Yalnız' }).adSoyad).toBe('Yalnız');
  });

  it('aktif alanı yoksa Aktif, yalnızca aktif:false ise Pasif sayılır', () => {
    expect(kayit('a', {}).durum).toBe('aktif');
    expect(kayit('a', { aktif: true }).durum).toBe('aktif');
    expect(kayit('a', { aktif: false }).durum).toBe('pasif');
  });

  it('metin olmayan değerler boş metin olur', () => {
    const k = kayit('a', { adi: null, soyadi: {}, mp: 5, role: [], phone: undefined });
    expect(k.adSoyad).toBe('');
    expect(k.mp).toBeNull();
  });

  it('kullanıcı adı yalnızca belgede varsa dolar', () => {
    expect(kayit('a', { kullaniciAdi: 'demo.kisi' }).kullaniciAdi).toBe('demo.kisi');
    expect(kayit('a', {}).kullaniciAdi).toBe('');
  });
});

describe('ara', () => {
  const liste = [
    tam('1', 'Işıl', 'Demoğlu', 'MERKEZ'),
    tam('2', 'İlker', 'Örnekçi', 'BAKIM'),
    tam('3', 'Çağla', 'Sahteoğlu', 'MERKEZ'),
    tam('4', 'Şule', 'Denemeli', 'OFİS'),
    tam('5', 'Ayşe', 'Demoğlu', 'BAKIM'),
  ];
  const adlar = (l: PersonelKaydi[]) => l.map((k) => k.adi);

  it('Türkçe harf farkını gözetmez', () => {
    expect(adlar(ara(liste, 'isil'))).toEqual(['Işıl']);
    expect(adlar(ara(liste, 'ILKER'))).toEqual(['İlker']);
    expect(adlar(ara(liste, 'cagla'))).toEqual(['Çağla']);
    expect(adlar(ara(liste, 'SULE'))).toEqual(['Şule']);
    expect(adlar(ara(liste, 'işıl'))).toEqual(['Işıl']);
    expect(adlar(ara(liste, 'ornekci'))).toEqual(['İlker']);
  });

  it('soyada ve sicile göre de bulur', () => {
    expect(adlar(ara(liste, 'demoglu'))).toEqual(['Işıl', 'Ayşe']);
    expect(adlar(ara(liste, '800003'))).toEqual(['Çağla']);
  });

  it('birden çok kelimenin hepsi eşleşmelidir; sıra önemli değil', () => {
    expect(adlar(ara(liste, 'ayse demoglu'))).toEqual(['Ayşe']);
    expect(adlar(ara(liste, 'demoglu ayse'))).toEqual(['Ayşe']);
    expect(ara(liste, 'isil sahteoglu')).toEqual([]);
  });

  it('kısmi eşleşme, baştaki/sondaki ve fazla boşluklar', () => {
    expect(adlar(ara(liste, '  ay  '))).toEqual(['Ayşe']);
    expect(ara(liste, 'xyz')).toEqual([]);
  });

  it('boş arama hepsini döndürür', () => {
    expect(ara(liste, '')).toHaveLength(5);
    expect(ara(liste, '   ')).toHaveLength(5);
  });

  it('telefon, MP gibi diğer alanlarda aranmaz', () => {
    const k = [tam('9', 'Demo', 'Kişi', 'MERKEZ', { phone: '05000001003' })];
    expect(ara(k, '05000001003')).toEqual([]);
    expect(ara(k, 'merkez')).toEqual([]);
  });
});

describe('filtrele', () => {
  const liste = [
    tam('1', 'A', 'A', 'MERKEZ'),
    tam('2', 'B', 'B', 'OVACIK MP', { role: 'admin' }),
    tam('3', 'C', 'C', 'BAKIM', { aktif: false }),
    tam('4', 'D', 'D', 'BİLİNMEYEN'),
    tam('5', 'E', 'E', 'MERKEZ', { role: 'misafir' }),
  ];
  const kimlikler = (l: PersonelKaydi[]) => l.map((k) => k.id);

  it('varsayılan filtre hepsini geçirir', () => {
    expect(filtrele(liste, VARSAYILAN_FILTRELER)).toHaveLength(5);
    expect(filtreVarMi(VARSAYILAN_FILTRELER)).toBe(false);
  });

  it('MP filtresi yazım farklarını normalize eder', () => {
    expect(kimlikler(filtrele(liste, { ...VARSAYILAN_FILTRELER, mp: 'OVACIK' }))).toEqual(['2']);
    expect(kimlikler(filtrele(liste, { ...VARSAYILAN_FILTRELER, mp: 'MERKEZ' }))).toEqual(['1', '5']);
  });

  it('tanınmayan MP ve tanınmayan rol filtreleri', () => {
    expect(kimlikler(filtrele(liste, { ...VARSAYILAN_FILTRELER, mp: 'taninmayan' }))).toEqual(['4']);
    expect(kimlikler(filtrele(liste, { ...VARSAYILAN_FILTRELER, rol: 'taninmayan' }))).toEqual(['5']);
  });

  it('rol ve durum filtreleri', () => {
    expect(kimlikler(filtrele(liste, { ...VARSAYILAN_FILTRELER, rol: 'admin' }))).toEqual(['2']);
    expect(kimlikler(filtrele(liste, { ...VARSAYILAN_FILTRELER, durum: 'pasif' }))).toEqual(['3']);
    expect(filtrele(liste, { ...VARSAYILAN_FILTRELER, durum: 'aktif' })).toHaveLength(4);
  });

  it('filtreler birlikte uygulanır', () => {
    const f = { mp: 'MERKEZ', rol: 'user', durum: 'aktif' } as const;
    expect(kimlikler(filtrele(liste, f))).toEqual(['1']);
    expect(filtreVarMi(f)).toBe(true);
  });
});

describe('kapsamdakiler', () => {
  const liste = [
    tam('1', 'A', 'A', 'MERKEZ'),
    tam('2', 'B', 'B', 'OVACIK'),
    tam('3', 'C', 'C', 'OVACIK MP'),
    tam('4', 'D', 'D', 'BAKIM'),
    tam('5', 'E', 'E', 'BİLİNMEYEN'),
    tam('6', 'F', 'F', undefined),
    tam('7', 'G', 'G', ' merkez\n'),
  ];
  const kimlikler = (l: PersonelKaydi[]) => l.map((k) => k.id);

  it('OFİS her kaydı görür (tanınmayan ve boş MP dahil)', () => {
    expect(kapsamdakiler(liste, 'OFİS')).toHaveLength(7);
  });

  it('MERKEZ, MERKEZ + OVACIK (OVACIK MP yazımı dahil) görür; diğerlerini ve tanınmayanları görmez', () => {
    expect(kimlikler(kapsamdakiler(liste, 'MERKEZ'))).toEqual(['1', '2', '3', '7']);
  });

  it('diğer yönetici yalnızca kendi MP’sini görür', () => {
    expect(kimlikler(kapsamdakiler(liste, 'BAKIM'))).toEqual(['4']);
    expect(kimlikler(kapsamdakiler(liste, 'OVACIK'))).toEqual(['2', '3']);
  });

  it.each([undefined, '', 'BİLİNMEYEN'])('tanınmayan yönetici MP %j hiçbir şey görmez', (mp) =>
    expect(kapsamdakiler(liste, mp)).toEqual([]),
  );
});

describe('sirala (Türkçe sıralama)', () => {
  const adlar = (l: PersonelKaydi[]) => l.map((k) => k.adi);

  it('Türkçe alfabe sırasını kullanır', () => {
    const liste = ['Zeynep', 'Şule', 'Çağla', 'Ayşe', 'Işıl', 'İlker', 'Cem', 'Selin'].map((a, i) =>
      tam(String(i + 1), a, 'Demo', 'MERKEZ'),
    );
    expect(adlar(sirala(liste))).toEqual([
      'Ayşe',
      'Cem',
      'Çağla',
      'Işıl',
      'İlker',
      'Selin',
      'Şule',
      'Zeynep',
    ]);
  });

  it('büyük/küçük harf sırayı bozmaz', () => {
    const liste = [tam('1', 'bora', 'Demo', 'MERKEZ'), tam('2', 'Ali', 'Demo', 'MERKEZ'), tam('3', 'cem', 'Demo', 'MERKEZ')];
    expect(adlar(sirala(liste))).toEqual(['Ali', 'bora', 'cem']);
  });

  it('adsız kayıtlar sona, eşit adlar sicile göre dizilir', () => {
    const liste = [
      kayit('x', { mp: 'MERKEZ' }),
      tam('2', 'Ali', 'Demo', 'MERKEZ', { sicil: 20 }),
      tam('3', 'Ali', 'Demo', 'MERKEZ', { sicil: 3 }),
    ];
    expect(sirala(liste).map((k) => k.id)).toEqual(['3', '2', 'x']);
  });

  it('girdi dizisini değiştirmez', () => {
    const liste = [tam('1', 'Zeynep', 'D', 'MERKEZ'), tam('2', 'Ali', 'D', 'MERKEZ')];
    sirala(liste);
    expect(adlar(liste)).toEqual(['Zeynep', 'Ali']);
  });
});

describe('listeyiHazirla', () => {
  it('kapsam, arama, filtre ve sıralamayı birlikte uygular', () => {
    const liste = [
      tam('1', 'Zeynep', 'Demoğlu', 'MERKEZ'),
      tam('2', 'Ayşe', 'Demoğlu', 'MERKEZ'),
      tam('3', 'Ali', 'Demoğlu', 'BAKIM'),
      tam('4', 'Cem', 'Demoğlu', 'OVACIK MP', { aktif: false }),
    ];
    const sonuc = listeyiHazirla(liste, 'MERKEZ', 'demoglu', VARSAYILAN_FILTRELER);
    expect(sonuc.map((k) => k.adi)).toEqual(['Ayşe', 'Cem', 'Zeynep']);
    expect(listeyiHazirla(liste, 'MERKEZ', 'demoglu', { ...VARSAYILAN_FILTRELER, durum: 'pasif' }).map((k) => k.adi)).toEqual(['Cem']);
  });
});

describe('telefon maskeleme', () => {
  it('11 haneli numarayı "05•• ••• •• 12" biçiminde maskeler', () => {
    expect(telefonuMaskele('05000001012')).toBe('05•• ••• •• 12');
    expect(telefonuMaskele('0500 000 10 12')).toBe('05•• ••• •• 12');
    expect(telefonuMaskele('(0500) 000-10-12')).toBe('05•• ••• •• 12');
  });

  it('maskelenmiş çıktı ortadaki rakamları içermez', () => {
    const maske = telefonuMaskele('05361234567');
    expect(maske).not.toMatch(/361234|1234|5671/);
    expect(maske.replace(/\D/g, '')).toBe('0567');
  });

  it('diğer uzunluklarda ilk iki ve son iki rakam görünür', () => {
    expect(telefonuMaskele('+90 500 000 10 12')).toBe('90••••••••12');
    expect(telefonuMaskele(5000001012)).toBe('50••••••12');
  });

  it('çok kısa numaralar tamamen maskelenir', () => {
    expect(telefonuMaskele('12345')).toBe('•••••');
  });

  it.each([undefined, null, '', '   ', 'telefon yok'])('%j → boş metin', (girdi) =>
    expect(telefonuMaskele(girdi)).toBe(''),
  );

  it('"Göster" biçimi 11 haneli numarayı gruplar, diğerlerini olduğu gibi bırakır', () => {
    expect(telefonuBicimle('05000001012')).toBe('0500 000 10 12');
    expect(telefonuBicimle('+90 500 000 10 12')).toBe('+90 500 000 10 12');
    expect(telefonuBicimle(undefined)).toBe('');
  });
});
