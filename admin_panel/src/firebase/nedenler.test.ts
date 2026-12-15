import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  doc: vi.fn((_db: unknown, koleksiyon: string, id: string) => ({ yol: `${koleksiyon}/${id}` })),
  onSnapshot: vi.fn(),
  runTransaction: vi.fn(),
  serverTimestamp: vi.fn(() => ({ __sunucuZamani: true })),
}));
vi.mock('firebase/firestore', () => ({
  doc: m.doc,
  onSnapshot: m.onSnapshot,
  runTransaction: m.runTransaction,
  serverTimestamp: m.serverTimestamp,
}));
vi.mock('./app', () => ({ db: { ad: 'db' } }));

import { BELGE_YOK, nedenleriDinle, nedenleriKaydet, SUNUCU_BEKLEME_MS, surumJetonu } from './nedenler';

const HAM = 'HAM-HATA-METNI-GORUNMEMELI';
const zaman = (s: number, n = 0) => ({ seconds: s, nanoseconds: n });
const maddeler = [
  { id: 'a', metin: 'Bir', aktif: true, sira: 1 },
  { id: 'b', metin: 'İki', aktif: false, sira: 2 },
];

/** runTransaction(db, fn) çağrısında fn'i sahte bir transaction ile çalıştırır. */
function transactionHazirla(belge: { var: boolean; veri?: Record<string, unknown> }) {
  const tx = {
    get: vi.fn(async () => ({ exists: () => belge.var, data: () => belge.veri ?? {} })),
    set: vi.fn(),
    update: vi.fn(),
  };
  m.runTransaction.mockImplementation(async (_db: unknown, fn: (t: typeof tx) => Promise<unknown>) => fn(tx));
  return tx;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  m.onSnapshot.mockReturnValue(() => undefined);
});
afterEach(() => vi.useRealTimers());

describe('surumJetonu', () => {
  it('saniye ve nanosaniyeyi karşılaştırılabilir metne çevirir', () => {
    expect(surumJetonu(zaman(10, 5))).toBe('10.000000005');
    expect(surumJetonu(zaman(10, 5))).not.toBe(surumJetonu(zaman(10, 6)));
  });
  it('zaman yoksa veya biçim yanlışsa null', () => {
    expect(surumJetonu(undefined)).toBeNull();
    expect(surumJetonu({ seconds: '1' })).toBeNull();
  });
});

describe('nedenleriKaydet: transaction ve çakışma', () => {
  it('sürüm aynıysa tek transaction içinde update yapar; yalnızca maddeler, zaman ve uid yazılır', async () => {
    const tx = transactionHazirla({ var: true, veri: { guncellemeZamani: zaman(100, 1), baska: 'x' } });
    const s = await nedenleriKaydet(maddeler, '100.000000001', 'uid-1');
    expect(s).toEqual({ tamam: true });
    expect(m.runTransaction).toHaveBeenCalledTimes(1);
    expect(tx.get).toHaveBeenCalledTimes(1);
    expect(tx.update).toHaveBeenCalledTimes(1);
    expect(tx.set).not.toHaveBeenCalled();
    const [, yazilan] = tx.update.mock.calls[0];
    expect(Object.keys(yazilan).sort()).toEqual(['guncelleyen', 'guncellemeZamani', 'maddeler'].sort());
    expect(yazilan.guncelleyen).toBe('uid-1');
    expect(yazilan.guncellemeZamani).toEqual({ __sunucuZamani: true });
    expect(yazilan.maddeler).toEqual(maddeler);
  });

  it('başkası arada değiştirmişse (guncellemeZamani farklı) hiçbir şey yazmaz ve cakisma döner', async () => {
    const tx = transactionHazirla({ var: true, veri: { guncellemeZamani: zaman(200, 0) } });
    const s = await nedenleriKaydet(maddeler, '100.000000001', 'uid-1');
    expect(s).toEqual({ tamam: false, neden: 'cakisma' });
    expect(tx.update).not.toHaveBeenCalled();
    expect(tx.set).not.toHaveBeenCalled();
  });

  it('nanosaniye farkı bile çakışma sayılır', async () => {
    const tx = transactionHazirla({ var: true, veri: { guncellemeZamani: zaman(100, 2) } });
    expect(await nedenleriKaydet(maddeler, '100.000000001', 'u')).toEqual({ tamam: false, neden: 'cakisma' });
    expect(tx.update).not.toHaveBeenCalled();
  });

  it('belge yokken açılmışsa ve hâlâ yoksa set ile oluşturur', async () => {
    const tx = transactionHazirla({ var: false });
    expect(await nedenleriKaydet(maddeler, BELGE_YOK, 'u')).toEqual({ tamam: true });
    expect(tx.set).toHaveBeenCalledTimes(1);
    expect(tx.update).not.toHaveBeenCalled();
  });

  it('belge yokken açılmış ama arada biri oluşturmuşsa cakisma', async () => {
    const tx = transactionHazirla({ var: true, veri: { guncellemeZamani: zaman(5, 0) } });
    expect(await nedenleriKaydet(maddeler, BELGE_YOK, 'u')).toEqual({ tamam: false, neden: 'cakisma' });
    expect(tx.set).not.toHaveBeenCalled();
  });

  it('belge açıkken silinmişse cakisma', async () => {
    const tx = transactionHazirla({ var: false });
    expect(await nedenleriKaydet(maddeler, '100.000000001', 'u')).toEqual({ tamam: false, neden: 'cakisma' });
    expect(tx.set).not.toHaveBeenCalled();
  });

  it('zaman damgası olmayan eski belge ("") ile açılıp aynı kalmışsa güncellenir', async () => {
    const tx = transactionHazirla({ var: true, veri: {} });
    expect(await nedenleriKaydet(maddeler, '', 'u')).toEqual({ tamam: true });
    expect(tx.update).toHaveBeenCalledTimes(1);
  });

  it('transaction hatasında ham hata iletilmez; hata döner', async () => {
    m.runTransaction.mockRejectedValue(new Error(HAM));
    const s = await nedenleriKaydet(maddeler, BELGE_YOK, 'u');
    expect(s).toEqual({ tamam: false, neden: 'hata' });
    expect(JSON.stringify(s)).not.toContain(HAM);
  });

  it('uid yoksa hiç transaction açmaz', async () => {
    expect(await nedenleriKaydet(maddeler, BELGE_YOK, '')).toEqual({ tamam: false, neden: 'hata' });
    expect(m.runTransaction).not.toHaveBeenCalled();
  });
});

