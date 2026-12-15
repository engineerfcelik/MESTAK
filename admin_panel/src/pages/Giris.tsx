import { useState, type FormEvent } from 'react';
import { useOturum } from '../auth';
import { Logo } from '../layout';
import { girisHataMetni, type GirisHataKodu } from '../lib/oturum';
import { Alan, Bildirim, Dugme } from '../ui';

const ALAN_HATALARI: GirisHataKodu[] = ['bos_ad', 'eposta_girilmis', 'gecersiz_ad', 'bos_sifre'];

export function Giris() {
  const { durum, giris } = useOturum();
  const [kullaniciAdi, setKullaniciAdi] = useState('');
  const [sifre, setSifre] = useState('');
  const [hata, setHata] = useState<GirisHataKodu | null>(null);
  const [mesgul, setMesgul] = useState(false);

  // Sayfa yenilenince yetkisi bulunmayan oturum kapatıldıysa nedeni gösterilir.
  const oturumNedeni: GirisHataKodu | null =
    durum.durum === 'girissiz' && durum.neden === 'yetkisiz'
      ? 'yetkisiz'
      : durum.durum === 'girissiz' && durum.neden === 'kontrol_edilemedi'
        ? 'yetki_kontrol_edilemedi'
        : null;
  const gosterilenHata = hata ?? oturumNedeni;

  const adHatasi = hata === 'bos_ad' || hata === 'eposta_girilmis' || hata === 'gecersiz_ad';
  const sifreHatasi = hata === 'bos_sifre';
  const genelHata = gosterilenHata && !ALAN_HATALARI.includes(gosterilenHata) ? gosterilenHata : null;

  async function gonder(olay: FormEvent) {
    olay.preventDefault();
    if (mesgul) return;
    setMesgul(true);
    setHata(null);
    const sonuc = await giris(kullaniciAdi, sifre);
    // Başarılıysa oturum durumu değişir ve rota bu sayfadan çıkarır.
    if (sonuc !== null) {
      setHata(sonuc);
      if (!ALAN_HATALARI.includes(sonuc)) setSifre('');
      setMesgul(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1fr]">
      <aside className="flex flex-col justify-between gap-12 bg-ana px-6 py-8 text-white sm:px-10 lg:px-16 lg:py-12">
        <Logo koyuZemin />
        <div>
          <h1 className="max-w-[18ch] text-4xl font-bold tracking-tight lg:text-5xl">
            Mesai takibini masaüstünden yönet.
          </h1>
          <p className="mt-4 max-w-[46ch] text-base text-white/80">
            Personel kayıtlarını ve mesai nedenlerini tek yerden düzenle.
          </p>
        </div>
        <p className="text-sm text-white/75">MESTAK Yönetim Paneli · Karabük OM</p>
      </aside>

      <main className="flex items-center justify-center bg-zemin px-4 py-10 sm:px-8">
        <div className="w-full max-w-[420px] rounded-kart border border-kenar bg-kart p-6 sm:p-8">
          <h2 className="text-2xl font-semibold text-metin">Giriş yap</h2>
          <p className="mt-1 text-sm text-metin-2">Kullanıcı adınızla ve şifrenizle giriş yapın.</p>

          <form onSubmit={gonder} noValidate className="mt-6 space-y-4">
            <Alan
              etiket="Kullanıcı adı"
              name="kullaniciAdi"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
              value={kullaniciAdi}
              onChange={(e) => setKullaniciAdi(e.target.value)}
              hata={adHatasi && hata ? girisHataMetni(hata).baslik : undefined}
            />
            <Alan
              etiket="Şifre"
              name="sifre"
              type="password"
              autoComplete="current-password"
              value={sifre}
              onChange={(e) => setSifre(e.target.value)}
              hata={sifreHatasi && hata ? girisHataMetni(hata).baslik : undefined}
            />

            {genelHata && (
              <Bildirim tur="uyari" rol="alert" baslik={girisHataMetni(genelHata).baslik}>
                {girisHataMetni(genelHata).ayrinti}
              </Bildirim>
            )}

            <Dugme type="submit" className="w-full" disabled={mesgul}>
              {mesgul ? 'Giriş yapılıyor…' : 'Giriş yap'}
            </Dugme>
          </form>
        </div>
      </main>
    </div>
  );
}
