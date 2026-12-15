import { BaslikBandi, Icerik } from '../layout';
import { Bildirim, Kart } from '../ui';

// 1. adım: yalnızca sayfa iskeleti. Veri bağlantısı 6. adımda eklenecek.
export function NedenListesi() {
  return (
    <>
      <BaslikBandi
        yol={['Yönetim paneli', 'Neden listesi']}
        baslik="Neden listesi"
        aciklama="Mesai kaydında seçilebilen nedenleri ekle, düzenle, gizle ve sırala."
      />
      <Icerik>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Kart baslik="Nedenler">
            <p className="text-sm text-metin-2">Maddeler listelendiğinde burada görünecek.</p>
          </Kart>
          <Kart baslik="Maddeyi düzenle">
            <div className="space-y-3">
              <Bildirim tur="uyari" baslik="Eski kayıtlar değişmez">
                Bir maddenin adını değiştirirseniz, daha önce girilmiş mesai kayıtları eski metinle
                kalır.
              </Bildirim>
              <Bildirim tur="bilgi" baslik="Silmek yerine gizle">
                Gizlenen madde yeni kayıtlarda görünmez; eski kayıtlar etkilenmez.
              </Bildirim>
            </div>
          </Kart>
        </div>
      </Icerik>
    </>
  );
}
