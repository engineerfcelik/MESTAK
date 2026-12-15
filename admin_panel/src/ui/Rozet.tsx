import type { ReactNode } from 'react';

export type RozetTuru = 'aktif' | 'pasif' | 'uyari';

const stiller: Record<RozetTuru, string> = {
  aktif: 'bg-aktif-zemin text-aktif-metin border-transparent',
  pasif: 'bg-pasif-zemin text-pasif-metin border-transparent',
  uyari: 'bg-uyari-zemin text-uyari-metin border-uyari-kenar',
};

type Props = { tur?: RozetTuru; children: ReactNode; className?: string };

export function Rozet({ tur = 'pasif', children, className = '' }: Props) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${stiller[tur]} ${className}`}
    >
      {children}
    </span>
  );
}
