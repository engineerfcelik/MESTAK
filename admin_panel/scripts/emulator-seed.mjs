// Emülatör için sahte (demo) hesaplar ve users belgeleri oluşturur.
// YALNIZCA emülatörde çalışır: canlı projeye veya uzak bir adrese karşı çalışmayı reddeder.
// Kullanım: önce `npm run emulators`, sonra `npm run seed`.

const AUTH_URL = process.env.AUTH_EMULATOR_URL ?? 'http://127.0.0.1:9099';
const FIRESTORE_HOST = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080';
const PROJE = process.env.SEED_PROJECT_ID ?? 'demo-mestak';
const PAROLA = 'Demo-Sifre-123';

function dur(mesaj) {
  console.error(`REDDEDİLDİ: ${mesaj}`);
  process.exit(1);
}

const yerel = (host) => ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(host);

// --- Koruma 1: proje kimliği "demo-" ile başlamalı (emülatörde canlı projeye bağlanılamaz).
if (!PROJE.startsWith('demo-')) dur(`proje kimliği "demo-" ile başlamalı (verilen: ${PROJE}).`);

// --- Koruma 2: adresler yalnızca bu bilgisayarı göstermeli.
let authAdresi;
try {
  authAdresi = new URL(AUTH_URL);
} catch {
  dur('AUTH_EMULATOR_URL geçerli bir adres değil.');
}
if (!yerel(authAdresi.hostname)) dur('Auth adresi yerel değil.');
const fsHost = FIRESTORE_HOST.replace(/^https?:\/\//, '').replace(/:\d+$/, '');
if (!yerel(fsHost)) dur('Firestore adresi yerel değil.');

// --- Koruma 3: karşıdaki gerçekten bir emülatör mü?
async function emulatorMu() {
  try {
    const a = await fetch(`${AUTH_URL}/`).then((r) => r.json());
    const f = await fetch(`http://${FIRESTORE_HOST}/`).then((r) => r.text());
    return Boolean(a?.authEmulator) && f.trim() === 'Ok';
  } catch {
    return false;
  }
}
if (!(await emulatorMu())) {
  dur('Auth ve Firestore emülatörleri bulunamadı. Önce `npm run emulators` çalıştırın.');
}

const BELGELER = `http://${FIRESTORE_HOST}/v1/projects/${PROJE}/databases/(default)/documents/users`;
const baslik = { 'Content-Type': 'application/json', Authorization: 'Bearer owner' };

const HESAPLAR = [
  { kullanici: 'demo.ofis', belge: { adi: 'Demo', soyadi: 'Ofis Yöneticisi', role: 'admin', mp: 'OFİS' } },
  { kullanici: 'demo.merkez', belge: { adi: 'Demo', soyadi: 'Merkez Yöneticisi', role: 'admin', mp: 'MERKEZ' } },
  { kullanici: 'demo.bakim', belge: { adi: 'Demo', soyadi: 'Bakım Yöneticisi', role: 'admin', mp: 'BAKIM' } },
  { kullanici: 'demo.kullanici', belge: { adi: 'Demo', soyadi: 'Kullanıcı', role: 'user', mp: 'MERKEZ' } },
  { kullanici: 'demo.adminbuyuk', belge: { adi: 'Demo', soyadi: 'Büyük Harfli Rol', role: 'ADMİN', mp: 'MERKEZ' } },
  { kullanici: 'demo.mpsiz', belge: { adi: 'Demo', soyadi: 'MP Tanınmıyor', role: 'admin', mp: 'BİLİNMEYEN' } },
  { kullanici: 'demo.belgesiz', belge: null }, // Auth hesabı var, users belgesi yok
];

function alan(deger) {
  if (typeof deger === 'number') return { integerValue: String(deger) };
  return { stringValue: String(deger) };
}

async function hesapOlustur(eposta) {
  const govde = JSON.stringify({ email: eposta, password: PAROLA, returnSecureToken: true });
  const anahtar = 'key=sahte-api-anahtari';
  const kayit = await fetch(`${AUTH_URL}/identitytoolkit.googleapis.com/v1/accounts:signUp?${anahtar}`, {
    method: 'POST',
    headers: baslik,
    body: govde,
  }).then((r) => r.json());
  if (kayit.localId) return kayit.localId;
  if (kayit.error?.message === 'EMAIL_EXISTS') {
    const giris = await fetch(
      `${AUTH_URL}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?${anahtar}`,
      { method: 'POST', headers: baslik, body: govde },
    ).then((r) => r.json());
    if (giris.localId) return giris.localId;
  }
  throw new Error(`Hesap oluşturulamadı: ${eposta} (${kayit.error?.message ?? 'bilinmeyen'})`);
}

for (const { kullanici, belge } of HESAPLAR) {
  const uid = await hesapOlustur(`${kullanici}@mesaitakip.com`);
  if (belge === null) {
    await fetch(`${BELGELER}/${uid}`, { method: 'DELETE', headers: baslik });
    console.log(`${kullanici.padEnd(16)} Auth hesabı var, users belgesi yok`);
    continue;
  }
  const alanlar = Object.fromEntries(Object.entries({ ...belge, om: 'KARABÜK OM' }).map(([k, v]) => [k, alan(v)]));
  const yanit = await fetch(`${BELGELER}/${uid}`, {
    method: 'PATCH',
    headers: baslik,
    body: JSON.stringify({ fields: alanlar }),
  });
  if (!yanit.ok) throw new Error(`Belge yazılamadı: ${kullanici} (${yanit.status})`);
  console.log(`${kullanici.padEnd(16)} role=${belge.role} mp=${belge.mp}`);
}

console.log(`\nHazır. Parola (hepsi için): ${PAROLA}`);
