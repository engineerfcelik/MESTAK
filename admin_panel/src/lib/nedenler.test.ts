import { describe, expect, it } from 'vitest';
import {
  aktifDegistir,
  birBasamakTasi,
  listelerAyniMi,
  MADDE_EN_FAZLA,
  maddeEklenebilirMi,
  maddeEkle,
  maddeSil,
  maddeTasi,
  maddeleriOku,
  metinDogrula,
  metinlerdenMaddeler,
  metniDegistir,
  siralariYenile,
  yeniId,
  type Madde,
} from './nedenler';
import seed from '../../seed/mesai_nedenleri.json';

const m = (id: string, metin: string, sira: number, aktif = true): Madde => ({ id, metin, aktif, sira });
const liste = (): Madde[] => [m('a', 'Birinci', 1), m('b', 'İkinci', 2), m('c', 'Üçüncü', 3), m('d', 'Dördüncü', 4)];
const idler = (l: Madde[]) => l.map((x) => x.id).join('');
const ardisik = (l: Madde[]) => l.every((x, i) => x.sira === i + 1);

describe('metinDogrula', () => {
  it('metni kırpar ve iç boşlukları teke indirir; noktalama ve parantez korunur', () => {
    const s = metinDogrula('  Afet   (Afet koduna geçildiğinde  seçilmeli)  ', []);
    expect(s).toEqual({ tamam: true, metin: 'Afet (Afet koduna geçildiğinde seçilmeli)' });
    expect(metinDogrula('Arıza, MTH-İşleri; S1S2: vb.', [])).toMatchObject({ tamam: true, metin: 'Arıza, MTH-İşleri; S1S2: vb.' });
  });
  it('satır sonu ve sekme de boşluk sayılır', () => {
    expect(metinDogrula('Bir\n\tiki ', [])).toMatchObject({ metin: 'Bir iki' });
  });
  it('boş ve yalnızca boşluktan oluşan metin reddedilir', () => {
    expect(metinDogrula('', [])).toMatchObject({ tamam: false, hata: 'Madde metni boş olamaz.' });
    expect(metinDogrula('   \n ', [])).toMatchObject({ tamam: false });
  });
  it('150 karakter geçer, 151 reddedilir (kırpılmış uzunluğa göre)', () => {
    expect(metinDogrula('a'.repeat(150), []).tamam).toBe(true);
    expect(metinDogrula(`  ${'a'.repeat(150)}  `, []).tamam).toBe(true);
    const s = metinDogrula('a'.repeat(151), []);
    expect(s).toMatchObject({ tamam: false });
    if (!s.tamam) expect(s.hata).toContain('150');
  });
  it('aynı metin Türkçe harf ve büyük/küçük harf farkı gözetilmeden tekrar edemez', () => {
    const l = [m('a', 'Kaçak Tarama (Gece)', 1), m('b', 'Işık Hattı', 2)];
    for (const t of ['kaçak tarama (gece)', 'KAÇAK TARAMA (GECE)', 'Kacak Tarama (Gece)', 'kaçak   tarama (gece) ']) {
      expect(metinDogrula(t, l), t).toEqual({ tamam: false, hata: 'Bu madde listede zaten var.' });
    }
    expect(metinDogrula('ışık hattı', l).tamam).toBe(false);
    expect(metinDogrula('ISIK HATTI', l).tamam).toBe(false);
  });
  it('noktalama farkı farklı madde sayılır', () => {
    expect(metinDogrula('Kaçak Tarama (Gündüz)', [m('a', 'Kaçak Tarama (Gece)', 1)]).tamam).toBe(true);
  });
  it('düzenlenen maddenin kendisiyle çakışmaz; başkasıyla çakışır', () => {
    const l = liste();
    expect(metinDogrula('birinci', l, 'a').tamam).toBe(true);
    expect(metinDogrula('birinci', l, 'b').tamam).toBe(false);
  });
});

describe('yeniId', () => {
  it('8 karakter, harf-rakam', () => {
    expect(yeniId([])).toMatch(/^[a-z0-9]{8}$/);
  });
  it('mevcut kimlikle çakışırsa yeniden dener', () => {
    const diziler = [Array(8).fill(0), Array(8).fill(0), Array(8).fill(1)];
    let i = 0;
    expect(yeniId(['aaaaaaaa'], () => diziler[i++])).toBe('bbbbbbbb');
    expect(i).toBe(3);
  });
  it('metinden türetilmez: aynı metin farklı kimlik alır', () => {
    const l = metinlerdenMaddeler(['Aynı', 'Başka']);
    expect(l[0].id).not.toBe(l[1].id);
  });
});

