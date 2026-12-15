import { Navigate, Route, Routes } from 'react-router-dom';
import { GirisGerekmez, OturumluDuzen, YetkiliGerekli } from './auth';
import { Giris } from './pages/Giris';
import { NedenListesi } from './pages/NedenListesi';
import { Onizleme } from './pages/Onizleme';
import { Personel } from './pages/Personel';

export function App() {
  return (
    <Routes>
      <Route element={<GirisGerekmez />}>
        <Route path="/giris" element={<Giris />} />
      </Route>

      <Route element={<YetkiliGerekli />}>
        <Route element={<OturumluDuzen />}>
          <Route path="/personel" element={<Personel />} />
          <Route path="/neden-listesi" element={<NedenListesi />} />
          <Route path="/onizleme" element={<Onizleme />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/personel" replace />} />
    </Routes>
  );
}
