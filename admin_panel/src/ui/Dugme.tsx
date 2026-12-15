import type { ButtonHTMLAttributes } from 'react';

export type DugmeTuru = 'birincil' | 'ikincil' | 'tehlike' | 'tehlikeDolu';

const stiller: Record<DugmeTuru, string> = {
  birincil: 'border-vurgu bg-vurgu text-ana hover:brightness-95',
  ikincil: 'border-kenar bg-kart text-ana hover:bg-zemin',
  tehlike: 'border-tehlike bg-kart text-tehlike hover:bg-tehlike hover:text-white',
  tehlikeDolu: 'border-tehlike bg-tehlike text-white hover:brightness-95',
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { tur?: DugmeTuru };

export function Dugme({ tur = 'birincil', className = '', type = 'button', ...diger }: Props) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${stiller[tur]} ${className}`}
      {...diger}
    />
  );
}
