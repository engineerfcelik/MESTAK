import { karsilastirmaAnahtari } from './normalize';
import type { Rol } from './sabitler';

/**
 * Kayıttaki role değerini 'admin' | 'user' olarak okur; tanınmayan, boş veya eksik değer null.
 * Not: yalnızca 'tr-TR' küçük harf kuralı "ADMIN" (noktasız I) yazımını kaçırırdı
 * ('ADMIN' → 'admın'); anahtar karşılaştırması hem "ADMİN" hem "ADMIN" için çalışır.
 */
export function rolNormalize(deger: unknown): Rol | null {
  const anahtar = karsilastirmaAnahtari(deger);
  if (anahtar === 'ADMIN') return 'admin';
  if (anahtar === 'USER') return 'user';
  return null;
}

export function adminMi(role: unknown): boolean {
  return rolNormalize(role) === 'admin';
}
