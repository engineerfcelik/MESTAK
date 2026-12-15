import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import type { PanelKullanicisi } from '../lib/oturum';
import { MOBIL_AKTIF_KONTROLU_YOK } from '../lib/bayraklar';
import { atanabilirMpler, durumDegisiklikKontrol } from '../lib/yetki';
import { ROL_ETIKETI, telefonuMaskele, type PersonelKaydi } from '../lib/personel';
import {
  degisenAlanlar,
  formuOlustur,
  kaydetmeHazirla,
  mpKilidi,
  rolKilidi,
  type AlanHatalari,
  type FormAlani,
  type FormDegerleri,
  type HazirlamaSonucu,
} from '../lib/personelDuzenle';
import { MP_LISTESI, OFIS, OM_LISTESI, ROLLER } from '../lib/sabitler';
import { Alan, Bildirim, Dugme, Kart, OnayPenceresi, Secim } from '../ui';
import { DurumRozeti } from './PersonelTablosu';
import { usePersonelKaydet } from './usePersonelKaydet';

type Hazir = Extract<HazirlamaSonucu, { tamam: true }>;

function Salt({ etiket, children }: { etiket: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] items-center gap-x-3 py-1.5">
      <dt className="text-sm text-metin-2">{etiket}</dt>
      <dd className="min-w-0 break-words text-sm text-metin">{children}</dd>
    </div>
  );
}

type Props = {
  kayit: PersonelKaydi | null;
  yonetici: PanelKullanicisi;
  onKapat: () => void;
  /** Formda kaydedilmemiş değişiklik olup olmadığı değişince çağrılır. */
  onKirli?: (kirli: boolean) => void;
};

/** Sağ paneldeki "Kişiyi düzenle" kartı. Kişi değişince (key) form sıfırlanır. */
export function PersonelDuzenle({ kayit, yonetici, onKapat, onKirli }: Props) {
  if (!kayit) {
    return (
      <Kart baslik="Kişi bilgileri">
        <p className="text-sm text-metin-2">Ayrıntıları görmek ve düzenlemek için listeden bir kişi seçin.</p>
      </Kart>
    );
  }
  return <Form key={kayit.id} kayit={kayit} yonetici={yonetici} onKapat={onKapat} onKirli={onKirli} />;
}

