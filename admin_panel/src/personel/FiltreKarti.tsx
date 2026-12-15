import { filtreVarMi, VARSAYILAN_FILTRELER, type Filtreler } from '../lib/personel';
import { kapsamMpler } from '../lib/mpKapsami';
import { MP_LISTESI } from '../lib/sabitler';
import { Alan, Dugme, Kart, Secim } from '../ui';

type Props = {
  yoneticiMp: string;
  tumKapsam: boolean;
  sorgu: string;
  filtreler: Filtreler;
  onSorgu: (sorgu: string) => void;
  onFiltreler: (filtreler: Filtreler) => void;
};

export function FiltreKarti({ yoneticiMp, tumKapsam, sorgu, filtreler, onSorgu, onFiltreler }: Props) {
  const mpler = tumKapsam ? [...MP_LISTESI] : kapsamMpler(yoneticiMp);
  const mpSecenekleri = [
    { deger: 'tumu', etiket: 'Tümü' },
    ...mpler.map((mp) => ({ deger: mp, etiket: mp })),
    // Tanınmayan MP'li kayıtları yalnızca tüm kapsamı gören (OFİS) yönetici görebilir.
    ...(tumKapsam ? [{ deger: 'taninmayan', etiket: 'Tanınmayan MP' }] : []),
  ];
  const degistir = (parca: Partial<Filtreler>) => onFiltreler({ ...filtreler, ...parca });

  return (
    <Kart baslik="Filtreler" aciklama="Ad, soyad veya sicile göre ara; MP, rol ve duruma göre daralt.">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <Alan
          etiket="Ara"
          type="search"
          placeholder="Ad, soyad veya sicil"
          autoComplete="off"
          value={sorgu}
          onChange={(e) => onSorgu(e.target.value)}
        />
        <Secim
          etiket="MP"
          secenekler={mpSecenekleri}
          value={filtreler.mp}
          onChange={(e) => degistir({ mp: e.target.value as Filtreler['mp'] })}
        />
        <Secim
          etiket="Rol"
          secenekler={[
            { deger: 'tumu', etiket: 'Tümü' },
            { deger: 'admin', etiket: 'Yönetici' },
            { deger: 'user', etiket: 'Kullanıcı' },
            { deger: 'taninmayan', etiket: 'Tanınmayan rol' },
          ]}
          value={filtreler.rol}
          onChange={(e) => degistir({ rol: e.target.value as Filtreler['rol'] })}
        />
        <Secim
          etiket="Durum"
          secenekler={[
            { deger: 'tumu', etiket: 'Tümü' },
            { deger: 'aktif', etiket: 'Aktif' },
            { deger: 'pasif', etiket: 'Pasif' },
          ]}
          value={filtreler.durum}
          onChange={(e) => degistir({ durum: e.target.value as Filtreler['durum'] })}
        />
      </div>
      {(sorgu !== '' || filtreVarMi(filtreler)) && (
        <div className="mt-4">
          <Dugme
            tur="ikincil"
            onClick={() => {
              onSorgu('');
              onFiltreler(VARSAYILAN_FILTRELER);
            }}
          >
            Filtreleri temizle
          </Dugme>
        </div>
      )}
    </Kart>
  );
}
