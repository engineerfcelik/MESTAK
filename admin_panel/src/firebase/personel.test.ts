import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  collection: vi.fn((_db: unknown, ad: string) => ({ tur: 'koleksiyon', ad })),
  where: vi.fn((alan: string, op: string, deger: unknown) => ({ alan, op, deger })),
  query: vi.fn((kaynak: unknown, ...kosullar: unknown[]) => ({ tur: 'sorgu', kaynak, kosullar })),
  onSnapshot: vi.fn(),
  doc: vi.fn((_db: unknown, koleksiyon: string, id: string) => ({ yol: `${koleksiyon}/${id}` })),
  updateDoc: vi.fn(),
  addDoc: vi.fn(),
  serverTimestamp: vi.fn(() => ({ __sunucuZamani: true })),
}));

vi.mock('firebase/firestore', () => ({
  collection: m.collection,
  where: m.where,
  query: m.query,
  onSnapshot: m.onSnapshot,
  doc: m.doc,
  updateDoc: m.updateDoc,
  addDoc: m.addDoc,
  serverTimestamp: m.serverTimestamp,
}));
vi.mock('./app', () => ({ db: { ad: 'db' } }));

import { personelAktifYaz, personelDinle, personelEkle, personelGuncelle, SUNUCU_BEKLEME_MS } from './personel';

const HAM_METIN = 'HAM-HATA-METNI-GORUNMEMELI';

/** onSnapshot(sorgu, secenekler, onNext, onError) çağrısından parçaları verir. */
const abonelik = () => {
  const [sorgu, secenekler, onNext, onError] = m.onSnapshot.mock.calls[0];
  return { sorgu, secenekler, onNext, onError };
};
const anlik = (docs: { id: string; veri: Record<string, unknown> }[], fromCache = false) => ({
  metadata: { fromCache },
  docs: docs.map((d) => ({ id: d.id, data: () => d.veri })),
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  m.onSnapshot.mockReturnValue(() => undefined);
});
afterEach(() => vi.useRealTimers());

describe('personelDinle: sorgu', () => {
  it('OFİS (null) için filtresiz, tüm users koleksiyonunu dinler', () => {
    personelDinle(null, vi.fn(), vi.fn());
    expect(m.collection).toHaveBeenCalledWith({ ad: 'db' }, 'users');
    expect(m.where).not.toHaveBeenCalled();
    expect(m.query).not.toHaveBeenCalled();
    expect(abonelik().sorgu).toEqual({ tur: 'koleksiyon', ad: 'users' });
  });

  it('diğer yöneticiler için where("mp","in",…) ile dinler', () => {
    personelDinle(['MERKEZ', 'OVACIK'], vi.fn(), vi.fn());
    expect(m.where).toHaveBeenCalledWith('mp', 'in', ['MERKEZ', 'OVACIK']);
    expect(abonelik().sorgu).toMatchObject({ tur: 'sorgu' });
  });

  it('boş değer listesinde sorgu atılmaz, boş liste döner (Firestore boş "in" kabul etmez)', () => {
    const onData = vi.fn();
    const bitir = personelDinle([], onData, vi.fn());
    expect(onData).toHaveBeenCalledWith([]);
    expect(m.onSnapshot).not.toHaveBeenCalled();
    expect(() => bitir()).not.toThrow();
  });

  it('abonelik iptal fonksiyonunu verir ve iptalde bekleme sayacını durdurur', () => {
    const iptal = vi.fn();
    m.onSnapshot.mockReturnValue(iptal);
    const onHata = vi.fn();
    personelDinle(null, vi.fn(), onHata)();
    expect(iptal).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(SUNUCU_BEKLEME_MS * 2);
    expect(onHata).not.toHaveBeenCalled();
  });
});

