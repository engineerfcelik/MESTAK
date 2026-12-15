// MOBİL UYUMLULUK: lib/ altındaki her Firestore işleminin (envanter) kurallarla birebir tekrarı.
// Bunların TAMAMI geçmelidir; biri başarısız olursa kural mobil uygulamayı bozar.
import { describe, it } from 'vitest';
import { assertSucceeds } from '@firebase/rules-unit-testing';
import {
  addDoc, collection, deleteDoc, doc, documentId, getDoc, getDocs, limit, orderBy, query,
  serverTimestamp, Timestamp, updateDoc, where,
} from 'firebase/firestore';
import { env, ortamHazirla } from './ortak';
import { veritabani } from './yardimci';

ortamHazirla();
const db = (uid: string) => veritabani(env, uid);
const ts = (s: number) => Timestamp.fromMillis(s * 1000);

// Normal kullanıcı ve her rol/MP kombinasyonundan yöneticiler.
const HERKES = ['kullanici', 'kullaniciOfis', 'ofis', 'merkez', 'bakim', 'eflani', 'ovacikAdmin'];
const YONETICILER = ['ofis', 'merkez', 'bakim', 'eflani', 'ovacikAdmin'];

describe.each(HERKES)('mobil uyumluluk — %s (okuma)', (uid) => {
  it('main.dart:28/186, mesai:658 — kendi users belgesi get', async () => {
    await assertSucceeds(getDoc(doc(db(uid), 'users', uid)));
  });
  it('mesai:696/3050 — users: yaka==MAVİ (OFİS, filtresiz mp)', async () => {
    await assertSucceeds(getDocs(query(collection(db(uid), 'users'), where('yaka', '==', 'MAVİ'))));
  });
  it('mesai:696/3050 — users: yaka==MAVİ + mp==x', async () => {
    await assertSucceeds(getDocs(query(collection(db(uid), 'users'), where('yaka', '==', 'MAVİ'), where('mp', '==', 'EFLANİ MP'))));
  });
  it('mesai:696/3050 — users: yaka==MAVİ + mp in [MERKEZ, OVACIK]', async () => {
    await assertSucceeds(getDocs(query(collection(db(uid), 'users'), where('yaka', '==', 'MAVİ'), where('mp', 'in', ['MERKEZ', 'OVACIK']))));
  });
  it('mesai:142/864 — users: documentId whereIn (≤30)', async () => {
    const ids = Array.from({ length: 30 }, (_, i) => (i < 3 ? ['hedef-eflani', 'kullanici', 'ofis'][i] : `yok${i}`));
    await assertSucceeds(getDocs(query(collection(db(uid), 'users'), where(documentId(), 'in', ids))));
  });
  it('mesai:917 — users: adi==, soyadi==', async () => {
    await assertSucceeds(getDocs(query(collection(db(uid), 'users'), where('adi', '==', 'Hedef'), where('soyadi', '==', 'Bir'))));
  });
  it('mesai:4269/4285 — users: sicil== (string ve int) limit(1)', async () => {
    await assertSucceeds(getDocs(query(collection(db(uid), 'users'), where('sicil', '==', '100'), limit(1))));
    await assertSucceeds(getDocs(query(collection(db(uid), 'users'), where('sicil', '==', 100), limit(1))));
  });
  it('gunluk_plan:1270 — users: mp== + unvan in [...]', async () => {
    await assertSucceeds(getDocs(query(collection(db(uid), 'users'), where('mp', '==', 'EFLANİ MP'), where('unvan', 'in', ['OPERATÖR', 'İSG KAPTANI', 'BAKIM OPERATÖRÜ']))));
  });
  it('raporlar:78 — users: filtresiz tüm koleksiyon', async () => {
    await assertSucceeds(getDocs(collection(db(uid), 'users')));
  });
  it('mesai:118 — mesailer: tarih aralığı + orderBy', async () => {
    await assertSucceeds(getDocs(query(collection(db(uid), 'mesailer'), where('tarih', '>=', ts(1)), where('tarih', '<=', ts(99)), orderBy('tarih'))));
  });
  it('mesai:744 — mesailer: userId==', async () => {
    await assertSucceeds(getDocs(query(collection(db(uid), 'mesailer'), where('userId', '==', uid))));
  });
  it('mesai:832/3075 — mesailer: yalnız tarih aralığı', async () => {
    await assertSucceeds(getDocs(query(collection(db(uid), 'mesailer'), where('tarih', '>=', ts(1)), where('tarih', '<=', ts(99)))));
  });
  it('raporlar:62 — mesailer: filtresiz tüm koleksiyon', async () => {
    await assertSucceeds(getDocs(collection(db(uid), 'mesailer')));
  });
  it('mesai:1592/1622 — mesailer: doc get; userId==+tarih== limit(1)', async () => {
    await assertSucceeds(getDoc(doc(db(uid), 'mesailer', 'm1')));
    await assertSucceeds(getDocs(query(collection(db(uid), 'mesailer'), where('userId', '==', uid), where('tarih', '==', ts(10)), limit(1))));
  });
  it('mesai:593 — son_tarihler: tümü', async () => {
    await assertSucceeds(getDocs(collection(db(uid), 'son_tarihler')));
  });
  it('gunluk_plan:247 — gunluk_planlar: tarih== + mp==', async () => {
    await assertSucceeds(getDocs(query(collection(db(uid), 'gunluk_planlar'), where('tarih', '==', '2026-01-01'), where('mp', '==', 'EFLANİ'))));
  });
  it('direk_dikimi:632 — direkler: durum==', async () => {
    await assertSucceeds(getDocs(query(collection(db(uid), 'direkler'), where('durum', '==', 'bekliyor'))));
  });
  it('gunluk_plan:1276 — araclar: mp== + aktif==true', async () => {
    await assertSucceeds(getDocs(query(collection(db(uid), 'araclar'), where('mp', '==', 'EFLANİ MP'), where('aktif', '==', true))));
  });
  it('config/mesai_nedenleri okunur (panel + gelecekteki mobil okuma)', async () => {
    await assertSucceeds(getDoc(doc(db(uid), 'config', 'mesai_nedenleri')));
  });
});

