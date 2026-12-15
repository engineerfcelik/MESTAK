import { ROL_ETIKETI, type PersonelKaydi } from '../lib/personel';
import { Rozet } from '../ui';

type Props = {
  kayitlar: PersonelKaydi[];
  seciliId: string | null;
  onSec: (id: string) => void;
};

export function MpOm({ kayit }: { kayit: PersonelKaydi }) {
  return (
    <div className="space-y-0.5">
      {kayit.mp ? (
        <p>{kayit.mp}</p>
      ) : (
        <Rozet tur="uyari">{kayit.mpHam === '' ? 'MP yok' : 'Tanınmayan MP'}</Rozet>
      )}
      <p className="text-xs text-metin-2">{kayit.om ?? (kayit.omHam || '—')}</p>
    </div>
  );
}

export function RolRozeti({ kayit }: { kayit: PersonelKaydi }) {
  if (kayit.rol) return <span>{ROL_ETIKETI[kayit.rol]}</span>;
  return <Rozet tur="uyari">{kayit.rolHam === '' ? 'Rol yok' : 'Tanınmayan rol'}</Rozet>;
}

export function DurumRozeti({ kayit }: { kayit: PersonelKaydi }) {
  return kayit.durum === 'aktif' ? (
    <Rozet tur="aktif">Aktif</Rozet>
  ) : (
    <Rozet tur="pasif">Pasif</Rozet>
  );
}

const baslik = 'px-4 py-3 text-xs font-semibold text-metin-2';
const hucre = 'px-4 py-2 align-middle';

export function PersonelTablosu({ kayitlar, seciliId, onSec }: Props) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] border-collapse text-left text-sm">
        <thead className="bg-zemin">
          <tr>
            <th scope="col" className={baslik}>Ad soyad</th>
            <th scope="col" className={baslik}>Sicil</th>
            <th scope="col" className={baslik}>MP / OM</th>
            <th scope="col" className={baslik}>Rol</th>
            <th scope="col" className={baslik}>Durum</th>
          </tr>
        </thead>
        <tbody>
          {kayitlar.map((k) => {
            const secili = k.id === seciliId;
            return (
              <tr
                key={k.id}
                onClick={() => onSec(k.id)}
                className={`cursor-pointer border-t border-kenar ${
                  secili ? 'bg-bilgi-zemin shadow-[inset_4px_0_0_var(--color-vurgu)]' : 'hover:bg-zemin'
                }`}
              >
                <td className={hucre}>
                  <button
                    type="button"
                    aria-pressed={secili}
                    className="min-h-11 w-full cursor-pointer text-left"
                  >
                    <span className="block font-semibold text-metin">
                      {k.adSoyad || <span className="font-normal text-metin-2">(adsız kayıt)</span>}
                    </span>
                    {k.kullaniciAdi && (
                      <span className="block text-xs text-metin-2">{k.kullaniciAdi}</span>
                    )}
                  </button>
                </td>
                <td className={`${hucre} tabular-nums`}>{k.sicil || '—'}</td>
                <td className={hucre}>
                  <MpOm kayit={k} />
                </td>
                <td className={hucre}>
                  <RolRozeti kayit={k} />
                </td>
                <td className={hucre}>
                  <DurumRozeti kayit={k} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
