import { Link } from 'react-router-dom';

type Props = {
  /** true: lacivert zeminde kullanım (beyaz yazı, kareye ince çerçeve). */
  koyuZemin?: boolean;
  /** Verilirse logo bu adrese bağlanır. */
  to?: string;
};

export function Logo({ koyuZemin = false, to }: Props) {
  const icerik = (
    <>
      <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
        <rect
          x="0.5"
          y="0.5"
          width="35"
          height="35"
          rx="7.5"
          fill="var(--color-ana)"
          stroke={koyuZemin ? 'rgb(255 255 255 / 0.35)' : 'var(--color-ana)'}
        />
        <path d="M20.5 5 9 20h7l-1.5 11L27 15h-7.5z" fill="var(--color-vurgu)" />
      </svg>
      <span
        className={`text-lg font-extrabold tracking-wide ${koyuZemin ? 'text-white' : 'text-ana'}`}
      >
        MESTAK
      </span>
    </>
  );
  const sinif = 'flex min-h-11 items-center gap-3 py-3';
  return to ? (
    <Link to={to} className={sinif} aria-label="MESTAK ana sayfa">
      {icerik}
    </Link>
  ) : (
    <div className={sinif}>{icerik}</div>
  );
}
