import { describe, expect, it } from 'vitest';
import {
  kapsamEtiketi,
  kapsamMpler,
  mpGorulebilir,
  mpSorguDegerleri,
  mpNormalize,
  omNormalize,
} from './mpKapsami';
import { MP_LISTESI } from './sabitler';

describe('mpNormalize', () => {
  it.each(MP_LISTESI)('listedeki %s kendisine döner', (mp) => expect(mpNormalize(mp)).toBe(mp));

  it.each([
    ['ovacik', 'OVACIK'],
    ['OVACIK MP', 'OVACIK'],
    ['Ovacık MP', 'OVACIK'],
    ['  OVACIK  ', 'OVACIK'],
    ['merkez\n', 'MERKEZ'],
    ['Merkez MP', 'MERKEZ'],
    ['ofis', 'OFİS'],
    ['OFIS', 'OFİS'],
    ['Ofis\r\n', 'OFİS'],
    ['bakım', 'BAKIM'],
    ['BAKIM MP', 'BAKIM'],
    ['yenice mp', 'YENİCE MP'],
    ['YENICE', 'YENİCE MP'],
    ['Yenice   MP', 'YENİCE MP'],
    ['eflani', 'EFLANİ MP'],
    ['EFLANİ MP\n', 'EFLANİ MP'],
    ['eskipazar', 'ESKİPAZAR MP'],
    ['ESKIPAZAR MP', 'ESKİPAZAR MP'],
  ])('%j → %s', (girdi, beklenen) => expect(mpNormalize(girdi)).toBe(beklenen));

  it.each([undefined, null, '', '  ', '\n', 5, {}, 'MP', 'KARABÜK', 'MERKEZ2', 'OVACIK MP MP', 'XYZ'])(
    '%j → null (boş, eksik veya bilinmeyen)',
    (girdi) => expect(mpNormalize(girdi)).toBeNull(),
  );
});

describe('omNormalize', () => {
  it('sonunda satır boşluğu olan kayıtları düzeltir', () => {
    expect(omNormalize('KARABÜK OM\n')).toBe('KARABÜK OM');
    expect(omNormalize(' karabük om ')).toBe('KARABÜK OM');
    expect(omNormalize('KARABUK OM')).toBe('KARABÜK OM');
  });

  it.each([undefined, null, '', 'ZONGULDAK OM', 'KARABÜK'])('%j → null', (girdi) =>
    expect(omNormalize(girdi)).toBeNull(),
  );
});

describe('kapsamMpler', () => {
  it('OFİS hepsini görür', () => {
    expect(kapsamMpler('OFİS')).toEqual([...MP_LISTESI]);
    expect(kapsamMpler('ofis\n')).toHaveLength(MP_LISTESI.length);
  });

  it('MERKEZ → MERKEZ + OVACIK', () => {
    expect(kapsamMpler('MERKEZ')).toEqual(['MERKEZ', 'OVACIK']);
    expect(kapsamMpler('merkez \n')).toEqual(['MERKEZ', 'OVACIK']);
  });

  it('OVACIK yalnızca kendini görür (MERKEZ’i görmez)', () => {
    expect(kapsamMpler('OVACIK')).toEqual(['OVACIK']);
    expect(kapsamMpler('OVACIK MP')).toEqual(['OVACIK']);
  });

  it.each(['BAKIM', 'YENİCE MP', 'EFLANİ MP', 'ESKİPAZAR MP'])('%s yalnızca kendini görür', (mp) =>
    expect(kapsamMpler(mp)).toEqual([mp]),
  );

  it.each([undefined, null, '', '  ', 'BİLİNMEYEN', 7])('%j → hiçbir şey görmez', (mp) =>
    expect(kapsamMpler(mp)).toEqual([]),
  );

  it('dönen liste her seferinde yeni kopyadır (dışarıdan bozulamaz)', () => {
    kapsamMpler('OFİS').push('MERKEZ');
    expect(kapsamMpler('OFİS')).toHaveLength(MP_LISTESI.length);
  });
});

