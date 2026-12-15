import { NavLink } from 'react-router-dom';
import { Dugme, Rozet } from '../ui';
import { Logo } from './Logo';

export type MenuOgesi = {
  to: string;
  etiket: string;
  /** true: tıklanamaz, soluk görünür. */
  devreDisi?: boolean;
  /** Etiketin yanında küçük rozet (ör. "Yakında"). */
  rozet?: string;
};

export type MenuKullanici = {
  adSoyad: string;
  /** Ör. "OFİS · admin" */
  kapsamRol: string;
  /** Ör. "Kapsam: MERKEZ, OVACIK" */
  kapsam: string;
};

type Props = {
  menu: MenuOgesi[];
  kullanici: MenuKullanici;
  onCikis: () => void;
};

const ortakOge =
  'flex min-h-11 items-center gap-2 border-b-[3px] px-1 text-sm font-semibold md:min-h-[72px]';

export function UstMenu({ menu, kullanici, onCikis }: Props) {
  return (
    <header className="border-b border-kenar bg-kart">
      <div className="mx-auto flex min-h-[72px] max-w-[1200px] flex-wrap items-center gap-x-8 gap-y-1 px-4 sm:px-6">
        <Logo to="/" />

        <nav aria-label="Ana menü" className="order-last w-full md:order-none md:w-auto md:flex-1">
          <ul className="m-0 flex list-none flex-wrap gap-x-6 p-0">
            {menu.map((oge) => (
              <li key={oge.to}>
                {oge.devreDisi ? (
                  <span
                    aria-disabled="true"
                    className={`${ortakOge} cursor-not-allowed border-transparent text-metin-2`}
                  >
                    {oge.etiket}
                    {oge.rozet && <Rozet tur="uyari">{oge.rozet}</Rozet>}
                  </span>
                ) : (
                  <NavLink
                    to={oge.to}
                    className={({ isActive }) =>
                      `${ortakOge} ${
                        isActive
                          ? 'border-vurgu text-ana'
                          : 'border-transparent text-metin-2 hover:text-ana'
                      }`
                    }
                  >
                    {oge.etiket}
                  </NavLink>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-4 py-2">
          <div className="text-right leading-tight">
            <p className="text-sm font-semibold text-metin">{kullanici.adSoyad}</p>
            <p className="text-xs text-metin-2">{kullanici.kapsamRol}</p>
            <p className="text-xs text-metin-2">{kullanici.kapsam}</p>
          </div>
          <Dugme tur="ikincil" onClick={onCikis}>
            Çıkış yap
          </Dugme>
        </div>
      </div>
    </header>
  );
}
