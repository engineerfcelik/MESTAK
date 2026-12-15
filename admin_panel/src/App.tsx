import { Navigate, Route, Routes } from 'react-router-dom';
import { Duzen } from './layout';
import { ustMenu } from './menu';
import { NedenListesi } from './pages/NedenListesi';
import { Onizleme } from './pages/Onizleme';
import { Personel } from './pages/Personel';

// 1. adım: oturum yok. Kullanıcı bilgisi sahte bir örnektir; 3. adımda gerçek oturumla değişecek.
const ornekKullanici = { kullaniciAdi: 'ornek.yonetici', kapsamRol: 'OFİS · admin' };

export function App() {
  return (
    <Routes>
      <Route
        element={<Duzen menu={ustMenu} kullanici={ornekKullanici} onCikis={() => undefined} />}
      >
        <Route path="/personel" element={<Personel />} />
        <Route path="/neden-listesi" element={<NedenListesi />} />
        <Route path="/onizleme" element={<Onizleme />} />
      </Route>
      <Route path="*" element={<Navigate to="/personel" replace />} />
    </Routes>
  );
}
