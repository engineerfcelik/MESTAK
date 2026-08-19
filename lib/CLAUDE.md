# MESTAK (mesai_takip)

## Proje Nedir
Elektrik dağıtım/altyapı sektöründe saha ekipleri için mesai/iş takip uygulaması.
Flutter 3.8.1 (Android odaklı) + Firebase (Auth, Firestore, Remote Config).
Sürüm: 1.1.0+3. Tek geliştiricili proje.

## Mimari
- Katmansız: state management yok (Provider/Riverpod/Bloc yok). Her ekran
  StatefulWidget + setState + doğrudan Firestore çağrısı kullanıyor. Bu deseni
  açıkça istenmedikçe değiştirme.
- Ana sayfa dosyaları: lib/home_page.dart, mesai_saatlerim_page.dart,
  gunluk_plan_page.dart, direk_dikimi_page.dart, raporlar_page.dart
- services/, utils/, widgets/ klasörleri neredeyse boş — mantığın çoğu sayfa
  dosyalarının içinde.
- **En riskli dosya**: mesai_saatlerim_page.dart (~5000 satır) — takvim,
  Excel export/import, WhatsApp bildirim, admin CRUD hepsi burada. Bu dosyada
  çalışırken sadece ilgili bloğu düzenle, dosyanın tamamını yeniden okuma/yazma.

## Firebase
- Auth: kullanıcı adı + sabit domain (kullanici@mesaitakip.com), gerçek e-posta değil.
- Firestore koleksiyonları: users, mesailer, son_tarihler, gunluk_planlar,
  direkler, araclar — hepsi ham Map<String,dynamic>, model/DTO katmanı yok.

## Claude için kurallar
1. Küçük bir değişiklik istendiğinde (tek fonksiyon, tek widget) sadece ilgili
   dosyayı oku — proje genelini tarama.
2. mesai_saatlerim_page.dart gibi büyük dosyalarda değişiklik öncesi kısa bir
   plan sun, onay bekle.
3. Test dosyası yok (test/widget_test.dart kullanılmıyor) — otomatik test
   çalıştırmayı bekleme, ama değişiklik sonrası hangi akışların etkilenebileceğini
   yazılı olarak belirt.
4. Rol/yetki kontrolü (admin/user) şu an tamamen client-side, Firestore
   security rules ile doğrulanmamış — bunu "güvenli" varsayma.
5. Açıkça istenmedikçe: yeni bağımlılık ekleme, state management kütüphanesi
   getirme, security rules dosyasına dokunma.

## Bilinen kritik riskler (öncelik sırasıyla)
1. Release APK debug key ile imzalanıyor (android/app/build.gradle.kts)
2. applicationId hâlâ com.example.mesai_takip
3. Rol kontrolü client-side, Firestore security rules eksik
4. mesai_saatlerim_page.dart aşırı büyük, bölünmeli