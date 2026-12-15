// Veri katmanı: config/mesai_nedenleri belgesinin okunması ve yazılması yalnızca burada yapılır.
import {
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import { BELGE_YOK, maddeleriOku, type Madde } from '../lib/nedenler';
import { db } from './app';

export const SUNUCU_BEKLEME_MS = 10_000;

const belgeYolu = () => doc(db, 'config', 'mesai_nedenleri');

/** guncellemeZamani'nı karşılaştırılabilir metne çevirir ("saniye.nanosaniye"); yoksa null. */
export function surumJetonu(zaman: unknown): string | null {
  if (
    zaman !== null &&
    typeof zaman === 'object' &&
    'seconds' in zaman &&
    'nanoseconds' in zaman &&
    typeof zaman.seconds === 'number' &&
    typeof zaman.nanoseconds === 'number'
  ) {
    return `${zaman.seconds}.${String(zaman.nanoseconds).padStart(9, '0')}`;
  }
  return null;
}

export { BELGE_YOK };

export type NedenBelgesi =
  | { durum: 'yok' }
  /** surum: belgenin okunduğu andaki sürüm; kayıtta çakışma denetimi bununla yapılır. */
  | { durum: 'var'; maddeler: Madde[]; surum: string };

/**
 * Neden belgesini anlık dinler. Önbellekten gelen ilk görüntü atlanır (belge var olduğu halde
 * "yok" görünmesin diye); hata ve zaman aşımında ham hata iletilmez, yalnızca onHata çağrılır.
 */
export function nedenleriDinle(onData: (belge: NedenBelgesi) => void, onHata: () => void): Unsubscribe {
  let zamanlayici: ReturnType<typeof setTimeout> | undefined = setTimeout(() => {
    zamanlayici = undefined;
    onHata();
  }, SUNUCU_BEKLEME_MS);
  const durdur = () => {
    if (zamanlayici !== undefined) {
      clearTimeout(zamanlayici);
      zamanlayici = undefined;
    }
  };

  const iptal = onSnapshot(
    belgeYolu(),
    { includeMetadataChanges: true },
    (anlik) => {
      if (anlik.metadata.fromCache) return;
      durdur();
      if (!anlik.exists()) {
        onData({ durum: 'yok' });
        return;
      }
      const veri: DocumentData = anlik.data();
      onData({ durum: 'var', maddeler: maddeleriOku(veri.maddeler), surum: surumJetonu(veri.guncellemeZamani) ?? '' });
    },
    () => {
      durdur();
      onHata();
    },
  );
  return () => {
    durdur();
    iptal();
  };
}

export type KayitSonucu = { tamam: true } | { tamam: false; neden: 'cakisma' | 'hata' };

class Cakisma extends Error {}

/**
 * Listeyi TEK transaction ile yazar. Transaction içinde belgenin güncel hali okunur;
 * kullanıcının belgeyi açtığı andaki sürümden (beklenenSurum; belge yoksa BELGE_YOK) farklıysa
 * başkası değiştirmiştir: hiçbir şey yazılmaz ve 'cakisma' döner.
 * Yazılan alanlar: maddeler, guncellemeZamani (sunucu zamanı), guncelleyen (yalnızca uid).
 */
export async function nedenleriKaydet(
  maddeler: Madde[],
  beklenenSurum: string,
  uid: string,
): Promise<KayitSonucu> {
  if (!uid) return { tamam: false, neden: 'hata' };
  const ref = belgeYolu();
  const yeniVeri = {
    maddeler: maddeler.map((m) => ({ id: m.id, metin: m.metin, aktif: m.aktif, sira: m.sira })),
    guncellemeZamani: serverTimestamp(),
    guncelleyen: uid,
  };
  try {
    await runTransaction(db, async (tx) => {
      const anlik = await tx.get(ref);
      const mevcut = anlik.exists() ? (surumJetonu(anlik.data().guncellemeZamani) ?? '') : BELGE_YOK;
      if (mevcut !== beklenenSurum) throw new Cakisma();
      if (anlik.exists()) tx.update(ref, yeniVeri);
      else tx.set(ref, yeniVeri);
    });
    return { tamam: true };
  } catch (e) {
    return { tamam: false, neden: e instanceof Cakisma ? 'cakisma' : 'hata' };
  }
}
