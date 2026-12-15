// Kural testleri için ortak kurulum. Yalnızca emülatöre bağlanır (FIRESTORE_EMULATOR_HOST zorunlu).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, setDoc, Timestamp } from 'firebase/firestore';

// Mutasyon testinde değiştirilmiş kural dosyası verilebilir.
export const KURAL_DOSYASI = process.env.RULES_DOSYASI ?? resolve(__dirname, 'firestore.rules.onerisi');

export async function ortamKur(): Promise<RulesTestEnvironment> {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host || !/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(host)) {
    throw new Error('FIRESTORE_EMULATOR_HOST yok ya da yerel değil; kural testleri yalnızca emülatörde çalışır.');
  }
  const [h, p] = host.split(':');
  return initializeTestEnvironment({
    projectId: 'demo-mestak-kural',
    firestore: { rules: readFileSync(KURAL_DOSYASI, 'utf8'), host: h, port: Number(p) },
  });
}

const t = (s: number) => Timestamp.fromMillis(s * 1000);

/** Kimlik → users belgesi. Hepsi uydurma; gerçek veri yok. */
export const KULLANICILAR: Record<string, Record<string, unknown> | null> = {
  ofis: { adi: 'Ofis', soyadi: 'Yonetici', role: 'admin', mp: 'OFİS', yaka: 'BEYAZ', sicil: 1 },
  merkez: { adi: 'Merkez', soyadi: 'Yonetici', role: 'admin', mp: 'MERKEZ', yaka: 'BEYAZ', sicil: 2 },
  bakim: { adi: 'Bakim', soyadi: 'Yonetici', role: 'admin', mp: 'BAKIM', yaka: 'BEYAZ', sicil: 3 },
  eflani: { adi: 'Eflani', soyadi: 'Yonetici', role: 'admin', mp: 'EFLANİ MP', yaka: 'BEYAZ', sicil: 4 },
  ovacikAdmin: { adi: 'Ovacik', soyadi: 'Yonetici', role: 'admin', mp: 'OVACIK MP', yaka: 'BEYAZ', sicil: 5 },
  mpsiz: { adi: 'Mpsiz', soyadi: 'Yonetici', role: 'admin', mp: '', yaka: 'BEYAZ', sicil: 6 },
  buyukAdmin: { adi: 'Buyuk', soyadi: 'Harf', role: 'ADMİN', mp: 'OFİS', yaka: 'BEYAZ', sicil: 7 },
  buyukAdmin2: { adi: 'Buyuk', soyadi: 'Harf2', role: 'ADMIN', mp: 'OFİS', yaka: 'BEYAZ', sicil: 10 },
  kucukBuyukAdmin: { adi: 'Karisik', soyadi: 'Harf3', role: 'Admin', mp: 'OFİS', yaka: 'BEYAZ', sicil: 11 },
  kullanici: { adi: 'Kullanici', soyadi: 'Normal', role: 'user', mp: 'EFLANİ MP', yaka: 'BEYAZ', sicil: 8, unvan: 'OPERATÖR' },
  kullaniciOfis: { adi: 'Ofis', soyadi: 'Calisan', role: 'user', mp: 'OFİS', yaka: 'BEYAZ', sicil: 9 },
  belgesiz: null, // Auth hesabı var, users belgesi yok
  // Hesapsız (otomatik kimlikli) mavi yaka kayıtları — oturum açmaz
  'hedef-eflani': { adi: 'Hedef', soyadi: 'Bir', role: 'user', mp: 'EFLANİ MP', yaka: 'MAVİ', sicil: 100, unvan: 'OPERATÖR', phone: '5', 'bölge': 'B', dom: 'D', om: 'KARABÜK OM' },
  'hedef-merkez': { adi: 'Hedef', soyadi: 'Iki', role: 'user', mp: 'MERKEZ', yaka: 'MAVİ', sicil: 101, unvan: 'OPERATÖR' },
  'hedef-ovacik': { adi: 'Hedef', soyadi: 'Uc', role: 'user', mp: 'OVACIK MP', yaka: 'MAVİ', sicil: 102, unvan: 'OPERATÖR' },
  'hedef-bakim': { adi: 'Hedef', soyadi: 'Dort', role: 'user', mp: 'BAKIM', yaka: 'MAVİ', sicil: 103, unvan: 'OPERATÖR' },
  'hedef-ofis': { adi: 'Hedef', soyadi: 'Bes', role: 'user', mp: 'OFİS', yaka: 'MAVİ', sicil: 104 },
  'hedef-bilinmeyen': { adi: 'Hedef', soyadi: 'Alti', role: 'user', mp: 'XYZ', yaka: 'MAVİ', sicil: 105 },
  'hedef-bos': { adi: 'Hedef', soyadi: 'Yedi', role: 'user', yaka: 'MAVİ', sicil: 106 },
  'hedef-yonetici': { adi: 'Hedef', soyadi: 'Yonetici', role: 'admin', mp: 'EFLANİ MP', yaka: 'BEYAZ', sicil: 107 },
};

export async function tohumla(env: RulesTestEnvironment): Promise<void> {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const [id, veri] of Object.entries(KULLANICILAR)) {
      if (veri) await setDoc(doc(db, 'users', id), veri);
    }
    await setDoc(doc(db, 'config', 'mesai_nedenleri'), {
      maddeler: [{ id: 'a1', metin: 'Arıza', aktif: true, sira: 1 }],
      guncellemeZamani: t(1),
      guncelleyen: 'ofis',
    });
    await setDoc(doc(db, 'config', 'baska'), { x: 1 });
    await setDoc(doc(db, 'mesailer', 'm1'), { userId: 'kullanici', tarih: t(10), onayDurumu: 'KAYIT', mp: 'EFLANİ MP' });
    await setDoc(doc(db, 'mesailer', 'm2'), { userId: 'baskasi', tarih: t(11), onayDurumu: 'KAYIT' });
    await setDoc(doc(db, 'son_tarihler', 's1'), { baslangic: t(1), bitis: t(2) });
    await setDoc(doc(db, 'gunluk_planlar', 'g1'), { tarih: '2026-01-01', mp: 'EFLANİ', vardiya: 'GÜNDÜZ', personeller: [] });
    await setDoc(doc(db, 'direkler', 'd1'), { durum: 'bekliyor', ilce: 'X' });
    await setDoc(doc(db, 'araclar', 'a1'), { mp: 'EFLANİ MP', aktif: true, plaka: 'X' });
  });
}

/** uid=null → oturumsuz. */
export const veritabani = (env: RulesTestEnvironment, uid: string | null) =>
  (uid === null ? env.unauthenticatedContext() : env.authenticatedContext(uid)).firestore();
