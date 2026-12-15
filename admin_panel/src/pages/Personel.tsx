import { useYetkiliKullanici } from '../auth';
import { BaslikBandi, Icerik } from '../layout';
import { kapsamEtiketi } from '../lib/mpKapsami';
import { Bildirim, Dugme, Kart } from '../ui';

// 1. adım: yalnızca sayfa iskeleti. Veri bağlantısı 4. ve 5. adımda eklenecek.
export function Personel() {
  const kullanici = useYetkiliKullanici();
  return (
    <>
      <BaslikBandi
        yol={['Yönetim paneli', 'Personel']}
        baslik="Personel"
        aciklama="Kapsamındaki kişileri ara, bilgilerini düzenle ve yeni kişi ekle."
        etiket={kapsamEtiketi(kullanici.mp)}
        aksiyon={
          <Dugme disabled title="Kişi ekleme 8. adımda açılacak">
            Kişi ekle
          </Dugme>
        }
      />
      <Icerik className="space-y-6">
        <Bildirim tur="bilgi" baslik="Sayfa iskeleti">
          Bu sayfa henüz veri okumuyor. Liste ve düzenleme kartı sonraki adımlarda bağlanacak.
        </Bildirim>
        <Kart baslik="Filtreler" aciklama="Ad, soyad, sicil; MP, rol ve durum." />
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Kart baslik="Personel listesi">
            <p className="text-sm text-metin-2">Kayıtlar listelendiğinde burada görünecek.</p>
          </Kart>
          <Kart baslik="Kişiyi düzenle">
            <p className="text-sm text-metin-2">Düzenlemek için listeden bir kişi seçin.</p>
          </Kart>
        </div>
      </Icerik>
    </>
  );
}