function Form({ kayit, yonetici: panelYoneticisi, onKapat, onKirli }: Props & { kayit: PersonelKaydi }) {
  const yonetici = useMemo(
    () => ({ uid: panelYoneticisi.uid, role: panelYoneticisi.rol, mp: panelYoneticisi.mp }),
    [panelYoneticisi],
  );
  const { kaydet, kaydediliyor, durumYaz } = usePersonelKaydet();
  const [pasifOnayAcik, setPasifOnayAcik] = useState(false);
  // temel: formun açıldığı (veya son kaydedilen / "güncel veriyi yükle" ile alınan) sunucu hali.
  const [temel, setTemel] = useState(() => ({
    form: formuOlustur(kayit),
    sicilTipi: kayit.sicilTipi,
    unvanVar: kayit.unvanVar,
  }));
  const [form, setForm] = useState<FormDegerleri>(temel.form);
  const [hatalar, setHatalar] = useState<AlanHatalari>({});
  const [genelHata, setGenelHata] = useState<string | null>(null);
  const [bildirim, setBildirim] = useState<'kaydedildi' | 'pasife-alindi' | 'etkinlestirildi' | 'hata' | null>(null);
  const [telefonAcik, setTelefonAcik] = useState(false);
  const [onay, setOnay] = useState<{ hazir: Hazir; adim: number } | null>(null);

  useEffect(() => {
    if (bildirim === null || bildirim === 'hata') return;
    const t = setTimeout(() => setBildirim(null), 4000);
    return () => clearTimeout(t);
  }, [bildirim]);

  const canliForm = useMemo(() => formuOlustur(kayit), [kayit]);
  // Form açıkken belge sunucuda değiştiyse uyarı; kullanıcının yazdıkları silinmez.
  const sunucuDegisti = degisenAlanlar(temel.form, canliForm).length > 0;
  const degisiklikVar = degisenAlanlar(temel.form, form).length > 0;

  useEffect(() => {
    onKirli?.(degisiklikVar);
    return () => onKirli?.(false);
  }, [degisiklikVar, onKirli]);

  const rolK = rolKilidi(yonetici, kayit);
  const mpK = mpKilidi(yonetici, kayit);
  const mpSecenekleri = useMemo(() => {
    const atanabilir: string[] = atanabilirMpler(yonetici);
    const liste = MP_LISTESI.filter((m) => atanabilir.includes(m) || m === temel.form.mp);
    return [
      ...(form.mp === '' ? [{ deger: '', etiket: 'Seçiniz' }] : []),
      ...liste.map((m) => ({ deger: m, etiket: m })),
    ];
  }, [yonetici, temel.form.mp, form.mp]);
  const kapsamKisitli = yonetici.mp !== OFIS;

  const alanDegistir = (alan: FormAlani, deger: string) => {
    setForm((f) => ({ ...f, [alan]: deger }));
    setHatalar((h) => ({ ...h, [alan]: undefined }));
    setBildirim(null);
    setGenelHata(null);
  };

  const yaz = async (hazir: Hazir) => {
    setOnay(null);
    // Anlık dinleme yerel yazmayı hemen yansıtacağı için temel önceden güncellenir; başarısızsa geri alınır.
    const onceki = temel;
    setTemel({
      form: { ...form },
      sicilTipi: typeof hazir.alanlar.sicil === 'number' ? 'sayi' : hazir.alanlar.sicil !== undefined ? 'metin' : temel.sicilTipi,
      unvanVar: temel.unvanVar || 'unvan' in hazir.alanlar,
    });
    const basarili = await kaydet(kayit.id, hazir.alanlar as Record<string, string | number>);
    if (basarili) setBildirim('kaydedildi');
    else {
      setTemel(onceki);
      setBildirim('hata');
    }
  };

  const gonder = (e: FormEvent) => {
    e.preventDefault();
    if (kaydediliyor) return;
    setBildirim(null);
    const sonuc = kaydetmeHazirla(yonetici, kayit, temel.form, form, {
      sicilTipi: temel.sicilTipi,
      unvanVar: temel.unvanVar,
    });
    if (!sonuc.tamam) {
      setHatalar(sonuc.hatalar);
      setGenelHata(
        sonuc.neden === 'yetki'
          ? (sonuc.ihlaller.find((i) => i.alan === 'yonetici')?.mesaj ?? 'Bu değişiklik için yetkiniz yok.')
          : null,
      );
      return;
    }
    setHatalar({});
    setGenelHata(null);
    if (sonuc.onaylar.length > 0) setOnay({ hazir: sonuc, adim: 0 });
    else void yaz(sonuc);
  };

  const onayla = () => {
    if (!onay) return;
    if (onay.adim + 1 < onay.hazir.onaylar.length) setOnay({ ...onay, adim: onay.adim + 1 });
    else void yaz(onay.hazir);
  };

  const guncelVeriyiYukle = () => {
    setTemel({ form: canliForm, sicilTipi: kayit.sicilTipi, unvanVar: kayit.unvanVar });
    setForm(canliForm);
    setHatalar({});
    setGenelHata(null);
  };

  const vazgec = () => {
    setForm(temel.form);
    setHatalar({});
    setGenelHata(null);
    setBildirim(null);
    onKapat();
  };

  const durumK = useMemo(
    () => durumDegisiklikKontrol(yonetici, { uid: kayit.id, role: kayit.rolHam, mp: kayit.mpHam }),
    [yonetici, kayit.id, kayit.rolHam, kayit.mpHam],
  );
  const pasif = kayit.durum === 'pasif';
  const durumEngeli = durumK.izinli ? '' : (durumK.ihlaller[0]?.mesaj ?? 'Bu işlem için yetkiniz yok.');

  const durumDegistir = async (aktif: boolean) => {
    setPasifOnayAcik(false);
    setBildirim(null);
    const basarili = await durumYaz(kayit.id, aktif);
    setBildirim(basarili ? (aktif ? 'etkinlestirildi' : 'pasife-alindi') : 'hata');
  };

  const aktifOnay = onay?.hazir.onaylar[onay.adim];
  const hedefRol = onay?.hazir.alanlar.role ?? kayit.rol;

  return (
    <Kart baslik="Kişiyi düzenle" aciklama="Yalnızca değiştirdiğiniz alanlar kaydedilir.">
      <form onSubmit={gonder} noValidate className="space-y-4" aria-label="Kişiyi düzenle">
        {sunucuDegisti && (
          <Bildirim tur="uyari" rol="alert" baslik="Bu kayıt siz düzenlerken değişti">
            <p>Yazdıklarınız korunuyor. Güncel veriyi yüklerseniz yaptığınız değişiklikler silinir.</p>
            <Dugme tur="ikincil" className="mt-3" onClick={guncelVeriyiYukle}>
              Güncel veriyi yükle
            </Dugme>
          </Bildirim>
        )}

        <dl className="border-b border-kenar pb-3">
          {kayit.kullaniciAdi && <Salt etiket="Kullanıcı adı">{kayit.kullaniciAdi}</Salt>}
          <Salt etiket="Yaka">{kayit.yaka || <span className="text-metin-2">—</span>}</Salt>
          <Salt etiket="Durum">
            <span className="flex flex-wrap items-center gap-3">
              <DurumRozeti kayit={kayit} />
{pasif ? (
                <Dugme tur="ikincil" disabled={!durumK.izinli || kaydediliyor} onClick={() => void durumDegistir(true)}>
                  Yeniden etkinleştir
                </Dugme>
              ) : (
                <Dugme tur="tehlike" disabled={!durumK.izinli || kaydediliyor} onClick={() => setPasifOnayAcik(true)}>
                  Pasife al…
                </Dugme>
              )}
            </span>
          </Salt>
          {durumEngeli && <p className="pb-1 text-sm text-metin-2">{durumEngeli}</p>}
        </dl>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <Alan etiket="Ad" value={form.adi} onChange={(e) => alanDegistir('adi', e.target.value)} hata={hatalar.adi} autoComplete="off" />
          <Alan etiket="Soyad" value={form.soyadi} onChange={(e) => alanDegistir('soyadi', e.target.value)} hata={hatalar.soyadi} autoComplete="off" />
          <Alan etiket="Sicil" inputMode="numeric" value={form.sicil} onChange={(e) => alanDegistir('sicil', e.target.value)} hata={hatalar.sicil} autoComplete="off" />
          <Alan etiket="Ünvan" value={form.unvan} onChange={(e) => alanDegistir('unvan', e.target.value)} hata={hatalar.unvan} autoComplete="off" />
          <Alan etiket="Bölge" value={form.bolge} onChange={(e) => alanDegistir('bolge', e.target.value)} hata={hatalar.bolge} autoComplete="off" />
          <Alan etiket="DOM" value={form.dom} onChange={(e) => alanDegistir('dom', e.target.value)} hata={hatalar.dom} autoComplete="off" />
        </div>

        <div className="space-y-4">
          <Secim
            etiket="MP"
            value={form.mp}
            onChange={(e) => alanDegistir('mp', e.target.value)}
            secenekler={mpSecenekleri}
            disabled={mpK.kilitli}
            hata={hatalar.mp}
            ipucu={mpK.kilitli ? mpK.neden : kapsamKisitli ? 'Yalnızca kapsamınızdaki MP’lere atama yapabilirsiniz.' : undefined}
          />
          <Secim
            etiket="OM"
            value={form.om}
            onChange={(e) => alanDegistir('om', e.target.value)}
            secenekler={[
              ...(form.om === '' ? [{ deger: '', etiket: 'Seçiniz' }] : []),
              ...OM_LISTESI.map((o) => ({ deger: o, etiket: o })),
            ]}
            hata={hatalar.om}
          />
          <Secim
            etiket="Rol"
            value={form.role}
            onChange={(e) => alanDegistir('role', e.target.value)}
            secenekler={[
              ...(form.role === '' ? [{ deger: '', etiket: 'Seçiniz' }] : []),
              ...ROLLER.map((r) => ({ deger: r, etiket: ROL_ETIKETI[r] })),
            ]}
            disabled={rolK.kilitli}
            hata={hatalar.role}
            ipucu={rolK.kilitli ? rolK.neden : undefined}
          />
        </div>

        {telefonAcik ? (
          <div className="flex items-start gap-3">
            <Alan
              className="min-w-0 flex-1"
              etiket="Telefon"
              inputMode="tel"
              value={form.phone}
              onChange={(e) => alanDegistir('phone', e.target.value)}
              hata={hatalar.phone}
              autoComplete="off"
            />
            <Dugme tur="ikincil" className="mt-7" aria-pressed onClick={() => setTelefonAcik(false)}>
              Gizle
            </Dugme>
          </div>
        ) : (
          <div>
            <p className="mb-1.5 text-sm font-semibold text-metin">Telefon</p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm tabular-nums" data-testid="telefon">
                {telefonuMaskele(form.phone) || <span className="text-metin-2">—</span>}
              </span>
              <Dugme tur="ikincil" aria-pressed={false} onClick={() => setTelefonAcik(true)}>
                Göster
              </Dugme>
            </div>
            {hatalar.phone && <p className="mt-1.5 text-sm text-tehlike">{hatalar.phone}</p>}
          </div>
        )}

        {(kayit.mp === null || kayit.rol === null) && (
          <Bildirim tur="uyari" baslik="Kayıtta eksik veya tanınmayan değer var">
            {kayit.mp === null && <p>MP: {kayit.mpHam ? `"${kayit.mpHam}"` : 'boş'}. Listeden seçin.</p>}
            {kayit.rol === null && <p>Rol: {kayit.rolHam ? `"${kayit.rolHam}"` : 'boş'}. Listeden seçin.</p>}
          </Bildirim>
        )}

        {genelHata && (
          <Bildirim tur="uyari" rol="alert">
            {genelHata}
          </Bildirim>
        )}
        {bildirim === 'kaydedildi' && (
          <Bildirim tur="bilgi" rol="status">
            Kaydedildi.
          </Bildirim>
        )}
        {(bildirim === 'pasife-alindi' || bildirim === 'etkinlestirildi') && (
          <Bildirim tur="bilgi" rol="status">
            {bildirim === 'pasife-alindi' ? 'Pasife alındı.' : 'Yeniden etkinleştirildi.'}
          </Bildirim>
        )}
        {bildirim === 'hata' && (
          <Bildirim tur="uyari" rol="alert">
            Kaydedilemedi, tekrar dene.
          </Bildirim>
        )}

        <div className="flex flex-wrap gap-3 border-t border-kenar pt-4">
          <Dugme type="submit" disabled={!degisiklikVar || kaydediliyor}>
            {kaydediliyor ? 'Kaydediliyor…' : 'Kaydet'}
          </Dugme>
          <Dugme tur="ikincil" onClick={vazgec} disabled={kaydediliyor}>
            Vazgeç
          </Dugme>
        </div>
      </form>

      <OnayPenceresi
        acik={pasifOnayAcik}
        baslik={`${kayit.adSoyad || 'Bu kişi'} hesabını pasife al?`}
        onayMetni="Pasife al"
        tehlikeli
        mesgul={kaydediliyor}
        onOnay={() => void durumDegistir(false)}
        onVazgec={() => setPasifOnayAcik(false)}
      >
        <div className="space-y-2">
          <p>Geçmiş mesai kayıtları korunur. İstediğin zaman yeniden etkinleştirebilirsin.</p>
          {MOBIL_AKTIF_KONTROLU_YOK && (
            <Bildirim tur="uyari">
              Mobil uygulama güncellenene kadar pasif kişi uygulamaya giriş yapmaya veya mavi yaka listesinde
              görünmeye devam edebilir.
            </Bildirim>
          )}
        </div>
      </OnayPenceresi>

      <OnayPenceresi
        acik={onay !== null}
        baslik={aktifOnay?.tur === 'role' ? 'Rolü değiştir' : 'MP’yi değiştir'}
        onayMetni={aktifOnay?.tur === 'role' ? 'Rolü değiştir' : 'MP’yi değiştir'}
        mesgul={kaydediliyor}
        onOnay={onayla}
        onVazgec={() => setOnay(null)}
      >
        {aktifOnay?.tur === 'mp' && (
          <div className="space-y-2">
            <p className="font-semibold text-metin">
              {aktifOnay.eski} → {aktifOnay.yeni}
            </p>
            {hedefRol === 'admin' ? (
              <p>
                Bu kişi artık{' '}
                {aktifOnay.yeni === OFIS ? 'tüm MP’lerin' : aktifOnay.yeniKapsam.join(' ve ')} kayıtlarını görecek.
              </p>
            ) : (
              <p>Bu kişinin kaydı artık {aktifOnay.yeni} kapsamına taşınacak.</p>
            )}
          </div>
        )}
        {aktifOnay?.tur === 'role' && (
          <div className="space-y-2">
            <p className="font-semibold text-metin">
              {ROL_ETIKETI[aktifOnay.eski as 'admin' | 'user'] ?? aktifOnay.eski} → {ROL_ETIKETI[aktifOnay.yeni]}
            </p>
            {aktifOnay.yeni === 'admin' ? (
              <p>Bu kişi yönetim paneline girip kapsamındaki kişileri düzenleyebilecek.</p>
            ) : (
              <p>Bu kişi artık yönetim paneline giremeyecek.</p>
            )}
          </div>
        )}
      </OnayPenceresi>
    </Kart>
  );
}
