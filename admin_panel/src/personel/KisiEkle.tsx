import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { PanelKullanicisi } from '../lib/oturum';
import type { PersonelKaydi } from '../lib/personel';
import type { AlanHatalari } from '../lib/personelDuzenle';
import { OM_LISTESI } from '../lib/sabitler';
import { atanabilirMpler } from '../lib/yetki';
import { BOS_YENI_KISI, yeniKisiHazirla, yeniKisiKirliMi, type YeniKisiFormu } from '../lib/yeniKisi';
import { KaydedilmemisOnayi } from '../ortak/useKaydedilmemisKoruma';
import { Alan, Bildirim, Dugme, Pencere, Secim } from '../ui';
import { usePersonelKaydet } from './usePersonelKaydet';

type Props = {
  acik: boolean;
  yonetici: PanelKullanicisi;
  /** Panelin görebildiği kayıtlar (yinelenen sicil uyarısı yalnızca bunlara bakar). */
  kayitlar: PersonelKaydi[];
  onKapat: () => void;
  onEklendi: (adSoyad: string) => void;
};

/** "Yeni kişi ekle": hesapsız kişi (yalnızca users belgesi). Pencere kapanınca içerik (form) sıfırlanır. */
export function KisiEkle({ acik, ...diger }: Props) {
  const [kirli, setKirli] = useState(false);
  const [onayAcik, setOnayAcik] = useState(false);
  // Alanlar yarım doluyken kapatma isteği (Vazgeç, Esc, arka plan) önce onaya gider.
  const kapatmayiIste = () => {
    if (kirli) setOnayAcik(true);
    else diger.onKapat();
  };
  return (
    <>
      <Pencere acik={acik} baslik="Yeni kişi ekle" onKapat={kapatmayiIste}>
        <Icerik {...diger} onKapatIste={kapatmayiIste} onKirli={setKirli} />
      </Pencere>
      <KaydedilmemisOnayi
        acik={acik && onayAcik}
        onSil={() => {
          setOnayAcik(false);
          setKirli(false);
          diger.onKapat();
        }}
        onVazgec={() => setOnayAcik(false)}
      />
    </>
  );
}

function Icerik({
  yonetici,
  kayitlar,
  onKapatIste,
  onKirli,
  onEklendi,
}: Omit<Props, 'acik' | 'onKapat'> & { onKapatIste: () => void; onKirli: (kirli: boolean) => void }) {
  const { ekle, kaydediliyor } = usePersonelKaydet();
  const yoneticiNesnesi = useMemo(() => ({ uid: yonetici.uid, role: yonetici.rol, mp: yonetici.mp }), [yonetici]);
  const mpler = useMemo(() => atanabilirMpler(yoneticiNesnesi), [yoneticiNesnesi]);
  const [baslangic] = useState<YeniKisiFormu>({
    ...BOS_YENI_KISI,
    mp: mpler.length === 1 ? mpler[0] : '',
    om: OM_LISTESI.length === 1 ? OM_LISTESI[0] : '',
  });
  const [form, setForm] = useState<YeniKisiFormu>(baslangic);
  const kirli = yeniKisiKirliMi(form, baslangic);
  useEffect(() => {
    onKirli(kirli);
    return () => onKirli(false);
  }, [kirli, onKirli]);
  const [hatalar, setHatalar] = useState<AlanHatalari>({});
  const [genelHata, setGenelHata] = useState('');

  const degistir = (alan: keyof YeniKisiFormu, deger: string) => {
    setForm((f) => ({ ...f, [alan]: deger }));
    setHatalar((h) => ({ ...h, [alan]: undefined }));
    setGenelHata('');
  };

  const gonder = async (e: FormEvent) => {
    e.preventDefault();
    if (kaydediliyor) return;
    const sonuc = yeniKisiHazirla(yoneticiNesnesi, form, kayitlar);
    if (!sonuc.tamam) {
      setHatalar(sonuc.hatalar);
      return;
    }
    const id = await ekle(sonuc.belge);
    if (id === null) {
      setGenelHata('Kaydedilemedi, tekrar dene.');
      return;
    }
    onEklendi([sonuc.belge.adi, sonuc.belge.soyadi].join(' '));
  };

  return (
    <form onSubmit={(e) => void gonder(e)} noValidate aria-label="Yeni kişi ekle" className="space-y-4">
      <Bildirim tur="bilgi">Bu kişi için giriş hesabı oluşturulmaz (uygulamaya giriş yapamaz).</Bildirim>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Alan etiket="Ad" value={form.adi} onChange={(e) => degistir('adi', e.target.value)} hata={hatalar.adi} autoComplete="off" />
        <Alan etiket="Soyad" value={form.soyadi} onChange={(e) => degistir('soyadi', e.target.value)} hata={hatalar.soyadi} autoComplete="off" />
        <Alan etiket="Sicil" inputMode="numeric" value={form.sicil} onChange={(e) => degistir('sicil', e.target.value)} hata={hatalar.sicil} autoComplete="off" />
        <Alan etiket="Telefon (isteğe bağlı)" inputMode="tel" placeholder="+905XXXXXXXXX" value={form.phone} onChange={(e) => degistir('phone', e.target.value)} hata={hatalar.phone} autoComplete="off" />
        <Alan etiket="Ünvan" value={form.unvan} onChange={(e) => degistir('unvan', e.target.value)} hata={hatalar.unvan} autoComplete="off" />
        <Secim
          etiket="MP"
          value={form.mp}
          onChange={(e) => degistir('mp', e.target.value)}
          secenekler={[
            ...(mpler.length === 1 ? [] : [{ deger: '', etiket: 'Seçiniz' }]),
            ...mpler.map((m) => ({ deger: m, etiket: m })),
          ]}
          hata={hatalar.mp}
          ipucu={mpler.length < 7 ? 'Yalnızca kapsamınızdaki MP’lere kişi ekleyebilirsiniz.' : undefined}
        />
        <Secim
          etiket="OM"
          value={form.om}
          onChange={(e) => degistir('om', e.target.value)}
          secenekler={[
            ...(OM_LISTESI.length === 1 ? [] : [{ deger: '', etiket: 'Seçiniz' }]),
            ...OM_LISTESI.map((o) => ({ deger: o, etiket: o })),
          ]}
          hata={hatalar.om}
        />
        <Alan etiket="Bölge" value={form.bolge} onChange={(e) => degistir('bolge', e.target.value)} hata={hatalar.bolge} autoComplete="off" />
        <Alan etiket="DOM" value={form.dom} onChange={(e) => degistir('dom', e.target.value)} hata={hatalar.dom} autoComplete="off" />
      </div>
      {genelHata && (
        <Bildirim tur="uyari" rol="alert">
          {genelHata}
        </Bildirim>
      )}
      <div className="flex flex-wrap justify-end gap-3 border-t border-kenar pt-4">
        <Dugme tur="ikincil" onClick={onKapatIste} disabled={kaydediliyor}>
          Vazgeç
        </Dugme>
        <Dugme type="submit" disabled={kaydediliyor}>
          {kaydediliyor ? 'Ekleniyor…' : 'Kişiyi ekle'}
        </Dugme>
      </div>
    </form>
  );
}
