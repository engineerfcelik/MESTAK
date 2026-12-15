// Emülatör için sahte (demo) hesaplar ve users belgeleri oluşturur. Gerçek kişi verisi İÇERMEZ.
// YALNIZCA emülatörde çalışır (korumalar emulator-ortak.mjs içinde).
// Kullanım: önce `npm run emulators`, sonra `npm run seed`.

import { belgeSil, belgeYaz, hesapOlustur, PAROLA } from './emulator-ortak.mjs';
import { nedenleriYaz } from './emulator-neden.mjs';

// --- Giriş yapabilen demo hesaplar -----------------------------------------------------------
const HESAPLAR = [
  { kullanici: 'demo.ofis', belge: { adi: 'Demo', soyadi: 'Ofis Yöneticisi', role: 'admin', mp: 'OFİS' } },
  { kullanici: 'demo.merkez', belge: { adi: 'Demo', soyadi: 'Merkez Yöneticisi', role: 'admin', mp: 'MERKEZ' } },
  { kullanici: 'demo.bakim', belge: { adi: 'Demo', soyadi: 'Bakım Yöneticisi', role: 'admin', mp: 'BAKIM' } },
  { kullanici: 'demo.kullanici', belge: { adi: 'Demo', soyadi: 'Kullanıcı', role: 'user', mp: 'MERKEZ' } },
  { kullanici: 'demo.adminbuyuk', belge: { adi: 'Demo', soyadi: 'Büyük Harfli Rol', role: 'ADMİN', mp: 'MERKEZ' } },
  { kullanici: 'demo.mpsiz', belge: { adi: 'Demo', soyadi: 'MP Tanınmıyor', role: 'admin', mp: 'BİLİNMEYEN' } },
  { kullanici: 'demo.belgesiz', belge: null }, // Auth hesabı var, users belgesi yok
];

for (const { kullanici, belge } of HESAPLAR) {
  const uid = await hesapOlustur(`${kullanici}@mesaitakip.com`);
  if (belge === null) {
    await belgeSil(uid);
    console.log(`${kullanici.padEnd(16)} Auth hesabı var, users belgesi yok`);
    continue;
  }
  await belgeYaz(uid, { ...belge, om: 'KARABÜK OM' });
  console.log(`${kullanici.padEnd(16)} role=${belge.role} mp=${belge.mp}`);
}

// --- 30 sahte kişi (giriş hesabı yok) --------------------------------------------------------
// Adlar Türkçe harf sıralamasını ve aramayı sınamak için seçilmiş uydurma adlardır.
const ADLAR = [
  ['Işıl', 'Demoğlu'], ['İlker', 'Örnekçi'], ['Çağla', 'Sahteoğlu'], ['Şule', 'Denemeli'],
  ['Ömer', 'Taslakçı'], ['Ümit', 'Demoğlu'], ['Gökhan', 'Örnekçi'], ['Ayşe', 'Sahteoğlu'],
  ['Zeynep', 'Denemeli'], ['Burak', 'Taslakçı'], ['Elif', 'Demoğlu'], ['Mert', 'Örnekçi'],
  ['Selin', 'Sahteoğlu'], ['Kaan', 'Denemeli'], ['Derya', 'Taslakçı'], ['Tolga', 'Demoğlu'],
  ['Nehir', 'Örnekçi'], ['Onur', 'Sahteoğlu'], ['Pınar', 'Denemeli'], ['Rüzgar', 'Taslakçı'],
  ['Sibel', 'Demoğlu'], ['Tuna', 'Örnekçi'], ['Ufuk', 'Sahteoğlu'], ['Yağmur', 'Denemeli'],
  ['Ziya', 'Taslakçı'], ['Aylin', 'Demoğlu'], ['Barış', 'Örnekçi'], ['Ceren', 'Sahteoğlu'],
  ['Doruk', 'Denemeli'], ['Ece', 'Taslakçı'],
];

// MP dağılımı (indeks aralıkları)
function mpBul(i) {
  if (i <= 7) return 'MERKEZ';
  if (i <= 12) return 'BAKIM';
  if (i <= 15) return 'YENİCE MP';
  if (i <= 18) return 'EFLANİ MP';
  if (i <= 21) return 'ESKİPAZAR MP';
  if (i <= 23) return 'OFİS';
  if (i <= 25) return 'OVACIK';
  if (i === 26) return 'OVACIK MP'; // yazım farkı
  if (i === 27) return 'BİLİNMEYEN MP'; // tanınmayan MP
  if (i === 28) return 'BAKIM'; // eksik alanlı kayıt
  return 'MERKEZ'; // 29: tanınmayan rol
}

const UNVANLAR = ['TEKNİSYEN', 'OPERATÖR', 'MÜHENDİS', 'ŞOFÖR'];
const PASIFLER = new Set([3, 9, 14, 20, 25]);
let sayac = 0;

for (let i = 0; i < ADLAR.length; i++) {
  const id = `demo-kisi-${String(i + 1).padStart(2, '0')}`;
  const [adi, soyadi] = ADLAR[i];
  let belge = {
    adi,
    soyadi,
    sicil: 800001 + i,
    phone: `0500000${String(1001 + i)}`,
    unvan: UNVANLAR[i % UNVANLAR.length],
    'bölge': 'KARABÜK',
    dom: `DOM-${(i % 3) + 1}`,
    mp: mpBul(i),
    om: i % 4 === 0 ? 'KARABÜK OM\n' : 'KARABÜK OM', // bazı kayıtlarda sonda satır boşluğu
    role: i === 5 ? 'admin' : i === 12 ? 'ADMİN' : i === 29 ? 'misafir' : 'user',
    yaka: i % 2 === 0 ? 'MAVİ' : 'BEYAZ',
    createdAt: new Date('2024-03-01T09:00:00Z'), // panelin dokunmaması gereken alanlar (düzenleme testi)
    mobilNotu: 'dokunma',
  };
  if (PASIFLER.has(i)) belge.aktif = false;
  if (i === 28) belge = { adi: 'Eksik', mp: 'BAKIM' }; // soyad, sicil, telefon, rol, om yok
  await belgeYaz(id, belge);
  sayac++;
}
console.log(`\n${sayac} sahte kişi yazıldı (demo-kisi-01 … demo-kisi-${sayac}).`);
console.log(`config/mesai_nedenleri → ${await nedenleriYaz('tam')}`);
console.log(`Hazır. Parola (giriş hesaplarının hepsi için): ${PAROLA}`);
