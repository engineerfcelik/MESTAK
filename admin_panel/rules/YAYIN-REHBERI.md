# Firestore kuralları — yayın rehberi (YALNIZCA METİN)

> Bu dosya bir rehberdir. **Hiçbir komut çalıştırılmadı; canlı projeye dokunulmadı.**
> Taslak kurallar: `admin_panel/rules/firestore.rules.onerisi` (1. aşama).
> Kökteki `firestore.rules` (geçici `request.auth != null` kuralı) ve canlıdaki kurallar (`if true`) bu çalışmada değişmedi.

`<PROJE_ID>` yerine gerçek Firebase proje kimliğini siz yazın (depoda `.firebaserc` yok).

---

## 0. Yayından ÖNCE (salt okunur kontroller)

Kural, "yönetici"yi `users/{uid}` belgesindeki `role == 'admin'` (tam olarak, küçük harf) ile tanır.
Yayından sonra bu koşulu sağlamayan hesap yönetici işi yapamaz. Önce şunlara bakın (panelden veya konsoldan, **yazmadan**):

1. 18 Auth hesabının hepsinin `users` belgesi var mı ve **belge kimliği = Auth UID** mi? (Belgesi olmayan hesap yayından sonra hiçbir veriye erişemez; giriş ekranı "Kullanıcı bilgileri bulunamadı" der.)
2. Yöneticilerin `role` değeri tam `admin` mi? (`ADMİN`, `Admin` gibi yazımlar yönetici sayılmaz — ADMİN kaydını siz düzeltecektiniz.)
3. OFİS yöneticilerinin `mp` değeri tam `OFİS` mi (noktalı İ)? (`OFIS`, `ofis` OFİS sayılmaz; neden listesini yazamaz, rol değiştiremez.)
4. Diğer yöneticilerin `mp` değeri `EFLANİ MP`, `YENİCE MP`, `ESKİPAZAR MP`, `MERKEZ`, `BAKIM`, `OVACIK` (sonda " MP" olsa da olmasa da) yazımlarından biri mi?
5. Yayından sonra 3. bölümdeki listeyi uygulamak için telefonda bir yönetici ve bir normal kullanıcı hesabıyla giriş yapabildiğinizi önceden doğrulayın.

## 1. Mevcut canlı kuralları YEDEKLE

Firebase CLI mevcut canlı kuralları dosyaya indirmez; yedek konsoldan alınır:

