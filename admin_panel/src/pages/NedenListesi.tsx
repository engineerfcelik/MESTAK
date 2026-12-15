import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useState, type FormEvent } from 'react';
import { useYetkiliKullanici } from '../auth';
import { BaslikBandi, Icerik } from '../layout';
import { MOBIL_FIRESTORE_OKUMUYOR } from '../lib/bayraklar';
import {
  aktifDegistir,
  birBasamakTasi,
  MADDE_EN_FAZLA,
  maddeEkle,
  maddeEklenebilirMi,
  maddeSil,
  maddeTasi,
  metinDogrula,
  metniDegistir,
  METIN_EN_FAZLA,
  yeniId,
} from '../lib/nedenler';
import { nedenListesiDuzenleyebilirMi } from '../lib/yetki';
import { NedenSatiri } from '../nedenler/NedenSatiri';
import { useNedenListesi } from '../nedenler/useNedenListesi';
import { useKaydedilmemisKoruma } from '../ortak/useKaydedilmemisKoruma';
import { Alan, Bildirim, Dugme, Kart, ListeHatasi, OnayPenceresi } from '../ui';

const duyurular: Announcements = {
  onDragStart: ({ active }) => `Madde kaldırıldı. Sıra ${active.data.current?.sortable?.index + 1}.`,
  onDragOver: ({ over }) => (over ? `Madde ${over.data.current?.sortable?.index + 1}. sıranın üzerinde.` : 'Madde bir sıranın üzerinde değil.'),
  onDragEnd: ({ over }) => (over ? `Madde ${over.data.current?.sortable?.index + 1}. sıraya bırakıldı.` : 'Madde bırakıldı.'),
  onDragCancel: () => 'Taşıma iptal edildi.',
};

