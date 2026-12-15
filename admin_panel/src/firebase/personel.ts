// Veri katmanı: users koleksiyonunun anlık dinlenmesi yalnızca burada yapılır.
import { collection, onSnapshot, query, where, type Unsubscribe } from 'firebase/firestore';
import { personelKaydiOlustur, type PersonelKaydi } from '../lib/personel';
import { db } from './app';

/** Sunucudan ilk yanıt bu sürede gelmezse liste yüklenemedi sayılır. */
export const SUNUCU_BEKLEME_MS = 10_000;

/**
 * users koleksiyonunu anlık dinler.
 * @param mpDegerleri OFİS için null (tüm belgeler); diğerleri için where('mp','in',…) değerleri.
 *   Boş liste yöneticinin hiçbir kaydı göremediği anlamına gelir; sorgu atılmaz.
 *
 * Yalnızca sunucudan gelen anlık görüntüler iletilir. Önbellekten gelen ilk görüntü atlanır:
 * giriş sırasında okunan yönetici belgesi önbellekte olduğundan, aksi halde liste önce tek kişiyle
 * görünüp sonra tamamlanırdı. Hata durumunda ham hata iletilmez; yalnızca onHata çağrılır.
 */
export function personelDinle(
  mpDegerleri: string[] | null,
  onData: (kayitlar: PersonelKaydi[]) => void,
  onHata: () => void,
): Unsubscribe {
  if (mpDegerleri !== null && mpDegerleri.length === 0) {
    onData([]);
    return () => undefined;
  }
  const kaynak = collection(db, 'users');
  const sorgu = mpDegerleri === null ? kaynak : query(kaynak, where('mp', 'in', mpDegerleri));

  let zamanlayici: ReturnType<typeof setTimeout> | undefined = setTimeout(() => {
    zamanlayici = undefined;
    onHata();
  }, SUNUCU_BEKLEME_MS);
  const zamanlayiciyiDurdur = () => {
    if (zamanlayici !== undefined) {
      clearTimeout(zamanlayici);
      zamanlayici = undefined;
    }
  };

  const iptal = onSnapshot(
    sorgu,
    { includeMetadataChanges: true },
    (anlik) => {
      if (anlik.metadata.fromCache) return;
      zamanlayiciyiDurdur();
      onData(anlik.docs.map((d) => personelKaydiOlustur(d.id, d.data())));
    },
    () => {
      zamanlayiciyiDurdur();
      onHata();
    },
  );
  return () => {
    zamanlayiciyiDurdur();
    iptal();
  };
}