1. Firebase Konsolu → Firestore Database → **Rules** (Kurallar) sekmesi.
2. Editördeki metnin tamamını kopyalayıp `admin_panel/rules/yedek-canli-kurallar-<TARIH>.txt` dosyasına yapıştırın (git'e eklemeyin ya da ekleyin; içinde gizli bilgi yoktur).
3. Konsolda sağ üstteki **Rules history / Geçmiş** bölümünün göründüğünü doğrulayın: yayından sonra önceki sürüme buradan dönülür.
4. Bu yedeğin ilk satırlarının `allow read, write: if true;` içerdiğini gözle doğrulayın.

## 2. Yayınlama komutu (siz onay verince)

Seçenek A — taslağı kök dosyaya taşıyıp (git'te iz kalır) yayınlamak:

```
copy admin_panel\rules\firestore.rules.onerisi firestore.rules
git add firestore.rules && git commit -m "Firestore kurallari: 1. asama"
firebase deploy --only firestore:rules --project <PROJE_ID>
```

Seçenek B — kök dosyaya dokunmadan doğrudan taslaktan:

```
firebase deploy --only firestore:rules --config admin_panel/rules/firebase.kural-testi.json --project <PROJE_ID>
```

(`firebase.kural-testi.json` yalnızca kural dosyasının yolunu ve emülatör ayarlarını içerir; yalnız `firestore:rules` hedeflenir, hosting/diğerleri yayınlanmaz.)

Yayın birkaç saniye–1 dakika içinde yayılır. Açık dinleyiciler (listeler) yeni kurala göre yeniden değerlendirilir.

> Yayından önce son kez: `npm run test:kurallar` (263 test) ve `npm run test:kurallar:mutasyon` tekrar çalıştırılmalı.

## 3. Yayından HEMEN sonra telefonda denenecek akışlar

Bir **normal kullanıcı** ve bir **yönetici** hesabıyla, mobil uygulamada:

| # | Akış | Beklenen |
|---|------|----------|
| 1 | Çıkış yap → giriş yap (kullanıcı adı + parola) | Giriş olur, ana sayfa açılır (kendi `users` belgesi okunuyor) |
| 2 | Auth'ta olup `users` belgesi olmayan bir hesap (varsa) | "Kullanıcı bilgileri bulunamadı" — beklenen davranış, çökme olmamalı |
| 3 | Mesai kaydı ekle / düzenle / sil | Çalışır |
| 4 | Mesai ekranında kişi listesi (mavi yaka, MP filtreli) | Liste dolar (OFİS: tümü; MERKEZ: MERKEZ+OVACIK; diğer: kendi MP'si) |
| 5 | Raporlar sayfası | Tüm kullanıcı/mesai verisi yüklenir (filtresiz okuma açık) |
| 6 | Onay / uyarı ekranı, "ONAYLANDI" yapma (yönetici) | Çalışır |
| 7 | Excel içe aktarma (yönetici, sicile göre kişi bulup mesai ekleme) | Çalışır |
| 8 | Son tarih ekleme / okuma | Çalışır |
| 9 | Günlük plan: listele, ekle, düzenle, sil; araç listesi; personel listesi (unvanlı) | Çalışır |
| 10 | Direk dikimi: kayıt ekle, tamamla (ilgili unvanla) | Çalışır |
| 11 | Yönetici "Kullanıcı ekle" — EFLANİ/YENİCE/MERKEZ/ESKİPAZAR MP | Çalışır |
| 12 | Yönetici "Kullanıcı ekle" — **OFİS** MP'si, OFİS olmayan yöneticiyle | **REDDEDİLİR** (bilinen, kasıtlı sapma); OFİS yöneticisiyle çalışır |
| 13 | Güncelleme kontrolü (Remote Config) | Etkilenmez |
| 14 | Admin paneli (web, emülatörde değil canlıda — ayrı onayla): liste, kişi düzenle, kişi ekle, pasife al, neden listesi | Çalışır; OFİS dışı yönetici neden listesini yazamaz |

Hata belirtisi: ekranda boş liste, "izin reddedildi / permission-denied", sonsuz yükleme.

## 4. Geri alma (rollback)

Herhangi bir akış bozulursa **önce geri al, sonra incele**:

1. **En hızlı:** Konsol → Firestore → Rules → **Rules history** → yayından önceki sürümü seçip yeniden yayınlayın.
2. Veya 1. bölümde kaydettiğiniz yedek metni Rules editörüne yapıştırıp **Publish**.
3. Veya (Seçenek A kullandıysanız) `git revert <commit>` ardından `firebase deploy --only firestore:rules --project <PROJE_ID>`.

Geri alınca kurallar yine `if true`'ya döner (açık durum); bu yüzden asıl sorunu bulunca tekrar yayınlayın.

## 5. Bilinen sınırlar (kabul edilen)

- Neden listesi **madde içi yapı** (id/metin/aktif/sira) kurallarda doğrulanmaz: Firestore kuralları 1000 ifade sınırına sahip ve döngü yok (ölçüldü: yalnız ~8–10 maddeye yeter). Yapıyı panel doğrular; yazma yalnız OFİS yöneticisinde. Mobil okuyucu savunmalı olmalı (10. adım). Üst sınır 60 madde (panel aynı sınırı uygular).
- `users` okuması MP'ye bağlanmadı (2. aşama; mobil sorgular bozulur). Yani oturum açmış her geçerli hesap tüm kullanıcı kayıtlarını okuyabilir — bugünkü mobil davranış.
- `users` oluşturmada MP kapsamı zorlanmaz (mobil uyumluluk); yalnız OFİS MP'sine/admin rolüyle ekleme OFİS yöneticisine bağlı.
- `aktif:false` hesapların veri erişimi KAPATILMADI (davranış değişikliği; karar sizin). Açmak için kuralda `hesapVar()` içine `&& ben().get('aktif', true) != false` eklenir.
- Bu kurallar istemci hilesine karşı korur ama App Check yoktur; API anahtarı olan biri yine de geçerli bir hesapla giriş yapmak zorundadır.

## 6. Canlı veri ön kontrolü (salt okuma, 2026-12-15) ve eski sürümler

Auth dışa aktarımı + `users` okuması yapıldı (yazma/silme yok; geçici dosya silindi; kişisel veri kaydedilmedi). Sayılar:

- Auth hesabı 18; **18'inin de** `users/{uid}` belgesi var.
- `users` 88 belge: role `user` 72, `admin` 16. Auth hesaplarının role'ü: `admin` 16, `user` 2. Bozuk yazım (`ADMİN`/`ADMIN`/`Admin`/boşluklu) **0**.
- Auth + `admin` 16: mp `OFİS` 6, `MERKEZ` 5, `BAKIM` 2, `EFLANİ MP` 1, `ESKİPAZAR MP` 1, `YENİCE MP` 1. Tam eşleşmeyen (boşluk, I/İ, satır sonu) yok; hepsi kuraldaki MP listesiyle eşleşiyor.
- Yayından sonra yönetici işlemi yapamayacak hesap: **0**; veriye hiç erişemeyecek (belgesiz) hesap: **0**.

Eski uygulama sürümleri (git geçmişi): 1.1.1 ve 1.2.0'ın Firestore erişimi güncel kodla aynı. 1.1.0 yalnızca kişi bilgisini `users.doc(userId).get()` ile tek tek okuyordu; kurallar buna izin verir (testte). Eski sürümlerde ek bir yazma deseni yok.