describe('sıralama yeniden hesabı', () => {
  it('siralariYenile 1..n ardışık yapar', () => {
    const bozuk = [m('a', 'x', 7), m('b', 'y', 7), m('c', 'z', 0)];
    expect(siralariYenile(bozuk).map((x) => x.sira)).toEqual([1, 2, 3]);
  });
  it('ekleme sona gelir ve sira ardışık kalır', () => {
    const s = maddeEkle(liste(), 'Beşinci', 'e');
    expect(idler(s)).toBe('abcde');
    expect(s[4]).toEqual({ id: 'e', metin: 'Beşinci', aktif: true, sira: 5 });
    expect(ardisik(s)).toBe(true);
  });
  it('silme boşluk bırakmaz', () => {
    const s = maddeSil(liste(), 'b');
    expect(idler(s)).toBe('acd');
    expect(s.map((x) => x.sira)).toEqual([1, 2, 3]);
  });
  it('sürükle-bırak: aşağı ve yukarı taşıma', () => {
    expect(idler(maddeTasi(liste(), 'a', 'c'))).toBe('bcad');
    expect(idler(maddeTasi(liste(), 'd', 'b'))).toBe('adbc');
    expect(ardisik(maddeTasi(liste(), 'a', 'd'))).toBe(true);
  });
  it('geçersiz veya aynı hedef değişiklik yapmaz', () => {
    const l = liste();
    expect(maddeTasi(l, 'a', 'a')).toBe(l);
    expect(maddeTasi(l, 'x', 'a')).toBe(l);
  });
  it('yukarı/aşağı düğmeleri bir basamak taşır; uçlarda değişmez', () => {
    expect(idler(birBasamakTasi(liste(), 'b', 'yukari'))).toBe('bacd');
    expect(idler(birBasamakTasi(liste(), 'b', 'asagi'))).toBe('acbd');
    const l = liste();
    expect(birBasamakTasi(l, 'a', 'yukari')).toBe(l);
    expect(birBasamakTasi(l, 'd', 'asagi')).toBe(l);
    expect(ardisik(birBasamakTasi(l, 'c', 'yukari'))).toBe(true);
  });
  it('taşıma kimlik, metin ve aktif alanlarını bozmaz', () => {
    const l = aktifDegistir(liste(), 'c', false);
    const s = maddeTasi(l, 'c', 'a');
    expect(s.find((x) => x.id === 'c')).toEqual({ id: 'c', metin: 'Üçüncü', aktif: false, sira: 1 });
  });
});

describe('metin ve aktif değişimi', () => {
  it('metin değişince kimlik ve sıra aynı kalır', () => {
    const s = metniDegistir(liste(), 'b', 'Yeni ad');
    expect(s[1]).toEqual({ id: 'b', metin: 'Yeni ad', aktif: true, sira: 2 });
    expect(s.filter((x) => x.id !== 'b')).toEqual(liste().filter((x) => x.id !== 'b'));
  });
  it('gizle/göster yalnızca aktif alanını değiştirir', () => {
    const s = aktifDegistir(liste(), 'b', false);
    expect(s[1]).toEqual({ id: 'b', metin: 'İkinci', aktif: false, sira: 2 });
  });
  it('listelerAyniMi değişikliği yakalar', () => {
    expect(listelerAyniMi(liste(), liste())).toBe(true);
    expect(listelerAyniMi(liste(), aktifDegistir(liste(), 'a', false))).toBe(false);
    expect(listelerAyniMi(liste(), maddeTasi(liste(), 'a', 'b'))).toBe(false);
    expect(listelerAyniMi(liste(), maddeSil(liste(), 'd'))).toBe(false);
  });
});

describe('maddeleriOku', () => {
  it('sıraya göre dizer ve 1..n yeniden numaralar', () => {
    const s = maddeleriOku([
      { id: 'x', metin: 'İki', aktif: true, sira: 20 },
      { id: 'y', metin: 'Bir', aktif: false, sira: 5 },
    ]);
    expect(s).toEqual([
      { id: 'y', metin: 'Bir', aktif: false, sira: 1 },
      { id: 'x', metin: 'İki', aktif: true, sira: 2 },
    ]);
  });
  it('bozuk öğeleri ve yinelenen kimlikleri atlar; aktif yoksa aktif sayar', () => {
    const s = maddeleriOku([
      { id: 'a', metin: 'Tamam', sira: 1 },
      { id: 'a', metin: 'Yinelenen', sira: 2 },
      { metin: 'Kimliksiz' },
      'metin',
      null,
      { id: 'b', metin: 7 },
    ]);
    expect(s).toEqual([{ id: 'a', metin: 'Tamam', aktif: true, sira: 1 }]);
  });
  it('dizi değilse boş liste', () => {
    expect(maddeleriOku(undefined)).toEqual([]);
    expect(maddeleriOku('x')).toEqual([]);
  });
});

describe('seed JSON (lib/mesai_saatlerim_page.dart birebir)', () => {
  it('28 madde, tümü doğrulamadan geçer ve tekrarsız', () => {
    expect(seed).toHaveLength(28);
    const maddeler = metinlerdenMaddeler(seed);
    expect(maddeler.every((x) => metinDogrula(x.metin, maddeler.filter((y) => y.id !== x.id), x.id).tamam)).toBe(true);
    expect(ardisik(maddeler)).toBe(true);
    expect(new Set(maddeler.map((x) => x.id)).size).toBe(28);
  });
  it('metinler olduğu gibi (normalize edilmeden) korunur', () => {
    expect(metinlerdenMaddeler(seed).map((x) => x.metin)).toEqual(seed);
    expect(seed.every((t) => { const s = metinDogrula(t, []); return s.tamam && s.metin === t; })).toBe(true);
  });
});

describe('madde sayısı sınırı (Firestore kuralıyla aynı)', () => {
  it('sınır 60 ve 59 maddeye kadar eklenebilir, 60 maddede eklenemez', () => {
    expect(MADDE_EN_FAZLA).toBe(60);
    expect(maddeEklenebilirMi(new Array(59).fill(0))).toBe(true);
    expect(maddeEklenebilirMi(new Array(60).fill(0))).toBe(false);
  });
});
