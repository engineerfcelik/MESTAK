import { useId, type InputHTMLAttributes } from 'react';

type Props = InputHTMLAttributes<HTMLInputElement> & {
  etiket: string;
  /** Alanın altında kırmızı gösterilen doğrulama mesajı. */
  hata?: string;
  /** Alanın altında gri gösterilen açıklama (ör. alanın neden kilitli olduğu). */
  ipucu?: string;
};

export function Alan({ etiket, hata, ipucu, id, className = '', ...diger }: Props) {
  const otomatik = useId();
  const kimlik = id ?? otomatik;
  const hataKimlik = `${kimlik}-hata`;
  const ipucuKimlik = `${kimlik}-ipucu`;
  const tarif = [hata ? hataKimlik : null, ipucu ? ipucuKimlik : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={kimlik} className="mb-1.5 block text-sm font-semibold text-metin">
        {etiket}
      </label>
      <input
        id={kimlik}
        aria-invalid={hata ? true : undefined}
        aria-describedby={tarif}
        className={`min-h-11 w-full rounded-lg border bg-kart px-3 text-sm text-metin placeholder:text-metin-2 disabled:bg-zemin disabled:text-metin-2 ${
          hata ? 'border-tehlike' : 'border-kenar'
        }`}
        {...diger}
      />
      {ipucu && (
        <p id={ipucuKimlik} className="mt-1.5 text-sm text-metin-2">
          {ipucu}
        </p>
      )}
      {hata && (
        <p id={hataKimlik} className="mt-1.5 text-sm text-tehlike">
          {hata}
        </p>
      )}
    </div>
  );
}
