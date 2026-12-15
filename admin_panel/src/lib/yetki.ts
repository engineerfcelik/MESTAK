import { kapsamMpler, mpGorulebilir, mpNormalize, omNormalize } from './mpKapsami';
import { adminMi, rolNormalize } from './rol';
import { OFIS, type Mp } from './sabitler';

// Yetki yükseltme koruması. Bu kontroller arayüz içindir; asıl güvence Firestore kurallarında olmalıdır
// (9. adım), çünkü istemci kodu atlatılabilir.

export type Yonetici = { uid: string; role: unknown; mp: unknown };
export type HedefKisi = { uid: string; role?: unknown; mp?: unknown };
/** Yalnızca verilen (undefined olmayan) alanlar değerlendirilir. */
export type KisiDegisikligi = { role?: unknown; mp?: unknown; om?: unknown };

export type IhlalKodu =
  | 'YONETICI_DEGIL'
  | 'KIMLIK_YOK'
  | 'KAPSAM_DISI'
  | 'KENDI_ROL_MP'
  | 'ROL_YETKISI_YOK'
  | 'MP_ATANAMAZ'
  | 'GECERSIZ_ROL'
  | 'GECERSIZ_MP'
  | 'GECERSIZ_OM'
  | 'KENDI_DURUM';

export type Ihlal = { alan: 'yonetici' | 'role' | 'mp' | 'om' | 'aktif'; kod: IhlalKodu; mesaj: string };
export type Sonuc = { izinli: boolean; ihlaller: Ihlal[] };

const MESAJ: Record<IhlalKodu, string> = {
  YONETICI_DEGIL: 'Bu işlem için yönetici yetkisi gerekir.',
  KIMLIK_YOK: 'Oturum kimliği doğrulanamadı.',
  KAPSAM_DISI: 'Bu kişi kapsamınızın dışında.',
  KENDI_ROL_MP: 'Kendi rolünüzü veya MP bilginizi değiştiremezsiniz.',
  ROL_YETKISI_YOK: 'Rolü yalnızca OFİS yöneticileri değiştirebilir.',
  MP_ATANAMAZ: 'Yalnızca kendi kapsamınızdaki MP’lere atama yapabilirsiniz.',
  GECERSIZ_ROL: 'Rol, listedeki değerlerden biri olmalı.',
  GECERSIZ_MP: 'MP, listedeki değerlerden biri olmalı.',
  GECERSIZ_OM: 'OM, listedeki değerlerden biri olmalı.',
  KENDI_DURUM: 'Kendi hesabınızı pasife alamazsınız.',
};

const ihlal = (alan: Ihlal['alan'], kod: IhlalKodu): Ihlal => ({ alan, kod, mesaj: MESAJ[kod] });
const sonuc = (ihlaller: Ihlal[]): Sonuc => ({ izinli: ihlaller.length === 0, ihlaller });
const verildi = (deger: unknown) => deger !== undefined;

/** Yöneticinin kişiye atayabileceği MP'ler. Yönetici değilse boş. */
export function atanabilirMpler(yonetici: Pick<Yonetici, 'role' | 'mp'>): Mp[] {
  return adminMi(yonetici.role) ? kapsamMpler(yonetici.mp) : [];
}

export function mpAtanabilirMi(yonetici: Pick<Yonetici, 'role' | 'mp'>, hedefMp: unknown): boolean {
  const mp = mpNormalize(hedefMp);
  return mp !== null && atanabilirMpler(yonetici).includes(mp);
}

/** role alanını yalnızca mp=='OFİS' olan yönetici değiştirebilir. */
export function rolDegistirebilirMi(yonetici: Pick<Yonetici, 'role' | 'mp'>): boolean {
  return adminMi(yonetici.role) && mpNormalize(yonetici.mp) === OFIS;
}

/** Mesai neden listesini (config/mesai_nedenleri) yalnızca mp=='OFİS' olan yönetici düzenleyebilir; diğerleri salt okunur görür. */
export function nedenListesiDuzenleyebilirMi(yonetici: Pick<Yonetici, 'role' | 'mp'>): boolean {
  return adminMi(yonetici.role) && mpNormalize(yonetici.mp) === OFIS;
}

