import { useState, type ReactNode } from 'react';
import { telefonuBicimle, telefonuMaskele, type PersonelKaydi } from '../lib/personel';
import { Bildirim, Dugme, Kart } from '../ui';
import { DurumRozeti, MpOm, RolRozeti } from './PersonelTablosu';

function Satir({ etiket, children }: { etiket: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-x-3 border-t border-kenar py-2.5 first:border-t-0 first:pt-0">
      <dt className="text-sm text-metin-2">{etiket}</dt>
      <dd className="min-w-0 break-words text-sm text-metin">{children}</dd>
    </div>
  );
}

const bos = <span className="text-metin-2">—</span>;

/** Seçili kişinin salt okunur özeti. Düzenleme formu 5. adımda bu karta eklenecek. */
export function PersonelOzeti({ kayit }: { kayit: PersonelKaydi | null }) {
  // Telefonun açık olduğu kişi: seçim değişince otomatik olarak yeniden maskelenir.
  const [acikTelefonId, setAcikTelefonId] = useState<string | null>(null);

  if (!kayit) {
    return (
      <Kart baslik="Kişi bilgileri">
        <p className="text-sm text-metin-2">Ayrıntıları görmek için listeden bir kişi seçin.</p>
      </Kart>
    );
  }

  const telefonAcik = acikTelefonId === kayit.id;
  const maske = telefonuMaskele(kayit.telefon);

  return (
    <Kart baslik="Kişi bilgileri" aciklama="Düzenleme 5. adımda eklenecek.">
      <p className="mb-4 text-lg font-semibold text-metin">
        {kayit.adSoyad || '(adsız kayıt)'}
      </p>
      <dl>
        <Satir etiket="Kullanıcı adı">{kayit.kullaniciAdi || bos}</Satir>
        <Satir etiket="Sicil">{kayit.sicil || bos}</Satir>
        <Satir etiket="Ünvan">{kayit.unvan || bos}</Satir>
        <Satir etiket="MP / OM">
          <MpOm kayit={kayit} />
        </Satir>
        <Satir etiket="Bölge">{kayit.bolge || bos}</Satir>
        <Satir etiket="DOM">{kayit.dom || bos}</Satir>
        <Satir etiket="Rol">
          <RolRozeti kayit={kayit} />
        </Satir>
        <Satir etiket="Durum">
          <DurumRozeti kayit={kayit} />
        </Satir>
        <Satir etiket="Telefon">
          {maske === '' ? (
            bos
          ) : (
            <span className="flex flex-wrap items-center gap-3">
              <span className="tabular-nums" data-testid="telefon">
                {telefonAcik ? telefonuBicimle(kayit.telefon) : maske}
              </span>
              <Dugme
                tur="ikincil"
                aria-pressed={telefonAcik}
                onClick={() => setAcikTelefonId(telefonAcik ? null : kayit.id)}
              >
                {telefonAcik ? 'Gizle' : 'Göster'}
              </Dugme>
            </span>
          )}
        </Satir>
      </dl>
      {(kayit.mp === null || kayit.rol === null) && (
        <Bildirim tur="uyari" className="mt-4" baslik="Kayıtta eksik veya tanınmayan değer var">
          {kayit.mp === null && <p>MP: {kayit.mpHam ? `"${kayit.mpHam}"` : 'boş'}.</p>}
          {kayit.rol === null && <p>Rol: {kayit.rolHam ? `"${kayit.rolHam}"` : 'boş'}.</p>}
        </Bildirim>
      )}
    </Kart>
  );
}
