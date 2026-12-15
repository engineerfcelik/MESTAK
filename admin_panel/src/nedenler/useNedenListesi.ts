import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { emulatorKullan } from '../firebase/app';
import { BELGE_YOK, nedenleriDinle, nedenleriKaydet } from '../firebase/nedenler';
import { metinlerdenMaddeler, type Madde } from '../lib/nedenler';
import { ILK_DURUM, kirliMi, sunucuDegistiMi, taslakIndirgeyici } from '../lib/nedenTaslagi';

export type YuklemeDurumu = 'yukleniyor' | 'hata' | 'yok' | 'hazir';
export type KayitBildirimi = 'kaydedildi' | 'hata' | null;

/**
 * Neden listesinin dinlenmesi, taslağı ve tek-transaction kaydı. Sayfalar Firestore'u doğrudan çağırmaz.
 * Değişiklikler taslakta birikir; kaydet() hepsini tek transaction'da yazar.
 */
export function useNedenListesi(uid: string) {
  const [yukleme, setYukleme] = useState<YuklemeDurumu>('yukleniyor');
  const [durum, dagit] = useReducer(taslakIndirgeyici, ILK_DURUM);
  const [deneme, setDeneme] = useState(0);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [bildirim, setBildirim] = useState<KayitBildirimi>(null);
  const durumRef = useRef(durum);
  durumRef.current = durum;

  useEffect(() => {
    setYukleme('yukleniyor');
    return nedenleriDinle(
      (belge) => {
        setYukleme(belge.durum === 'yok' ? 'yok' : 'hazir');
        dagit({
          tur: 'canli',
          canli:
            belge.durum === 'yok'
              ? { maddeler: [], surum: BELGE_YOK }
              : { maddeler: belge.maddeler, surum: belge.surum },
        });
      },
      () => setYukleme('hata'),
    );
  }, [deneme]);

  const yenidenDene = useCallback(() => setDeneme((n) => n + 1), []);

  const duzenle = useCallback((maddeler: Madde[]) => {
    setBildirim(null);
    dagit({ tur: 'duzenle', maddeler });
  }, []);

  const kaydet = useCallback(async () => {
    const { temel, taslak } = durumRef.current;
    if (!temel) return;
    setKaydediliyor(true);
    setBildirim(null);
    const sonuc = await nedenleriKaydet(taslak, temel.surum, uid);
    setKaydediliyor(false);
    if (sonuc.tamam) {
      dagit({ tur: 'kaydedildi', maddeler: taslak });
      setBildirim('kaydedildi');
    } else if (sonuc.neden === 'cakisma') {
      dagit({ tur: 'kayitCakisti' });
    } else {
      setBildirim('hata');
    }
  }, [uid]);

  /** Belge yokken, uygulamadaki mevcut 28 maddeyle oluşturur. Yalnızca emülatörde açıktır. */
  const olustur = useCallback(async () => {
    if (!emulatorKullan) return;
    setKaydediliyor(true);
    setBildirim(null);
    try {
      const { default: metinler } = await import('../../seed/mesai_nedenleri.json');
      const sonuc = await nedenleriKaydet(metinlerdenMaddeler(metinler), BELGE_YOK, uid);
      if (!sonuc.tamam && sonuc.neden === 'hata') setBildirim('hata');
    } catch {
      setBildirim('hata');
    } finally {
      setKaydediliyor(false);
    }
  }, [uid]);

  return {
    yukleme,
    yenidenDene,
    taslak: durum.taslak,
    kirli: kirliMi(durum),
    sunucuDegisti: sunucuDegistiMi(durum),
    kaydediliyor,
    bildirim,
    duzenle,
    kaydet,
    olustur,
    olusturmaAcik: emulatorKullan,
    atTaslak: useCallback(() => {
      setBildirim(null);
      dagit({ tur: 'at' });
    }, []),
    guncelHaliYukle: useCallback(() => {
      setBildirim(null);
      dagit({ tur: 'guncelHaliYukle' });
    }, []),
    ozet: useMemo(
      () => ({ toplam: durum.taslak.length, gizli: durum.taslak.filter((m) => !m.aktif).length }),
      [durum.taslak],
    ),
  };
}
