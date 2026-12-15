import { useEffect, useMemo, useState } from 'react';
import { useYetkiliKullanici } from '../auth';
import { BaslikBandi, Icerik } from '../layout';
import { gecisKarari } from '../lib/gecis';
import { kapsamEtiketi } from '../lib/mpKapsami';
import { kapsamdakiler, listeyiHazirla, VARSAYILAN_FILTRELER, type Filtreler } from '../lib/personel';
import { OFIS } from '../lib/sabitler';
import { FiltreKarti } from '../personel/FiltreKarti';
import { KisiEkle } from '../personel/KisiEkle';
import { PersonelDuzenle } from '../personel/PersonelDuzenle';
import { PersonelTablosu } from '../personel/PersonelTablosu';
import { usePersonelListesi } from '../personel/usePersonelListesi';
import { KaydedilmemisOnayi, useKaydedilmemisKoruma } from '../ortak/useKaydedilmemisKoruma';
import { Bildirim, Dugme, Kart, ListeHatasi } from '../ui';

export function Personel() {
  const kullanici = useYetkiliKullanici();
  const { sonuc, yenidenDene } = usePersonelListesi(kullanici.mp);
  const [sorgu, setSorgu] = useState('');
  const [filtreler, setFiltreler] = useState<Filtreler>(VARSAYILAN_FILTRELER);
  const [seciliId, setSeciliId] = useState<string | null>(null);
  const [kirli, setKirli] = useState(false);
  const [ekleAcik, setEkleAcik] = useState(false);
  const [eklenen, setEklenen] = useState<string | null>(null);
  useEffect(() => {
    if (eklenen === null) return;
    const t = setTimeout(() => setEklenen(null), 6000);
    return () => clearTimeout(t);
  }, [eklenen]);
  // Kaydedilmemiş değişiklik varken başka satıra tıklanırsa hedef burada bekler ve onay sorulur.
  const [bekleyenId, setBekleyenId] = useState<string | null>(null);
  const ayrilmaOnayi = useKaydedilmemisKoruma(kirli);

  const satirSec = (id: string) => {
    if (gecisKarari(kirli, seciliId, id) === 'sor') setBekleyenId(id);
    else setSeciliId(id);
  };
  const kapat = () => {
    setSeciliId(null);
    setKirli(false);
  };

  const kapsamKayitlari = useMemo(
    () => (sonuc.durum === 'hazir' ? kapsamdakiler(sonuc.kayitlar, kullanici.mp) : []),
    [sonuc, kullanici.mp],
  );
  const gorunen = useMemo(
    () => listeyiHazirla(kapsamKayitlari, kullanici.mp, sorgu, filtreler),
    [kapsamKayitlari, kullanici.mp, sorgu, filtreler],
  );
  // Seçili kişi kapsamdan çıkarsa veya silinirse özet kapanır.
  const secili = kapsamKayitlari.find((k) => k.id === seciliId) ?? null;

  const temizle = () => {
    setSorgu('');
    setFiltreler(VARSAYILAN_FILTRELER);
  };

  return (
    <>
      <BaslikBandi
        yol={['Yönetim paneli', 'Personel']}
        baslik="Personel"
        aciklama="Kapsamındaki kişileri ara, bilgilerini düzenle, yeni kişi ekle."
        etiket={kapsamEtiketi(kullanici.mp)}
        aksiyon={
          <Dugme onClick={() => setEkleAcik(true)} disabled={sonuc.durum !== 'hazir'}>
            Kişi ekle
          </Dugme>
        }
      />
      <Icerik className="space-y-6">
        {eklenen !== null && (
          <Bildirim tur="bilgi" rol="status">
            Kişi eklendi: {eklenen}. Bu kişi için giriş hesabı oluşturulmadı.
          </Bildirim>
        )}
        <FiltreKarti
          yoneticiMp={kullanici.mp}
          tumKapsam={kullanici.mp === OFIS}
          sorgu={sorgu}
          filtreler={filtreler}
          onSorgu={setSorgu}
          onFiltreler={setFiltreler}
        />

        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Kart
            baslik="Personel listesi"
            dolgu={false}
            sag={
              sonuc.durum === 'hazir' && (
                <p aria-live="polite" className="text-sm font-semibold text-metin-2">
                  {gorunen.length === kapsamKayitlari.length
                    ? `${gorunen.length} kişi`
                    : `${gorunen.length} / ${kapsamKayitlari.length} kişi`}
                </p>
              )
            }
          >
            {sonuc.durum === 'yukleniyor' && (
              <p role="status" className="p-6 text-sm text-metin-2">
                Liste yükleniyor…
              </p>
            )}
            {sonuc.durum === 'hata' && (
              <div className="p-6">
                <ListeHatasi onYenidenDene={yenidenDene} />
              </div>
            )}
            {sonuc.durum === 'hazir' && kapsamKayitlari.length === 0 && (
              <p className="p-6 text-sm text-metin-2">Kapsamınızda kayıtlı kişi yok.</p>
            )}
            {sonuc.durum === 'hazir' && kapsamKayitlari.length > 0 && gorunen.length === 0 && (
              <div className="space-y-4 p-6">
                <p className="text-sm text-metin-2">Aramanıza ve filtrelerinize uyan kişi bulunamadı.</p>
                <Dugme tur="ikincil" onClick={temizle}>
                  Filtreleri temizle
                </Dugme>
              </div>
            )}
            {sonuc.durum === 'hazir' && gorunen.length > 0 && (
              <PersonelTablosu kayitlar={gorunen} seciliId={secili?.id ?? null} onSec={satirSec} />
            )}
          </Kart>

          <PersonelDuzenle kayit={secili} yonetici={kullanici} onKapat={kapat} onKirli={setKirli} />
        </div>
      </Icerik>
      {ayrilmaOnayi}
      <KisiEkle
        acik={ekleAcik}
        yonetici={kullanici}
        kayitlar={kapsamKayitlari}
        onKapat={() => setEkleAcik(false)}
        onEklendi={(ad) => {
          setEkleAcik(false);
          setEklenen(ad);
        }}
      />
      <KaydedilmemisOnayi
        acik={bekleyenId !== null}
        onSil={() => {
          setSeciliId(bekleyenId);
          setKirli(false);
          setBekleyenId(null);
        }}
        onVazgec={() => setBekleyenId(null)}
      />
    </>
  );
}
