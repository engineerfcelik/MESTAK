import { describe, expect, it } from 'vitest';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { env, ortamHazirla } from './ortak';
import { veritabani } from './yardimci';

ortamHazirla();
const db = (uid: string | null) => veritabani(env, uid);
const guncelle = (uid: string | null, hedef: string, alanlar: Record<string, unknown>) =>
  updateDoc(doc(db(uid), 'users', hedef), alanlar);

describe('users — okuma', () => {
  it('oturumsuz: get ve list reddedilir', async () => {
    await assertFails(getDoc(doc(db(null), 'users', 'kullanici')));
    await assertFails(getDocs(collection(db(null), 'users')));
  });
  it('users belgesi olmayan hesap: başkasını okuyamaz, listeleyemez', async () => {
    await assertFails(getDoc(doc(db('belgesiz'), 'users', 'kullanici')));
    await assertFails(getDocs(collection(db('belgesiz'), 'users')));
  });
  it('users belgesi olmayan hesap: kendi (olmayan) belgesini okuyabilir (giriş akışı)', async () => {
    const s = await assertSucceeds(getDoc(doc(db('belgesiz'), 'users', 'belgesiz')));
    expect(s.exists()).toBe(false);
  });
  it.each(['kullanici', 'ofis', 'merkez', 'bakim'])('%s: kendi belgesini ve listeyi okur', async (uid) => {
    await assertSucceeds(getDoc(doc(db(uid), 'users', uid)));
    await assertSucceeds(getDocs(collection(db(uid), 'users')));
  });
});

describe('users — kullanıcı (admin değil) yazamaz', () => {
  it('kendi belgesini güncelleyemez (ad, telefon, role, mp, aktif)', async () => {
    for (const alan of [{ adi: 'X' }, { phone: '1' }, { role: 'admin' }, { mp: 'OFİS' }, { aktif: false }]) {
      await assertFails(guncelle('kullanici', 'kullanici', alan));
    }
  });
  it('başkasını güncelleyemez, oluşturamaz, silemez', async () => {
    await assertFails(guncelle('kullanici', 'hedef-eflani', { adi: 'X' }));
    await assertFails(addDoc(collection(db('kullanici'), 'users'), { adi: 'a', soyadi: 'b', mp: 'EFLANİ MP', role: 'user', createdAt: serverTimestamp() }));
    await assertFails(deleteDoc(doc(db('kullanici'), 'users', 'hedef-eflani')));
  });
  it('kullanıcı kendini admin yapamaz (yükseltme)', async () => {
    await assertFails(guncelle('kullanici', 'kullanici', { role: 'admin' }));
    await assertFails(setDoc(doc(db('kullanici'), 'users', 'kullanici'), { adi: 'Kullanici', role: 'admin', mp: 'OFİS' }));
  });
  it('users belgesi olmayan hesap kendine belge oluşturamaz (admin olamaz)', async () => {
    await assertFails(setDoc(doc(db('belgesiz'), 'users', 'belgesiz'), { adi: 'a', soyadi: 'b', mp: 'OFİS', role: 'admin' }));
  });
  it("role 'ADMİN' (büyük harf) olan kayıt yönetici sayılmaz", async () => {
    await assertFails(guncelle('buyukAdmin', 'hedef-ofis', { adi: 'X' }));
    await assertFails(guncelle('buyukAdmin2', 'hedef-ofis', { adi: 'X' })); // 'ADMIN'
    await assertFails(guncelle('kucukBuyukAdmin', 'hedef-ofis', { adi: 'X' })); // 'Admin'
  });
});

