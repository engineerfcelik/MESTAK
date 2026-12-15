import { useCallback, useState } from 'react';
import { personelAktifYaz, personelEkle, personelGuncelle } from '../firebase/personel';
import type { YeniKisiBelgesi } from '../lib/yeniKisi';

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
  const durumYaz = useCallback(async (id: string, aktif: boolean) => {
    setKaydediliyor(true);
    try {
      return await personelAktifYaz(id, aktif);
    } finally {
      setKaydediliyor(false);
    }
  }, []);
  const ekle = useCallback(async (belge: YeniKisiBelgesi) => {
    setKaydediliyor(true);
    try {
      return await personelEkle(belge);
    } finally {
      setKaydediliyor(false);
    }
  }, []);
  return { kaydet, kaydediliyor, durumYaz, ekle };
}
