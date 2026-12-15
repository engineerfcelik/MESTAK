import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react';

// Sayfalardaki kaydedilmemiş değişiklikleri çerçeveye (ör. "Çıkış yap" düğmesi) bildirir.

type Deger = {
  kirli: boolean;
  bildir: (kaynak: string, kirli: boolean) => void;
  /** Kullanıcı çıkışı onayladı: bundan sonraki yönlendirme (/giris) engellenmemeli. */
  cikiyor: MutableRefObject<boolean>;
};
const KirliBaglami = createContext<Deger | null>(null);

export function KirliSaglayici({ children }: { children: ReactNode }) {
  const [kaynaklar, setKaynaklar] = useState<ReadonlySet<string>>(new Set());
  const bildir = useCallback((kaynak: string, kirli: boolean) => {
    setKaynaklar((onceki) => {
      if (onceki.has(kaynak) === kirli) return onceki;
      const yeni = new Set(onceki);
      if (kirli) yeni.add(kaynak);
      else yeni.delete(kaynak);
      return yeni;
    });
  }, []);
  const cikiyor = useRef(false);
  const deger = useMemo(() => ({ kirli: kaynaklar.size > 0, bildir, cikiyor }), [kaynaklar, bildir]);
  return <KirliBaglami.Provider value={deger}>{children}</KirliBaglami.Provider>;
}

/** Çerçeve tarafı: şu an kaydedilmemiş değişiklik var mı? Sağlayıcı yoksa false. */
export function useKirliVarMi(): boolean {
  return useContext(KirliBaglami)?.kirli ?? false;
}

/** Sayfa tarafı: bu sayfanın kirli durumunu çerçeveye bildirir (sayfa kapanınca otomatik temizlenir). */
export function useKirliBildir(kirli: boolean): void {
  const kaynak = useId();
  const bildir = useContext(KirliBaglami)?.bildir;
  useEffect(() => {
    bildir?.(kaynak, kirli);
    return () => bildir?.(kaynak, false);
  }, [bildir, kaynak, kirli]);
}

/** Çıkış onaylandığında true yapılacak işaret (sayfa korumaları bunu görünce engellemez). */
export function useCikisIsareti(): MutableRefObject<boolean> | null {
  return useContext(KirliBaglami)?.cikiyor ?? null;
}
