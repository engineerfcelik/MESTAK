import { useEffect, useRef, type ReactNode } from 'react';
import { Dugme } from './Dugme';

type Props = {
  acik: boolean;
  baslik: string;
  children: ReactNode;
  onayMetni: string;
  vazgecMetni?: string;
  /** true: onay düğmesi kırmızı olur (geri alınamayan veya riskli işlemler). */
  tehlikeli?: boolean;
  /** İşlem sürerken düğmeler kilitlenir. */
  mesgul?: boolean;
  onOnay: () => void;
  onVazgec: () => void;
};

/**
 * Yerel <dialog> üzerine kurulu: odak penceren içinde kalır, Esc ile kapanır,
 * arka plan etkileşime kapanır. Veri katmanından habersizdir.
 */
export function OnayPenceresi({
  acik,
  baslik,
  children,
  onayMetni,
  vazgecMetni = 'Vazgeç',
  tehlikeli = false,
  mesgul = false,
  onOnay,
  onVazgec,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (acik && !d.open) d.showModal();
    if (!acik && d.open) d.close();
  }, [acik]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="onay-baslik"
      onCancel={(e) => {
        e.preventDefault();
        if (!mesgul) onVazgec();
      }}
      onClick={(e) => {
        // Yalnızca arka plana (dialog'un kendisine) tıklanınca kapat.
        if (e.target === ref.current && !mesgul) onVazgec();
      }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-kart border border-kenar bg-kart p-0 text-metin shadow-xl"
    >
      <div className="p-6">
        <h2 id="onay-baslik" className="text-xl font-semibold">
          {baslik}
        </h2>
        <div className="mt-3 text-sm text-metin-2">{children}</div>
      </div>
      <div className="flex flex-wrap justify-end gap-3 border-t border-kenar bg-zemin px-6 py-4">
        <Dugme tur="ikincil" onClick={onVazgec} disabled={mesgul}>
          {vazgecMetni}
        </Dugme>
        <Dugme tur={tehlikeli ? 'tehlikeDolu' : 'birincil'} onClick={onOnay} disabled={mesgul}>
          {onayMetni}
        </Dugme>
      </div>
    </dialog>
  );
}
