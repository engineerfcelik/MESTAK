import type { ReactNode } from 'react';

type Props = {
  baslik?: string;
  aciklama?: string;
  /** Başlığın sağında duran içerik (düğme, rozet vb.). */
  sag?: ReactNode;
  /** false: içerik kartın kenarına kadar uzanır (tablolar için). */
  dolgu?: boolean;
  className?: string;
  children?: ReactNode;
};

export function Kart({ baslik, aciklama, sag, dolgu = true, className = '', children }: Props) {
  return (
    <section className={`rounded-kart border border-kenar bg-kart ${className}`}>
      {baslik && (
        <header
          className={`flex flex-wrap items-start justify-between gap-3 px-6 py-4 ${children ? 'border-b border-kenar' : ''}`}
        >
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-metin">{baslik}</h2>
            {aciklama && <p className="mt-0.5 text-sm text-metin-2">{aciklama}</p>}
          </div>
          {sag}
        </header>
      )}
      {children && <div className={dolgu ? 'p-6' : ''}>{children}</div>}
    </section>
  );
}
