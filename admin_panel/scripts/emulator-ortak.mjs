// Emülatör betikleri için ortak korumalar ve yardımcılar.
// İçe aktarıldığı anda koruma denetimleri çalışır: canlı projeye veya uzak adrese karşı hiçbir betik çalışmaz.

export const AUTH_URL = process.env.AUTH_EMULATOR_URL ?? 'http://127.0.0.1:9099';
export const FIRESTORE_HOST = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080';
export const PROJE = process.env.SEED_PROJECT_ID ?? 'demo-mestak';
export const PAROLA = 'Demo-Sifre-123';

export function dur(mesaj) {
  console.error(`REDDEDİLDİ: ${mesaj}`);
  process.exit(1);
}

const yerel = (host) => ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(host);

// Koruma 1: proje kimliği "demo-" ile başlamalı (emülatörde canlı projeye bağlanılamaz).
if (!PROJE.startsWith('demo-')) dur(`proje kimliği "demo-" ile başlamalı (verilen: ${PROJE}).`);

// Koruma 2: adresler yalnızca bu bilgisayarı göstermeli.
let authAdresi;
try {
  authAdresi = new URL(AUTH_URL);
} catch {
  dur('AUTH_EMULATOR_URL geçerli bir adres değil.');
}
if (!yerel(authAdresi.hostname)) dur('Auth adresi yerel değil.');
const fsHost = FIRESTORE_HOST.replace(/^https?:\/\//, '').replace(/:\d+$/, '');
if (!yerel(fsHost)) dur('Firestore adresi yerel değil.');

// Koruma 3: karşıdaki gerçekten bir emülatör mü?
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

export const baslik = { 'Content-Type': 'application/json', Authorization: 'Bearer owner' };
const KOK = `http://${FIRESTORE_HOST}/v1/projects/${PROJE}/databases/(default)/documents`;
const BELGELER = `${KOK}/users`;

function deger(v) {
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(deger) } };
  if (v !== null && typeof v === 'object') return { mapValue: { fields: alanlar(v) } };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return { integerValue: String(v) };
  return { stringValue: String(v) };
}

const alanlar = (nesne) =>
  Object.fromEntries(
    Object.entries(nesne)
      .filter(([, v]) => v !== undefined && v !== null)
      .map(([k, v]) => [k, deger(v)]),
  );

/** Belgeyi tümüyle yazar (varsa önce siler; böylece eksik alanlı kayıtlar gerçekten eksik kalır). */
export async function belgeYaz(id, nesne) {
  await belgeSil(id);
  const yanit = await fetch(`${BELGELER}/${id}`, {
    method: 'PATCH',
    headers: baslik,
    body: JSON.stringify({ fields: alanlar(nesne) }),
  });
  if (!yanit.ok) throw new Error(`Belge yazılamadı: ${id} (${yanit.status})`);
}

/** Yalnızca verilen alanları günceller. */
export async function belgeGuncelle(id, nesne) {
  const maske = Object.keys(nesne)
    .map((k) => `updateMask.fieldPaths=${encodeURIComponent(/^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : `\`${k}\``)}`)
    .join('&');
  const yanit = await fetch(`${BELGELER}/${id}?${maske}`, {
    method: 'PATCH',
    headers: baslik,
    body: JSON.stringify({ fields: alanlar(nesne) }),
  });
  if (!yanit.ok) throw new Error(`Belge güncellenemedi: ${id} (${yanit.status})`);
}

export async function belgeSil(id) {
  await fetch(`${BELGELER}/${id}`, { method: 'DELETE', headers: baslik });
}

export async function hesapOlustur(eposta) {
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

/** Başka bir koleksiyondaki belgeyi (ör. config/mesai_nedenleri) tümüyle yazar; varsa önce siler. */
export async function koleksiyonBelgeYaz(koleksiyon, id, nesne) {
  await koleksiyonBelgeSil(koleksiyon, id);
  const yanit = await fetch(`${KOK}/${koleksiyon}/${id}`, {
    method: 'PATCH',
    headers: baslik,
    body: JSON.stringify({ fields: alanlar(nesne) }),
  });
  if (!yanit.ok) throw new Error(`Belge yazılamadı: ${koleksiyon}/${id} (${yanit.status})`);
}

export async function koleksiyonBelgeSil(koleksiyon, id) {
  await fetch(`${KOK}/${koleksiyon}/${id}`, { method: 'DELETE', headers: baslik });
}