describe('users — yönetici güncellemesi (kapsam)', () => {
  it('OFİS yöneticisi her MP\'deki kişiyi (bilinmeyen/boş MP dahil) güncelleyebilir', async () => {
    for (const h of ['hedef-eflani', 'hedef-merkez', 'hedef-ovacik', 'hedef-bakim', 'hedef-ofis', 'hedef-bilinmeyen', 'hedef-bos']) {
      await assertSucceeds(guncelle('ofis', h, { phone: '5551' }));
    }
  });
  it('MERKEZ yöneticisi MERKEZ ve OVACIK\'ı günceller; diğerlerini güncelleyemez', async () => {
    await assertSucceeds(guncelle('merkez', 'hedef-merkez', { phone: '1' }));
    await assertSucceeds(guncelle('merkez', 'hedef-ovacik', { phone: '1' }));
    for (const h of ['hedef-eflani', 'hedef-bakim', 'hedef-ofis', 'hedef-bilinmeyen', 'hedef-bos']) {
      await assertFails(guncelle('merkez', h, { phone: '1' }));
    }
  });
  it('OVACIK yöneticisi yalnız OVACIK\'ı günceller (MERKEZ\'i değil — tek yönlü)', async () => {
    await assertSucceeds(guncelle('ovacikAdmin', 'hedef-ovacik', { phone: '1' }));
    await assertFails(guncelle('ovacikAdmin', 'hedef-merkez', { phone: '1' }));
  });
  it('BAKIM ve EFLANİ yöneticisi yalnız kendi MP\'sini günceller', async () => {
    await assertSucceeds(guncelle('bakim', 'hedef-bakim', { phone: '1' }));
    await assertFails(guncelle('bakim', 'hedef-eflani', { phone: '1' }));
    await assertSucceeds(guncelle('eflani', 'hedef-eflani', { phone: '1' }));
    await assertFails(guncelle('eflani', 'hedef-bakim', { phone: '1' }));
  });
  it('MP\'si boş yönetici hiçbir kişiyi güncelleyemez', async () => {
    for (const h of ['hedef-eflani', 'hedef-bos', 'hedef-bilinmeyen', 'mpsiz']) {
      await assertFails(guncelle('mpsiz', h, { phone: '1' }));
    }
  });
  it('düzenlenebilir alanlar yazılabilir; izinli olmayan alan (createdAt, rastgele) reddedilir', async () => {
    await assertSucceeds(guncelle('ofis', 'hedef-eflani', { adi: 'Y', soyadi: 'Z', sicil: 555, phone: '1', unvan: 'KEPÇECİ', 'bölge': 'B', dom: 'D', om: 'KARABÜK OM', yaka: 'MAVİ' }));
    await assertFails(guncelle('ofis', 'hedef-eflani', { createdAt: serverTimestamp() }));
    await assertFails(guncelle('ofis', 'hedef-eflani', { baskaAlan: 1 }));
  });
  it('tür denetimi: adi sayı olamaz, sicil liste olamaz, aktif metin olamaz', async () => {
    await assertFails(guncelle('ofis', 'hedef-eflani', { adi: 5 }));
    await assertFails(guncelle('ofis', 'hedef-eflani', { sicil: [1] }));
    await assertFails(guncelle('ofis', 'hedef-eflani', { aktif: 'hayır' }));
  });
});

describe('users — pasife al (aktif)', () => {
  it('kapsamdaki kişi pasife alınır / yeniden etkinleştirilir', async () => {
    await assertSucceeds(guncelle('ofis', 'hedef-eflani', { aktif: false }));
    await assertSucceeds(guncelle('ofis', 'hedef-eflani', { aktif: true }));
    await assertSucceeds(guncelle('eflani', 'hedef-eflani', { aktif: false }));
  });
  it('kapsam dışı kişi pasife alınamaz', async () => {
    await assertFails(guncelle('merkez', 'hedef-eflani', { aktif: false }));
  });
  it('yönetici kendini pasife alamaz', async () => {
    await assertFails(guncelle('ofis', 'ofis', { aktif: false }));
    await assertFails(guncelle('eflani', 'eflani', { aktif: false }));
  });
});

describe('users — yetki yükseltme', () => {
  it('yönetici kendi rolünü/MP\'sini değiştiremez (OFİS dahil)', async () => {
    await assertFails(guncelle('ofis', 'ofis', { role: 'user' }));
    await assertFails(guncelle('ofis', 'ofis', { mp: 'MERKEZ' }));
    await assertFails(guncelle('merkez', 'merkez', { mp: 'OFİS' }));
    await assertFails(guncelle('eflani', 'eflani', { role: 'user' }));
  });
  it('yönetici kendi diğer alanlarını (telefon) güncelleyebilir', async () => {
    await assertSucceeds(guncelle('eflani', 'eflani', { phone: '5' }));
  });
  it('role yalnız OFİS yöneticisi tarafından değiştirilir', async () => {
    await assertFails(guncelle('eflani', 'hedef-eflani', { role: 'admin' }));
    await assertFails(guncelle('merkez', 'hedef-merkez', { role: 'admin' }));
    await assertFails(guncelle('bakim', 'hedef-bakim', { role: 'admin' }));
    await assertFails(guncelle('eflani', 'hedef-yonetici', { role: 'user' }));
    await assertSucceeds(guncelle('ofis', 'hedef-eflani', { role: 'admin' }));
    await assertSucceeds(guncelle('ofis', 'hedef-yonetici', { role: 'user' }));
  });
  it('role geçersiz değer alamaz', async () => {
    await assertFails(guncelle('ofis', 'hedef-eflani', { role: 'ADMİN' }));
    await assertFails(guncelle('ofis', 'hedef-eflani', { role: 'superadmin' }));
  });
  it('MERKEZ yöneticisi birini OFİS yapamaz; kapsamındaki MP\'lere atayabilir', async () => {
    await assertFails(guncelle('merkez', 'hedef-merkez', { mp: 'OFİS' }));
    await assertFails(guncelle('merkez', 'hedef-merkez', { mp: 'EFLANİ MP' }));
    await assertSucceeds(guncelle('merkez', 'hedef-merkez', { mp: 'OVACIK' }));
    await assertSucceeds(guncelle('merkez', 'hedef-ovacik', { mp: 'MERKEZ' }));
  });
  it('OFİS yöneticisi herhangi bir bilinen MP\'ye atayabilir; bilinmeyen MP\'ye atayamaz', async () => {
    await assertSucceeds(guncelle('ofis', 'hedef-eflani', { mp: 'OFİS' }));
    await assertSucceeds(guncelle('ofis', 'hedef-bilinmeyen', { mp: 'BAKIM' }));
    await assertFails(guncelle('ofis', 'hedef-eflani', { mp: 'XYZ' }));
    await assertFails(guncelle('ofis', 'hedef-eflani', { mp: 5 }));
  });
  it('kapsam dışı birini kendi kapsamına çekemez (MP\'si dışında kayıt güncellenemediği için)', async () => {
    await assertFails(guncelle('merkez', 'hedef-eflani', { mp: 'MERKEZ' }));
  });
  it('yönetici olmayan "kendi kendini admin yap" tüm yolları kapalı: set ile üzerine yazma', async () => {
    await assertFails(setDoc(doc(db('kullanici'), 'users', 'kullanici'), { adi: 'x', role: 'admin', mp: 'OFİS' }));
    await assertFails(setDoc(doc(db('eflani'), 'users', 'hedef-eflani'), { adi: 'x', role: 'admin', mp: 'EFLANİ MP' }));
  });
});

