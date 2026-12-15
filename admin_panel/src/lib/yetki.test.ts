import { describe, expect, it } from 'vitest';
import {
  atanabilirMpler,
  degisiklikKontrol,
  durumDegisiklikKontrol,
  mpAtanabilirMi,
  nedenListesiDuzenleyebilirMi,
  rolDegistirebilirMi,
  yeniKisiKontrol,
  type IhlalKodu,
  type Sonuc,
  type Yonetici,
} from './yetki';
import { MP_LISTESI } from './sabitler';

const ofis: Yonetici = { uid: 'ofis-1', role: 'admin', mp: 'OFİS' };
const merkez: Yonetici = { uid: 'merkez-1', role: 'admin', mp: 'MERKEZ' };
const bakim: Yonetici = { uid: 'bakim-1', role: 'admin', mp: 'BAKIM' };
const sade: Yonetici = { uid: 'kul-1', role: 'user', mp: 'OFİS' };

const kodlar = (s: Sonuc): IhlalKodu[] => s.ihlaller.map((i) => i.kod);

describe('atanabilirMpler', () => {
  it('OFİS yöneticisi hepsine atayabilir', () => {
    expect(atanabilirMpler(ofis)).toEqual([...MP_LISTESI]);
  });

  it('MERKEZ yöneticisi MERKEZ ve OVACIK’a atayabilir', () => {
    expect(atanabilirMpler(merkez)).toEqual(['MERKEZ', 'OVACIK']);
  });

  it('diğer yönetici yalnızca kendi MP’sine atayabilir', () => {
    expect(atanabilirMpler(bakim)).toEqual(['BAKIM']);
  });

  it('yönetici olmayan veya rolü eksik kullanıcı hiçbir yere atayamaz (OFİS olsa bile)', () => {
    expect(atanabilirMpler(sade)).toEqual([]);
    expect(atanabilirMpler({ role: undefined, mp: 'OFİS' })).toEqual([]);
    expect(atanabilirMpler({ role: '', mp: 'OFİS' })).toEqual([]);
  });

  it('MP’si boş veya bilinmeyen yönetici hiçbir yere atayamaz', () => {
    expect(atanabilirMpler({ role: 'admin', mp: undefined })).toEqual([]);
    expect(atanabilirMpler({ role: 'admin', mp: 'BİLİNMEYEN' })).toEqual([]);
  });

  it('ADMİN yazımı ve satır boşluklu MP ile de çalışır', () => {
    expect(atanabilirMpler({ role: 'ADMİN', mp: 'merkez\n' })).toEqual(['MERKEZ', 'OVACIK']);
  });
});

describe('mpAtanabilirMi', () => {
  it('yazım farklarını normalize ederek kapsamı kontrol eder', () => {
    expect(mpAtanabilirMi(merkez, 'OVACIK MP')).toBe(true);
    expect(mpAtanabilirMi(merkez, 'ovacık\n')).toBe(true);
    expect(mpAtanabilirMi(merkez, 'BAKIM')).toBe(false);
    expect(mpAtanabilirMi(bakim, 'MERKEZ')).toBe(false);
  });

  it('bilinmeyen veya boş MP hiçbir yönetici için atanabilir değildir (OFİS dahil)', () => {
    for (const mp of ['', undefined, null, 'BİLİNMEYEN', 'MP']) {
      expect(mpAtanabilirMi(ofis, mp)).toBe(false);
    }
  });
});

describe('rolDegistirebilirMi', () => {
  it('yalnızca mp==OFİS olan yönetici', () => {
    expect(rolDegistirebilirMi(ofis)).toBe(true);
    expect(rolDegistirebilirMi({ role: 'ADMİN', mp: 'ofis\n' })).toBe(true);
    expect(rolDegistirebilirMi(merkez)).toBe(false);
    expect(rolDegistirebilirMi(bakim)).toBe(false);
  });

  it('OFİS’teki yönetici olmayan veya rolü eksik kullanıcı değiştiremez', () => {
    expect(rolDegistirebilirMi(sade)).toBe(false);
    expect(rolDegistirebilirMi({ role: undefined, mp: 'OFİS' })).toBe(false);
    expect(rolDegistirebilirMi({ role: 'admin', mp: undefined })).toBe(false);
  });
});

