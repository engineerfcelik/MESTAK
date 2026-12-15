import { describe, expect, it } from 'vitest';
import { adminMi, rolNormalize } from './rol';

describe('rolNormalize', () => {
  it.each(['admin', 'ADMİN', 'ADMIN', 'Admin', ' admin ', 'admin\n', '\tADMİN\r\n'])(
    '%j → admin',
    (girdi) => expect(rolNormalize(girdi)).toBe('admin'),
  );

  it.each(['user', 'USER', 'User ', 'user\n'])('%j → user', (girdi) =>
    expect(rolNormalize(girdi)).toBe('user'),
  );

  it.each([undefined, null, '', '   ', '\n', 123, true, {}, [], 'moderator', 'administrator', 'adm in'])(
    '%j → null (boş, eksik veya tanınmayan)',
    (girdi) => expect(rolNormalize(girdi)).toBeNull(),
  );

  it('yalnızca tr-TR küçük harf kuralı "ADMIN" yazımını kaçırırdı; normalize eder', () => {
    expect('ADMİN'.toLocaleLowerCase('tr-TR')).toBe('admin');
    expect('ADMIN'.toLocaleLowerCase('tr-TR')).not.toBe('admin');
    expect(rolNormalize('ADMIN')).toBe('admin');
  });
});

describe('adminMi', () => {
  it('ADMİN dahil yönetici yazımlarını kabul eder', () => {
    expect(adminMi('admin')).toBe(true);
    expect(adminMi('ADMİN')).toBe(true);
  });

  it.each([undefined, null, '', 'user', 'USER', 'superadmin', 42])('%j → false', (girdi) =>
    expect(adminMi(girdi)).toBe(false),
  );
});
