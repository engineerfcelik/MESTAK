import { Outlet } from 'react-router-dom';
import { AltBilgi } from './AltBilgi';
import { UstMenu, type MenuKullanici, type MenuOgesi } from './UstMenu';

type Props = {
  menu: MenuOgesi[];
  kullanici: MenuKullanici;
  onCikis: () => void;
};

/** Tüm giriş yapılmış sayfaların ortak çerçevesi: üst menü, içerik, alt bilgi. */
export function Duzen({ menu, kullanici, onCikis }: Props) {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#icerik"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:rounded-lg focus:bg-kart focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
      >
        İçeriğe geç
      </a>
      <UstMenu menu={menu} kullanici={kullanici} onCikis={onCikis} />
      <main id="icerik" className="flex-1">
        <Outlet />
      </main>
      <AltBilgi />
    </div>
  );
}
