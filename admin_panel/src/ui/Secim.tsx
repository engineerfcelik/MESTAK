import { useId, type SelectHTMLAttributes } from 'react';

export type SecimSecenegi = { deger: string; etiket: string };

type Props = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> & {
  etiket: string;
  secenekler: SecimSecenegi[];
};

export function Secim({ etiket, secenekler, id, className = '', ...diger }: Props) {
  const otomatik = useId();
  const kimlik = id ?? otomatik;
  return (
    <div className={className}>
      <label htmlFor={kimlik} className="mb-1.5 block text-sm font-semibold text-metin">
        {etiket}
      </label>
      <select
        id={kimlik}
        className="min-h-11 w-full rounded-lg border border-kenar bg-kart px-3 text-sm text-metin"
        {...diger}
      >
        {secenekler.map((s) => (
          <option key={s.deger} value={s.deger}>
            {s.etiket}
          </option>
        ))}
      </select>
    </div>
  );
}