describe('users — oluşturma ve silme (yönetici)', () => {
  const mobilBelge = (mp: string, ekstra: Record<string, unknown> = {}) => ({
    adi: 'Yeni', soyadi: 'Kisi', sicil: 777, phone: '5', unvan: 'OPERATÖR', mp, 'bölge': 'B', dom: 'D', om: 'KARABÜK OM',
    role: 'user', yaka: 'MAVİ', createdAt: serverTimestamp(), ...ekstra,
  });
  it('OFİS yöneticisi her MP\'ye kişi ekler', async () => {
    for (const mp of ['EFLANİ MP', 'YENİCE MP', 'MERKEZ', 'ESKİPAZAR MP', 'OFİS', 'BAKIM', 'OVACIK']) {
      await assertSucceeds(addDoc(collection(db('ofis'), 'users'), mobilBelge(mp)));
    }
  });
  it('kapsam dışı MP\'ye ekleme mobil uyumluluk için İZİNLİ (2. aşama notu); OFİS\'e ekleme yalnız OFİS yöneticisinde', async () => {
    await assertSucceeds(addDoc(collection(db('merkez'), 'users'), mobilBelge('EFLANİ MP')));
    await assertSucceeds(addDoc(collection(db('eflani'), 'users'), mobilBelge('EFLANİ MP')));
    await assertFails(addDoc(collection(db('merkez'), 'users'), mobilBelge('OFİS')));
  });
  it('admin rolüyle ekleme yalnız OFİS yöneticisinde; geçersiz rol/MP/ekstra alan reddedilir', async () => {
    await assertSucceeds(addDoc(collection(db('ofis'), 'users'), mobilBelge('OFİS', { role: 'admin' })));
    await assertFails(addDoc(collection(db('merkez'), 'users'), mobilBelge('MERKEZ', { role: 'admin' })));
    await assertFails(addDoc(collection(db('ofis'), 'users'), mobilBelge('XYZ')));
    await assertFails(addDoc(collection(db('ofis'), 'users'), mobilBelge('MERKEZ', { role: 'ADMİN' })));
    await assertFails(addDoc(collection(db('ofis'), 'users'), mobilBelge('MERKEZ', { baskaAlan: 1 })));
  });
  it('createdAt sunucu zamanı olmalı', async () => {
    await assertFails(addDoc(collection(db('ofis'), 'users'), mobilBelge('MERKEZ', { createdAt: new Date(0) })));
  });
  it('yönetici olmayan ve belgesiz hesap ekleyemez', async () => {
    await assertFails(addDoc(collection(db('kullanici'), 'users'), mobilBelge('EFLANİ MP')));
    await assertFails(addDoc(collection(db('belgesiz'), 'users'), mobilBelge('EFLANİ MP')));
    await assertFails(addDoc(collection(db(null), 'users'), mobilBelge('EFLANİ MP')));
  });
  it('silme: yalnız kapsamındaki kişiyi ve kendisi dışında', async () => {
    await assertSucceeds(deleteDoc(doc(db('ofis'), 'users', 'hedef-eflani')));
    await assertFails(deleteDoc(doc(db('merkez'), 'users', 'hedef-eflani')));
    await assertFails(deleteDoc(doc(db('ofis'), 'users', 'ofis')));
    await assertFails(deleteDoc(doc(db('kullanici'), 'users', 'hedef-eflani')));
    await assertFails(deleteDoc(doc(db(null), 'users', 'hedef-eflani')));
  });
});