describe('degisiklikKontrol', () => {
  const hedef = { uid: 'kisi-1', role: 'user', mp: 'MERKEZ' };

  it('yönetici olmayan hiçbir şey yapamaz', () => {
    const s = degisiklikKontrol(sade, hedef, { om: 'KARABÜK OM' });
    expect(s.izinli).toBe(false);
    expect(kodlar(s)).toEqual(['YONETICI_DEGIL']);
  });

  it('kimlik eksikse reddeder', () => {
    expect(kodlar(degisiklikKontrol({ ...ofis, uid: '' }, hedef, {}))).toEqual(['KIMLIK_YOK']);
    expect(kodlar(degisiklikKontrol(ofis, { ...hedef, uid: '' }, {}))).toEqual(['KIMLIK_YOK']);
  });

  it('kapsam dışındaki kişiyi hiç değiştirdirmez', () => {
    const s = degisiklikKontrol(bakim, hedef, { om: 'KARABÜK OM' });
    expect(kodlar(s)).toEqual(['KAPSAM_DISI']);
  });

  it('kapsamdaki kişinin rol/MP dışındaki alanları (ör. OM) serbestçe düzenlenir', () => {
    expect(degisiklikKontrol(merkez, hedef, { om: 'KARABÜK OM\n' }).izinli).toBe(true);
    expect(degisiklikKontrol(merkez, hedef, {}).izinli).toBe(true);
  });

  describe('rol değişikliği', () => {
    it('OFİS yöneticisi başkasının rolünü değiştirebilir', () => {
      expect(degisiklikKontrol(ofis, hedef, { role: 'admin' }).izinli).toBe(true);
      expect(degisiklikKontrol(ofis, { ...hedef, role: 'ADMİN' }, { role: 'user' }).izinli).toBe(true);
    });

    it('OFİS dışındaki yönetici rol değiştiremez (yükseltme ve düşürme)', () => {
      expect(kodlar(degisiklikKontrol(merkez, hedef, { role: 'admin' }))).toEqual(['ROL_YETKISI_YOK']);
      expect(kodlar(degisiklikKontrol(merkez, { ...hedef, role: 'admin' }, { role: 'user' }))).toEqual([
        'ROL_YETKISI_YOK',
      ]);
    });

    it('rol aynı kalıyorsa (yalnızca yazım farkı) değişiklik sayılmaz', () => {
      expect(degisiklikKontrol(merkez, { ...hedef, role: 'ADMİN' }, { role: 'admin' }).izinli).toBe(true);
      expect(degisiklikKontrol(merkez, hedef, { role: 'user\n' }).izinli).toBe(true);
    });

    it('geçersiz rol değeri reddedilir (OFİS dahil)', () => {
      for (const role of ['superadmin', '', null, 0]) {
        expect(kodlar(degisiklikKontrol(ofis, hedef, { role }))).toEqual(['GECERSIZ_ROL']);
      }
    });

    it('eksik (tanınmayan) mevcut rolden geçerli role geçiş değişiklik sayılır', () => {
      const eksikRol = { uid: 'kisi-2', role: undefined, mp: 'MERKEZ' };
      expect(kodlar(degisiklikKontrol(merkez, eksikRol, { role: 'user' }))).toEqual(['ROL_YETKISI_YOK']);
      expect(degisiklikKontrol(ofis, eksikRol, { role: 'user' }).izinli).toBe(true);
    });
  });

  describe('MP değişikliği', () => {
    it('kendi kapsamındaki MP’ye atama yapılabilir', () => {
      expect(degisiklikKontrol(merkez, hedef, { mp: 'OVACIK' }).izinli).toBe(true);
      expect(degisiklikKontrol(ofis, hedef, { mp: 'BAKIM' }).izinli).toBe(true);
    });

    it('kapsam dışı MP’ye atama reddedilir', () => {
      expect(kodlar(degisiklikKontrol(merkez, hedef, { mp: 'BAKIM' }))).toEqual(['MP_ATANAMAZ']);
      expect(kodlar(degisiklikKontrol(merkez, hedef, { mp: 'OFİS' }))).toEqual(['MP_ATANAMAZ']);
    });

    it('MERKEZ yöneticisi kişiyi OFİS’e çıkararak yetki yükseltemez', () => {
      const s = degisiklikKontrol(merkez, hedef, { mp: 'ofis' });
      expect(s.izinli).toBe(false);
    });

    it('bilinmeyen veya boş MP reddedilir', () => {
      for (const mp of ['BİLİNMEYEN', '', null]) {
        expect(kodlar(degisiklikKontrol(ofis, hedef, { mp }))).toEqual(['GECERSIZ_MP']);
      }
    });

    it('MP aynı kalıyorsa (yazım farkı) değişiklik sayılır', () => {
      expect(degisiklikKontrol(merkez, hedef, { mp: 'merkez\n' }).izinli).toBe(true);
    });
  });

  describe('kimse kendi rol/MP alanını değiştiremez', () => {
    const kendi = { uid: ofis.uid, role: 'admin', mp: 'OFİS' };

    it('OFİS yöneticisi bile kendi rolünü düşüremez', () => {
      expect(kodlar(degisiklikKontrol(ofis, kendi, { role: 'user' }))).toEqual(['KENDI_ROL_MP']);
    });

    it('OFİS yöneticisi bile kendi MP’sini değiştiremez', () => {
      expect(kodlar(degisiklikKontrol(ofis, kendi, { mp: 'MERKEZ' }))).toEqual(['KENDI_ROL_MP']);
    });

    it('MERKEZ yöneticisi kendini OFİS yapamaz ve admin zaten', () => {
      const k = { uid: merkez.uid, role: 'admin', mp: 'MERKEZ' };
      expect(kodlar(degisiklikKontrol(merkez, k, { mp: 'OFİS' }))).toEqual(['KENDI_ROL_MP']);
    });

    it('aynı değerleri göndermek (değişiklik yok) serbesttir; diğer alanlar düzenlenebilir', () => {
      const s = degisiklikKontrol(ofis, kendi, { role: 'admin', mp: 'OFİS', om: 'KARABÜK OM' });
      expect(s.izinli).toBe(true);
    });

    it('rol ve MP birlikte denenirse ikisi de ayrı ihlal olarak bildirilir', () => {
      const s = degisiklikKontrol(ofis, kendi, { role: 'user', mp: 'BAKIM' });
      expect(s.ihlaller.map((i) => i.alan)).toEqual(['role', 'mp']);
    });
  });

  it('OM geçersizse reddedilir', () => {
    expect(kodlar(degisiklikKontrol(ofis, hedef, { om: 'ZONGULDAK OM' }))).toEqual(['GECERSIZ_OM']);
  });

  it('birden fazla ihlal birlikte raporlanır ve mesajları Türkçedir', () => {
    const s = degisiklikKontrol(merkez, hedef, { role: 'admin', mp: 'BAKIM', om: 'X' });
    expect(kodlar(s)).toEqual(['ROL_YETKISI_YOK', 'MP_ATANAMAZ', 'GECERSIZ_OM']);
    expect(s.ihlaller.every((i) => i.mesaj.length > 0)).toBe(true);
  });

  it('MP’si boş kaydı yalnızca OFİS yöneticisi düzeltebilir', () => {
    const mpsiz = { uid: 'kisi-3', role: 'user', mp: undefined };
    expect(kodlar(degisiklikKontrol(merkez, mpsiz, { mp: 'MERKEZ' }))).toEqual(['KAPSAM_DISI']);
    expect(degisiklikKontrol(ofis, mpsiz, { mp: 'MERKEZ' }).izinli).toBe(true);
  });
});

