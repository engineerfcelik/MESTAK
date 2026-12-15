// Sabit listeler. Serbest metin yoktur; panelde yalnızca bu değerler seçilebilir.

export const MP_LISTESI = [
  'MERKEZ',
  'BAKIM',
  'YENİCE MP',
  'EFLANİ MP',
  'ESKİPAZAR MP',
  'OFİS',
  'OVACIK',
] as const;
export type Mp = (typeof MP_LISTESI)[number];

export const OM_LISTESI = ['KARABÜK OM'] as const;
export type Om = (typeof OM_LISTESI)[number];

export const ROLLER = ['user', 'admin'] as const;
export type Rol = (typeof ROLLER)[number];

/** Tüm MP'leri görebilen ve rol atayabilen merkez birim. */
export const OFIS: Mp = 'OFİS';
