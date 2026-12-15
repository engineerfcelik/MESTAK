import { Fragment, type ReactNode } from 'react';

type Props = {
  /** Konum yolu; sonuncusu geçerli sayfadır. Ör. ['Yönetim paneli', 'Personel'] */
  yol: string[];
  baslik: string;
  aciklama?: string;
  /** Başlığın altındaki küçük etiket. Ör. "Kapsam: MERKEZ, OVACIK" */
  etiket?: string;
  /** Sağdaki ana eylem (ör. "Kişi ekle" düğmesi). */
  aksiyon?: ReactNode;
};

export function BaslikBandi({ yol, baslik, aciklama, etiket, aksiyon }: Props) {
  return (
    <div className="bg-ana text-white">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-end justify-between gap-6 px-4 py-10 sm:px-6">
        <div className="min-w-0">
          <nav aria-label="Konum" className="text-sm text-white/75">
            <ol className="m-0 flex list-none flex-wrap items-center gap-x-2 p-0">
              {yol.map((parca, i) => {
                const son = i === yol.length - 1;
                return (
                  <Fragment key={parca}>
                    <li aria-current={son ? 'page' : undefined} className={son ? 'text-white' : ''}>
                      {parca}
                    </li>
                    {!son && (
                      <li aria-hidden="true" className="text-white/50">
                        /
                      </li>
                    )}
                  </Fragment>
                );
              })}
            </ol>
          </nav>
          <h1 className="mt-3 text-4xl font-bold tracking-tight">{baslik}</h1>
          {aciklama && <p className="mt-3 max-w-[60ch] text-base text-white/80">{aciklama}</p>}
          {etiket && (
            <p className="mt-4 inline-block rounded-md border border-white/30 px-3 py-1 text-sm font-medium text-white">
              {etiket}
            </p>
          )}
        </div>
        {aksiyon && <div className="shrink-0">{aksiyon}</div>}
      </div>
    </div>
  );
}