describe.each(HERKES)('mobil uyumluluk — %s (yazma)', (uid) => {
  it('mesai:1509 — mesailer .add (KAYIT)', async () => {
    await assertSucceeds(addDoc(collection(db(uid), 'mesailer'), {
      userId: uid, tarih: ts(5), vardiya: 'GÜNDÜZ', mesaiBaslangic: '08:00', mesaiBitis: '10:00',
      calismaSuresi: 2, aciklama: 'x', createdAt: serverTimestamp(), onayDurumu: 'KAYIT',
    }));
  });
  it('mesai:2218 — mesailer update; 4847 onayDurumu; 5013 delete', async () => {
    await assertSucceeds(updateDoc(doc(db(uid), 'mesailer', 'm1'), { vardiya: 'X', mesaiBaslangic: '1', mesaiBitis: '2', calismaSuresi: 1, aciklama: 'y', updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(db(uid), 'mesailer', 'm1'), { onayDurumu: 'ONAYLANDI' }));
    await assertSucceeds(deleteDoc(doc(db(uid), 'mesailer', 'm2')));
  });
  it('mesai:4364 — Excel içe aktarma: başkası adına mesailer .add (ONAYLANDI)', async () => {
    await assertSucceeds(addDoc(collection(db(uid), 'mesailer'), { userId: 'hedef-eflani', tarih: ts(5), onayDurumu: 'ONAYLANDI', createdAt: serverTimestamp() }));
  });
  it('mesai:2604 — son_tarihler .add', async () => {
    await assertSucceeds(addDoc(collection(db(uid), 'son_tarihler'), { baslangic: ts(1), bitis: ts(2), createdAt: serverTimestamp() }));
  });
  it('gunluk_plan:315/340/299 — gunluk_planlar add, update, delete', async () => {
    const r = await assertSucceeds(addDoc(collection(db(uid), 'gunluk_planlar'), { tarih: '2026-01-02', mp: 'EFLANİ', vardiya: 'G', personeller: [], arac: null, aciklama: '', telsizKodu: '', olusturulma: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(db(uid), 'gunluk_planlar', r.id), { vardiya: 'H', personeller: ['a'], arac: 'x', aciklama: 'y', telsizKodu: 'z' }));
    await assertSucceeds(deleteDoc(doc(db(uid), 'gunluk_planlar', 'g1')));
  });
  it('direk_dikimi:351/547 — direkler add, update', async () => {
    const r = await assertSucceeds(addDoc(collection(db(uid), 'direkler'), {
      ilce: 'X', koyMahalle: 'Y', derinlik: 1, en: 1, boy: 1, hacimM3: 1, durum: 'bekliyor', kepceciUid: uid, kepceciAdi: 'A',
      girisTarihi: serverTimestamp(), siparisEdilenBetonM3: null, tamamlayanAdi: null, tamamlanmaTarihi: null,
    }));
    await assertSucceeds(updateDoc(doc(db(uid), 'direkler', r.id), { durum: 'tamam', siparisEdilenBetonM3: 2, tamamlayanUid: uid, tamamlayanAdi: 'A', tamamlanmaTarihi: serverTimestamp() }));
  });
});

// home_page.dart:411-446 — yönetici "Kullanıcı ekle" (.add). Mobil diyalog MP seçenekleri:
// EFLANİ MP, YENİCE MP, MERKEZ, ESKİPAZAR MP, OFİS. role her zaman 'user', yaka 'MAVİ'.
// BİLİNEN SAPMA: OFİS dışı yönetici "OFİS" MP'sine kişi eklerse kural reddeder (kasıtlı; diğerleri geçer).
describe.each(YONETICILER)('mobil uyumluluk — %s (home_page Kullanıcı ekle)', (uid) => {
  const mobilBelge = (mp: string, sicil: number | null) => ({
    adi: 'Yeni', soyadi: 'Kisi', sicil, phone: '', unvan: 'OPERATÖR', mp, 'bölge': '', dom: '', om: 'KARABÜK OM',
    role: 'user', yaka: 'MAVİ', createdAt: serverTimestamp(),
  });
  it.each(['EFLANİ MP', 'YENİCE MP', 'MERKEZ', 'ESKİPAZAR MP'])('MP=%s (sicil sayı ve null)', async (mp) => {
    await assertSucceeds(addDoc(collection(db(uid), 'users'), mobilBelge(mp, 4242)));
    await assertSucceeds(addDoc(collection(db(uid), 'users'), mobilBelge(mp, null)));
  });
  it('MP=OFİS yalnız OFİS yöneticisi için (bilinen sapma)', async () => {
    if (uid === 'ofis') await assertSucceeds(addDoc(collection(db(uid), 'users'), mobilBelge('OFİS', 1)));
  });
});

// ESKİ SÜRÜMLER (git geçmişi, salt okuma): 1.1.1 ve 1.2.0'ın Firestore erişimi güncel kodla AYNI (aynı sorgular,
// aynı koleksiyonlar; test grupları yukarıda). Tek fark 1.1.0 (7658bf3): mesai/onay ekranı kişi bilgisini
// documentId whereIn yerine her mesaj için tek tek users.doc(userId).get() ile çekiyordu — hesapsız (otomatik kimlikli)
// kayıtlar dahil, başkasının belgesi.
describe.each(HERKES)('mobil uyumluluk — %s (eski sürüm 1.1.0: users.doc(userId).get)', (uid) => {
  it('başka kullanıcının ve hesapsız kaydın belgesi tek tek okunur; olmayan belge de okunur (exists=false)', async () => {
    await assertSucceeds(getDoc(doc(db(uid), 'users', 'hedef-eflani')));
    await assertSucceeds(getDoc(doc(db(uid), 'users', 'kullanici')));
    await assertSucceeds(getDoc(doc(db(uid), 'users', 'yok-boyle-bir-belge')));
  });
});
