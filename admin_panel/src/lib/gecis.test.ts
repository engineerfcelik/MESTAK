import { describe, expect, it } from 'vitest';
import { ayrilmaKarari, cikisKarari, gecisKarari } from './gecis';

describe('gecisKarari (başka satıra geçiş)', () => {
  it('değişiklik yoksa her geçiş serbest', () => {
    expect(gecisKarari(false, 'a', 'b')).toBe('gec');
    expect(gecisKarari(false, null, 'b')).toBe('gec');
  });
  it('kirliyken başka kişiye geçerken sorar', () => {
    expect(gecisKarari(true, 'a', 'b')).toBe('sor');
    expect(gecisKarari(true, 'a', null)).toBe('sor');
  });
  it('kirliyken aynı satıra tıklamak sormaz', () => {
    expect(gecisKarari(true, 'a', 'a')).toBe('gec');
  });
});

describe('ayrilmaKarari (sayfadan çıkış)', () => {
  it('kirliyken başka sayfaya giderken sorar', () => {
    expect(ayrilmaKarari(true, '/personel', '/neden-listesi')).toBe('sor');
  });
  it('kirli değilse veya aynı sayfada kalıyorsa sormaz', () => {
    expect(ayrilmaKarari(false, '/personel', '/neden-listesi')).toBe('gec');
    expect(ayrilmaKarari(true, '/personel', '/personel')).toBe('gec');
  });
});

describe('cikisKarari (Çıkış yap)', () => {
  it('kirliyken oturum kapatılmadan önce sorulur', () => {
    expect(cikisKarari(true)).toBe('sor');
  });
  it('temizken doğrudan çıkılır', () => {
    expect(cikisKarari(false)).toBe('cik');
  });
});
