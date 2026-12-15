import { useId, type SelectHTMLAttributes } from 'react';

export type SecimSecenegi = { deger: string; etiket: string };

type Props = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> & {
  etiket: string;
  secenekler: SecimSecenegi[];
  hata?: string;
  /** Seçimin altında gri gösterilen açıklama (ör. alanın neden kilitli olduğu). */
  ipucu?: string;
};

export function Secim({ etiket, secenekler, hata, ipucu, id, className = '', ...diger }: Props) {
  const otomatik = useId();
  const kimlik = id ?? otomatik;
  const tarif = [hata ? `${kimlik}-hata` : null, ipucu ? `${kimlik}-ipucu` : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={kimlik} className="mb-1.5 block text-sm font-semibold text-metin">
        {etiket}
      </label>
      <select
        id={kimlik}
        aria-invalid={hata ? true : undefined}
        aria-describedby={tarif}
        className={`min-h-11 w-full rounded-lg border bg-kart px-3 text-sm text-metin disabled:bg-zemin disabled:text-metin-2 ${hata ? 'border-tehlike' : 'border-kenar'}`}
        {...diger}
      >
        {secenekler.map((s) => (
          <option key={s.deger} value={s.deger}>
            {s.etiket}
          </option>
        ))}
      </select>
      {ipucu && (
        <p id={`${kimlik}-ipucu`} className="mt-1.5 text-sm text-metin-2">
          {ipucu}
        </p>
      )}
      {hata && (
        <p id={`${kimlik}-hata`} className="mt-1.5 text-sm text-tehlike">
          {hata}
        </p>
      )}
    </div>
  );
}