describe('yeniKisiKontrol', () => {
  it('kapsamdaki MP’ye, rol verilmeden (user) kişi eklenebilir', () => {
    expect(yeniKisiKontrol(merkez, { mp: 'OVACIK' }).izinli).toBe(true);
    expect(yeniKisiKontrol(bakim, { mp: 'bakım\n', role: 'user' }).izinli).toBe(true);
  });

  it('kapsam dışı MP’ye kişi eklenemez', () => {
    expect(kodlar(yeniKisiKontrol(bakim, { mp: 'MERKEZ' }))).toEqual(['MP_ATANAMAZ']);
  });

  it('bilinmeyen veya boş MP reddedilir', () => {
    for (const mp of ['', undefined, 'BİLİNMEYEN']) {
      expect(kodlar(yeniKisiKontrol(ofis, { mp }))).toEqual(['GECERSIZ_MP']);
    }
  });

  it('admin rolüyle kişi eklemek yalnızca OFİS yöneticisine açıktır', () => {
    expect(yeniKisiKontrol(ofis, { mp: 'MERKEZ', role: 'admin' }).izinli).toBe(true);
    expect(kodlar(yeniKisiKontrol(merkez, { mp: 'MERKEZ', role: 'admin' }))).toEqual(['ROL_YETKISI_YOK']);
    expect(kodlar(yeniKisiKontrol(merkez, { mp: 'MERKEZ', role: 'ADMİN' }))).toEqual(['ROL_YETKISI_YOK']);
  });

  it('geçersiz rol reddedilir', () => {
    expect(kodlar(yeniKisiKontrol(ofis, { mp: 'MERKEZ', role: 'patron' }))).toEqual(['GECERSIZ_ROL']);
  });

  it('yönetici olmayan kişi ekleyemez', () => {
    expect(kodlar(yeniKisiKontrol(sade, { mp: 'MERKEZ' }))).toEqual(['YONETICI_DEGIL']);
  });

  it('OM geçersizse reddedilir', () => {
    expect(kodlar(yeniKisiKontrol(ofis, { mp: 'MERKEZ', om: 'X OM' }))).toEqual(['GECERSIZ_OM']);
  });
});

