import type { ReactNode } from 'react';

/** Sayfa içeriği için ortalı, 1200px sınırlı kap. */
export function Icerik({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`mx-auto max-w-[1200px] px-4 py-8 sm:px-6 ${className}`}>{children}</div>
  );
}
