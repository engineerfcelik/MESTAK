/**
 * Geçici bilgi kutusu bayrağı. Mobil uygulama neden listesini Firestore'dan okumaya başlayıp
 * güncelleme yayınlandığında bunu false yapın (kutu kalkar).
 */
export const MOBIL_FIRESTORE_OKUMUYOR = true;

/**
 * Geçici not bayrağı: mobil uygulama `aktif` alanını denetlemeye başlayıp güncelleme yayınlandığında
 * bunu false yapın (pasife alma onayındaki not kalkar).
 */
export const MOBIL_AKTIF_KONTROLU_YOK = true;