describe('personelDinle: sonuçlar', () => {
  it('belgeleri temizlenmiş kayıtlara çevirir; belge kimliğini korur', () => {
    const onData = vi.fn();
    personelDinle(null, onData, vi.fn());
    abonelik().onNext(
      anlik([
        { id: 'k1', veri: { adi: ' Demo ', soyadi: 'Kişi', mp: 'OVACIK MP', om: 'KARABÜK OM\n', role: 'ADMİN' } },
        { id: 'k2', veri: {} },
      ]),
    );
    const kayitlar = onData.mock.calls[0][0];
    expect(kayitlar).toHaveLength(2);
    expect(kayitlar[0]).toMatchObject({ id: 'k1', adSoyad: 'Demo Kişi', mp: 'OVACIK', om: 'KARABÜK OM', rol: 'admin' });
    expect(kayitlar[1]).toMatchObject({ id: 'k2', adSoyad: '', mp: null, durum: 'aktif' });
  });

  it('anlık güncellemede onData yeniden çağrılır', () => {
    const onData = vi.fn();
    personelDinle(null, onData, vi.fn());
    const { onNext } = abonelik();
    onNext(anlik([{ id: 'k1', veri: { adi: 'A', aktif: true } }]));
    onNext(anlik([{ id: 'k1', veri: { adi: 'A', aktif: false } }]));
    expect(onData).toHaveBeenCalledTimes(2);
    expect(onData.mock.calls[1][0][0].durum).toBe('pasif');
  });

  it('meta veri değişikliklerini de dinler (önbellek → sunucu geçişini görebilmek için)', () => {
    personelDinle(null, vi.fn(), vi.fn());
    expect(abonelik().secenekler).toEqual({ includeMetadataChanges: true });
  });
});

describe('personelDinle: önbellekten gelen ilk görüntü', () => {
  it('önbellekten gelen (tek belgeli) görüntü iletilmez; sunucu verisi gelince iletilir', () => {
    const onData = vi.fn();
    personelDinle(null, onData, vi.fn());
    const { onNext } = abonelik();
    onNext(anlik([{ id: 'yonetici', veri: { adi: 'Yönetici' } }], true));
    expect(onData).not.toHaveBeenCalled();
    onNext(anlik([{ id: 'yonetici', veri: {} }, { id: 'k2', veri: {} }, { id: 'k3', veri: {} }], false));
    expect(onData).toHaveBeenCalledTimes(1);
    expect(onData.mock.calls[0][0]).toHaveLength(3);
  });

  it('sunucu yanıtı gelmezse süre dolunca onHata çağrılır; sonradan veri gelirse liste yine gösterilir', () => {
    const onData = vi.fn();
    const onHata = vi.fn();
    personelDinle(null, onData, onHata);
    const { onNext } = abonelik();
    onNext(anlik([], true));
    vi.advanceTimersByTime(SUNUCU_BEKLEME_MS - 1);
    expect(onHata).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onHata).toHaveBeenCalledTimes(1);
    onNext(anlik([{ id: 'k1', veri: { adi: 'A' } }], false));
    expect(onData).toHaveBeenCalledTimes(1);
  });

  it('sunucu verisi zamanında gelirse onHata hiç çağrılmaz', () => {
    const onHata = vi.fn();
    personelDinle(null, vi.fn(), onHata);
    abonelik().onNext(anlik([], false));
    vi.advanceTimersByTime(SUNUCU_BEKLEME_MS * 3);
    expect(onHata).not.toHaveBeenCalled();
  });
});

describe('personelDinle: hata', () => {
  it('hata olursa yalnızca onHata çağrılır ve ham hata iletilmez', () => {
    const onData = vi.fn();
    const onHata = vi.fn();
    personelDinle(null, onData, onHata);
    abonelik().onError(Object.assign(new Error(HAM_METIN), { code: 'permission-denied' }));
    expect(onHata).toHaveBeenCalledTimes(1);
    expect(onHata).toHaveBeenCalledWith();
    expect(onData).not.toHaveBeenCalled();
  });

  it('hata sonrası bekleme sayacı ikinci kez onHata çağırmaz', () => {
    const onHata = vi.fn();
    personelDinle(null, vi.fn(), onHata);
    abonelik().onError(new Error(HAM_METIN));
    vi.advanceTimersByTime(SUNUCU_BEKLEME_MS * 2);
    expect(onHata).toHaveBeenCalledTimes(1);
  });
});

