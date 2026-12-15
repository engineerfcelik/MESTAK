import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Duzen } from '../layout';
import { kapsamEtiketi } from '../lib/mpKapsami';
import { ustMenu } from '../menu';
import { Yukleniyor } from '../ui';
import { useOturum, useYetkiliKullanici } from './OturumBaglami';

type GirisKonumu = { from?: string } | null;

/** Girişsiz kullanıcıyı /giris sayfasına gönderir; oturum kontrolü sürerken bekletir. */
export function YetkiliGerekli() {
  const { durum } = useOturum();
  const konum = useLocation();
  if (durum.durum === 'yukleniyor') return <Yukleniyor />;
  if (durum.durum !== 'yetkili') {
    return <Navigate to="/giris" replace state={{ from: konum.pathname } satisfies GirisKonumu} />;
  }
  return <Outlet />;
}

/** Giriş yapmış kullanıcıyı /giris sayfasından uzaklaştırır. */
export function GirisGerekmez() {
  const { durum } = useOturum();
  const konum = useLocation();
  if (durum.durum === 'yukleniyor') return <Yukleniyor />;
  if (durum.durum === 'yetkili') {
    const from = (konum.state as GirisKonumu)?.from;
    const hedef = from && from.startsWith('/') && from !== '/giris' ? from : '/personel';
    return <Navigate to={hedef} replace />;
  }
  return <Outlet />;
}

/** Üst menüyü gerçek oturum verisiyle besleyen çerçeve. Yalnızca YetkiliGerekli içinde kullanılır. */
export function OturumluDuzen() {
  const kullanici = useYetkiliKullanici();
  const { cikis } = useOturum();
  return (
    <Duzen
      menu={ustMenu}
      kullanici={{
        adSoyad: kullanici.adSoyad,
        kapsamRol: `${kullanici.mp} · ${kullanici.rol}`,
        kapsam: kapsamEtiketi(kullanici.mp),
      }}
      onCikis={() => void cikis()}
    />
  );
}
