import { describe, it } from 'vitest';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc, addDoc } from 'firebase/firestore';
import { env, ortamHazirla } from './ortak';
import { veritabani } from './yardimci';

ortamHazirla();
const db = (uid: string | null) => veritabani(env, uid);

const madde = (i: number) => ({ id: `id${i}`, metin: `Neden ${i}`, aktif: true, sira: i + 1 });
const liste = (n: number) => Array.from({ length: n }, (_, i) => madde(i));
const nedenBelgesi = (uid: string, maddeler: unknown) => ({ maddeler, guncellemeZamani: serverTimestamp(), guncelleyen: uid });
const nedenRef = (uid: string | null) => doc(db(uid), 'config', 'mesai_nedenleri');

describe('config/mesai_nedenleri — erişim', () => {
  it('okuma: geçerli hesap evet; oturumsuz ve belgesiz hayır', async () => {
    await assertSucceeds(getDoc(nedenRef('kullanici')));
    await assertSucceeds(getDoc(nedenRef('eflani')));
    await assertFails(getDoc(nedenRef(null)));
    await assertFails(getDoc(nedenRef('belgesiz')));
  });
  it('yazma: yalnız OFİS yöneticisi', async () => {
    await assertSucceeds(setDoc(nedenRef('ofis'), nedenBelgesi('ofis', liste(3))));
    for (const uid of ['merkez', 'bakim', 'eflani', 'ovacikAdmin', 'mpsiz', 'kullanici', 'kullaniciOfis', 'belgesiz', 'buyukAdmin']) {
      await assertFails(setDoc(nedenRef(uid), nedenBelgesi(uid, liste(3))));
    }
    await assertFails(setDoc(nedenRef(null), nedenBelgesi('x', liste(3))));
  });
  it('transaction güncellemesi (updateDoc) OFİS yöneticisinde çalışır', async () => {
    await assertSucceeds(updateDoc(nedenRef('ofis'), nedenBelgesi('ofis', liste(2))));
    await assertFails(updateDoc(nedenRef('merkez'), nedenBelgesi('merkez', liste(2))));
  });
  it('silme herkese kapalı', async () => {
    await assertFails(deleteDoc(nedenRef('ofis')));
  });
  it('config altındaki başka belgeler kapalı', async () => {
    await assertFails(getDoc(doc(db('ofis'), 'config', 'baska')));
    await assertFails(setDoc(doc(db('ofis'), 'config', 'baska'), { x: 2 }));
  });
});

describe('config/mesai_nedenleri — yapı doğrulaması', () => {
  const yaz = (b: Record<string, unknown>) => setDoc(nedenRef('ofis'), b);
  it('boş liste geçerli', async () => {
    await assertSucceeds(yaz(nedenBelgesi('ofis', [])));
  });
  it('maddeler liste değilse reddedilir', async () => {
    await assertFails(yaz(nedenBelgesi('ofis', 'metin')));
    await assertFails(yaz(nedenBelgesi('ofis', { a: 1 })));
    await assertFails(yaz(nedenBelgesi('ofis', null)));
  });
  it('madde içi yapı kurallarda DENETLENMEZ (ifade sınırı); bu panelin zod doğrulamasına bırakıldı — bilinen sınır', async () => {
    await assertSucceeds(yaz(nedenBelgesi('ofis', [{ id: 1, metin: 5 }])));
  });
  it('en fazla 60 madde; 61. madde reddedilir', async () => {
    await assertSucceeds(yaz(nedenBelgesi('ofis', liste(60))));
    await assertFails(yaz(nedenBelgesi('ofis', liste(61))));
  });
  it('üst alanlar: fazla alan, sahte zaman, başkasının uid\'si, eksik alan reddedilir', async () => {
    await assertFails(yaz({ ...nedenBelgesi('ofis', liste(1)), fazla: 1 }));
    await assertFails(yaz({ ...nedenBelgesi('ofis', liste(1)), guncellemeZamani: new Date(0) }));
    await assertFails(yaz({ ...nedenBelgesi('ofis', liste(1)), guncelleyen: 'baskasi' }));
    await assertFails(yaz({ maddeler: liste(1), guncellemeZamani: serverTimestamp() }));
  });
  it('seed dosyasındaki gerçek biçim (28 madde) geçer', async () => {
    await assertSucceeds(yaz(nedenBelgesi('ofis', liste(28))));
  });
});

describe('Diğer koleksiyonlar — erişim', () => {
  const okunur: [string, string][] = [['mesailer', 'm1'], ['son_tarihler', 's1'], ['gunluk_planlar', 'g1'], ['direkler', 'd1'], ['araclar', 'a1']];
  it.each(okunur)('%s: oturumsuz ve belgesiz hesap okuyamaz/listeleyemez', async (kol, id) => {
    await assertFails(getDoc(doc(db(null), kol, id)));
    await assertFails(getDocs(collection(db(null), kol)));
    await assertFails(getDoc(doc(db('belgesiz'), kol, id)));
    await assertFails(getDocs(collection(db('belgesiz'), kol)));
  });
  it.each(okunur)('%s: normal kullanıcı ve yöneticiler okur', async (kol, id) => {
    for (const uid of ['kullanici', 'ofis', 'merkez', 'bakim']) {
      await assertSucceeds(getDoc(doc(db(uid), kol, id)));
      await assertSucceeds(getDocs(collection(db(uid), kol)));
    }
  });
  it.each(['mesailer', 'son_tarihler', 'gunluk_planlar', 'direkler'])('%s: yazma yalnız geçerli hesapta', async (kol) => {
    await assertSucceeds(addDoc(collection(db('kullanici'), kol), { x: 1 }));
    await assertSucceeds(addDoc(collection(db('ofis'), kol), { x: 1 }));
    await assertFails(addDoc(collection(db(null), kol), { x: 1 }));
    await assertFails(addDoc(collection(db('belgesiz'), kol), { x: 1 }));
  });
  it('araclar: istemci yazımı kapalı (herkes için)', async () => {
    await assertFails(addDoc(collection(db('ofis'), 'araclar'), { mp: 'X', aktif: true }));
    await assertFails(updateDoc(doc(db('ofis'), 'araclar', 'a1'), { aktif: false }));
    await assertFails(deleteDoc(doc(db('ofis'), 'araclar', 'a1')));
  });
  it('tanımsız koleksiyon herkese kapalı (admin dahil)', async () => {
    await assertFails(getDoc(doc(db('ofis'), 'bilinmeyen', 'x')));
    await assertFails(setDoc(doc(db('ofis'), 'bilinmeyen', 'x'), { a: 1 }));
  });
});
