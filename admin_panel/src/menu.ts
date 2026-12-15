import type { MenuOgesi } from './layout';

export const ustMenu: MenuOgesi[] = [
  { to: '/personel', etiket: 'Personel' },
  { to: '/neden-listesi', etiket: 'Neden listesi' },
  { to: '/mesai-onaylari', etiket: 'Mesai onayları', devreDisi: true, rozet: 'Yakında' },
];
