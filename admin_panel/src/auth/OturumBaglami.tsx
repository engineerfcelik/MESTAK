import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { cikisYap, girisYap, oturumuDinle, type OturumDurumu } from '../firebase/oturum';
import type { GirisHataKodu, PanelKullanicisi } from '../lib/oturum';

type OturumDegeri = {
  durum: OturumDurumu;
  /** Başarılıysa null, değilse gösterilecek hata türünü döndürür. */
  giris: (kullaniciAdi: string, sifre: string) => Promise<GirisHataKodu | null>;
  cikis: () => Promise<void>;
};

const OturumBaglami = createContext<OturumDegeri | null>(null);

export function OturumSaglayici({ children }: { children: ReactNode }) {
  const [durum, setDurum] = useState<OturumDurumu>({ durum: 'yukleniyor' });

  useEffect(() => oturumuDinle(setDurum), []);

  const giris = useCallback(async (kullaniciAdi: string, sifre: string) => {
    const sonuc = await girisYap(kullaniciAdi, sifre);
    if (!sonuc.tamam) return sonuc.hata;
    setDurum({ durum: 'yetkili', kullanici: sonuc.kullanici });
    return null;
  }, []);

  const cikis = useCallback(async () => {
    await cikisYap();
  }, []);

  const deger = useMemo(() => ({ durum, giris, cikis }), [durum, giris, cikis]);
  return <OturumBaglami.Provider value={deger}>{children}</OturumBaglami.Provider>;
}

export function useOturum(): OturumDegeri {
  const deger = useContext(OturumBaglami);
  if (!deger) throw new Error('useOturum, OturumSaglayici içinde kullanılmalı.');
  return deger;
}

/** Yalnızca yetkili kullanıcıya açık sayfalarda kullanılır (rota koruması içinde). */
export function useYetkiliKullanici(): PanelKullanicisi {
  const { durum } = useOturum();
  if (durum.durum !== 'yetkili') throw new Error('Bu sayfa yalnızca yetkili kullanıcıya açıktır.');
  return durum.kullanici;
}