/** Mevcut bir kişinin alanlarında yapılacak değişikliğin izin kontrolü. */
export function degisiklikKontrol(
  yonetici: Yonetici,
  hedef: HedefKisi,
  degisiklik: KisiDegisikligi,
): Sonuc {
  if (!adminMi(yonetici.role)) return sonuc([ihlal('yonetici', 'YONETICI_DEGIL')]);
  if (!yonetici.uid || !hedef.uid) return sonuc([ihlal('yonetici', 'KIMLIK_YOK')]);
  if (!mpGorulebilir(yonetici.mp, hedef.mp)) return sonuc([ihlal('yonetici', 'KAPSAM_DISI')]);

  const kendisi = yonetici.uid === hedef.uid;
  const ihlaller: Ihlal[] = [];

  if (verildi(degisiklik.role)) {
    const yeni = rolNormalize(degisiklik.role);
    if (yeni === null) {
      ihlaller.push(ihlal('role', 'GECERSIZ_ROL'));
    } else if (yeni !== rolNormalize(hedef.role)) {
      if (kendisi) ihlaller.push(ihlal('role', 'KENDI_ROL_MP'));
      else if (!rolDegistirebilirMi(yonetici)) ihlaller.push(ihlal('role', 'ROL_YETKISI_YOK'));
    }
  }

  if (verildi(degisiklik.mp)) {
    const yeni = mpNormalize(degisiklik.mp);
    if (yeni === null) {
      ihlaller.push(ihlal('mp', 'GECERSIZ_MP'));
    } else if (yeni !== mpNormalize(hedef.mp)) {
      if (kendisi) ihlaller.push(ihlal('mp', 'KENDI_ROL_MP'));
      else if (!mpAtanabilirMi(yonetici, yeni)) ihlaller.push(ihlal('mp', 'MP_ATANAMAZ'));
    }
  }

  if (verildi(degisiklik.om) && omNormalize(degisiklik.om) === null) {
    ihlaller.push(ihlal('om', 'GECERSIZ_OM'));
  }

  return sonuc(ihlaller);
}

/**
 * Yeni kişi eklerken izin kontrolü. Rol verilmezse 'user' kabul edilir;
 * 'admin' rolüyle kişi eklemek rol atamak sayılır ve yalnızca OFİS yöneticisine açıktır.
 */
export function yeniKisiKontrol(
  yonetici: Yonetici,
  yeni: { mp: unknown; role?: unknown; om?: unknown },
): Sonuc {
  if (!adminMi(yonetici.role)) return sonuc([ihlal('yonetici', 'YONETICI_DEGIL')]);

  const ihlaller: Ihlal[] = [];

  if (mpNormalize(yeni.mp) === null) ihlaller.push(ihlal('mp', 'GECERSIZ_MP'));
  else if (!mpAtanabilirMi(yonetici, yeni.mp)) ihlaller.push(ihlal('mp', 'MP_ATANAMAZ'));

  if (verildi(yeni.role)) {
    const rol = rolNormalize(yeni.role);
    if (rol === null) ihlaller.push(ihlal('role', 'GECERSIZ_ROL'));
    else if (rol !== 'user' && !rolDegistirebilirMi(yonetici)) {
      ihlaller.push(ihlal('role', 'ROL_YETKISI_YOK'));
    }
  }

  if (verildi(yeni.om) && omNormalize(yeni.om) === null) ihlaller.push(ihlal('om', 'GECERSIZ_OM'));

  return sonuc(ihlaller);
}

/**
 * Pasife alma / yeniden etkinleştirme (aktif alanı): yönetici yalnızca kapsamındaki kişiler için yapabilir
 * ve kendi kaydını değiştiremez.
 */
export function durumDegisiklikKontrol(yonetici: Yonetici, hedef: HedefKisi): Sonuc {
  if (!adminMi(yonetici.role)) return sonuc([ihlal('yonetici', 'YONETICI_DEGIL')]);
  if (!yonetici.uid || !hedef.uid) return sonuc([ihlal('yonetici', 'KIMLIK_YOK')]);
  if (!mpGorulebilir(yonetici.mp, hedef.mp)) return sonuc([ihlal('yonetici', 'KAPSAM_DISI')]);
  if (yonetici.uid === hedef.uid) return sonuc([ihlal('aktif', 'KENDI_DURUM')]);
  return sonuc([]);
}
