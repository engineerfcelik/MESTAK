import { useState } from 'react';
import { BaslikBandi, Icerik } from '../layout';
import { Bildirim, Dugme, Kart, ListeHatasi, OnayPenceresi, Rozet } from '../ui';

// Ortak bileşenleri yan yana görmek için geliştirme sayfası. Menüde yer almaz.
export function Onizleme() {
  const [acik, setAcik] = useState(false);
  const [tehlikeli, setTehlikeli] = useState(false);

  return (
    <>
      <BaslikBandi
        yol={['Yönetim paneli', 'Bileşen önizleme']}
        baslik="Bileşen önizleme"
        aciklama="Ortak bileşenlerin tüm durumları. Gerçek veri içermez."
        etiket="Kapsam: örnek"
        aksiyon={<Dugme>Kişi ekle</Dugme>}
      />
      <Icerik className="space-y-6">
        <Kart baslik="Düğmeler">
          <div className="flex flex-wrap gap-3">
            <Dugme>Kaydet</Dugme>
            <Dugme tur="ikincil">Vazgeç</Dugme>
            <Dugme tur="tehlike">Pasife al…</Dugme>
            <Dugme tur="tehlikeDolu">Pasife al</Dugme>
            <Dugme disabled>Devre dışı</Dugme>
          </div>
        </Kart>

        <Kart baslik="Rozetler">
          <div className="flex flex-wrap gap-3">
            <Rozet tur="aktif">Aktif</Rozet>
            <Rozet tur="pasif">Pasif</Rozet>
            <Rozet tur="pasif">Gizli</Rozet>
            <Rozet tur="uyari">Yakında</Rozet>
          </div>
        </Kart>

        <Kart baslik="Bildirimler">
          <div className="space-y-3">
            <Bildirim tur="uyari" rol="alert" baslik="Bu hesabın panele erişim yetkisi yok">
              Yönetici rolü olan bir hesapla giriş yapın.
            </Bildirim>
            <Bildirim tur="bilgi" baslik="Silmek yerine gizle">
              Gizlenen madde yeni kayıtlarda görünmez.
            </Bildirim>
          </div>
        </Kart>

        <Kart baslik="Liste hatası">
          <ListeHatasi onYenidenDene={() => undefined} />
        </Kart>

        <Kart baslik="Onay penceresi">
          <div className="flex flex-wrap gap-3">
            <Dugme
              tur="ikincil"
              onClick={() => {
                setTehlikeli(false);
                setAcik(true);
              }}
            >
              MP değişikliği onayı
            </Dugme>
            <Dugme
              tur="tehlike"
              onClick={() => {
                setTehlikeli(true);
                setAcik(true);
              }}
            >
              Pasife al onayı
            </Dugme>
          </div>
        </Kart>
      </Icerik>

      <OnayPenceresi
        acik={acik}
        tehlikeli={tehlikeli}
        baslik={tehlikeli ? 'Kişiyi pasife al' : 'MP değişikliğini onayla'}
        onayMetni={tehlikeli ? 'Pasife al' : 'Değiştir'}
        onOnay={() => setAcik(false)}
        onVazgec={() => setAcik(false)}
      >
        {tehlikeli ? (
          <p>Kişi listede pasif görünür. Kayıt silinmez, istediğiniz zaman yeniden etkinleştirebilirsiniz.</p>
        ) : (
          <p>
            MERKEZ → BAKIM. Bu kişi artık yalnızca BAKIM kapsamındaki yöneticiler tarafından
            görülecek.
          </p>
        )}
      </OnayPenceresi>
    </>
  );
}