describe('mpGorulebilir', () => {
  it('OFİS her kaydı görür; MP’si boş veya bilinmeyen kayıtlar dahil', () => {
    for (const kisiMp of ['MERKEZ', 'BAKIM', 'OVACIK MP', '', undefined, 'BİLİNMEYEN']) {
      expect(mpGorulebilir('OFİS', kisiMp)).toBe(true);
    }
  });

  it('MERKEZ yöneticisi MERKEZ ve OVACIK kayıtlarını görür, diğerlerini görmez', () => {
    expect(mpGorulebilir('MERKEZ', 'MERKEZ')).toBe(true);
    expect(mpGorulebilir('MERKEZ', 'OVACIK')).toBe(true);
    expect(mpGorulebilir('MERKEZ', 'Ovacık MP')).toBe(true);
    expect(mpGorulebilir('MERKEZ', 'BAKIM')).toBe(false);
    expect(mpGorulebilir('MERKEZ', 'OFİS')).toBe(false);
  });

  it('OVACIK yöneticisi MERKEZ kayıtlarını görmez (kural tek yönlü)', () => {
    expect(mpGorulebilir('OVACIK', 'OVACIK')).toBe(true);
    expect(mpGorulebilir('OVACIK', 'MERKEZ')).toBe(false);
  });

  it('diğer yöneticiler yalnızca kendi MP’sini görür; yazım farkı fark etmez', () => {
    expect(mpGorulebilir('BAKIM', 'bakım\n')).toBe(true);
    expect(mpGorulebilir('YENİCE MP', 'YENICE')).toBe(true);
    expect(mpGorulebilir('BAKIM', 'MERKEZ')).toBe(false);
  });

  it('OFİS dışındaki yönetici MP’si boş veya bilinmeyen kaydı görmez', () => {
    for (const kisiMp of ['', undefined, null, 'BİLİNMEYEN']) {
      expect(mpGorulebilir('MERKEZ', kisiMp)).toBe(false);
      expect(mpGorulebilir('BAKIM', kisiMp)).toBe(false);
    }
  });

  it('MP’si boş veya bilinmeyen yönetici hiçbir kaydı görmez', () => {
    for (const yoneticiMp of ['', undefined, null, 'BİLİNMEYEN']) {
      expect(mpGorulebilir(yoneticiMp, 'MERKEZ')).toBe(false);
      expect(mpGorulebilir(yoneticiMp, undefined)).toBe(false);
    }
  });
});

describe('kapsamEtiketi', () => {
  it('başlık bandı etiketini üretir', () => {
    expect(kapsamEtiketi('OFİS')).toBe("Kapsam: tüm MP'ler");
    expect(kapsamEtiketi('MERKEZ')).toBe('Kapsam: MERKEZ, OVACIK');
    expect(kapsamEtiketi('BAKIM')).toBe('Kapsam: BAKIM');
    expect(kapsamEtiketi(undefined)).toBe('Kapsam: yok');
  });
});

describe('mpSorguDegerleri', () => {
  it('OFİS için filtre yok (null)', () => {
    expect(mpSorguDegerleri('OFİS')).toBeNull();
    expect(mpSorguDegerleri('ofis\n')).toBeNull();
  });

  it('MERKEZ için MERKEZ ve OVACIK, ikisinin de " MP" ekli yazımıyla', () => {
    expect(mpSorguDegerleri('MERKEZ')?.sort()).toEqual(
      ['MERKEZ', 'MERKEZ MP', 'OVACIK', 'OVACIK MP'].sort(),
    );
  });

  it('" MP" ekli MP’lerde ekin olmadığı yazım da eklenir', () => {
    expect(mpSorguDegerleri('YENİCE MP')?.sort()).toEqual(['YENİCE', 'YENİCE MP'].sort());
  });

  it('Firestore in sınırını (30) aşmaz', () => {
    for (const mp of ['MERKEZ', 'BAKIM', 'YENİCE MP', 'OVACIK']) {
      expect(mpSorguDegerleri(mp)!.length).toBeLessThanOrEqual(30);
    }
  });

  it.each([undefined, '', 'BİLİNMEYEN'])('tanınmayan yönetici MP %j → boş liste (sorgu atılmaz)', (mp) =>
    expect(mpSorguDegerleri(mp)).toEqual([]),
  );
});