export function NedenListesi() {
  const kullanici = useYetkiliKullanici();
  const duzenleyebilir = nedenListesiDuzenleyebilirMi({ role: kullanici.rol, mp: kullanici.mp });
  const liste = useNedenListesi(kullanici.uid);
  const { taslak } = liste;

  const [yeniMetin, setYeniMetin] = useState('');
  const [yeniHata, setYeniHata] = useState('');
  const [seciliId, setSeciliId] = useState<string | null>(null);
  const [duzenMetin, setDuzenMetin] = useState('');
  const [duzenHata, setDuzenHata] = useState('');
  const [silinecekId, setSilinecekId] = useState<string | null>(null);
  const ayrilmaOnayi = useKaydedilmemisKoruma(liste.kirli);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const secili = taslak.find((m) => m.id === seciliId) ?? null;
  const silinecek = taslak.find((m) => m.id === silinecekId) ?? null;
  const mesgul = liste.kaydediliyor;
  const kilitli = !duzenleyebilir || mesgul;

  const ekle = (e: FormEvent) => {
    e.preventDefault();
    if (!maddeEklenebilirMi(taslak)) return setYeniHata(`Listede en fazla ${MADDE_EN_FAZLA} madde olabilir.`);
    const s = metinDogrula(yeniMetin, taslak);
    if (!s.tamam) return setYeniHata(s.hata);
    liste.duzenle(maddeEkle(taslak, s.metin, yeniId(taslak.map((m) => m.id))));
    setYeniMetin('');
    setYeniHata('');
  };

  const sec = (id: string) => {
    const madde = taslak.find((m) => m.id === id);
    setSeciliId(id);
    setDuzenMetin(madde?.metin ?? '');
    setDuzenHata('');
  };

  const metniUygula = (e: FormEvent) => {
    e.preventDefault();
    if (!secili) return;
    const s = metinDogrula(duzenMetin, taslak, secili.id);
    if (!s.tamam) return setDuzenHata(s.hata);
    liste.duzenle(metniDegistir(taslak, secili.id, s.metin));
    setDuzenMetin(s.metin);
    setDuzenHata('');
  };

  const surukleBitti = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) liste.duzenle(maddeTasi(taslak, String(active.id), String(over.id)));
  };

  const sil = () => {
    if (!silinecek) return;
    liste.duzenle(maddeSil(taslak, silinecek.id));
    if (seciliId === silinecek.id) setSeciliId(null);
    setSilinecekId(null);
  };

  return (
    <>
      <BaslikBandi
        yol={['Yönetim paneli', 'Neden listesi']}
        baslik="Neden listesi"
        aciklama="Mesai kaydında seçilebilen nedenleri ekle, düzenle, gizle ve sırala."
      />
      <Icerik className="space-y-6">
        {MOBIL_FIRESTORE_OKUMUYOR && (
          <Bildirim tur="uyari" baslik="Mobil uygulama bu listeyi henüz okumuyor">
            Mobil uygulama bu listeyi henüz Firestore’dan okumuyor; değişiklikler uygulama güncellemesi yayınlanana
            kadar uygulamada görünmez.
          </Bildirim>
        )}
        {!duzenleyebilir && (
          <Bildirim tur="bilgi" rol="note" baslik="Salt okunur">
            Neden listesini yalnızca OFİS yöneticisi düzenleyebilir. Listeyi görebilirsiniz ama değiştiremezsiniz.
          </Bildirim>
        )}
        {liste.sunucuDegisti && (
          <Bildirim tur="uyari" rol="alert" baslik="Liste başkası tarafından değiştirildi">
            <p>Liste siz düzenlerken başkası tarafından değiştirildi. Hiçbir şey yazılmadı. Güncel hali yüklerseniz sizin değişiklikleriniz silinir.</p>
            <Dugme tur="ikincil" className="mt-3" onClick={liste.guncelHaliYukle}>
              Güncel hali yükle
            </Dugme>
          </Bildirim>
        )}

        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Kart
            baslik="Nedenler"
            aciklama={liste.yukleme === 'hazir' ? `${liste.ozet.toplam} madde · ${liste.ozet.gizli} gizli` : undefined}
            dolgu={false}
            sag={
              liste.yukleme === 'hazir' ? (
                <div className="flex flex-wrap items-center gap-3">
                  {liste.kirli && <span className="text-sm font-semibold text-uyari-metin">Kaydedilmemiş değişiklik var</span>}
                  <Dugme tur="ikincil" disabled={!duzenleyebilir || !liste.kirli || mesgul} onClick={liste.atTaslak}>
                    Değişiklikleri at
                  </Dugme>
                  <Dugme disabled={!duzenleyebilir || !liste.kirli || mesgul || liste.sunucuDegisti} onClick={() => void liste.kaydet()}>
                    {mesgul ? 'Kaydediliyor…' : 'Kaydet'}
                  </Dugme>
                </div>
              ) : undefined
            }
          >
            {liste.yukleme === 'yukleniyor' && (
              <p role="status" className="p-6 text-sm text-metin-2">
                Liste yükleniyor…
              </p>
            )}
            {liste.yukleme === 'hata' && (
              <div className="p-6">
                <ListeHatasi onYenidenDene={liste.yenidenDene} />
              </div>
            )}
            {liste.yukleme === 'yok' && (
              <div className="space-y-4 p-6">
                <p className="text-sm font-semibold text-metin">Liste henüz oluşturulmadı</p>
                <p className="text-sm text-metin-2">Mesai nedenleri Firestore’da henüz kayıtlı değil.</p>
                {duzenleyebilir && (
                  <div className="space-y-2">
                    <Dugme disabled={!liste.olusturmaAcik || mesgul} onClick={() => void liste.olustur()}>
                      Listeyi uygulamadaki mevcut maddelerle oluştur
                    </Dugme>
                    {!liste.olusturmaAcik && (
                      <p className="text-sm text-metin-2">Bu düğme canlı projede kapalıdır; 7. adımda ayrıca açılacak.</p>
                    )}
                  </div>
                )}
              </div>
            )}
            {liste.yukleme === 'hazir' && (
              <>
                  <form onSubmit={ekle} noValidate className="flex flex-wrap items-start gap-3 border-b border-kenar p-4" aria-label="Madde ekle">
                    <Alan
                      className="min-w-0 flex-1 basis-60"
                      etiket="Yeni madde"
                      value={yeniMetin}
                      onChange={(e) => {
                        setYeniMetin(e.target.value);
                        setYeniHata('');
                      }}
                      hata={yeniHata}
                      disabled={kilitli}
                      autoComplete="off"
                    />
                    <Dugme type="submit" className="mt-7" disabled={kilitli}>
                      Madde ekle
                    </Dugme>
                  </form>
                {taslak.length === 0 ? (
                  <p className="p-6 text-sm text-metin-2">
                    {duzenleyebilir ? 'Listede madde yok. Yukarıdan ilk maddeyi ekleyin.' : 'Listede madde yok.'}
                  </p>
                ) : (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={surukleBitti}
                    accessibility={{
                      announcements: duyurular,
                      screenReaderInstructions: {
                        draggable:
                          'Sıralamak için boşluk tuşuna basıp maddeyi kaldırın, ok tuşlarıyla taşıyın, boşluk tuşuyla bırakın. Esc ile iptal edin.',
                      },
                    }}
                  >
                    <SortableContext items={taslak.map((m) => m.id)} strategy={verticalListSortingStrategy}>
                      <ol className="m-0 list-none p-0" aria-label="Neden maddeleri">
                        {taslak.map((madde, i) => (
                          <NedenSatiri
                            key={madde.id}
                            madde={madde}
                            ilk={i === 0}
                            son={i === taslak.length - 1}
                            seciliMi={madde.id === seciliId}
                            duzenlenebilir={duzenleyebilir}
                            mesgul={mesgul}
                            onSec={() => sec(madde.id)}
                            onYukari={() => liste.duzenle(birBasamakTasi(taslak, madde.id, 'yukari'))}
                            onAsagi={() => liste.duzenle(birBasamakTasi(taslak, madde.id, 'asagi'))}
                            onAktifDegistir={() => liste.duzenle(aktifDegistir(taslak, madde.id, !madde.aktif))}
                            onSil={() => setSilinecekId(madde.id)}
                          />
                        ))}
                      </ol>
                    </SortableContext>
                  </DndContext>
                )}
              </>
            )}
            {liste.bildirim === 'kaydedildi' && (
              <div className="border-t border-kenar p-4">
                <Bildirim tur="bilgi" rol="status">
                  Kaydedildi.
                </Bildirim>
              </div>
            )}
            {liste.bildirim === 'hata' && (
              <div className="border-t border-kenar p-4">
                <Bildirim tur="uyari" rol="alert">
                  Kaydedilemedi, tekrar dene.
                </Bildirim>
              </div>
            )}
          </Kart>

          <Kart baslik="Maddeyi düzenle">
            <div className="space-y-4">
              {duzenleyebilir && secili && (
                <form onSubmit={metniUygula} noValidate className="space-y-3" aria-label="Madde metnini düzenle">
                  <Alan
                    etiket="Madde metni"
                    value={duzenMetin}
                    onChange={(e) => {
                      setDuzenMetin(e.target.value);
                      setDuzenHata('');
                    }}
                    hata={duzenHata}
                    ipucu={`${duzenMetin.trim().length}/${METIN_EN_FAZLA} karakter`}
                    disabled={kilitli}
                    autoComplete="off"
                  />
                  <div className="flex flex-wrap gap-3">
                    <Dugme type="submit" disabled={kilitli || duzenMetin.trim() === secili.metin}>
                      Metni güncelle
                    </Dugme>
                    <Dugme tur="ikincil" onClick={() => setSeciliId(null)}>
                      Kapat
                    </Dugme>
                  </div>
                  <p className="text-sm text-metin-2">Güncellenen metin listeye “Kaydet” ile yazılır.</p>
                </form>
              )}
              {duzenleyebilir && !secili && (
                <p className="text-sm text-metin-2">Metnini düzenlemek için listeden bir madde seçin.</p>
              )}
              {!duzenleyebilir && <p className="text-sm text-metin-2">Bu listeyi yalnızca görüntüleyebilirsiniz.</p>}
              <Bildirim tur="uyari" baslik="Eski kayıtlar değişmez">
                Eski kayıtlar değişmez: bir maddenin adı değişirse, daha önce girilmiş mesailer eski metinle kalır.
              </Bildirim>
              <Bildirim tur="bilgi" baslik="Silmek yerine gizle">
                Gizlenen madde yeni kayıtlarda görünmez; eski kayıtlar etkilenmez.
              </Bildirim>
            </div>
          </Kart>
        </div>
      </Icerik>

      {ayrilmaOnayi}
      <OnayPenceresi
        acik={silinecek !== null}
        baslik="Maddeyi sil"
        onayMetni="Sil"
        tehlikeli
        onOnay={sil}
        onVazgec={() => setSilinecekId(null)}
      >
        <div className="space-y-2">
          <p className="font-semibold text-metin">{silinecek?.metin}</p>
          <p>Silmek yerine gizle önerilir: gizlenen madde yeni kayıtlarda görünmez, ama geri açılabilir.</p>
          <p>Silme, listeye “Kaydet” dediğinizde kalıcı olur.</p>
        </div>
      </OnayPenceresi>
    </>
  );
}