describe('nedenleriDinle', () => {
  const abonelik = () => {
    const [yol, secenekler, onNext, onError] = m.onSnapshot.mock.calls[0];
    return { yol, secenekler, onNext, onError };
  };
  const anlik = (var_: boolean, veri: Record<string, unknown> = {}, fromCache = false) => ({
    metadata: { fromCache },
    exists: () => var_,
    data: () => veri,
  });

  it('config/mesai_nedenleri belgesini dinler', () => {
    nedenleriDinle(vi.fn(), vi.fn());
    expect(abonelik().yol).toEqual({ yol: 'config/mesai_nedenleri' });
  });
  it('önbellekten gelen görüntüyü atlar, sunucudan geleni iletir', () => {
    const onData = vi.fn();
    nedenleriDinle(onData, vi.fn());
    const { onNext } = abonelik();
    onNext(anlik(false, {}, true));
    expect(onData).not.toHaveBeenCalled();
    onNext(anlik(true, { maddeler: [{ id: 'a', metin: 'Bir', aktif: true, sira: 1 }], guncellemeZamani: zaman(7, 0) }));
    expect(onData).toHaveBeenCalledWith({
      durum: 'var',
      maddeler: [{ id: 'a', metin: 'Bir', aktif: true, sira: 1 }],
      surum: '7.000000000',
    });
  });
  it('belge yoksa durum yok', () => {
    const onData = vi.fn();
    nedenleriDinle(onData, vi.fn());
    abonelik().onNext(anlik(false));
    expect(onData).toHaveBeenCalledWith({ durum: 'yok' });
  });
  it('boş maddeler dizisi geçerli bir listedir', () => {
    const onData = vi.fn();
    nedenleriDinle(onData, vi.fn());
    abonelik().onNext(anlik(true, { maddeler: [], guncellemeZamani: zaman(1, 0) }));
    expect(onData).toHaveBeenCalledWith({ durum: 'var', maddeler: [], surum: '1.000000000' });
  });
  it('hata ve zaman aşımında ham hata iletilmez', () => {
    const onHata = vi.fn();
    nedenleriDinle(vi.fn(), onHata);
    abonelik().onError(new Error(HAM));
    expect(onHata).toHaveBeenCalledWith();
    const onHata2 = vi.fn();
    m.onSnapshot.mockClear();
    nedenleriDinle(vi.fn(), onHata2);
    vi.advanceTimersByTime(SUNUCU_BEKLEME_MS + 1);
    expect(onHata2).toHaveBeenCalledTimes(1);
  });
});
