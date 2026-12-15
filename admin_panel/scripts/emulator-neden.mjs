// Emülatörde config/mesai_nedenleri belgesini senaryolara göre yazar (yalnızca emülatör; canlıyı reddeder).
//
//   node scripts/emulator-neden.mjs tam     28 maddenin tamamı (seed/mesai_nedenleri.json, birebir) — varsayılan
//   node scripts/emulator-neden.mjs gizli   küçük liste: bazı maddeler gizli (aktif:false)
//   node scripts/emulator-neden.mjs bos     maddeler: [] (boş liste)
//   node scripts/emulator-neden.mjs yok     belgeyi siler ("Liste henüz oluşturulmadı" durumu)
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { koleksiyonBelgeSil, koleksiyonBelgeYaz } from './emulator-ortak.mjs';

const ALFABE = 'abcdefghijklmnopqrstuvwxyz0123456789';
const kimlikler = new Set();
function yeniId() {
  for (;;) {
    const id = [...randomBytes(8)].map((b) => ALFABE[b % ALFABE.length]).join('');
    if (!kimlikler.has(id)) {
      kimlikler.add(id);
      return id;
    }
  }
}
const maddelerden = (metinler, gizli = []) =>
  metinler.map((metin, i) => ({ id: yeniId(), metin, aktif: !gizli.includes(i), sira: i + 1 }));

const TAM = JSON.parse(readFileSync(new URL('../seed/mesai_nedenleri.json', import.meta.url), 'utf8'));
const GIZLI_ORNEK = ['Hava Muhalefeti', 'Eğitim (gizli örnek)', 'Kısa Dönüş', 'Endeks Okuma'];

export async function nedenleriYaz(senaryo = 'tam') {
  const belge = (maddeler) => ({ maddeler, guncellemeZamani: new Date(), guncelleyen: 'emulator-seed' });
  switch (senaryo) {
    case 'tam':
      await koleksiyonBelgeYaz('config', 'mesai_nedenleri', belge(maddelerden(TAM)));
      return `${TAM.length} madde`;
    case 'gizli':
      await koleksiyonBelgeYaz('config', 'mesai_nedenleri', belge(maddelerden(GIZLI_ORNEK, [1, 3])));
      return `${GIZLI_ORNEK.length} madde, 2 gizli`;
    case 'bos':
      await koleksiyonBelgeYaz('config', 'mesai_nedenleri', belge([]));
      return 'boş liste';
    case 'yok':
      await koleksiyonBelgeSil('config', 'mesai_nedenleri');
      return 'belge silindi';
    default:
      throw new Error('Senaryo: tam | gizli | bos | yok');
  }
}

if (process.argv[1]?.endsWith('emulator-neden.mjs')) {
  console.log(`config/mesai_nedenleri → ${await nedenleriYaz(process.argv[2] ?? 'tam')}`);
}
