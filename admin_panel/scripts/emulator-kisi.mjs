// Emülatördeki users koleksiyonunda tek kişi ekler, değiştirir veya siler (anlık güncellemeyi denemek için).
// Gerçek kişi verisi kullanılmaz. YALNIZCA emülatörde çalışır.
//
//   node scripts/emulator-kisi.mjs ekle [--mp=MERKEZ] [--ad="Anlık Kişi"]
//   node scripts/emulator-kisi.mjs degistir <belgeId> alan=deger [alan=deger …]   (aktif=false gibi)
//   node scripts/emulator-kisi.mjs sil <belgeId>

import { belgeGuncelle, belgeSil, belgeYaz } from './emulator-ortak.mjs';

const [komut, ...argumanlar] = process.argv.slice(2);

function bayrak(ad, varsayilan) {
  const bulunan = argumanlar.find((a) => a.startsWith(`--${ad}=`));
  return bulunan ? bulunan.slice(ad.length + 3) : varsayilan;
}

function degerCevir(metin) {
  if (metin === 'true') return true;
  if (metin === 'false') return false;
  if (/^\d+$/.test(metin)) return Number(metin);
  return metin;
}

if (komut === 'ekle') {
  const mp = bayrak('mp', 'MERKEZ');
  const ad = bayrak('ad', `Anlık Eklenen ${new Date().toLocaleTimeString('tr-TR')}`);
  const [adi, ...soyad] = ad.split(' ');
  const id = `anlik-${Date.now().toString(36)}`;
  await belgeYaz(id, {
    adi,
    soyadi: soyad.join(' ') || 'Kişi',
    sicil: 900000 + Math.floor(Math.random() * 9999),
    phone: '05000009999',
    unvan: 'TEKNİSYEN',
    'bölge': 'KARABÜK',
    dom: 'DOM-1',
    mp,
    om: 'KARABÜK OM',
    role: 'user',
    yaka: 'MAVİ',
  });
  console.log(`Eklendi: ${id} (${ad}, mp=${mp})`);
} else if (komut === 'degistir') {
  const [id, ...ciftler] = argumanlar;
  if (!id || ciftler.length === 0) {
    console.error('Kullanım: degistir <belgeId> alan=deger [alan=deger …]');
    process.exit(1);
  }
  const nesne = Object.fromEntries(
    ciftler.map((c) => {
      const i = c.indexOf('=');
      return [c.slice(0, i), degerCevir(c.slice(i + 1))];
    }),
  );
  await belgeGuncelle(id, nesne);
  console.log(`Güncellendi: ${id} → ${JSON.stringify(nesne)}`);
} else if (komut === 'sil') {
  const [id] = argumanlar;
  if (!id) {
    console.error('Kullanım: sil <belgeId>');
    process.exit(1);
  }
  await belgeSil(id);
  console.log(`Silindi: ${id}`);
} else {
  console.error('Komutlar: ekle | degistir | sil (ayrıntı için dosyanın başındaki açıklamaya bakın)');
  process.exit(1);
}
