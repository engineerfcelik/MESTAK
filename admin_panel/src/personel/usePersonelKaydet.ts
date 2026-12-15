import { useCallback, useState } from 'react';
import { personelGuncelle } from '../firebase/personel';

/** Kişi alanlarını kaydeder. Sayfalar Firestore'u doğrudan çağırmaz; bu kanca veri katmanına köprüdür. */
export function usePersonelKaydet() {
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const kaydet = useCallback(async (id: string, alanlar: Record<string, string | number>) => {
    setKaydediliyor(true);
    try {
      return await personelGuncelle(id, alanlar);
    } finally {
      setKaydediliyor(false);
    }
  }, []);
  return { kaydet, kaydediliyor };
}