describe('nedenListesiDuzenleyebilirMi', () => {
  it('yalnızca mp==OFİS olan yönetici düzenleyebilir', () => {
    expect(nedenListesiDuzenleyebilirMi(ofis)).toBe(true);
    expect(nedenListesiDuzenleyebilirMi({ role: 'ADMİN', mp: ' ofis\n' })).toBe(true);
  });
  it('diğer MP yöneticileri düzenleyemez', () => {
    for (const mp of MP_LISTESI.filter((m) => m !== 'OFİS')) {
      expect(nedenListesiDuzenleyebilirMi({ role: 'admin', mp })).toBe(false);
    }
    expect(nedenListesiDuzenleyebilirMi(merkez)).toBe(false);
    expect(nedenListesiDuzenleyebilirMi(bakim)).toBe(false);
  });
  it('yönetici olmayan OFİS kaydı veya tanınmayan/boş MP düzenleyemez', () => {
    expect(nedenListesiDuzenleyebilirMi(sade)).toBe(false);
    expect(nedenListesiDuzenleyebilirMi({ role: 'admin', mp: '' })).toBe(false);
    expect(nedenListesiDuzenleyebilirMi({ role: 'admin', mp: 'BİLİNMEYEN' })).toBe(false);
    expect(nedenListesiDuzenleyebilirMi({ role: undefined, mp: 'OFİS' })).toBe(false);
  });
});

describe('durumDegisiklikKontrol (pasife al / etkinleştir)', () => {
  const hedef = (mp: string, uid = 'k1') => ({ uid, role: 'user', mp });
  it('OFİS tüm kapsamdakileri pasife alabilir', () => {
    for (const mp of MP_LISTESI) expect(durumDegisiklikKontrol(ofis, hedef(mp)).izinli).toBe(true);
  });
  it('MERKEZ yalnızca MERKEZ ve OVACIK kişilerini; BAKIM yalnızca BAKIM kişilerini', () => {
    expect(durumDegisiklikKontrol(merkez, hedef('OVACIK')).izinli).toBe(true);
    expect(kodlar(durumDegisiklikKontrol(merkez, hedef('BAKIM')))).toEqual(['KAPSAM_DISI']);
    expect(durumDegisiklikKontrol(bakim, hedef('BAKIM')).izinli).toBe(true);
    expect(kodlar(durumDegisiklikKontrol(bakim, hedef('MERKEZ')))).toEqual(['KAPSAM_DISI']);
  });
  it('kimse kendi kaydını pasife alamaz (OFİS dahil)', () => {
    expect(kodlar(durumDegisiklikKontrol(ofis, { uid: ofis.uid, role: 'admin', mp: 'OFİS' }))).toEqual(['KENDI_DURUM']);
    expect(kodlar(durumDegisiklikKontrol(merkez, { uid: merkez.uid, role: 'admin', mp: 'MERKEZ' }))).toEqual(['KENDI_DURUM']);
  });
  it('yönetici olmayan veya kimliksiz istek reddedilir', () => {
    expect(kodlar(durumDegisiklikKontrol(sade, hedef('MERKEZ')))).toEqual(['YONETICI_DEGIL']);
    expect(kodlar(durumDegisiklikKontrol(ofis, { uid: '', mp: 'MERKEZ' }))).toEqual(['KIMLIK_YOK']);
  });
  it('MP\'si bilinmeyen kaydı yalnızca OFİS pasife alabilir', () => {
    expect(durumDegisiklikKontrol(ofis, hedef('BİLİNMEYEN')).izinli).toBe(true);
    expect(durumDegisiklikKontrol(merkez, hedef('BİLİNMEYEN')).izinli).toBe(false);
  });
});
