import type { ReactNode } from 'react';

export type BildirimTuru = 'uyari' | 'bilgi';

const stiller: Record<BildirimTuru, string> = {
  uyari: 'border-uyari-kenar bg-uyari-zemin text-uyari-metin',
  bilgi: 'border-bilgi-kenar bg-bilgi-zemin text-metin',
};

type Props = {
  tur: BildirimTuru;
  baslik?: string;
  /** Hata ve yetki mesajları için "alert" verin; sabit notlar için varsayılan "note" kalır. */
  rol?: 'note' | 'alert' | 'status';
  children: ReactNode;
  className?: string;
};

export function Bildirim({ tur, baslik, rol = 'note', children, className = '' }: Props) {
  return (
    <div role={rol} className={`rounded-lg border px-4 py-3 text-sm ${stiller[tur]} ${className}`}>
      {baslik && <p className="font-semibold">{baslik}</p>}
      <div className={baslik ? 'mt-0.5' : ''}>{children}</div>
    </div>
  );
}
