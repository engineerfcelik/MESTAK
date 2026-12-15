import { useCallback, useEffect, useState } from 'react';
import { personelDinle } from '../firebase/personel';
import { mpSorguDegerleri } from '../lib/mpKapsami';
import type { PersonelKaydi } from '../lib/personel';

export type PersonelDurumu =
  | { durum: 'yukleniyor' }
  | { durum: 'hata' }
  | { durum: 'hazir'; kayitlar: PersonelKaydi[] };

/**
 * Yöneticinin kapsamındaki users belgelerini anlık izler (kayıt değişince liste kendiliğinden güncellenir).
 * Sayfalar Firestore'u doğrudan çağırmaz; bu kancayı kullanır.
 */
export function usePersonelListesi(yoneticiMp: string) {
  const [sonuc, setSonuc] = useState<PersonelDurumu>({ durum: 'yukleniyor' });
  const [deneme, setDeneme] = useState(0);

  useEffect(() => {
    setSonuc({ durum: 'yukleniyor' });
    return personelDinle(
      mpSorguDegerleri(yoneticiMp),
      (kayitlar) => setSonuc({ durum: 'hazir', kayitlar }),
      () => setSonuc({ durum: 'hata' }),
    );
  }, [yoneticiMp, deneme]);

  const yenidenDene = useCallback(() => setDeneme((n) => n + 1), []);
  return { sonuc, yenidenDene };
}
