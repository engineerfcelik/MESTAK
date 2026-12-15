import { useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { ayrilmaKarari } from '../lib/gecis';
import { OnayPenceresi } from '../ui';
import { useCikisIsareti, useKirliBildir } from './KirliBaglami';

/**
 * Kaydedilmemiş değişiklik varken (kirli) sayfadan çıkışı engeller: uygulama içi gezinmede
 * onay penceresi, sekme kapatma/yenilemede tarayıcının kendi uyarısı çıkar.
 * Dönen öğeyi sayfanın içinde bir yerde gösterin.
 */
export function useKaydedilmemisKoruma(kirli: boolean) {
  useKirliBildir(kirli); // "Çıkış yap" gibi çerçeve düğmeleri de bilsin
  const cikiyor = useCikisIsareti();
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      cikiyor?.current !== true &&
      ayrilmaKarari(kirli, currentLocation.pathname, nextLocation.pathname) === 'sor',
  );

  useEffect(() => {
    if (!kirli) return;
    const uyar = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', uyar);
    return () => window.removeEventListener('beforeunload', uyar);
  }, [kirli]);

  return (
    <KaydedilmemisOnayi
      acik={blocker.state === 'blocked'}
      onSil={() => blocker.state === 'blocked' && blocker.proceed()}
      onVazgec={() => blocker.state === 'blocked' && blocker.reset()}
    />
  );
}

type OnayProps = { acik: boolean; onSil: () => void; onVazgec: () => void };

/** "Kaydedilmemiş değişiklikler silinecek" onayı (satır değiştirme ve sayfadan çıkış için ortak). */
export function KaydedilmemisOnayi({ acik, onSil, onVazgec }: OnayProps) {
  return (
    <OnayPenceresi
      acik={acik}
      baslik="Kaydedilmemiş değişiklikler silinecek"
      onayMetni="Değişiklikleri sil"
      vazgecMetni="Düzenlemeye dön"
      tehlikeli
      onOnay={onSil}
      onVazgec={onVazgec}
    >
      <p>Kaydetmediğiniz değişiklikler var. Devam ederseniz bu değişiklikler kaybolacak.</p>
    </OnayPenceresi>
  );
}
