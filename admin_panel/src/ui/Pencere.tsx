import { useEffect, useRef, type ReactNode } from 'react';

type Props = {
  acik: boolean;
  baslik: string;
  children: ReactNode;
  /** Esc veya arka plana tıklanınca çağrılır (mesgul iken çağrılmaz). */
  onKapat: () => void;
  mesgul?: boolean;
};

/** Form içeren modal pencere (yerel <dialog>): odak içeride kalır, Esc ile kapanır. Düğmeleri içerik taşır. */
export function Pencere({ acik, baslik, children, onKapat, mesgul = false }: Props) {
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
      aria-labelledby="pencere-baslik"
      onCancel={(e) => {
        e.preventDefault();
        if (!mesgul) onKapat();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !mesgul) onKapat();
      }}
      className="m-auto max-h-[calc(100vh-2rem)] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto rounded-kart border border-kenar bg-kart p-0 text-metin shadow-xl"
    >
      <div className="p-6">
        <h2 id="pencere-baslik" className="text-xl font-semibold">
          {baslik}
        </h2>
        {acik && <div className="mt-3">{children}</div>}
      </div>
    </dialog>
  );
}
