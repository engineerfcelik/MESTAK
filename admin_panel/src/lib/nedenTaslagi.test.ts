import { describe, expect, it } from 'vitest';
import { BELGE_YOK, type Madde } from './nedenler';
import { ILK_DURUM, kirliMi, sunucuDegistiMi, taslakIndirgeyici, type Surumlu, type TaslakIslemi } from './nedenTaslagi';

const m = (id: string, metin: string, sira: number, aktif = true): Madde => ({ id, metin, aktif, sira });
const L1 = [m('a', 'Bir', 1), m('b', 'İki', 2)];
const S = (maddeler: Madde[], surum: string): Surumlu => ({ maddeler, surum });
const uygula = (...i: TaslakIslemi[]) => i.reduce(taslakIndirgeyici, ILK_DURUM);

describe('ilk yükleme', () => {
  it('ilk sunucu hali temel ve taslak olur; kirli değil', () => {
    const d = uygula({ tur: 'canli', canli: S(L1, '1') });
    expect(d.temel).toEqual(S(L1, '1'));
    expect(d.taslak).toEqual(L1);
    expect(kirliMi(d)).toBe(false);
    expect(sunucuDegistiMi(d)).toBe(false);
  });
  it('belge yoksa temel sürüm BELGE_YOK', () => {
    const d = uygula({ tur: 'canli', canli: S([], BELGE_YOK) });
    expect(d.temel?.surum).toBe(BELGE_YOK);
  });
});

describe('düzenleme ve sunucu değişikliği', () => {
  it('taslak değişince kirli olur; geri alınınca değil', () => {
    const k = [m('a', 'Bir', 1, false), m('b', 'İki', 2)];
    const d = uygula({ tur: 'canli', canli: S(L1, '1') }, { tur: 'duzenle', maddeler: k });
    expect(kirliMi(d)).toBe(true);
    expect(kirliMi(taslakIndirgeyici(d, { tur: 'at' }))).toBe(false);
  });
  it('taslak temizken sunucudaki yeni hal sessizce benimsenir (uyarı yok)', () => {
    const yeni = [m('a', 'Bir', 1), m('b', 'İki', 2), m('c', 'Üç', 3)];
    const d = uygula({ tur: 'canli', canli: S(L1, '1') }, { tur: 'canli', canli: S(yeni, '2') });
    expect(d.taslak).toEqual(yeni);
    expect(sunucuDegistiMi(d)).toBe(false);
  });
  it('taslak kirliyken sunucu değişirse uyarı çıkar ve taslak silinmez', () => {
    const k = [m('a', 'Benim', 1), m('b', 'İki', 2)];
    const d = uygula(
      { tur: 'canli', canli: S(L1, '1') },
      { tur: 'duzenle', maddeler: k },
      { tur: 'canli', canli: S([m('a', 'Başkası', 1), m('b', 'İki', 2)], '2') },
    );
    expect(sunucuDegistiMi(d)).toBe(true);
    expect(d.taslak).toEqual(k);
  });
  it('"Güncel hali yükle" taslağı atar, yeni temeli alır ve uyarıyı kapatır', () => {
    const sunucu = [m('a', 'Başkası', 1), m('b', 'İki', 2)];
    const d = uygula(
      { tur: 'canli', canli: S(L1, '1') },
      { tur: 'duzenle', maddeler: [m('a', 'Benim', 1), m('b', 'İki', 2)] },
      { tur: 'canli', canli: S(sunucu, '2') },
      { tur: 'guncelHaliYukle' },
    );
    expect(d.taslak).toEqual(sunucu);
    expect(d.temel?.surum).toBe('2');
    expect(kirliMi(d)).toBe(false);
    expect(sunucuDegistiMi(d)).toBe(false);
  });
});

describe('kayıt', () => {
  const duzenlenmis = [m('b', 'İki', 1), m('a', 'Bir', 2)];
  it('kayıttan hemen sonra kirli değil ve sahte çakışma uyarısı yok (sunucu yanıtı gelene dek)', () => {
    const d = uygula({ tur: 'canli', canli: S(L1, '1') }, { tur: 'duzenle', maddeler: duzenlenmis }, { tur: 'kaydedildi', maddeler: duzenlenmis });
    expect(kirliMi(d)).toBe(false);
    expect(sunucuDegistiMi(d)).toBe(false);
  });
  it('kendi kaydımız sunucudan gelince yeni sürüm temel olur; uyarı çıkmaz', () => {
    const d = uygula(
      { tur: 'canli', canli: S(L1, '1') },
      { tur: 'duzenle', maddeler: duzenlenmis },
      { tur: 'kaydedildi', maddeler: duzenlenmis },
      { tur: 'canli', canli: S(duzenlenmis, '2') },
    );
    expect(d.temel?.surum).toBe('2');
    expect(d.bekleyen).toBeNull();
    expect(sunucuDegistiMi(d)).toBe(false);
    expect(kirliMi(d)).toBe(false);
  });
  it('kayıttan hemen sonra başkası farklı bir liste yazarsa uyarı çıkar', () => {
    const baskasi = [m('a', 'Başkası', 1)];
    const d = uygula(
      { tur: 'canli', canli: S(L1, '1') },
      { tur: 'duzenle', maddeler: duzenlenmis },
      { tur: 'kaydedildi', maddeler: duzenlenmis },
      { tur: 'canli', canli: S(baskasi, '3') },
    );
    expect(sunucuDegistiMi(d)).toBe(true);
  });
  it('transaction çakışma bildirirse (dinleyici daha gelmemiş olsa da) uyarı çıkar, taslak korunur', () => {
    const d = uygula(
      { tur: 'canli', canli: S(L1, '1') },
      { tur: 'duzenle', maddeler: duzenlenmis },
      { tur: 'kayitCakisti' },
    );
    expect(sunucuDegistiMi(d)).toBe(true);
    expect(d.taslak).toEqual(duzenlenmis);
    expect(kirliMi(d)).toBe(true);
  });
  it('çakışmadan sonra "Güncel hali yükle" için sunucu hali gerekir; yoksa durum değişmez', () => {
    const d = uygula({ tur: 'guncelHaliYukle' });
    expect(d).toEqual(ILK_DURUM);
  });
});