describe('personelGuncelle', () => {
  it('users/{id} belgesine yalnızca verilen alanlarla updateDoc çağırır', async () => {
    m.updateDoc.mockResolvedValue(undefined);
    const alanlar = { adi: 'Yeni', sicil: 800123, 'bölge': 'EFLANİ' };
    await expect(personelGuncelle('k1', alanlar)).resolves.toBe(true);
    expect(m.updateDoc).toHaveBeenCalledTimes(1);
    expect(m.updateDoc).toHaveBeenCalledWith({ yol: 'users/k1' }, alanlar);
  });
  it('boş alan listesinde veya kimlik yokken hiçbir şey yazmaz', async () => {
    await expect(personelGuncelle('k1', {})).resolves.toBe(false);
    await expect(personelGuncelle('', { adi: 'x' })).resolves.toBe(false);
    expect(m.updateDoc).not.toHaveBeenCalled();
  });
  it('hatada ham hatayı atmaz/iletmez; yalnızca false döner', async () => {
    m.updateDoc.mockRejectedValue(new Error(HAM_METIN));
    await expect(personelGuncelle('k1', { adi: 'x' })).resolves.toBe(false);
  });
});

describe('personelEkle (hesapsız kişi)', () => {
  const belge = {
    adi: 'Yeni', soyadi: 'Kişi', sicil: 900001, phone: '', unvan: '', mp: 'MERKEZ', 'bölge': '', dom: '', om: 'KARABÜK OM',
    role: 'user' as const, yaka: 'MAVİ' as const,
  };
  it('users koleksiyonuna addDoc ile (otomatik kimlik) ekler ve createdAt sunucu zamanıdır', async () => {
    m.addDoc.mockResolvedValue({ id: 'otomatik-123' });
    await expect(personelEkle(belge)).resolves.toBe('otomatik-123');
    expect(m.addDoc).toHaveBeenCalledTimes(1);
    const [koleksiyon, yazilan] = m.addDoc.mock.calls[0];
    expect(koleksiyon).toEqual({ tur: 'koleksiyon', ad: 'users' });
    expect(Object.keys(yazilan).sort()).toEqual([...Object.keys(belge), 'createdAt'].sort());
    expect(yazilan.createdAt).toEqual({ __sunucuZamani: true });
    expect(yazilan).not.toHaveProperty('aktif');
  });
  it('hatada ham hata iletilmez; null döner', async () => {
    m.addDoc.mockRejectedValue(new Error(HAM_METIN));
    await expect(personelEkle(belge)).resolves.toBeNull();
  });
});

describe('personelAktifYaz (pasife al / etkinleştir)', () => {
  it('pasife alma yalnızca { aktif: false } yazar', async () => {
    m.updateDoc.mockResolvedValue(undefined);
    await expect(personelAktifYaz('k1', false)).resolves.toBe(true);
    expect(m.updateDoc).toHaveBeenCalledWith({ yol: 'users/k1' }, { aktif: false });
  });
  it('yeniden etkinleştirme yalnızca { aktif: true } yazar (alan silinmez)', async () => {
    m.updateDoc.mockResolvedValue(undefined);
    await personelAktifYaz('k1', true);
    expect(m.updateDoc).toHaveBeenCalledWith({ yol: 'users/k1' }, { aktif: true });
    expect(m.updateDoc.mock.calls[0][1]).toEqual({ aktif: true });
  });
  it('kimlik yoksa yazmaz; hatada false döner', async () => {
    await expect(personelAktifYaz('', true)).resolves.toBe(false);
    expect(m.updateDoc).not.toHaveBeenCalled();
    m.updateDoc.mockRejectedValue(new Error(HAM_METIN));
    await expect(personelAktifYaz('k1', false)).resolves.toBe(false);
  });
});
