import 'dart:io';
import 'package:excel/excel.dart' as ex;
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter_calendar_carousel/flutter_calendar_carousel.dart';
import 'package:flutter_calendar_carousel/classes/event.dart';
import 'package:dropdown_search/dropdown_search.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:mesai_takip/theme/colors.dart';
import 'package:mesai_takip/utils/sure_parser.dart';
import 'package:path_provider/path_provider.dart';
import 'dart:convert';
import 'package:url_launcher/url_launcher.dart';
import 'package:share_plus/share_plus.dart';

const List<String> mesaiNedenleri = [
  'Afet (Afet koduna geçildiğinde seçilmeli)',
  'Hava Muhalefeti',
  'Arıza Harici İş Yoğunluğu (AO personelinin kendi süreci dışında yaptığı işler-MTH İşleri-Bağlantısallık, S1S2, Ölçüm, Puant, Orman iş listesi vb)',
  'Arıza Yoğunluğu (Arıza sayısının fazla olması kaynaklı işe yetişilememesi)',
  'Arızanın Devam Etmesi (Uzak lokasyondan ekibi çekemeyip yeni vardiyaya devam durumu)',
  'Gece Gelen Arıza (Ekip yok)',
  'Bakım İş Yoğunluğu',
  'Denetim Hazırlık/Refakat',
  'Kaçak Tarama (Gece/hafta sonu kaçak tarama faaliyetleri dahil)',
  'Endeks Okuma',
  'Eğitim',
  'Hastalık/Sağlık Raporu Yoğunluğu Nedeniyle Personel Eksikliği',
  'İzinli Personel Nedeniyle Personel Eksikliği',
  'Lojistik Hizmetleri (Araç alma, malzeme alma, araç servis, araç yıkama, malzeme götürme vb.)',
  'Randevulu Çalışmalar (Müşteri, Resmi Kurum vb)',
  'Mth İş Yoğunluğu (Yasal Süreli İşler Hariç)',
  'MTH Yasal Süreli İş Yoğunluğu (Kesme Açma Nöbetçisi gibi)',
  'Planlı Kesinti Süresinde İşin Tamamlanamaması (Operasyon)',
  'Planlı Kesinti Süresinde İşin Tamamlanamaması (Yüklenici)',
  'Planlı Kesinti Yoğunluğu (Fazlalığı)',
  'Yüklenici Refakat',
  'Resmi Tatil Nöbetçi Ekip (Seçim-Yılbaşı-Resmi Tatil vb.)',
  'Arıza Onarım Birimine destek (AO dışındaki süreç çalışanları yazar)',
  'Bakım Birimine destek (Bakım dışındaki süreç çalışanları yazar)',
  'MTH birimine destek (MTH dışındaki süreç çalışanları yazar)',
  'Trafik Yoğunluğu',
  'Kısa Dönüş',
  'Hafta Tatili Uzaması Mesaisi',
];

class MesaiSaatlerimPage extends StatefulWidget {
  final String? userRole; // HomePage'den gelen role

  const MesaiSaatlerimPage({super.key, this.userRole});

  @override
  State<MesaiSaatlerimPage> createState() => _MesaiSaatlerimPageState();
}

class _MesaiSaatlerimPageState extends State<MesaiSaatlerimPage> {
  String? selectedUser;
  String? currentUserRole;
  String? currentUserName;
  String? currentUserUid;
  String? currentUserMp;

  List<String> maviYakaUsers = [];
  EventList<Event> _markedDateMap = EventList<Event>(events: {});
  DateTime _currentDate = DateTime.now();

  bool isLoadingMaviYaka = false;

  bool get _isAdmin => (currentUserRole ?? '').toLowerCase() == 'admin';

  @override
  void initState() {
    super.initState();
    initializeDateFormatting('tr_TR', null).then((_) async {
      await loadSonTarihler(); // önce ortak son tarihleri yükle
      await _initData(); // sonra kullanıcı mesailerini ekle
    });
  }

  Future<void> raporOlustur({
    required DateTime baslangic,
    required DateTime bitis,
  }) async {
    print("raporOlustur çağrıldı");

    if (!mounted) return;
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => Center(
        child: Container(
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            color: AppColors.dialogBackground,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircularProgressIndicator(
                valueColor: AlwaysStoppedAnimation<Color>(AppColors.primary),
              ),
              const SizedBox(height: 16),
              Text(
                "Rapor hazırlanıyor...",
                style: TextStyle(color: AppColors.textPrimary, fontSize: 16),
              ),
            ],
          ),
        ),
      ),
    );

    try {
      // ✅ Firestore'dan mesaileri çek
      QuerySnapshot snapshot = await FirebaseFirestore.instance
          .collection("mesailer")
          .where("tarih", isGreaterThanOrEqualTo: baslangic)
          .where("tarih", isLessThanOrEqualTo: bitis)
          .orderBy("tarih")
          .get();

      // ✅ N+1 önleme: mesailerdeki tüm benzersiz userId'ler için
      // 'users' koleksiyonunu 30'luk gruplar halinde tek seferde çek
      // (Firestore whereIn sınırı 30).
      final Set<String> uniqueUserIds = {};
      for (var doc in snapshot.docs) {
        final data = doc.data() as Map<String, dynamic>;
        String userId = data["userId"]?.toString() ?? "";
        if (userId.isNotEmpty) uniqueUserIds.add(userId);
      }

      final Map<String, Map<String, dynamic>> userCache = {};
      final List<String> userIdList = uniqueUserIds.toList();
      for (int i = 0; i < userIdList.length; i += 30) {
        final batch = userIdList.sublist(
          i,
          i + 30 > userIdList.length ? userIdList.length : i + 30,
        );
        QuerySnapshot userBatchSnapshot = await FirebaseFirestore.instance
            .collection('users')
            .where(FieldPath.documentId, whereIn: batch)
            .get();
        for (var userDoc in userBatchSnapshot.docs) {
          userCache[userDoc.id] = userDoc.data() as Map<String, dynamic>;
        }
      }

      // ✅ MP bazlı filtreleme + ONAYLANDI filtresi
      List<QueryDocumentSnapshot> filtrelenmisMesailer = [];

      for (var doc in snapshot.docs) {
        final data = doc.data() as Map<String, dynamic>;

        String onayDurumu = data["onayDurumu"]?.toString() ?? "";
        if (onayDurumu != "ONAYLANDI") continue;

        String userId = data["userId"]?.toString() ?? "";
        if (userId.isNotEmpty) {
          final userData = userCache[userId];

          if (userData != null) {
            String userMp = (userData['mp'] ?? '').toString();

            if (_mpGorlebilir(userMp)) {
              filtrelenmisMesailer.add(doc);
            }
          }
        }
      }

      // ✅ Excel Oluştur
      ex.Excel excel = ex.Excel.createExcel();
      String defaultSheet = excel.getDefaultSheet() ?? 'Sheet1';
      excel.rename(defaultSheet, "Mesai Raporu");

      // ============================================================
      // SHEET 1: ESKİ FORMAT - "Mesai Raporu"
      // ============================================================
      ex.Sheet sheet1 = excel["Mesai Raporu"];

      ex.CellStyle headerStyle = ex.CellStyle(
        bold: true,
        fontSize: 11,
        horizontalAlign: ex.HorizontalAlign.Center,
        verticalAlign: ex.VerticalAlign.Center,
        backgroundColorHex: ex.ExcelColor.fromHexString('#9B9897'),
        fontColorHex: ex.ExcelColor.white,
      );

      ex.CellStyle dataStyle = ex.CellStyle(
        fontSize: 10,
        horizontalAlign: ex.HorizontalAlign.Center,
        verticalAlign: ex.VerticalAlign.Center,
      );

      // Sütun genişlikleri - Sheet1
      sheet1.setColumnWidth(0, 12);
      sheet1.setColumnWidth(1, 12);
      sheet1.setColumnWidth(2, 15);
      sheet1.setColumnWidth(3, 15);
      sheet1.setColumnWidth(4, 15);
      sheet1.setColumnWidth(5, 15);
      sheet1.setColumnWidth(6, 15);
      sheet1.setColumnWidth(7, 15);
      sheet1.setColumnWidth(8, 15);
      sheet1.setColumnWidth(9, 15);
      sheet1.setColumnWidth(10, 18);
      sheet1.setColumnWidth(11, 35);

      // Başlıklar - Sheet1
      sheet1.merge(
        ex.CellIndex.indexByString("A1"),
        ex.CellIndex.indexByString("A2"),
      );
      sheet1.cell(ex.CellIndex.indexByString("A1")).value = ex.TextCellValue(
        "TARİH",
      );
      sheet1.cell(ex.CellIndex.indexByString("A1")).cellStyle = headerStyle;

      sheet1.merge(
        ex.CellIndex.indexByString("B1"),
        ex.CellIndex.indexByString("B2"),
      );
      sheet1.cell(ex.CellIndex.indexByString("B1")).value = ex.TextCellValue(
        "SİCİL NO",
      );
      sheet1.cell(ex.CellIndex.indexByString("B1")).cellStyle = headerStyle;

      sheet1.merge(
        ex.CellIndex.indexByString("C1"),
        ex.CellIndex.indexByString("E2"),
      );
      sheet1.cell(ex.CellIndex.indexByString("C1")).value = ex.TextCellValue(
        "ADI SOYADI",
      );
      sheet1.cell(ex.CellIndex.indexByString("C1")).cellStyle = headerStyle;

      sheet1.merge(
        ex.CellIndex.indexByString("F1"),
        ex.CellIndex.indexByString("F2"),
      );
      sheet1.cell(ex.CellIndex.indexByString("F1")).value = ex.TextCellValue(
        "UNVAN",
      );
      sheet1.cell(ex.CellIndex.indexByString("F1")).cellStyle = headerStyle;

      sheet1.merge(
        ex.CellIndex.indexByString("G1"),
        ex.CellIndex.indexByString("H1"),
      );
      sheet1.cell(ex.CellIndex.indexByString("G1")).value = ex.TextCellValue(
        "VARDİYANIN",
      );
      sheet1.cell(ex.CellIndex.indexByString("G1")).cellStyle = headerStyle;
      sheet1.cell(ex.CellIndex.indexByString("G2")).value = ex.TextCellValue(
        "BAŞLAMA",
      );
      sheet1.cell(ex.CellIndex.indexByString("G2")).cellStyle = headerStyle;
      sheet1.cell(ex.CellIndex.indexByString("H2")).value = ex.TextCellValue(
        "BİTİŞ",
      );
      sheet1.cell(ex.CellIndex.indexByString("H2")).cellStyle = headerStyle;

      sheet1.merge(
        ex.CellIndex.indexByString("I1"),
        ex.CellIndex.indexByString("J1"),
      );
      sheet1.cell(ex.CellIndex.indexByString("I1")).value = ex.TextCellValue(
        "FAZLA ÇALIŞMANIN",
      );
      sheet1.cell(ex.CellIndex.indexByString("I1")).cellStyle = headerStyle;
      sheet1.cell(ex.CellIndex.indexByString("I2")).value = ex.TextCellValue(
        "BAŞLAMA",
      );
      sheet1.cell(ex.CellIndex.indexByString("I2")).cellStyle = headerStyle;
      sheet1.cell(ex.CellIndex.indexByString("J2")).value = ex.TextCellValue(
        "BİTİŞ",
      );
      sheet1.cell(ex.CellIndex.indexByString("J2")).cellStyle = headerStyle;

      sheet1.merge(
        ex.CellIndex.indexByString("K1"),
        ex.CellIndex.indexByString("K2"),
      );
      sheet1.cell(ex.CellIndex.indexByString("K1")).value = ex.TextCellValue(
        "SÜRE (SAAT)",
      );
      sheet1.cell(ex.CellIndex.indexByString("K1")).cellStyle = headerStyle;

      sheet1.merge(
        ex.CellIndex.indexByString("L1"),
        ex.CellIndex.indexByString("O2"),
      );
      sheet1.cell(ex.CellIndex.indexByString("L1")).value = ex.TextCellValue(
        "Neden",
      );
      sheet1.cell(ex.CellIndex.indexByString("L1")).cellStyle = headerStyle;

      // Veriler - Sheet1
      int currentRow1 = 2;

      for (var doc in filtrelenmisMesailer) {
        final data = doc.data() as Map<String, dynamic>;

        String userId = data["userId"]?.toString() ?? "";
        String adiSoyadi = "";
        String sicilNo = "";
        String unvan = "";

        if (userId.isNotEmpty) {
          final userData = userCache[userId];
          if (userData != null) {
            adiSoyadi = "${userData['adi'] ?? ''} ${userData['soyadi'] ?? ''}"
                .trim();
            sicilNo = (userData['sicil']?.toString() ?? '');
            unvan = (userData['unvan'] ?? '').toString();
          }
        }

        DateTime tarih = (data["tarih"] as Timestamp).toDate();
        String tarihStr =
            "${tarih.day.toString().padLeft(2, '0')}.${tarih.month.toString().padLeft(2, '0')}.${tarih.year}";

        String vardiya = data["vardiya"]?.toString() ?? "";
        String vardiyaBaslangic = "";
        String vardiyaBitis = "";

        if (vardiya.isNotEmpty) {
          if (vardiya.trim().toUpperCase() == "HAFTA TATİLİ UZAMASI") {
            vardiyaBaslangic = "HAFTA TATİLİ";
            vardiyaBitis = "UZAMASI";
          } else if (vardiya.contains("-")) {
            List<String> parts = vardiya.split("-");
            if (parts.length == 2) {
              vardiyaBaslangic = parts[0].trim();
              vardiyaBitis = parts[1].trim();
            }
          } else if (vardiya.contains(" ")) {
            List<String> parts = vardiya.split(" ");
            List<String> filteredParts = parts
                .where((p) => p.trim().isNotEmpty)
                .toList();
            if (filteredParts.length >= 2) {
              vardiyaBaslangic = filteredParts[0].trim();
              vardiyaBitis = filteredParts[1].trim();
            } else if (filteredParts.length == 1) {
              vardiyaBaslangic = filteredParts[0].trim();
              vardiyaBitis = "";
            }
          } else {
            vardiyaBaslangic = vardiya;
            vardiyaBitis = "";
          }
        }

        void setCell1(int col, dynamic val) {
          var cell = sheet1.cell(
            ex.CellIndex.indexByColumnRow(
              columnIndex: col,
              rowIndex: currentRow1,
            ),
          );
          cell.value = ex.TextCellValue(val.toString());
          cell.cellStyle = dataStyle;
        }

        setCell1(0, tarihStr);
        setCell1(1, sicilNo);

        sheet1.merge(
          ex.CellIndex.indexByColumnRow(columnIndex: 2, rowIndex: currentRow1),
          ex.CellIndex.indexByColumnRow(columnIndex: 4, rowIndex: currentRow1),
        );
        var cellAdiSoyadi = sheet1.cell(
          ex.CellIndex.indexByColumnRow(columnIndex: 2, rowIndex: currentRow1),
        );
        cellAdiSoyadi.value = ex.TextCellValue(adiSoyadi);
        cellAdiSoyadi.cellStyle = dataStyle;

        setCell1(5, unvan);
        setCell1(6, vardiyaBaslangic);
        setCell1(7, vardiyaBitis);
        setCell1(8, data["mesaiBaslangic"] ?? "");
        setCell1(9, data["mesaiBitis"] ?? "");
        setCell1(10, data["calismaSuresi"] ?? "");

        sheet1.merge(
          ex.CellIndex.indexByColumnRow(columnIndex: 11, rowIndex: currentRow1),
          ex.CellIndex.indexByColumnRow(columnIndex: 14, rowIndex: currentRow1),
        );
        String aciklama1 = data["aciklama"]?.toString() ?? "";
        var cellNeden = sheet1.cell(
          ex.CellIndex.indexByColumnRow(columnIndex: 11, rowIndex: currentRow1),
        );
        cellNeden.value = ex.TextCellValue(aciklama1);
        cellNeden.cellStyle = dataStyle;

        currentRow1++;
      }

      // ============================================================
      // SHEET 2: YENİ FORMAT - "HR Raporu"
      // ============================================================
      excel["HR Raporu"]; // sheet'i oluştur
      ex.Sheet sheet2 = excel["HR Raporu"];

      List<String> hrBasliklar = [
        "Sicil", // A - 0
        "Ad_Soyad", // B - 1
        "Telefon", // C - 2  (boş)
        "1.Yonetici", // D - 3  (boş)
        "2.Yonetici", // E - 4  (boş)
        "Bolge_Il", // F - 5  (boş)
        "Isletme", // G - 6  (boş)
        "Pozisyon", // H - 7  (boş)
        "Mudurluk", // I - 8  (boş)
        "Ise_Baslama_Tarihi", // J - 9  (boş)
        "Genel_Surec", // K - 10 (boş)
        "Ana_Surec", // L - 11 (boş)
        "Fazla_Calisma_Baslangic_Tarihi", // M - 12
        "Fazla_Calisma_Baslangic_Saati", // N - 13
        "Fazla_Calisma_Bitis_Tarihi", // O - 14
        "Fazla_Calisma_Bitis_Saati", // P - 15
        "Neden", // Q - 16
      ];

      // Sütun genişlikleri - Sheet2
      sheet2.setColumnWidth(0, 12);
      sheet2.setColumnWidth(1, 20);
      sheet2.setColumnWidth(2, 15);
      sheet2.setColumnWidth(3, 15);
      sheet2.setColumnWidth(4, 15);
      sheet2.setColumnWidth(5, 15);
      sheet2.setColumnWidth(6, 15);
      sheet2.setColumnWidth(7, 15);
      sheet2.setColumnWidth(8, 15);
      sheet2.setColumnWidth(9, 20);
      sheet2.setColumnWidth(10, 15);
      sheet2.setColumnWidth(11, 15);
      sheet2.setColumnWidth(12, 28);
      sheet2.setColumnWidth(13, 28);
      sheet2.setColumnWidth(14, 28);
      sheet2.setColumnWidth(15, 28);
      sheet2.setColumnWidth(16, 35);

      // Başlıkları yaz - Sheet2 (rowIndex: 0)
      for (int i = 0; i < hrBasliklar.length; i++) {
        var cell = sheet2.cell(
          ex.CellIndex.indexByColumnRow(columnIndex: i, rowIndex: 0),
        );
        cell.value = ex.TextCellValue(hrBasliklar[i]);
        cell.cellStyle = headerStyle;
      }

      // Veriler - Sheet2 (rowIndex: 1'den başlar)
      int currentRow2 = 1;

      // ✅ Tatil türleri - döngü dışında tanımlandı (performans)
      final List<String> tatilTurleri = [
        'HAFTA TATİLİ',
        'RESMİ TATİL',
        'CUMARTESİ TATİLİ',
        'HAFTA TATİLİ UZAMASI',
        'KISA DÖNÜŞ',
      ];

      for (var doc in filtrelenmisMesailer) {
        final data = doc.data() as Map<String, dynamic>;

        String userId = data["userId"]?.toString() ?? "";
        String adiSoyadi2 = "";
        String sicilNo2 = "";

        if (userId.isNotEmpty) {
          final userData = userCache[userId];
          if (userData != null) {
            adiSoyadi2 = "${userData['adi'] ?? ''} ${userData['soyadi'] ?? ''}"
                .trim();
            sicilNo2 = (userData['sicil']?.toString() ?? '');
          }
        }

        DateTime tarih2 = (data["tarih"] as Timestamp).toDate();
        String tarihStr2 =
            "${tarih2.day.toString().padLeft(2, '0')}.${tarih2.month.toString().padLeft(2, '0')}.${tarih2.year}";

        String aciklama2 = data["aciklama"]?.toString() ?? "";

        // ✅ Vardiya alanından tatil kontrolü
        final String vardiya =
            data["vardiya"]?.toString().toUpperCase().trim() ?? "";
        final bool isTatil = tatilTurleri.contains(vardiya);

        void setCell2(int col, String val) {
          var cell = sheet2.cell(
            ex.CellIndex.indexByColumnRow(
              columnIndex: col,
              rowIndex: currentRow2,
            ),
          );
          cell.value = ex.TextCellValue(val);
          cell.cellStyle = dataStyle;
        }

        // Başlangıç saati
        String mesaiBas = data["mesaiBaslangic"]?.toString() ?? "";
        if (!isTatil) {
          if (mesaiBas.isNotEmpty && !mesaiBas.contains(":")) {
            mesaiBas = "$mesaiBas:00";
          }
          if (mesaiBas.length == 5) mesaiBas = "$mesaiBas:00";
        }

        // Bitiş saati
        String mesaiBit = data["mesaiBitis"]?.toString() ?? "";
        if (!isTatil) {
          if (mesaiBit.isNotEmpty && !mesaiBit.contains(":")) {
            mesaiBit = "$mesaiBit:00";
          }
          if (mesaiBit.length == 5) mesaiBit = "$mesaiBit:00";
        }

        setCell2(0, sicilNo2); // A: Sicil
        setCell2(1, adiSoyadi2); // B: Ad_Soyad
        // C-L (2-11): boş bırakılıyor
        setCell2(12, tarihStr2); // M: Fazla_Calisma_Baslangic_Tarihi
        setCell2(13, mesaiBas); // N: Baslangic_Saati
        setCell2(14, tarihStr2); // O: Fazla_Calisma_Bitis_Tarihi
        setCell2(15, mesaiBit); // P: Bitis_Saati
        setCell2(16, aciklama2); // Q: Neden

        currentRow2++;
      }

      // ✅ Dosyayı Kaydet ve Paylaş
      final directory = await getApplicationDocumentsDirectory();
      final filePath =
          "${directory.path}/MesaiRapor_${DateTime.now().millisecondsSinceEpoch}.xlsx";
      final fileBytes = excel.encode();

      if (fileBytes != null) {
        await File(filePath).writeAsBytes(fileBytes, flush: true);

        if (mounted) Navigator.pop(context);

        await Share.shareXFiles(
          [XFile(filePath)],
          text: "Mesai raporu oluşturuldu.",
          subject: "Mesai Raporu",
        );

        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Rapor başarıyla oluşturuldu!'),
              backgroundColor: AppColors.success,
            ),
          );
        }
      }
    } catch (e) {
      if (mounted) Navigator.pop(context);

      print("❌ Rapor oluşturma hatası: $e");

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Row(
              children: [
                const Icon(Icons.error_outline, color: Colors.white),
                const SizedBox(width: 12),
                Expanded(child: Text('Rapor oluşturulamadı: $e')),
              ],
            ),
            backgroundColor: AppColors.error,
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
          ),
        );
      }
    }
  }

  // ========================================
  // SON TARİHLER YÜKLEME (Değişmedi)
  // ========================================
  Future<void> loadSonTarihler() async {
    QuerySnapshot snapshot = await FirebaseFirestore.instance
        .collection("son_tarihler")
        .get();

    _markedDateMap.clear();

    for (var doc in snapshot.docs) {
      DateTime bitis = (doc['bitis'] as Timestamp).toDate();

      _markedDateMap.add(
        bitis,
        Event(
          date: bitis,
          title: "MESAİ SON TARİHİ",
          icon: Container(
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: AppColors.primary,
            ),
            child: const Center(
              child: Icon(Icons.star, color: Colors.white, size: 12),
            ),
          ),
        ),
      );
    }

    setState(() {});
  }

  // ========================================
  // BAŞLANGIÇ VERİLERİ YÜKLEME (Değişmedi)
  // ========================================
  Future<void> _initData() async {
    await _loadUserInfo();

    // Admin olmayan kullanıcı için takvimi yükle
    if (!_isAdmin && currentUserUid != null) {
      await _loadUserMesailer(currentUserUid!);
    }
  }

  // MERKEZ kullanıcısı OVACIK'ı da görür
  bool _mpGorlebilir(String userMp) {
    if (currentUserMp == "OFİS") return true;
    if (currentUserMp == "MERKEZ" && userMp == "OVACIK") return true;
    return currentUserMp == userMp;
  }

  List<String> _gorulecekMpler() {
    if (currentUserMp == null || currentUserMp == "OFİS") return [];
    if (currentUserMp == "MERKEZ") return ['MERKEZ', 'OVACIK'];
    return [currentUserMp!];
  }

  // ========================================
  // KULLANICI BİLGİLERİNİ YÜKLEME - SADELEŞTİRİLDİ + MP EKLENDİ
  // ========================================
  Future<void> _loadUserInfo() async {
    User? user = FirebaseAuth.instance.currentUser;
    if (user == null) return;

    currentUserUid = user.uid;

    DocumentSnapshot userDoc = await FirebaseFirestore.instance
        .collection('users')
        .doc(currentUserUid)
        .get();

    if (userDoc.exists) {
      final data = userDoc.data() as Map<String, dynamic>;
      String role = (data['role'] ?? '').toString();
      String adi = (data['adi'] ?? '').toString();
      String soyadi = (data['soyadi'] ?? '').toString();
      String mp = (data['mp'] ?? '').toString(); // ✅ MP BİLGİSİNİ ÇEK

      setState(() {
        currentUserRole = role.toLowerCase();
        currentUserName = "$adi $soyadi".replaceAll('\n', ' ').trim();
        currentUserMp = mp; // ✅ MP BİLGİSİNİ KAYDET
        selectedUser = null; // ✅ Başlangıçta seçili user yok
      });

      if (_isAdmin) {
        await _loadMaviYakaUsers();
      }

      if (selectedUser != null) {
        await _loadUserMesailer(selectedUser!);
      } else if (currentUserUid != null) {
        await _loadUserMesailer(currentUserUid!);
      }
    }
  }

  // ========================================
  // MAVİ YAKA KULLANICILARI YÜKLEME - MP FİLTRELİ
  // ========================================
  Future<void> _loadMaviYakaUsers() async {
    setState(() => isLoadingMaviYaka = true);

    // ✅ MP bazlı query oluştur
    Query query = FirebaseFirestore.instance
        .collection('users')
        .where('yaka', isEqualTo: 'MAVİ');

    if (currentUserMp != null && currentUserMp != "OFİS") {
      final mpler = _gorulecekMpler();
      if (mpler.length == 1) {
        query = query.where('mp', isEqualTo: mpler[0]);
      } else {
        query = query.where('mp', whereIn: mpler);
      }
    }

    QuerySnapshot snapshot = await query.get();

    List<String> users = snapshot.docs
        .map((doc) {
          final data = doc.data() as Map<String, dynamic>;
          final adi = (data['adi'] ?? '').toString();
          final soyadi = (data['soyadi'] ?? '').toString();
          return "$adi $soyadi".replaceAll('\n', ' ').trim();
        })
        .where((name) => name.isNotEmpty)
        .toList();

    setState(() {
      maviYakaUsers = users;
      selectedUser = users.isNotEmpty ? users[0] : null;
      isLoadingMaviYaka = false;
    });

    if (selectedUser != null) {
      await _loadUserMesailer(selectedUser!);
    }
  }

  // ========================================
  // KULLANICI MESAİLERİNİ YÜKLEME (Değişmedi)
  // ========================================
  Future<void> _loadUserMesailer(String userNameOrUid) async {
    String uid;
    if (_isAdmin) {
      uid = await _getUidFromName(userNameOrUid);
    } else {
      uid = userNameOrUid;
    }

    QuerySnapshot query = await FirebaseFirestore.instance
        .collection('mesailer')
        .where('userId', isEqualTo: uid)
        .get();

    // Yalnızca kullanıcının mesailerini ekle, ortak son tarihları sakla
    EventList<Event> tempMarked = EventList<Event>(events: {});

    // Ortak son tarihları ekle
    _markedDateMap.events.forEach((key, value) {
      for (var event in value) {
        if (event.title == "MESAİ SON TARİHİ") {
          tempMarked.add(key, event);
        }
      }
    });

    for (var doc in query.docs) {
      final data = doc.data() as Map<String, dynamic>;
      DateTime? date = (data['tarih'] as Timestamp?)?.toDate().toLocal();
      final dateOnly = date != null
          ? DateTime(date.year, date.month, date.day)
          : null;
      if (dateOnly != null) {
        String onayDurumu = data['onayDurumu'] ?? 'KAYIT';
        Color iconColor;

        switch (onayDurumu) {
          case 'ONAYLANDI':
            iconColor = AppColors.onaylandi;
            break;
          case 'REDDEDİLDİ':
            iconColor = AppColors.reddedildi;
            break;
          default:
            iconColor = AppColors.kayit;
        }

        tempMarked.add(
          dateOnly,
          Event(
            date: dateOnly,
            title: onayDurumu,
            icon: Container(
              decoration: BoxDecoration(
                color: iconColor,
                borderRadius: BorderRadius.circular(100),
              ),
              child: const Center(
                child: Icon(Icons.check, color: Colors.white, size: 12),
              ),
            ),
            description: jsonEncode({
              "id": doc.id,
              "userId": data['userId'],
              "vardiya": data['vardiya'],
              "baslangic": data['mesaiBaslangic'],
              "bitis": data['mesaiBitis'],
              "sure": data['calismaSuresi'],
              "aciklama": data['aciklama'],
              "onayDurumu": onayDurumu,
            }),
          ),
        );
      }
    }

    setState(() {
      _markedDateMap = tempMarked;
    });
  }

  /// Verilen tarih aralığında onaysız (KAYIT) mesai kayıtlarını döner.
  /// Her kayıt: {'userId': ..., 'tarih': Timestamp, 'adSoyad': ...}
  Future<List<Map<String, dynamic>>> _onaysizMesaileriGetir({
    required DateTime baslangic,
    required DateTime bitis,
  }) async {
    try {
      final bitisGunu = DateTime(
        bitis.year,
        bitis.month,
        bitis.day,
        23,
        59,
        59,
      );

      // ✅ Sadece tarih filtresi, onayDurumu Dart tarafında kontrol
      final snapshot = await FirebaseFirestore.instance
          .collection('mesailer')
          .where('tarih', isGreaterThanOrEqualTo: Timestamp.fromDate(baslangic))
          .where('tarih', isLessThanOrEqualTo: Timestamp.fromDate(bitisGunu))
          .get();

      final List<Map<String, dynamic>> onaysizKayitlar = [];

      for (var doc in snapshot.docs) {
        final data = doc.data() as Map<String, dynamic>;
        String onayDurumu = data["onayDurumu"]?.toString() ?? "";

        if (onayDurumu == "KAYIT") {
          String userId = data["userId"]?.toString() ?? "";
          onaysizKayitlar.add({'userId': userId, 'tarih': data['tarih']});
        }
      }

      // ✅ N+1 önleme: benzersiz userId'leri 30'luk gruplar halinde
      // tek seferde çek (Firestore whereIn sınırı 30).
      final Set<String> uniqueUserIds = onaysizKayitlar
          .map((k) => k['userId']?.toString() ?? '')
          .where((id) => id.isNotEmpty)
          .toSet();

      final Map<String, Map<String, dynamic>> userCache = {};
      final List<String> userIdList = uniqueUserIds.toList();
      for (int i = 0; i < userIdList.length; i += 30) {
        final batch = userIdList.sublist(
          i,
          i + 30 > userIdList.length ? userIdList.length : i + 30,
        );
        QuerySnapshot userBatchSnapshot = await FirebaseFirestore.instance
            .collection('users')
            .where(FieldPath.documentId, whereIn: batch)
            .get();
        for (var userDoc in userBatchSnapshot.docs) {
          userCache[userDoc.id] = userDoc.data() as Map<String, dynamic>;
        }
      }

      // ✅ MP filtresi + adSoyad eşleme
      final Map<String, String> isimHaritasi = {};
      for (final entry in userCache.entries) {
        final adi = entry.value['adi']?.toString() ?? '';
        final soyadi = entry.value['soyadi']?.toString() ?? '';
        isimHaritasi[entry.key] = "$adi $soyadi".trim();
      }

      final List<Map<String, dynamic>> sonucKayitlar = [];
      for (final kayit in onaysizKayitlar) {
        final userId = kayit['userId']?.toString() ?? '';

        if (currentUserMp != "OFİS") {
          final userData = userCache[userId];
          if (userData == null) continue;
          if (!_mpGorlebilir(userData['mp']?.toString() ?? '')) continue;
        }

        sonucKayitlar.add({
          'userId': userId,
          'tarih': kayit['tarih'],
          'adSoyad': isimHaritasi[userId] ?? 'Bilinmeyen Kullanıcı',
        });
      }

      return sonucKayitlar;
    } catch (e) {
      debugPrint('Onaysız mesai kontrolü hatası: $e');
      return [];
    }
  }

  // ========================================
  // UID'DEN İSİM BULMA (Değişmedi)
  // ========================================
  Future<String> _getUidFromName(String name) async {
    final nameParts = name.trim().split(' ');

    // Soyad her zaman son kelime, ad ise geri kalan her şey
    final soyad = nameParts.last;
    final ad = nameParts.sublist(0, nameParts.length - 1).join(' ');

    print("🔍 Aranan Ad: '$ad' | Soyad: '$soyad'");

    QuerySnapshot query = await FirebaseFirestore.instance
        .collection('users')
        .where('adi', isEqualTo: ad)
        .where('soyadi', isEqualTo: soyad)
        .get();

    if (query.docs.isNotEmpty) {
      return query.docs.first.id;
    }
    return "";
  }

  TextEditingController calismaController = TextEditingController();
  @override
  void dispose() {
    calismaController.dispose(); // 🔥 önemli
    super.dispose();
  }

  // Mesai başlangıç ve bitiş seçildikten sonra süreyi hesapla

  // ✅ Mesai Giriş Formu
  void _showMesaiGirSheet(BuildContext context, DateTime selectedDate) {
    final _formKey = GlobalKey<FormState>();
    String? vardiya;
    String? mesaiBaslangic;
    String? mesaiBitis;
    String? calismaSuresi;
    String? aciklama;
    bool isFixedVardiya = vardiya == "HAFTA TATİLİ UZAMASI";
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.dialogBackground, // ✅ Yeni renk
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) {
        return StatefulBuilder(
          builder: (context, setStateDialog) {
            // Mesai başlangıç ve bitiş seçildikten sonra süreyi hesapla
            void _hesaplaCalisma() {
              if ((mesaiBaslangic ?? '').isEmpty || (mesaiBitis ?? '').isEmpty)
                return;

              // "HH:MM" formatını parse et
              final basParts = mesaiBaslangic!.split(":");
              final bitParts = mesaiBitis!.split(":");
              if (basParts.length < 2 || bitParts.length < 2) return;

              final basDakika =
                  int.parse(basParts[0]) * 60 + int.parse(basParts[1]);
              final bitDakika =
                  int.parse(bitParts[0]) * 60 + int.parse(bitParts[1]);

              int fark = bitDakika - basDakika;

              if (fark < 0) {
                // Bitiş, başlangıçtan küçük — ertesi gün mü?
                showDialog(
                  context: context,
                  builder: (ctx) => AlertDialog(
                    backgroundColor: AppColors.dialogBackground,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                    title: Text(
                      "Ertesi Gün mü?",
                      style: TextStyle(
                        color: AppColors.dialogTitle,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    content: Text(
                      "Mesai bitiş saati ($mesaiBitis), başlangıç saatinden ($mesaiBaslangic) küçük.\n\nMesai ertesi gün mü bitti?",
                      style: TextStyle(color: AppColors.textPrimary),
                    ),
                    actions: [
                      TextButton(
                        onPressed: () {
                          Navigator.pop(ctx);
                          // Hatalı giriş — bitiş saatini sıfırla
                          setStateDialog(() {
                            mesaiBitis = "";
                            calismaController.text = "";
                            calismaSuresi = "";
                          });
                        },
                        child: Text(
                          "Hayır, Düzelt",
                          style: TextStyle(color: AppColors.error),
                        ),
                      ),
                      ElevatedButton(
                        onPressed: () {
                          Navigator.pop(ctx);
                          // Ertesi gün — 24 saat ekle
                          fark = fark + 24 * 60;
                          final saat = fark ~/ 60;
                          final dakika = fark % 60;
                          final sure = dakika == 0
                              ? "$saat"
                              : "$saat:${dakika.toString().padLeft(2, '0')}";
                          setStateDialog(() {
                            calismaSuresi = sure;
                            calismaController.text = sure;
                          });
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: AppColors.textOnGold,
                        ),
                        child: const Text("Evet, Ertesi Gün"),
                      ),
                    ],
                  ),
                );
                return;
              }

              // Normal durum — aynı gün
              final saat = fark ~/ 60;
              final dakika = fark % 60;
              final sure = dakika == 0
                  ? "$saat"
                  : "$saat:${dakika.toString().padLeft(2, '0')}";

              setStateDialog(() {
                calismaSuresi = sure;
                calismaController.text = sure;
              });
            }

            return Padding(
              padding: EdgeInsets.only(
                bottom: MediaQuery.of(context).viewInsets.bottom,
                left: 16,
                right: 16,
                top: 16,
              ),
              child: Form(
                key: _formKey,
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,

                    children: [
                      // ✅ Drag handle
                      Container(
                        height: 5,
                        width: 60,
                        margin: const EdgeInsets.only(bottom: 16),
                        decoration: BoxDecoration(
                          color: AppColors.divider, // ✅ Yeni renk
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),

                      // ✅ Başlık
                      Text(
                        "Mesai Girişi",
                        style: TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.bold,
                          color: AppColors.textPrimary, // ✅ Yeni renk
                        ),
                      ),
                      const SizedBox(height: 16),

                      // TARİH
                      TextFormField(
                        enabled: false,
                        initialValue:
                            "${selectedDate.day}.${selectedDate.month}.${selectedDate.year}",
                        style: TextStyle(color: AppColors.textSecondary),
                        decoration: InputDecoration(
                          labelText: "Tarih",
                          labelStyle: TextStyle(color: AppColors.textSecondary),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(color: AppColors.border),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.borderLight,
                            ),
                          ),
                          disabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.borderLight,
                            ),
                          ),
                          filled: true,
                          fillColor: AppColors.surfaceLight,
                        ),
                      ),
                      const SizedBox(height: 12),

                      // VARDİYA
                      DropdownButtonFormField<String>(
                        decoration: InputDecoration(
                          labelText: "Vardiya",
                          labelStyle: TextStyle(color: AppColors.textSecondary),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.borderLight,
                            ),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.primary,
                              width: 2,
                            ),
                          ),
                          filled: true,
                          fillColor: AppColors.surface,
                        ),
                        items:
                            [
                                  "08:00-16:00",
                                  "16:00-23:59",
                                  "00:00-08:00",
                                  "08:00-18:00",
                                  "HAFTA TATİLİ",
                                  "RESMİ TATİL",
                                  "CUMARTESİ TATİLİ",
                                  "HAFTA TATİLİ UZAMASI",
                                  "KISA DÖNÜŞ",
                                ]
                                .map(
                                  (e) => DropdownMenuItem(
                                    value: e,
                                    child: Text(
                                      e,
                                      style: TextStyle(
                                        color: AppColors.textPrimary,
                                      ),
                                    ),
                                  ),
                                )
                                .toList(),
                        onChanged: (value) {
                          setStateDialog(() {
                            vardiya = value;

                            if (value == "HAFTA TATİLİ UZAMASI") {
                              mesaiBaslangic = "HAFTA TATİLİ";
                              mesaiBitis = "UZAMASI";
                              calismaSuresi = "8";
                              calismaController.text = "8";
                              isFixedVardiya = true;
                            } else if (value == "KISA DÖNÜŞ") {
                              mesaiBaslangic = "KISA";
                              mesaiBitis = "DÖNÜŞ";
                              calismaSuresi = "8";
                              calismaController.text = "8";
                              isFixedVardiya = true;
                            } else {
                              mesaiBaslangic = "";
                              mesaiBitis = "";
                              isFixedVardiya = false;
                              calismaSuresi = "";
                              calismaController.clear();
                            }
                          });
                        },
                        validator: (value) =>
                            value == null ? "Vardiya seçiniz" : null,
                      ),
                      const SizedBox(height: 12),

                      // MESAİ BAŞLANGIÇ
                      TextFormField(
                        readOnly: true,
                        enabled:
                            !isFixedVardiya, // Kilitliyse tıklanamaz hale gelir
                        onTap: isFixedVardiya
                            ? null
                            : () async {
                                TimeOfDay? pickedTime = await showTimePicker(
                                  context: context,
                                  initialTime: TimeOfDay.now(),
                                  builder: (context, child) {
                                    return Theme(
                                      data: Theme.of(context).copyWith(
                                        colorScheme: ColorScheme.light(
                                          primary: AppColors.primary,
                                          onPrimary: AppColors.textOnGold,
                                        ),
                                      ),
                                      child: child!,
                                    );
                                  },
                                );
                                if (pickedTime != null) {
                                  setStateDialog(() {
                                    mesaiBaslangic = pickedTime.format(context);
                                  });
                                  _hesaplaCalisma(); // ✅ ekle
                                }
                              },
                        // Kilitliyken Controller'ı manuel yönetmek için TextEditingController'ı buraya bağladık
                        controller: TextEditingController(text: mesaiBaslangic),
                        decoration: InputDecoration(
                          labelText: "Mesai Başlangıç",
                          labelStyle: TextStyle(color: AppColors.textSecondary),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.borderLight,
                            ),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.primary,
                              width: 2,
                            ),
                          ),
                          suffixIcon: Icon(
                            Icons.access_time,
                            color: isFixedVardiya
                                ? Colors.grey
                                : AppColors.primary,
                          ),
                          filled: true,
                          // Kilitliyse gri, değilse normal yüzey rengi
                          fillColor: isFixedVardiya
                              ? Colors.grey[200]
                              : AppColors.surface,
                        ),
                        style: TextStyle(
                          color: isFixedVardiya
                              ? Colors.black54
                              : AppColors.textPrimary,
                        ),
                        validator: (val) =>
                            val == null || val.isEmpty ? "Zorunlu alan" : null,
                      ),
                      const SizedBox(height: 12),

                      // MESAİ BİTİŞ
                      TextFormField(
                        readOnly: true,
                        enabled: !isFixedVardiya,
                        onTap: isFixedVardiya
                            ? null
                            : () async {
                                TimeOfDay? pickedTime = await showTimePicker(
                                  context: context,
                                  initialTime: TimeOfDay.now(),
                                  builder: (context, child) {
                                    return Theme(
                                      data: Theme.of(context).copyWith(
                                        colorScheme: ColorScheme.light(
                                          primary: AppColors.primary,
                                          onPrimary: AppColors.textOnGold,
                                        ),
                                      ),
                                      child: child!,
                                    );
                                  },
                                );
                                if (pickedTime != null) {
                                  setStateDialog(() {
                                    mesaiBitis = pickedTime.format(context);
                                  });
                                  _hesaplaCalisma(); // ✅ ekle
                                }
                              },
                        controller: TextEditingController(text: mesaiBitis),
                        decoration: InputDecoration(
                          labelText: "Mesai Bitiş",
                          labelStyle: TextStyle(color: AppColors.textSecondary),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.borderLight,
                            ),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.primary,
                              width: 2,
                            ),
                          ),
                          suffixIcon: Icon(
                            Icons.access_time,
                            color: isFixedVardiya
                                ? Colors.grey
                                : AppColors.primary,
                          ),
                          filled: true,
                          fillColor: isFixedVardiya
                              ? Colors.grey[200]
                              : AppColors.surface,
                        ),
                        style: TextStyle(
                          color: isFixedVardiya
                              ? Colors.black54
                              : AppColors.textPrimary,
                        ),
                        validator: (val) =>
                            val == null || val.isEmpty ? "Zorunlu alan" : null,
                      ),
                      const SizedBox(height: 12),

                      // ÇALIŞMA SÜRESİ
                      TextFormField(
                        controller: calismaController,
                        readOnly: true,
                        enabled: !isFixedVardiya, // 🔥 kilit burada

                        decoration: InputDecoration(
                          labelText: "Çalışma Süresi (saat)",
                          labelStyle: TextStyle(color: AppColors.textSecondary),

                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),

                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.borderLight,
                            ),
                          ),

                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.primary,
                              width: 2,
                            ),
                          ),

                          filled: true,
                          fillColor: AppColors.surface,
                        ),

                        style: TextStyle(color: AppColors.textPrimary),

                        validator: (val) =>
                            val == null || val.isEmpty ? "Zorunlu alan" : null,
                      ),
                      const SizedBox(height: 12),

                      // NEDEN
                      DropdownSearch<String>(
                        items: mesaiNedenleri,
                        selectedItem: aciklama,
                        popupProps: PopupProps.menu(
                          showSearchBox: true,
                          searchFieldProps: TextFieldProps(
                            decoration: InputDecoration(
                              hintText: "Neden ara...",
                              hintStyle: TextStyle(color: AppColors.textHint),
                              prefixIcon: Icon(
                                Icons.search,
                                color: AppColors.primary,
                                size: 20,
                              ),
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(10),
                                borderSide: BorderSide(
                                  color: AppColors.borderLight,
                                ),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(10),
                                borderSide: BorderSide(
                                  color: AppColors.primary,
                                  width: 2,
                                ),
                              ),
                              filled: true,
                              fillColor: AppColors.surfaceLight,
                              contentPadding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 8,
                              ),
                            ),
                          ),
                          menuProps: MenuProps(
                            backgroundColor: AppColors.surface,
                            elevation: 8,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(10),
                              side: BorderSide(color: AppColors.borderLight),
                            ),
                          ),
                          itemBuilder: (context, item, isSelected) {
                            return Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 10,
                              ),
                              decoration: BoxDecoration(
                                color: isSelected
                                    ? AppColors.primaryLight.withOpacity(0.3)
                                    : Colors.transparent,
                                border: Border(
                                  bottom: BorderSide(
                                    color: AppColors.divider,
                                    width: 0.5,
                                  ),
                                ),
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      item,
                                      style: TextStyle(
                                        fontSize: 14,
                                        fontWeight: isSelected
                                            ? FontWeight.bold
                                            : FontWeight.normal,
                                        color: isSelected
                                            ? AppColors.primary
                                            : AppColors.textPrimary,
                                      ),
                                    ),
                                  ),
                                  if (isSelected)
                                    Icon(
                                      Icons.check_circle,
                                      color: AppColors.primary,
                                      size: 18,
                                    ),
                                ],
                              ),
                            );
                          },
                        ),
                        dropdownDecoratorProps: DropDownDecoratorProps(
                          dropdownSearchDecoration: InputDecoration(
                            labelText: "Neden",
                            labelStyle: TextStyle(color: AppColors.textSecondary),
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                            enabledBorder: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                              borderSide: BorderSide(
                                color: AppColors.borderLight,
                              ),
                            ),
                            focusedBorder: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                              borderSide: BorderSide(
                                color: AppColors.primary,
                                width: 2,
                              ),
                            ),
                            filled: true,
                            fillColor: AppColors.surface,
                          ),
                          baseStyle: TextStyle(color: AppColors.textPrimary),
                        ),
                        onChanged: (val) {
                          setStateDialog(() {
                            aciklama = val;
                          });
                        },
                        validator: (val) =>
                            val == null || val.isEmpty ? "Zorunlu alan" : null,
                      ),
                      const SizedBox(height: 20),

                      // ✅ KAYDET BUTONU
                      ElevatedButton.icon(
                        onPressed: () async {
                          if (_formKey.currentState!.validate()) {
                            String uid = _isAdmin
                                ? await _getUidFromName(selectedUser!)
                                : currentUserUid!;

                            await FirebaseFirestore.instance
                                .collection('mesailer')
                                .add({
                                  'userId': uid,
                                  'tarih': DateTime(
                                    selectedDate.year,
                                    selectedDate.month,
                                    selectedDate.day,
                                  ),
                                  'vardiya': vardiya,
                                  'mesaiBaslangic': mesaiBaslangic,
                                  'mesaiBitis': mesaiBitis,
                                  'calismaSuresi': calismaSuresi,
                                  'aciklama': aciklama,
                                  'createdAt': FieldValue.serverTimestamp(),
                                  'onayDurumu': 'KAYIT',
                                });

                            Navigator.pop(context);

                            await _loadUserMesailer(
                              _isAdmin ? selectedUser! : currentUserUid!,
                            );

                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Row(
                                  children: const [
                                    Icon(
                                      Icons.check_circle,
                                      color: Colors.white,
                                    ),
                                    SizedBox(width: 12),
                                    Text("Mesai kaydedildi"),
                                  ],
                                ),
                                backgroundColor: AppColors.success,
                                behavior: SnackBarBehavior.floating,
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(10),
                                ),
                              ),
                            );
                          }
                        },
                        icon: const Icon(Icons.save),
                        label: const Text("KAYDET"),
                        style: ElevatedButton.styleFrom(
                          minimumSize: const Size(double.infinity, 50),
                          backgroundColor: AppColors.primary, // ✅ Altın
                          foregroundColor: AppColors.textOnGold, // ✅ Koyu yazı
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          elevation: 2,
                        ),
                      ),
                      const SizedBox(height: 16),
                    ],
                  ),
                ),
              ),
            );
          },
        );
      },
    );
  }

  // ✅ Mesai Düzenleme Formu - YENİ RENK PALETİ
  // ========================================
  // MESAİ DÜZENLEME FORMU - FORM ALANLARI TAMAMLANDI
  // MP filtresi gerekmez (zaten dropdown'da filtrelenmiş)
  // ========================================
  void _showMesaiDuzenleSheet(
    BuildContext context,
    DateTime selectedDate, {
    String? mesaiId, // ✅ opsiyonel parametre ekle
  }) async {
    late DocumentSnapshot doc;

    if (mesaiId != null) {
      // ✅ ID direkt geldiyse Firestore'dan direkt çek
      doc = await FirebaseFirestore.instance
          .collection('mesailer')
          .doc(mesaiId)
          .get();

      if (!doc.exists) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Row(
              children: const [
                Icon(Icons.info_outline, color: Colors.white),
                SizedBox(width: 12),
                Expanded(child: Text("Bu tarihe ait mesai kaydı bulunamadı")),
              ],
            ),
            backgroundColor: AppColors.info,
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
          ),
        );
        return;
      }
    } else {
      // ✅ ID gelmezse eski yöntemle tarihe göre ara
      String uid = _isAdmin
          ? await _getUidFromName(selectedUser!)
          : currentUserUid!;

      QuerySnapshot snapshot = await FirebaseFirestore.instance
          .collection('mesailer')
          .where('userId', isEqualTo: uid)
          .where(
            'tarih',
            isEqualTo: DateTime(
              selectedDate.year,
              selectedDate.month,
              selectedDate.day,
            ),
          )
          .limit(1)
          .get();

      if (snapshot.docs.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Row(
              children: const [
                Icon(Icons.info_outline, color: Colors.white),
                SizedBox(width: 12),
                Expanded(child: Text("Bu tarihe ait mesai kaydı bulunamadı")),
              ],
            ),
            backgroundColor: AppColors.info,
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
          ),
        );
        return;
      }

      doc = snapshot.docs.first as DocumentSnapshot;
    }
    var data = doc.data() as Map<String, dynamic>;

    final _formKey = GlobalKey<FormState>();
    String? vardiya = data['vardiya'];
    String? mesaiBaslangic = data['mesaiBaslangic'];
    String? mesaiBitis = data['mesaiBitis'];
    String? calismaSuresi = data['calismaSuresi'];
    String? mevcutAciklama = data['aciklama'];
    String? aciklama = mesaiNedenleri.contains(mevcutAciklama)
        ? mevcutAciklama
        : null;
    bool isFixedVardiya = vardiya == "HAFTA TATİLİ UZAMASI";
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.dialogBackground,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) {
        return StatefulBuilder(
          builder: (context, setStateDialog) {
            // Mesai başlangıç ve bitiş seçildikten sonra süreyi hesapla
            void _hesaplaCalisma() {
              if ((mesaiBaslangic ?? '').isEmpty || (mesaiBitis ?? '').isEmpty)
                return;

              // "HH:MM" formatını parse et
              final basParts = mesaiBaslangic!.split(":");
              final bitParts = mesaiBitis!.split(":");
              if (basParts.length < 2 || bitParts.length < 2) return;

              final basDakika =
                  int.parse(basParts[0]) * 60 + int.parse(basParts[1]);
              final bitDakika =
                  int.parse(bitParts[0]) * 60 + int.parse(bitParts[1]);

              int fark = bitDakika - basDakika;

              if (fark < 0) {
                // Bitiş, başlangıçtan küçük — ertesi gün mü?
                showDialog(
                  context: context,
                  builder: (ctx) => AlertDialog(
                    backgroundColor: AppColors.dialogBackground,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                    title: Text(
                      "Ertesi Gün mü?",
                      style: TextStyle(
                        color: AppColors.dialogTitle,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    content: Text(
                      "Mesai bitiş saati ($mesaiBitis), başlangıç saatinden ($mesaiBaslangic) küçük.\n\nMesai ertesi gün mü bitti?",
                      style: TextStyle(color: AppColors.textPrimary),
                    ),
                    actions: [
                      TextButton(
                        onPressed: () {
                          Navigator.pop(ctx);
                          // Hatalı giriş — bitiş saatini sıfırla
                          setStateDialog(() {
                            mesaiBitis = "";
                            calismaController.text = "";
                            calismaSuresi = "";
                          });
                        },
                        child: Text(
                          "Hayır, Düzelt",
                          style: TextStyle(color: AppColors.error),
                        ),
                      ),
                      ElevatedButton(
                        onPressed: () {
                          Navigator.pop(ctx);
                          // Ertesi gün — 24 saat ekle
                          fark = fark + 24 * 60;
                          final saat = fark ~/ 60;
                          final dakika = fark % 60;
                          final sure = dakika == 0
                              ? "$saat"
                              : "$saat:${dakika.toString().padLeft(2, '0')}";
                          setStateDialog(() {
                            calismaSuresi = sure;
                            calismaController.text = sure;
                          });
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: AppColors.textOnGold,
                        ),
                        child: const Text("Evet, Ertesi Gün"),
                      ),
                    ],
                  ),
                );
                return;
              }

              // Normal durum — aynı gün
              final saat = fark ~/ 60;
              final dakika = fark % 60;
              final sure = dakika == 0
                  ? "$saat"
                  : "$saat:${dakika.toString().padLeft(2, '0')}";

              setStateDialog(() {
                calismaSuresi = sure;
                calismaController.text = sure;
              });
            }

            return Padding(
              padding: EdgeInsets.only(
                bottom: MediaQuery.of(context).viewInsets.bottom,
                left: 16,
                right: 16,
                top: 16,
              ),
              child: Form(
                key: _formKey,
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      // Drag handle
                      Container(
                        height: 5,
                        width: 60,
                        margin: const EdgeInsets.only(bottom: 16),
                        decoration: BoxDecoration(
                          color: AppColors.divider,
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),

                      // Başlık
                      Text(
                        "Mesai Düzenle",
                        style: TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.bold,
                          color: AppColors.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 16),

                      // ✅ TARİH (disabled)
                      TextFormField(
                        enabled: false,
                        initialValue:
                            "${selectedDate.day}.${selectedDate.month}.${selectedDate.year}",
                        style: TextStyle(color: AppColors.textSecondary),
                        decoration: InputDecoration(
                          labelText: "Tarih",
                          labelStyle: TextStyle(color: AppColors.textSecondary),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          disabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.borderLight,
                            ),
                          ),
                          filled: true,
                          fillColor: AppColors.surfaceLight,
                        ),
                      ),
                      const SizedBox(height: 12),

                      // VARDİYA
                      DropdownButtonFormField<String>(
                        decoration: InputDecoration(
                          labelText: "Vardiya",
                          labelStyle: TextStyle(color: AppColors.textSecondary),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.borderLight,
                            ),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.primary,
                              width: 2,
                            ),
                          ),
                          filled: true,
                          fillColor: AppColors.surface,
                        ),
                        items:
                            [
                                  "08:00-16:00",
                                  "16:00-23:59",
                                  "00:00-08:00",
                                  "08:00-18:00",
                                  "HAFTA TATİLİ",
                                  "RESMİ TATİL",
                                  "CUMARTESİ TATİLİ",
                                  "HAFTA TATİLİ UZAMASI",
                                  "KISA DÖNÜŞ",
                                ]
                                .map(
                                  (e) => DropdownMenuItem(
                                    value: e,
                                    child: Text(
                                      e,
                                      style: TextStyle(
                                        color: AppColors.textPrimary,
                                      ),
                                    ),
                                  ),
                                )
                                .toList(),
                        onChanged: (value) {
                          setStateDialog(() {
                            vardiya = value;

                            if (value == "HAFTA TATİLİ UZAMASI") {
                              mesaiBaslangic = "HAFTA TATİLİ";
                              mesaiBitis = "UZAMASI";
                              calismaSuresi = "8";
                              calismaController.text = "8";
                              isFixedVardiya = true;
                            } else if (value == "KISA DÖNÜŞ") {
                              mesaiBaslangic = "KISA";
                              mesaiBitis = "DÖNÜŞ";
                              calismaSuresi = "8";
                              calismaController.text = "8";
                              isFixedVardiya = true;
                            } else {
                              mesaiBaslangic = "";
                              mesaiBitis = "";
                              isFixedVardiya = false;
                              calismaSuresi = "";
                              calismaController.clear();
                            }
                          });
                        },
                        validator: (value) =>
                            value == null ? "Vardiya seçiniz" : null,
                      ),
                      const SizedBox(height: 12),
                      // ✅ MESAİ BAŞLANGIÇ
                      TextFormField(
                        readOnly: true,
                        enabled:
                            !isFixedVardiya, // Kilitliyse tıklanamaz hale gelir
                        onTap: isFixedVardiya
                            ? null
                            : () async {
                                TimeOfDay? pickedTime = await showTimePicker(
                                  context: context,
                                  initialTime: TimeOfDay.now(),
                                  builder: (context, child) {
                                    return Theme(
                                      data: Theme.of(context).copyWith(
                                        colorScheme: ColorScheme.light(
                                          primary: AppColors.primary,
                                          onPrimary: AppColors.textOnGold,
                                        ),
                                      ),
                                      child: child!,
                                    );
                                  },
                                );
                                if (pickedTime != null) {
                                  setStateDialog(() {
                                    mesaiBaslangic = pickedTime.format(context);
                                  });
                                  _hesaplaCalisma(); // ✅ ekle
                                }
                              },
                        // Kilitliyken Controller'ı manuel yönetmek için TextEditingController'ı buraya bağladık
                        controller: TextEditingController(text: mesaiBaslangic),
                        decoration: InputDecoration(
                          labelText: "Mesai Başlangıç",
                          labelStyle: TextStyle(color: AppColors.textSecondary),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.borderLight,
                            ),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.primary,
                              width: 2,
                            ),
                          ),
                          suffixIcon: Icon(
                            Icons.access_time,
                            color: isFixedVardiya
                                ? Colors.grey
                                : AppColors.primary,
                          ),
                          filled: true,
                          // Kilitliyse gri, değilse normal yüzey rengi
                          fillColor: isFixedVardiya
                              ? Colors.grey[200]
                              : AppColors.surface,
                        ),
                        style: TextStyle(
                          color: isFixedVardiya
                              ? Colors.black54
                              : AppColors.textPrimary,
                        ),
                        validator: (val) =>
                            val == null || val.isEmpty ? "Zorunlu alan" : null,
                      ),
                      const SizedBox(height: 12),

                      // MESAİ BİTİŞ
                      TextFormField(
                        readOnly: true,
                        enabled: !isFixedVardiya,
                        onTap: isFixedVardiya
                            ? null
                            : () async {
                                TimeOfDay? pickedTime = await showTimePicker(
                                  context: context,
                                  initialTime: TimeOfDay.now(),
                                  builder: (context, child) {
                                    return Theme(
                                      data: Theme.of(context).copyWith(
                                        colorScheme: ColorScheme.light(
                                          primary: AppColors.primary,
                                          onPrimary: AppColors.textOnGold,
                                        ),
                                      ),
                                      child: child!,
                                    );
                                  },
                                );
                                if (pickedTime != null) {
                                  setStateDialog(() {
                                    mesaiBitis = pickedTime.format(context);
                                  });
                                  _hesaplaCalisma(); // ✅ ekle
                                }
                              },
                        controller: TextEditingController(text: mesaiBitis),
                        decoration: InputDecoration(
                          labelText: "Mesai Bitiş",
                          labelStyle: TextStyle(color: AppColors.textSecondary),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.borderLight,
                            ),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.primary,
                              width: 2,
                            ),
                          ),
                          suffixIcon: Icon(
                            Icons.access_time,
                            color: isFixedVardiya
                                ? Colors.grey
                                : AppColors.primary,
                          ),
                          filled: true,
                          fillColor: isFixedVardiya
                              ? Colors.grey[200]
                              : AppColors.surface,
                        ),
                        style: TextStyle(
                          color: isFixedVardiya
                              ? Colors.black54
                              : AppColors.textPrimary,
                        ),
                        validator: (val) =>
                            val == null || val.isEmpty ? "Zorunlu alan" : null,
                      ),
                      const SizedBox(height: 12),

                      // ÇALIŞMA SÜRESİ
                      TextFormField(
                        controller: calismaController,
                        readOnly: true,
                        enabled: !isFixedVardiya, // 🔥 kilit burada

                        decoration: InputDecoration(
                          labelText: "Çalışma Süresi (saat)",
                          labelStyle: TextStyle(color: AppColors.textSecondary),

                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),

                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.borderLight,
                            ),
                          ),

                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: BorderSide(
                              color: AppColors.primary,
                              width: 2,
                            ),
                          ),

                          filled: true,
                          fillColor: AppColors.surface,
                        ),

                        style: TextStyle(color: AppColors.textPrimary),

                        validator: (val) =>
                            val == null || val.isEmpty ? "Zorunlu alan" : null,
                      ),
                      const SizedBox(height: 12),
                      // NEDEN
                      DropdownSearch<String>(
                        items: mesaiNedenleri,
                        selectedItem: aciklama,
                        popupProps: PopupProps.menu(
                          showSearchBox: true,
                          searchFieldProps: TextFieldProps(
                            decoration: InputDecoration(
                              hintText: "Neden ara...",
                              hintStyle: TextStyle(color: AppColors.textHint),
                              prefixIcon: Icon(
                                Icons.search,
                                color: AppColors.primary,
                                size: 20,
                              ),
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(10),
                                borderSide: BorderSide(
                                  color: AppColors.borderLight,
                                ),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(10),
                                borderSide: BorderSide(
                                  color: AppColors.primary,
                                  width: 2,
                                ),
                              ),
                              filled: true,
                              fillColor: AppColors.surfaceLight,
                              contentPadding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 8,
                              ),
                            ),
                          ),
                          menuProps: MenuProps(
                            backgroundColor: AppColors.surface,
                            elevation: 8,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(10),
                              side: BorderSide(color: AppColors.borderLight),
                            ),
                          ),
                          itemBuilder: (context, item, isSelected) {
                            return Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 10,
                              ),
                              decoration: BoxDecoration(
                                color: isSelected
                                    ? AppColors.primaryLight.withOpacity(0.3)
                                    : Colors.transparent,
                                border: Border(
                                  bottom: BorderSide(
                                    color: AppColors.divider,
                                    width: 0.5,
                                  ),
                                ),
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      item,
                                      style: TextStyle(
                                        fontSize: 14,
                                        fontWeight: isSelected
                                            ? FontWeight.bold
                                            : FontWeight.normal,
                                        color: isSelected
                                            ? AppColors.primary
                                            : AppColors.textPrimary,
                                      ),
                                    ),
                                  ),
                                  if (isSelected)
                                    Icon(
                                      Icons.check_circle,
                                      color: AppColors.primary,
                                      size: 18,
                                    ),
                                ],
                              ),
                            );
                          },
                        ),
                        dropdownDecoratorProps: DropDownDecoratorProps(
                          dropdownSearchDecoration: InputDecoration(
                            labelText: "Neden",
                            labelStyle: TextStyle(color: AppColors.textSecondary),
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                            enabledBorder: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                              borderSide: BorderSide(
                                color: AppColors.borderLight,
                              ),
                            ),
                            focusedBorder: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                              borderSide: BorderSide(
                                color: AppColors.primary,
                                width: 2,
                              ),
                            ),
                            filled: true,
                            fillColor: AppColors.surface,
                          ),
                          baseStyle: TextStyle(color: AppColors.textPrimary),
                        ),
                        onChanged: (val) {
                          setStateDialog(() {
                            aciklama = val;
                          });
                        },
                        validator: (val) =>
                            val == null || val.isEmpty ? "Zorunlu alan" : null,
                      ),
                      const SizedBox(height: 20),

                      // GÜNCELLE BUTONU
                      ElevatedButton.icon(
                        onPressed: () async {
                          if (_formKey.currentState!.validate()) {
                            await FirebaseFirestore.instance
                                .collection('mesailer')
                                .doc(doc.id)
                                .update({
                                  'vardiya': vardiya,
                                  'mesaiBaslangic': mesaiBaslangic,
                                  'mesaiBitis': mesaiBitis,
                                  'calismaSuresi': calismaSuresi,
                                  'aciklama': aciklama,
                                  'updatedAt': FieldValue.serverTimestamp(),
                                });

                            Navigator.pop(context);

                            await _loadUserMesailer(
                              _isAdmin ? selectedUser! : currentUserUid!,
                            );

                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Row(
                                  children: const [
                                    Icon(
                                      Icons.check_circle,
                                      color: Colors.white,
                                    ),
                                    SizedBox(width: 12),
                                    Text("Mesai güncellendi"),
                                  ],
                                ),
                                backgroundColor: AppColors.success,
                                behavior: SnackBarBehavior.floating,
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(10),
                                ),
                              ),
                            );
                          }
                        },
                        icon: const Icon(Icons.save),
                        label: const Text("GÜNCELLE"),
                        style: ElevatedButton.styleFrom(
                          minimumSize: const Size(double.infinity, 50),
                          backgroundColor: AppColors.primary,
                          foregroundColor: AppColors.textOnGold,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          elevation: 2,
                        ),
                      ),
                      const SizedBox(height: 16),
                    ],
                  ),
                ),
              ),
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    if (currentUserRole == null) {
      return Scaffold(
        body: Center(
          child: CircularProgressIndicator(
            valueColor: AlwaysStoppedAnimation<Color>(AppColors.primary),
          ),
        ),
      );
    }

    // Seçili tarihteki mesainin onay durumunu kontrol et
    bool mesaiOnayliMi = false;
    final events = _markedDateMap.getEvents(_currentDate);
    if (events.isNotEmpty) {
      for (var event in events) {
        if (event.title == "ONAYLANDI") {
          mesaiOnayliMi = true;
          break;
        }
      }
    }

    // User için: Onaylı mesai varsa butonları gizle
    // Admin için: Her zaman butonları göster
    bool butonlariGoster = _isAdmin || !mesaiOnayliMi;

    return Scaffold(
      backgroundColor: AppColors.background, // ✅
      appBar: AppBar(
        backgroundColor: AppColors.appBar, // ✅ Koyu gri
        title: _isAdmin
            ? SizedBox(
                width: MediaQuery.of(context).size.width - 120,
                child: Container(
                  height: 40,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: Colors.white.withOpacity(0.2),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: Colors.white.withOpacity(0.3),
                      width: 1,
                    ),
                  ),
                  child: DropdownSearch<String>(
                    items: maviYakaUsers,
                    selectedItem: selectedUser,
                    popupProps: PopupProps.menu(
                      showSearchBox: true,
                      searchFieldProps: TextFieldProps(
                        decoration: InputDecoration(
                          hintText: "Kullanıcı ara...",
                          hintStyle: TextStyle(color: AppColors.textHint), // ✅
                          prefixIcon: Icon(
                            Icons.search,
                            color: AppColors.primary, // ✅ Altın
                            size: 20,
                          ),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: BorderSide(
                              color: AppColors.borderLight,
                            ), // ✅
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: BorderSide(
                              color: AppColors.primary, // ✅ Altın
                              width: 2,
                            ),
                          ),
                          filled: true,
                          fillColor: AppColors.surfaceLight, // ✅ Açık pembe
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                        ),
                      ),
                      menuProps: MenuProps(
                        backgroundColor: AppColors.surface, // ✅ Beyaz
                        elevation: 8,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                          side: BorderSide(color: AppColors.borderLight), // ✅
                        ),
                      ),
                      itemBuilder: (context, item, isSelected) {
                        return Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 10,
                          ),
                          decoration: BoxDecoration(
                            color: isSelected
                                ? AppColors.primaryLight.withOpacity(
                                    0.3,
                                  ) // ✅ Açık sarı
                                : Colors.transparent,
                            border: Border(
                              bottom: BorderSide(
                                color: AppColors.divider, // ✅
                                width: 0.5,
                              ),
                            ),
                          ),
                          child: Row(
                            children: [
                              CircleAvatar(
                                radius: 16,
                                backgroundColor:
                                    AppColors.primaryLight, // ✅ Açık sarı
                                child: Text(
                                  item
                                      .split(' ')
                                      .map((e) => e[0])
                                      .take(2)
                                      .join(),
                                  style: TextStyle(
                                    color: AppColors.textOnGold, // ✅ Koyu yazı
                                    fontWeight: FontWeight.bold,
                                    fontSize: 11,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  item,
                                  style: TextStyle(
                                    fontSize: 14,
                                    fontWeight: isSelected
                                        ? FontWeight.bold
                                        : FontWeight.normal,
                                    color: isSelected
                                        ? AppColors
                                              .primary // ✅ Altın
                                        : AppColors.textPrimary, // ✅ Koyu gri
                                  ),
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                              if (isSelected)
                                Icon(
                                  Icons.check_circle,
                                  color: AppColors.primary, // ✅ Altın
                                  size: 18,
                                ),
                            ],
                          ),
                        );
                      },
                    ),
                    dropdownDecoratorProps: DropDownDecoratorProps(
                      dropdownSearchDecoration: InputDecoration(
                        border: InputBorder.none,
                        hintText: "Kullanıcı Seçin",
                        hintStyle: const TextStyle(
                          color: Colors.white70,
                          fontSize: 14,
                        ),
                        prefixIcon: const Icon(
                          Icons.person,
                          color: Colors.white,
                          size: 18,
                        ),
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 4,
                          vertical: 0,
                        ),
                        isDense: true,
                      ),
                      baseStyle: const TextStyle(
                        color: Colors.white,
                        fontSize: 14,
                        fontWeight: FontWeight.w500,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    onChanged: (value) async {
                      setState(() {
                        selectedUser = value;
                      });
                      if (value != null) {
                        await loadSonTarihler();
                        await _loadUserMesailer(value);
                      }
                    },
                  ),
                ),
              )
            : const Text(
                "Mesai Saatlerim",
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
              ),
        actions: [
          if (_isAdmin)
            PopupMenuButton<String>(
              icon: const Icon(Icons.more_vert, color: Colors.white),
              color: AppColors.dialogBackground, // ✅ Açık pembe
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
              onSelected: (value) async {
                // ========================================
                // SON TARİH AYARLA
                // ========================================
                if (value == "son_tarih") {
                  DateTime? baslangic;
                  DateTime? bitis;
                  await showDialog(
                    context: context,
                    builder: (context) => StatefulBuilder(
                      builder: (context, setStateDialog) => AlertDialog(
                        backgroundColor: AppColors.dialogBackground, // ✅
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                        title: Text(
                          "Son Tarih Girişi",
                          style: TextStyle(
                            color: AppColors.dialogTitle, // ✅
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        content: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            TextButton(
                              onPressed: () async {
                                DateTime? picked = await showDatePicker(
                                  context: context,
                                  initialDate: DateTime.now(),
                                  firstDate: DateTime(2000),
                                  lastDate: DateTime(2100),
                                  builder: (context, child) {
                                    return Theme(
                                      data: Theme.of(context).copyWith(
                                        colorScheme: ColorScheme.light(
                                          primary: AppColors.primary, // ✅
                                          onPrimary: AppColors.textOnGold, // ✅
                                        ),
                                      ),
                                      child: child!,
                                    );
                                  },
                                );
                                if (picked != null) {
                                  setStateDialog(() {
                                    baslangic = picked;
                                  });
                                }
                              },
                              child: Text(
                                baslangic == null
                                    ? "Başlangıç Tarihi Seç"
                                    : "Başlangıç: ${baslangic!.day}.${baslangic!.month}.${baslangic!.year}",
                                style: TextStyle(color: AppColors.primary), // ✅
                              ),
                            ),
                            TextButton(
                              onPressed: () async {
                                DateTime? picked = await showDatePicker(
                                  context: context,
                                  initialDate: baslangic ?? DateTime.now(),
                                  firstDate: DateTime(2000),
                                  lastDate: DateTime(2100),
                                  builder: (context, child) {
                                    return Theme(
                                      data: Theme.of(context).copyWith(
                                        colorScheme: ColorScheme.light(
                                          primary: AppColors.primary, // ✅
                                          onPrimary: AppColors.textOnGold, // ✅
                                        ),
                                      ),
                                      child: child!,
                                    );
                                  },
                                );
                                if (picked != null) {
                                  setStateDialog(() {
                                    bitis = picked;
                                  });
                                }
                              },
                              child: Text(
                                bitis == null
                                    ? "Bitiş Tarihi Seç"
                                    : "Bitiş: ${bitis!.day}.${bitis!.month}.${bitis!.year}",
                                style: TextStyle(color: AppColors.primary), // ✅
                              ),
                            ),
                          ],
                        ),
                        actions: [
                          TextButton(
                            onPressed: () => Navigator.pop(context),
                            child: Text(
                              "İptal",
                              style: TextStyle(
                                color: AppColors.dialogCancelButtonText, // ✅
                              ),
                            ),
                          ),
                          ElevatedButton(
                            onPressed: () => Navigator.pop(context),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.primary, // ✅
                              foregroundColor: AppColors.textOnGold, // ✅
                            ),
                            child: const Text("Kaydet"),
                          ),
                        ],
                      ),
                    ),
                  );

                  if (baslangic != null && bitis != null) {
                    await FirebaseFirestore.instance
                        .collection("son_tarihler")
                        .add({
                          "baslangic": baslangic,
                          "bitis": bitis,
                          "createdAt": FieldValue.serverTimestamp(),
                        });

                    await loadSonTarihler();

                    // ✅ WhatsApp grup mesajı dialog'u
                    bool? whatsappGonder = await showDialog<bool>(
                      context: context,
                      builder: (context) => AlertDialog(
                        backgroundColor: AppColors.dialogBackground, // ✅
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                        title: Row(
                          children: [
                            Icon(Icons.chat, color: AppColors.whatsapp), // ✅
                            const SizedBox(width: 8),
                            Text(
                              "WhatsApp Bildirimi",
                              style: TextStyle(
                                color: AppColors.dialogTitle,
                              ), // ✅
                            ),
                          ],
                        ),
                        content: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              "Son tarih kaydedildi!",
                              style: TextStyle(
                                fontWeight: FontWeight.bold,
                                color: AppColors.textPrimary, // ✅
                              ),
                            ),
                            const SizedBox(height: 16),
                            Text(
                              "WhatsApp grubuna bildirim göndermek ister misiniz?",
                              style: TextStyle(
                                color: AppColors.textSecondary,
                              ), // ✅
                            ),
                            const SizedBox(height: 16),
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: AppColors.surfaceLight, // ✅
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(
                                  color: AppColors.borderLight,
                                ), // ✅
                              ),
                              child: Text(
                                "📢 *MESAİ SON TARİHİ BİLDİRİMİ*\n\n"
                                "Merhaba,\n\n"
                                "🗓️ *${baslangic!.day}.${baslangic!.month}.${baslangic!.year} - ${bitis!.day}.${bitis!.month}.${bitis!.year}* "
                                "tarihleri arası mesai girişlerinizi *${bitis!.day}.${bitis!.month}.${bitis!.year}* tarihine kadar "
                                "tamamlamanız gerekmektedir.\n\n"
                                "⚠️ Son tarihten sonra mesai girişi kabul edilmeyecektir.\n\n"
                                "Teşekkürler.",
                                style: TextStyle(
                                  fontSize: 12,
                                  color: AppColors.textPrimary, // ✅
                                ),
                              ),
                            ),
                          ],
                        ),
                        actions: [
                          TextButton(
                            onPressed: () => Navigator.pop(context, false),
                            child: Text(
                              "Hayır",
                              style: TextStyle(
                                color: AppColors.dialogCancelButtonText,
                              ), // ✅
                            ),
                          ),
                          ElevatedButton.icon(
                            onPressed: () => Navigator.pop(context, true),
                            icon: const Icon(Icons.send),
                            label: const Text("WhatsApp'a Gönder"),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.whatsapp, // ✅
                              foregroundColor: Colors.white,
                            ),
                          ),
                        ],
                      ),
                    );

                    if (whatsappGonder == true) {
                      String mesaj =
                          "📢 *MESAİ SON TARİHİ BİLDİRİMİ*\n\n"
                          "Merhaba\n\n"
                          "🗓️ *${baslangic!.day}.${baslangic!.month}.${baslangic!.year} - ${bitis!.day}.${bitis!.month}.${bitis!.year}* "
                          "tarihleri arası mesai girişlerinizi *${bitis!.day}.${bitis!.month}.${bitis!.year}* tarihine kadar "
                          "tamamlamanız gerekmektedir.\n\n"
                          "⚠️ Son tarihten sonra mesai girişi kabul edilmeyecektir.\n\n"
                          "Teşekkürler.";

                      try {
                        await Share.share(
                          mesaj,
                          subject: "Mesai Son Tarihi Bildirimi",
                        );

                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Row(
                              children: const [
                                Icon(Icons.check_circle, color: Colors.white),
                                SizedBox(width: 12),
                                Expanded(
                                  child: Text(
                                    "WhatsApp açıldı, grubu seçip gönderin!",
                                  ),
                                ),
                              ],
                            ),
                            backgroundColor: AppColors.whatsapp, // ✅
                            behavior: SnackBarBehavior.floating,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(10),
                            ),
                          ),
                        );
                      } catch (e) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Row(
                              children: [
                                const Icon(
                                  Icons.error_outline,
                                  color: Colors.white,
                                ),
                                const SizedBox(width: 12),
                                Expanded(child: Text("Hata: $e")),
                              ],
                            ),
                            backgroundColor: AppColors.error, // ✅
                            behavior: SnackBarBehavior.floating,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(10),
                            ),
                          ),
                        );
                      }
                    } else {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Row(
                            children: const [
                              Icon(Icons.check_circle, color: Colors.white),
                              SizedBox(width: 12),
                              Expanded(
                                child: Text(
                                  "Son tarih kaydedildi ve takvimde işaretlendi!",
                                ),
                              ),
                            ],
                          ),
                          backgroundColor: AppColors.success, // ✅
                          behavior: SnackBarBehavior.floating,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      );
                    }
                  }
                  // ============================================
                  // WHATSAPP BİLDİRİM GÖNDER - MP FİLTRELİ
                  // ============================================
                } else if (value == "bildirim") {
                  DateTime? baslangic;
                  DateTime? bitis;

                  await showDialog(
                    context: context,
                    builder: (context) => StatefulBuilder(
                      builder: (context, setStateDialog) => AlertDialog(
                        backgroundColor: AppColors.dialogBackground,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                        title: Row(
                          children: [
                            Icon(Icons.chat, color: AppColors.whatsapp),
                            const SizedBox(width: 8),
                            Text(
                              "WhatsApp Toplu\nGönder",
                              style: TextStyle(color: AppColors.dialogTitle),
                            ),
                          ],
                        ),
                        content: SingleChildScrollView(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                currentUserMp == "OFİS"
                                    ? "Tüm mavi yaka personeline kendi mesai raporlarını gönderin"
                                    : "Sadece $currentUserMp personeline mesai raporları gönderilebilir",
                                style: TextStyle(
                                  fontSize: 14,
                                  color: AppColors.textSecondary,
                                ),
                              ),
                              const SizedBox(height: 20),

                              // Başlangıç Tarihi
                              Container(
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  border: Border.all(
                                    color: AppColors.borderLight,
                                  ),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: InkWell(
                                  onTap: () async {
                                    DateTime? picked = await showDatePicker(
                                      context: context,
                                      initialDate: DateTime.now(),
                                      firstDate: DateTime(2020),
                                      lastDate: DateTime(2100),
                                      builder: (context, child) {
                                        return Theme(
                                          data: Theme.of(context).copyWith(
                                            colorScheme: ColorScheme.light(
                                              primary: AppColors.primary,
                                              onPrimary: AppColors.textOnGold,
                                            ),
                                          ),
                                          child: child!,
                                        );
                                      },
                                    );
                                    if (picked != null) {
                                      setStateDialog(() {
                                        baslangic = picked;
                                      });
                                    }
                                  },
                                  child: Row(
                                    mainAxisAlignment:
                                        MainAxisAlignment.spaceBetween,
                                    children: [
                                      Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            "Başlangıç Tarihi",
                                            style: TextStyle(
                                              fontSize: 12,
                                              color: AppColors.textSecondary,
                                            ),
                                          ),
                                          const SizedBox(height: 4),
                                          Text(
                                            baslangic == null
                                                ? "Tarih Seç"
                                                : "${baslangic!.day}.${baslangic!.month}.${baslangic!.year}",
                                            style: TextStyle(
                                              fontSize: 16,
                                              fontWeight: FontWeight.bold,
                                              color: AppColors.textPrimary,
                                            ),
                                          ),
                                        ],
                                      ),
                                      Icon(
                                        Icons.calendar_today,
                                        color: AppColors.whatsapp,
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                              const SizedBox(height: 16),

                              // Bitiş Tarihi
                              Container(
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  border: Border.all(
                                    color: AppColors.borderLight,
                                  ),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: InkWell(
                                  onTap: () async {
                                    DateTime? picked = await showDatePicker(
                                      context: context,
                                      initialDate: baslangic ?? DateTime.now(),
                                      firstDate: baslangic ?? DateTime(2020),
                                      lastDate: DateTime(2100),
                                      builder: (context, child) {
                                        return Theme(
                                          data: Theme.of(context).copyWith(
                                            colorScheme: ColorScheme.light(
                                              primary: AppColors.primary,
                                              onPrimary: AppColors.textOnGold,
                                            ),
                                          ),
                                          child: child!,
                                        );
                                      },
                                    );
                                    if (picked != null) {
                                      setStateDialog(() {
                                        bitis = picked;
                                      });
                                    }
                                  },
                                  child: Row(
                                    mainAxisAlignment:
                                        MainAxisAlignment.spaceBetween,
                                    children: [
                                      Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            "Bitiş Tarihi",
                                            style: TextStyle(
                                              fontSize: 12,
                                              color: AppColors.textSecondary,
                                            ),
                                          ),
                                          const SizedBox(height: 4),
                                          Text(
                                            bitis == null
                                                ? "Tarih Seç"
                                                : "${bitis!.day}.${bitis!.month}.${bitis!.year}",
                                            style: TextStyle(
                                              fontSize: 16,
                                              fontWeight: FontWeight.bold,
                                              color: AppColors.textPrimary,
                                            ),
                                          ),
                                        ],
                                      ),
                                      Icon(
                                        Icons.calendar_today,
                                        color: AppColors.whatsapp,
                                      ),
                                    ],
                                  ),
                                ),
                              ),

                              if (baslangic != null && bitis != null)
                                Container(
                                  margin: const EdgeInsets.only(top: 16),
                                  padding: const EdgeInsets.all(8),
                                  decoration: BoxDecoration(
                                    color: AppColors.whatsapp.withOpacity(0.1),
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                  child: Row(
                                    children: [
                                      Icon(
                                        Icons.info_outline,
                                        size: 16,
                                        color: AppColors.whatsapp,
                                      ),
                                      const SizedBox(width: 8),
                                      Expanded(
                                        child: Text(
                                          "Sadece ONAYLANAN mesailer gönderilecek",
                                          style: TextStyle(
                                            fontSize: 12,
                                            color: AppColors.whatsapp,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                            ],
                          ),
                        ),
                        actions: [
                          TextButton(
                            onPressed: () => Navigator.pop(context),
                            child: Text(
                              "İptal",
                              style: TextStyle(
                                color: AppColors.dialogCancelButtonText,
                              ),
                            ),
                          ),

                          ElevatedButton.icon(
                            onPressed: baslangic != null && bitis != null
                                ? () => Navigator.pop(context)
                                : null,
                            icon: const Icon(Icons.send),
                            label: const Text("Başla"),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.whatsapp,
                              foregroundColor: Colors.white,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );

                  if (baslangic != null && bitis != null) {
                    if (baslangic!.isAfter(bitis!)) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Row(
                            children: const [
                              Icon(Icons.error_outline, color: Colors.white),
                              SizedBox(width: 12),
                              Expanded(
                                child: Text(
                                  "Başlangıç tarihi, bitiş tarihinden sonra olamaz!",
                                ),
                              ),
                            ],
                          ),
                          backgroundColor: AppColors.error,
                          behavior: SnackBarBehavior.floating,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      );
                      return;
                    }

                    try {
                      print("🔍 Kullanıcılar çekiliyor...");

                      Query usersQuery = FirebaseFirestore.instance
                          .collection('users')
                          .where('yaka', isEqualTo: 'MAVİ');

                      if (currentUserMp != null && currentUserMp != "OFİS") {
                        final mpler = _gorulecekMpler();
                        if (mpler.length == 1) {
                          usersQuery = usersQuery.where(
                            'mp',
                            isEqualTo: mpler[0],
                          );
                        } else {
                          usersQuery = usersQuery.where(
                            'mp',
                            whereIn: mpler,
                          );
                        }
                      }

                      final usersSnapshot = await usersQuery.get();

                      print(
                        "✅ Toplam ${usersSnapshot.docs.length} kullanıcı bulundu (MP: ${currentUserMp ?? 'BİLİNMİYOR'})",
                      );

                      final mesaiSnapshot = await FirebaseFirestore.instance
                          .collection('mesailer')
                          .where('tarih', isGreaterThanOrEqualTo: baslangic)
                          .where('tarih', isLessThanOrEqualTo: bitis)
                          .get();

                      print(
                        "✅ Toplam ${mesaiSnapshot.docs.length} mesai kaydı bulundu",
                      );

                      final onayliMesailer = mesaiSnapshot.docs.where((doc) {
                        final data = doc.data();
                        return data['onayDurumu'] == 'ONAYLANDI';
                      }).toList();

                      print(
                        "✅ Bunlardan ${onayliMesailer.length} tanesi ONAYLANDI",
                      );

                      List<Map<String, dynamic>> mesajListesi = [];

                      for (var userDoc in usersSnapshot.docs) {
                        final userData = userDoc.data();
                        final userId = userDoc.id;
                        final adi =
                            ((userData as Map<String, dynamic>)['adi'] ?? '')
                                .toString()
                                .trim();
                        final soyadi = (userData['soyadi'] ?? '')
                            .toString()
                            .trim();
                        final telefon = (userData['phone'] ?? '')
                            .toString()
                            .trim();

                        if (telefon.isEmpty) continue;

                        final kullaniciMesaileri = onayliMesailer.where((doc) {
                          final data = doc.data();
                          return data['userId'] == userId;
                        }).toList();

                        if (kullaniciMesaileri.isEmpty) {
                          print(
                            "   ⚠️  $adi $soyadi - Onaylı mesai yok, atlanıyor",
                          );
                          continue;
                        }

                        double toplamSaat = 0;
                        List<Map<String, dynamic>> gunlukDetay = [];

                        for (var mesaiDoc in kullaniciMesaileri) {
                          final data = mesaiDoc.data();
                          final sure = sureStringToDouble(
                            data['calismaSuresi']?.toString(),
                          );
                          final tarih = (data['tarih'] as Timestamp).toDate();
                          final vardiya = (data['vardiya'] ?? '')
                              .toString(); // ✅ Vardiya al

                          toplamSaat += sure;
                          gunlukDetay.add({
                            'tarih': tarih,
                            'sure': sure,
                            'vardiya': vardiya, // ✅ Vardiya bilgisini ekle
                          });
                        }

                        gunlukDetay.sort(
                          (a, b) => a['tarih'].compareTo(b['tarih']),
                        );

                        String mesaj =
                            "📊 *MESAİ RAPORU*\n\n"
                            "Sayın *$adi $soyadi*,\n\n"
                            "📅 *Dönem:* ${baslangic!.day}.${baslangic!.month}.${baslangic!.year} - ${bitis!.day}.${bitis!.month}.${bitis!.year}\n\n"
                            "⏰ *Toplam Mesai Saati:* ${toplamSaat.toStringAsFixed(1)} saat\n\n"
                            "*Detay:*\n";

                        for (var gun in gunlukDetay) {
                          final tarih = gun['tarih'] as DateTime;
                          final sure = gun['sure'] as double;
                          final vardiya = gun['vardiya'] as String;

                          // ✅ Önce tarih ve saat bilgisi
                          String satir =
                              "• ${tarih.day.toString().padLeft(2, '0')}.${tarih.month.toString().padLeft(2, '0')}.${tarih.year} tarihinde ${sure.toStringAsFixed(1)} saat";

                          // ✅ Vardiya özel durumları kontrol et
                          final vardiyaUpper = vardiya.toUpperCase();
                          bool ozelDurum =
                              vardiyaUpper.contains('HAFTA TATİLİ') ||
                              vardiyaUpper.contains('RESMİ TATİL') ||
                              vardiyaUpper.contains('CUMARTESİ TATİLİ') ||
                              vardiyaUpper.contains('HAFTA TATİLİ UZAMASI') ||
                              vardiyaUpper.contains('KISA DÖNÜŞ');

                          // ✅ Özel durum varsa vardiya bilgisini ekle
                          if (ozelDurum && vardiya.isNotEmpty) {
                            satir += " ($vardiya)";
                          }

                          mesaj += "$satir\n";
                        }

                        mesaj +=
                            "\n✅ Detaylı bilgi için uygulamayı kontrol edebilirsiniz.\n\n"
                            "_Mesai Takip Sistemi_";

                        String temizTelefon = telefon.replaceAll(
                          RegExp(r'[^0-9]'),
                          '',
                        );

                        if (!temizTelefon.startsWith('90')) {
                          if (temizTelefon.startsWith('0')) {
                            temizTelefon = '90' + temizTelefon.substring(1);
                          } else {
                            temizTelefon = '90' + temizTelefon;
                          }
                        }

                        mesajListesi.add({
                          'adi': adi,
                          'soyadi': soyadi,
                          'telefon': temizTelefon,
                          'mesaj': mesaj,
                          'toplamSaat': toplamSaat,
                          'gunSayisi': gunlukDetay.length,
                        });
                      }

                      if (mesajListesi.isEmpty) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Row(
                              children: const [
                                Icon(Icons.info_outline, color: Colors.white),
                                SizedBox(width: 12),
                                Expanded(
                                  child: Text(
                                    "Bu tarih aralığında ONAYLANAN mesai bulunamadı!",
                                  ),
                                ),
                              ],
                            ),
                            backgroundColor: AppColors.warning,
                            behavior: SnackBarBehavior.floating,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(10),
                            ),
                          ),
                        );
                        return;
                      }

                      print(
                        "✅ ${mesajListesi.length} kişiye mesaj gönderilecek",
                      );

                      int currentIndex = 0;
                      int basarili = 0;

                      while (currentIndex < mesajListesi.length) {
                        final kisi = mesajListesi[currentIndex];

                        String? sonuc = await showDialog<String>(
                          context: context,
                          barrierDismissible: false,
                          builder: (context) => AlertDialog(
                            backgroundColor: AppColors.dialogBackground,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(16),
                            ),
                            title: Text(
                              "${currentIndex + 1} / ${mesajListesi.length}",
                              style: TextStyle(color: AppColors.dialogTitle),
                            ),
                            content: Column(
                              mainAxisSize: MainAxisSize.min,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  "${kisi['adi']} ${kisi['soyadi']}",
                                  style: TextStyle(
                                    fontSize: 18,
                                    fontWeight: FontWeight.bold,
                                    color: AppColors.textPrimary,
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  "📞 ${kisi['telefon']}",
                                  style: TextStyle(
                                    color: AppColors.textSecondary,
                                  ),
                                ),
                                Text(
                                  "⏰ ${kisi['toplamSaat']} saat (${kisi['gunSayisi']} gün)",
                                  style: TextStyle(
                                    color: AppColors.textSecondary,
                                  ),
                                ),
                                const SizedBox(height: 16),
                                Container(
                                  padding: const EdgeInsets.all(8),
                                  decoration: BoxDecoration(
                                    color: AppColors.primaryLight.withOpacity(
                                      0.3,
                                    ),
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                  child: Text(
                                    "WhatsApp açılacak, mesajı gönderip geri dönün",
                                    style: TextStyle(
                                      fontSize: 12,
                                      color: AppColors.textPrimary,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            actions: [
                              TextButton(
                                onPressed: () =>
                                    Navigator.pop(context, 'iptal'),
                                child: Text(
                                  "İptal",
                                  style: TextStyle(
                                    color: AppColors.dialogCancelButtonText,
                                  ),
                                ),
                              ),
                              TextButton(
                                onPressed: () => Navigator.pop(context, 'atla'),
                                child: Text(
                                  "Atla",
                                  style: TextStyle(color: Colors.orange),
                                ),
                              ),
                              ElevatedButton.icon(
                                onPressed: () =>
                                    Navigator.pop(context, 'gonder'),
                                icon: const Icon(Icons.send),
                                label: const Text("WhatsApp Aç"),
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: AppColors.whatsapp,
                                  foregroundColor: Colors.white,
                                ),
                              ),
                            ],
                          ),
                        );

                        if (sonuc == 'iptal' || sonuc == null) {
                          break;
                        }

                        if (sonuc == 'atla') {
                          bool? atlaOnay = await showDialog<bool>(
                            context: context,
                            builder: (context) => AlertDialog(
                              backgroundColor: AppColors.dialogBackground,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(16),
                              ),
                              title: Row(
                                children: [
                                  Icon(
                                    Icons.warning_amber_rounded,
                                    color: Colors.orange,
                                  ),
                                  const SizedBox(width: 8),
                                  Text(
                                    "Bu kişiyi atlamak\nistediğinizden\nemin misiniz?",
                                    style: TextStyle(
                                      color: AppColors.dialogTitle,
                                    ),
                                  ),
                                ],
                              ),
                              content: Text(
                                "${kisi['adi']} ${kisi['soyadi']} için mesaj gönderilmeyecek.",
                                style: TextStyle(color: AppColors.textPrimary),
                              ),
                              actions: [
                                TextButton(
                                  onPressed: () =>
                                      Navigator.pop(context, false),
                                  child: Text(
                                    "Vazgeç",
                                    style: TextStyle(
                                      color: AppColors.dialogCancelButtonText,
                                    ),
                                  ),
                                ),
                                ElevatedButton(
                                  onPressed: () => Navigator.pop(context, true),
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: Colors.orange,
                                    foregroundColor: Colors.white,
                                  ),
                                  child: const Text("Evet, Atla"),
                                ),
                              ],
                            ),
                          );

                          if (atlaOnay == true) {
                            currentIndex++;
                            continue;
                          }
                          continue;
                        }

                        if (sonuc == 'gonder') {
                          final whatsappUrl = Uri.parse(
                            'https://wa.me/${kisi['telefon']}?text=${Uri.encodeComponent(kisi['mesaj'])}',
                          );

                          try {
                            await launchUrl(
                              whatsappUrl,
                              mode: LaunchMode.externalApplication,
                            );
                            basarili++;
                            currentIndex++;
                          } catch (e) {
                            print("❌ Hata: $e");
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Row(
                                  children: [
                                    const Icon(
                                      Icons.error_outline,
                                      color: Colors.white,
                                    ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Text("WhatsApp açılamadı: $e"),
                                    ),
                                  ],
                                ),
                                backgroundColor: AppColors.error,
                                behavior: SnackBarBehavior.floating,
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(10),
                                ),
                              ),
                            );
                            break;
                          }
                        }
                      }

                      showDialog(
                        context: context,
                        builder: (context) => AlertDialog(
                          backgroundColor: AppColors.dialogBackground,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(16),
                          ),
                          title: Text(
                            "✅ Tamamlandı",
                            style: TextStyle(
                              color: AppColors.dialogTitle,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          content: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                "$basarili / ${mesajListesi.length}",
                                style: TextStyle(
                                  fontSize: 32,
                                  fontWeight: FontWeight.bold,
                                  color: AppColors.whatsapp,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                "kişiye mesaj gönderildi",
                                style: TextStyle(color: AppColors.textPrimary),
                              ),
                              const SizedBox(height: 16),
                              Text(
                                "Sadece ONAYLANAN mesailer gönderildi",
                                style: TextStyle(
                                  fontSize: 12,
                                  color: AppColors.textSecondary,
                                ),
                              ),
                            ],
                          ),
                          actions: [
                            ElevatedButton(
                              onPressed: () => Navigator.pop(context),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppColors.primary,
                                foregroundColor: AppColors.textOnGold,
                              ),
                              child: const Text("Tamam"),
                            ),
                          ],
                        ),
                      );
                    } catch (e) {
                      print("🔴 HATA: $e");
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Row(
                            children: [
                              const Icon(
                                Icons.error_outline,
                                color: Colors.white,
                              ),
                              const SizedBox(width: 12),
                              Expanded(child: Text("Hata: $e")),
                            ],
                          ),
                          backgroundColor: AppColors.error,
                          behavior: SnackBarBehavior.floating,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      );
                    }
                  }

                  // ============================================
                  // RAPOR ÇEK - MP FİLTRELİ
                  // Not: raporOlustur() fonksiyonu zaten MP bazlı filtreleme yapıyor
                  // ============================================
                } else if (value == "rapor_cek") {
                  DateTime? baslangic;
                  DateTime? bitis;

                  await showDialog(
                    context: context,
                    builder: (context) => StatefulBuilder(
                      builder: (context, setStateDialog) => AlertDialog(
                        backgroundColor: AppColors.dialogBackground,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                        title: Text(
                          "Rapor Oluştur",
                          style: TextStyle(
                            color: AppColors.dialogTitle,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        content: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            // ✅ MP BAZLI AÇIKLAMA
                            Text(
                              currentUserMp == "OFİS"
                                  ? "Tüm mavi yaka personelinin mesai raporu oluşturulacak"
                                  : "Sadece $currentUserMp personelinin mesai raporu oluşturulacak",
                              style: TextStyle(
                                fontSize: 14,
                                color: AppColors.textSecondary,
                              ),
                            ),
                            const SizedBox(height: 20),

                            // Başlangıç Tarihi Seçimi
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                border: Border.all(
                                  color: AppColors.borderLight,
                                ),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: InkWell(
                                onTap: () async {
                                  DateTime? picked = await showDatePicker(
                                    context: context,
                                    initialDate: DateTime.now(),
                                    firstDate: DateTime(2020),
                                    lastDate: DateTime(2100),
                                    builder: (context, child) {
                                      return Theme(
                                        data: Theme.of(context).copyWith(
                                          colorScheme: ColorScheme.light(
                                            primary: AppColors.primary,
                                            onPrimary: AppColors.textOnGold,
                                          ),
                                        ),
                                        child: child!,
                                      );
                                    },
                                  );
                                  if (picked != null) {
                                    setStateDialog(() {
                                      baslangic = picked;
                                    });
                                  }
                                },
                                child: Row(
                                  mainAxisAlignment:
                                      MainAxisAlignment.spaceBetween,
                                  children: [
                                    Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          "Başlangıç Tarihi",
                                          style: TextStyle(
                                            fontSize: 12,
                                            color: AppColors.textSecondary,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          baslangic == null
                                              ? "Tarih Seç"
                                              : "${baslangic!.day}.${baslangic!.month}.${baslangic!.year}",
                                          style: TextStyle(
                                            fontSize: 16,
                                            fontWeight: FontWeight.bold,
                                            color: AppColors.textPrimary,
                                          ),
                                        ),
                                      ],
                                    ),
                                    Icon(
                                      Icons.calendar_today,
                                      color: AppColors.primary,
                                    ),
                                  ],
                                ),
                              ),
                            ),
                            const SizedBox(height: 16),

                            // Bitiş Tarihi Seçimi
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                border: Border.all(
                                  color: AppColors.borderLight,
                                ),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: InkWell(
                                onTap: () async {
                                  DateTime? picked = await showDatePicker(
                                    context: context,
                                    initialDate: baslangic ?? DateTime.now(),
                                    firstDate: baslangic ?? DateTime(2020),
                                    lastDate: DateTime(2100),
                                    builder: (context, child) {
                                      return Theme(
                                        data: Theme.of(context).copyWith(
                                          colorScheme: ColorScheme.light(
                                            primary: AppColors.primary,
                                            onPrimary: AppColors.textOnGold,
                                          ),
                                        ),
                                        child: child!,
                                      );
                                    },
                                  );
                                  if (picked != null) {
                                    setStateDialog(() {
                                      bitis = picked;
                                    });
                                  }
                                },
                                child: Row(
                                  mainAxisAlignment:
                                      MainAxisAlignment.spaceBetween,
                                  children: [
                                    Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          "Bitiş Tarihi",
                                          style: TextStyle(
                                            fontSize: 12,
                                            color: AppColors.textSecondary,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          bitis == null
                                              ? "Tarih Seç"
                                              : "${bitis!.day}.${bitis!.month}.${bitis!.year}",
                                          style: TextStyle(
                                            fontSize: 16,
                                            fontWeight: FontWeight.bold,
                                            color: AppColors.textPrimary,
                                          ),
                                        ),
                                      ],
                                    ),
                                    Icon(
                                      Icons.calendar_today,
                                      color: AppColors.primary,
                                    ),
                                  ],
                                ),
                              ),
                            ),

                            // Tarih aralığı bilgisi
                            if (baslangic != null && bitis != null)
                              Container(
                                margin: const EdgeInsets.only(top: 16),
                                padding: const EdgeInsets.all(8),
                                decoration: BoxDecoration(
                                  color: AppColors.primaryLight.withOpacity(
                                    0.3,
                                  ),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Row(
                                  children: [
                                    Icon(
                                      Icons.info_outline,
                                      size: 16,
                                      color: AppColors.primary,
                                    ),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: Text(
                                        "${bitis!.difference(baslangic!).inDays + 1} gün arası rapor",
                                        style: TextStyle(
                                          fontSize: 12,
                                          color: AppColors.textPrimary,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                          ],
                        ),
                        actions: [
                          TextButton(
                            onPressed: () => Navigator.pop(context),
                            child: Text(
                              "İptal",
                              style: TextStyle(
                                color: AppColors.dialogCancelButtonText,
                              ),
                            ),
                          ),
                          ElevatedButton(
                            onPressed: baslangic != null && bitis != null
                                ? () async {
                                    // ✅ Önce KAYIT olanları kontrol et
                                    final onaysizKayitlar =
                                        await _onaysizMesaileriGetir(
                                          baslangic: baslangic!,
                                          bitis: bitis!,
                                        );

                                    if (onaysizKayitlar.isNotEmpty) {
                                      final devamEt = await showDialog<bool>(
                                        context: context,
                                        builder: (ctx) => AlertDialog(
                                          backgroundColor:
                                              AppColors.dialogBackground,
                                          shape: RoundedRectangleBorder(
                                            borderRadius: BorderRadius.circular(
                                              16,
                                            ),
                                          ),
                                          title: Row(
                                            children: [
                                              const Icon(
                                                Icons.warning_amber_rounded,
                                                color: Colors.orange,
                                                size: 28,
                                              ),
                                              const SizedBox(width: 8),
                                              Text(
                                                "Onaysız Mesai Var!",
                                                style: TextStyle(
                                                  color: AppColors.dialogTitle,
                                                  fontWeight: FontWeight.bold,
                                                ),
                                              ),
                                            ],
                                          ),
                                          content: SizedBox(
                                            width: double.maxFinite,
                                            child: Column(
                                              mainAxisSize: MainAxisSize.min,
                                              crossAxisAlignment:
                                                  CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  "Seçilen tarih aralığında ${onaysizKayitlar.length} adet henüz onaylanmamış mesai kaydı bulunmaktadır.\n\n"
                                                  "Bu kayıtlar rapora dahil edilmeyecektir. Yine de devam edilsin mi?",
                                                  style: TextStyle(
                                                    color:
                                                        AppColors.textPrimary,
                                                    fontSize: 14,
                                                    height: 1.5,
                                                  ),
                                                ),
                                                const SizedBox(height: 12),
                                                ConstrainedBox(
                                                  constraints:
                                                      const BoxConstraints(
                                                        maxHeight: 250,
                                                      ),
                                                  child: ListView(
                                                    shrinkWrap: true,
                                                    children: [
                                                      for (final kayit
                                                          in onaysizKayitlar
                                                              .take(15))
                                                        Builder(
                                                          builder: (_) {
                                                            final ts =
                                                                kayit['tarih'];
                                                            final DateTime
                                                            tarihDt = ts
                                                                    is Timestamp
                                                                ? ts.toDate()
                                                                : DateTime.now();
                                                            final tarihStr =
                                                                "${tarihDt.day.toString().padLeft(2, '0')}.${tarihDt.month.toString().padLeft(2, '0')}.${tarihDt.year}";
                                                            return Padding(
                                                              padding:
                                                                  const EdgeInsets.symmetric(
                                                                    vertical:
                                                                        2,
                                                                  ),
                                                              child: Text(
                                                                "${kayit['adSoyad']} — $tarihStr",
                                                                style: TextStyle(
                                                                  color: AppColors
                                                                      .textPrimary,
                                                                  fontSize: 13,
                                                                ),
                                                              ),
                                                            );
                                                          },
                                                        ),
                                                    ],
                                                  ),
                                                ),
                                                if (onaysizKayitlar.length >
                                                    15)
                                                  Padding(
                                                    padding:
                                                        const EdgeInsets.only(
                                                          top: 6,
                                                        ),
                                                    child: Text(
                                                      "... ve ${onaysizKayitlar.length - 15} kayıt daha",
                                                      style: TextStyle(
                                                        color: AppColors
                                                            .textSecondary,
                                                        fontSize: 12,
                                                      ),
                                                    ),
                                                  ),
                                              ],
                                            ),
                                          ),
                                          actions: [
                                            TextButton(
                                              onPressed: () =>
                                                  Navigator.pop(ctx, false),
                                              child: Text(
                                                "İptal",
                                                style: TextStyle(
                                                  color: AppColors
                                                      .dialogCancelButtonText,
                                                ),
                                              ),
                                            ),
                                            ElevatedButton(
                                              onPressed: () =>
                                                  Navigator.pop(ctx, true),
                                              style: ElevatedButton.styleFrom(
                                                backgroundColor: Colors.orange,
                                                foregroundColor: Colors.white,
                                              ),
                                              child: const Text(
                                                "Yine de Oluştur",
                                              ),
                                            ),
                                          ],
                                        ),
                                      );

                                      if (devamEt != true)
                                        return; // İptal edildi
                                    }

                                    Navigator.pop(
                                      context,
                                    ); // Tarih seçim dialogunu kapat
                                  }
                                : null,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.primary,
                              foregroundColor: AppColors.textOnGold,
                            ),
                            child: const Text("Raporu Oluştur"),
                          ),
                        ],
                      ),
                    ),
                  );

                  if (baslangic != null && bitis != null) {
                    if (baslangic!.isAfter(bitis!)) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Row(
                            children: const [
                              Icon(Icons.error_outline, color: Colors.white),
                              SizedBox(width: 12),
                              Expanded(
                                child: Text(
                                  "Başlangıç tarihi, bitiş tarihinden sonra olamaz!",
                                ),
                              ),
                            ],
                          ),
                          backgroundColor: AppColors.error,
                          behavior: SnackBarBehavior.floating,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      );
                      return;
                    }

                    // ✅ Excel rapor oluştur
                    // raporOlustur() fonksiyonu zaten MP bazlı filtreleme yapıyor
                    await raporOlustur(baslangic: baslangic!, bitis: bitis!);

                    if (mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Row(
                            children: const [
                              Icon(Icons.check_circle, color: Colors.white),
                              SizedBox(width: 12),
                              Expanded(
                                child: Text(
                                  "Rapor hazırlandı ve paylaşım ekranı açıldı.",
                                ),
                              ),
                            ],
                          ),
                          backgroundColor: AppColors.success,
                          behavior: SnackBarBehavior.floating,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      );
                    }
                  } else {
                    if (mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Row(
                            children: const [
                              Icon(Icons.info_outline, color: Colors.white),
                              SizedBox(width: 12),
                              Expanded(
                                child: Text(
                                  "Lütfen başlangıç ve bitiş tarihlerini seçin!",
                                ),
                              ),
                            ],
                          ),
                          backgroundColor: AppColors.info,
                          behavior: SnackBarBehavior.floating,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      );
                    }
                  }
                  // ============================================
                  // EXCEL YÜKLE
                  // ============================================
                } else if (value == "yükle") {
                  try {
                    // ✅ 1. Excel dosyası seç
                    final result = await FilePicker.platform.pickFiles(
                      type: FileType.custom,
                      allowedExtensions: ['xlsx', 'xls'],
                      withData: true,
                    );

                    if (result == null) {
                      return;
                    }

                    final file = result.files.single;

                    // ✅ Web için bytes, mobile için path kontrolü
                    final bytes =
                        file.bytes ??
                        (file.path != null
                            ? await File(file.path!).readAsBytes()
                            : null);

                    if (bytes == null) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Row(
                            children: const [
                              Icon(Icons.error_outline, color: Colors.white),
                              SizedBox(width: 12),
                              Text("Dosya okunamadı!"),
                            ],
                          ),
                          backgroundColor: AppColors.error,
                        ),
                      );
                      return;
                    }

                    // ✅ Dosya uzantısı kontrolü
                    final extension = file.extension?.toLowerCase();
                    if (extension != 'xlsx' && extension != 'xls') {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Row(
                            children: const [
                              Icon(Icons.error_outline, color: Colors.white),
                              SizedBox(width: 12),
                              Text(
                                "Lütfen sadece Excel dosyası (.xlsx veya .xls) seçin!",
                              ),
                            ],
                          ),
                          backgroundColor: AppColors.error,
                        ),
                      );
                      return;
                    }

                    // ✅ 2. Loading göster
                    showDialog(
                      context: context,
                      barrierDismissible: false,
                      builder: (context) => Center(
                        child: Container(
                          padding: const EdgeInsets.all(24),
                          decoration: BoxDecoration(
                            color: AppColors.dialogBackground,
                            borderRadius: BorderRadius.circular(16),
                          ),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              CircularProgressIndicator(
                                valueColor: AlwaysStoppedAnimation<Color>(
                                  AppColors.primary,
                                ),
                              ),
                              const SizedBox(height: 16),
                              Text(
                                "Excel yükleniyor...",
                                style: TextStyle(
                                  color: AppColors.textPrimary,
                                  fontSize: 16,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    );

                    // ✅ 3. Excel oku
                    final excel = ex.Excel.decodeBytes(bytes);

                    if (excel.tables.isEmpty) {
                      Navigator.pop(context);
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text("Excel dosyası boş!"),
                          backgroundColor: AppColors.error,
                        ),
                      );
                      return;
                    }

                    final sheet = excel.sheets.values.first;

                    if (sheet.maxRows < 3) {
                      Navigator.pop(context);
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text("Excel dosyasında yeterli veri yok!"),
                          backgroundColor: AppColors.error,
                        ),
                      );
                      return;
                    }

                    final firestore = FirebaseFirestore.instance;
                    final user = FirebaseAuth.instance.currentUser;

                    if (user == null) {
                      Navigator.pop(context);
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text("Kullanıcı oturumu bulunamadı!"),
                          backgroundColor: AppColors.error,
                        ),
                      );
                      return;
                    }

                    int yuklenenSayisi = 0;
                    int atlanSayisi = 0;
                    List<String> hatalar = [];
                    List<String> listeDisiUyarilar = [];

                    print("📊 Excel işleme başlıyor...");
                    print("   Toplam satır: ${sheet.maxRows}");

                    // ✅ 5. 3. satırdan başla (index 2 - çünkü 0 ve 1 başlık)
                    for (int i = 2; i < sheet.maxRows; i++) {
                      try {
                        final row = sheet.rows[i];

                        if (row.isEmpty) {
                          print("⚠️ Satır ${i + 1}: Boş satır atlandı");
                          atlanSayisi++;
                          continue;
                        }

                        // ✅ Güvenli veri çekme
                        String getCell(int index) {
                          if (index >= row.length) return "";
                          final cell = row[index];
                          if (cell == null || cell.value == null) return "";
                          return cell.value.toString().trim();
                        }

                        String tarihStr = getCell(0); // A - TARİH
                        String sicilNo = getCell(1); // B - SİCİL NO
                        String vardiyaBas = getCell(6); // E - VARDİYA BAŞLAMA
                        String vardiyaBit = getCell(7); // F - VARDİYA BİTİŞ
                        String mesaiBas = getCell(8); // G - MESAİ BAŞLAMA
                        String mesaiBit = getCell(9); // H - MESAİ BİTİŞ
                        String sure = getCell(10); // I - SÜRE
                        String aciklamaRaw = getCell(11); // J - AÇIKLAMA

                        print("\n🔍 Satır ${i + 1}:");
                        print("   Tarih: '$tarihStr'");
                        print("   Sicil: '$sicilNo'");
                        print("   Mesai Baş: '$mesaiBas'");
                        print("   Mesai Bit: '$mesaiBit'");

                        if (tarihStr.isEmpty || tarihStr == "null") {
                          print(
                            "📍 Satır ${i + 1} boş (Tarih yok). Okuma sonlandırıldı.",
                          );
                          break; // Döngüyü tamamen bitir, uygulamanın çökmesini engelle.
                        }
                        // ✅ Boş satırları atla (sadece tarih kontrolü)
                        if (tarihStr.isEmpty) {
                          print("   ⚠️ Tarih boş, atlandı");
                          atlanSayisi++;
                          continue;
                        }

                        // ✅ HAFTA TATİLİ veya KISA DÖNÜŞ durumlarını ARTIK ATLAMIYORUZ
                        // Bunları da ekleyeceğiz ama vardiya formatı farklı olacak

                        // ✅ 6. Tarih parse et
                        DateTime? tarih;

                        try {
                          // 1. Veriyi temizle ve null kontrolü yap
                          String rawValue = tarihStr.toString().trim();

                          if (rawValue.isEmpty || rawValue == "null") {
                            print(
                              "📍 Satır ${i + 1}: Tarih hücresi boş, döngü kırılıyor.",
                            );
                            break; // Önceki mesajda konuştuğumuz gibi döngüyü kırıyoruz
                          }

                          // 2. Format kontrolü ve Parçalama
                          // Excel bazen '18.02.2026 00:00:00' şeklinde de döndürebilir,
                          // bu yüzden sadece ilk parçayı (tarihi) alalım.
                          String datePart = rawValue.split(" ")[0];
                          final parts = datePart.split(".");

                          if (parts.length == 3) {
                            int gun = int.parse(parts[0]);
                            int ay = int.parse(parts[1]);
                            int yil = int.parse(parts[2]);

                            tarih = DateTime.utc(yil, ay, gun);

                            print("✅ Başarılı: ${tarih.toString()}");
                          } else {
                            // Eğer nokta ile ayrılmamışsa, Excel'in kendi sayısal tarih formatı (45231.0) olabilir
                            // Bu durumda DateTime.tryParse deneyebiliriz
                            tarih = DateTime.tryParse(rawValue);
                          }
                        } catch (e) {
                          print(
                            "❌ Parse hatası (Satır ${i + 1}): $e | Gelen veri: '$tarihStr'",
                          );
                          hatalar.add(
                            "Satır ${i + 1}: Tarih formatı hatalı ($tarihStr)",
                          );
                          atlanSayisi++;
                          continue;
                        }

                        // 3. Final Check
                        if (tarih == null) {
                          print(
                            "⚠️ Tarih oluşturulamadı, atlanıyor. Gelen: '$tarihStr'",
                          );
                          atlanSayisi++;
                          continue;
                        }

                        // ✅ 7. Neden değerini oku ve listeyle karşılaştır
                        String aciklama = aciklamaRaw
                            .replaceAll('"', '')
                            .trim();

                        if (aciklama.isNotEmpty &&
                            !mesaiNedenleri.contains(aciklama)) {
                          listeDisiUyarilar.add(
                            "${i + 1}. satırda listede olmayan değer: $aciklama",
                          );
                        }

                        print("   Açıklama: '$aciklama'");

                        // ✅ 8. Vardiya string oluştur
                        String vardiya;

                        // HAFTA TATİLİ veya KISA DÖNÜŞ durumunda E ve F'yi birleştir
                        if (vardiyaBas.toUpperCase().contains("HAFTA") ||
                            vardiyaBas.toUpperCase().contains("RESMİ") ||
                            vardiyaBas.toUpperCase().contains("KISA") ||
                            vardiyaBas.toUpperCase().contains("CUMARTESİ")) {
                          // E ve F'yi boşlukla birleştir
                          vardiya = "$vardiyaBas $vardiyaBit".trim();
                          print("   Vardiya (Özel): '$vardiya'");
                        } else {
                          // Normal durum: E-F formatında
                          vardiya = "$vardiyaBas-$vardiyaBit";
                          print("   Vardiya (Normal): '$vardiya'");
                        }

                        // ✅ 9. Kullanıcı UID'sini sicil numarasından bul
                        String targetUserId = "";

                        if (sicilNo.isEmpty) {
                          print("   ❌ Sicil numarası boş, atlanıyor");
                          hatalar.add("Satır ${i + 1}: Sicil numarası boş");
                          atlanSayisi++;
                          continue;
                        }

                        // ✅ Sicil numarasını temizle (baştaki 0'ları kaldır)
                        String cleanedSicil = sicilNo.replaceFirst(
                          RegExp(r'^0+'),
                          '',
                        );
                        if (cleanedSicil.isEmpty) cleanedSicil = "0";

                        print(
                          "   🔍 Sicil aranıyor: Excel='$sicilNo', Temizlenmiş='$cleanedSicil'",
                        );

                        // ✅ Önce temizlenmiş string olarak ara
                        QuerySnapshot userQuery = await firestore
                            .collection('users')
                            .where('sicil', isEqualTo: cleanedSicil)
                            .limit(1)
                            .get();

                        print(
                          "      → String ($cleanedSicil) ile arama: ${userQuery.docs.length} sonuç",
                        );

                        // Bulunamadıysa int olarak dene
                        if (userQuery.docs.isEmpty) {
                          try {
                            int sicilInt = int.parse(cleanedSicil);
                            print("      → Int'e çevrildi: $sicilInt");

                            userQuery = await firestore
                                .collection('users')
                                .where('sicil', isEqualTo: sicilInt)
                                .limit(1)
                                .get();

                            print(
                              "      → Int ($sicilInt) ile arama: ${userQuery.docs.length} sonuç",
                            );
                          } catch (e) {
                            print("      → Int parse hatası: $e");
                          }
                        }

                        // Hala bulunamadıysa orijinal sicil ile dene
                        if (userQuery.docs.isEmpty && sicilNo != cleanedSicil) {
                          print(
                            "      → Orijinal sicil ($sicilNo) deneniyor...",
                          );

                          // String olarak
                          userQuery = await firestore
                              .collection('users')
                              .where('sicil', isEqualTo: sicilNo)
                              .limit(1)
                              .get();

                          print(
                            "      → String ($sicilNo) ile arama: ${userQuery.docs.length} sonuç",
                          );

                          // Int olarak
                          if (userQuery.docs.isEmpty) {
                            try {
                              int sicilInt = int.parse(sicilNo);
                              userQuery = await firestore
                                  .collection('users')
                                  .where('sicil', isEqualTo: sicilInt)
                                  .limit(1)
                                  .get();
                              print(
                                "      → Int ($sicilInt) ile arama: ${userQuery.docs.length} sonuç",
                              );
                            } catch (e) {
                              print("      → Int parse hatası: $e");
                            }
                          }
                        }

                        if (userQuery.docs.isNotEmpty) {
                          targetUserId = userQuery.docs.first.id;
                          final userData =
                              userQuery.docs.first.data()
                                  as Map<String, dynamic>;
                          final foundSicil = userData['sicil'];
                          final userName =
                              "${userData['adi'] ?? ''} ${userData['soyadi'] ?? ''}"
                                  .trim();

                          print("   ✅ Kullanıcı bulundu!");
                          print(
                            "      Firestore sicil: $foundSicil (${foundSicil.runtimeType})",
                          );
                          print("      UID: $targetUserId");
                          print("      İsim: $userName");
                        } else {
                          print(
                            "   ❌ Sicil '$sicilNo' (temizlenmiş: '$cleanedSicil') hiçbir formatta bulunamadı",
                          );
                          hatalar.add(
                            "Satır ${i + 1}: Sicil $sicilNo bulunamadı",
                          );
                          atlanSayisi++;
                          continue;
                        }

                        // ✅ 10. Firebase'e ekle
                        print("   💾 Firebase'e ekleniyor...");

                        await firestore.collection("mesailer").add({
                          "aciklama": aciklama,
                          "calismaSuresi": sure,
                          "createdAt": FieldValue.serverTimestamp(),
                          "mesaiBaslangic": mesaiBas,
                          "mesaiBitis": mesaiBit,
                          "onayDurumu": "ONAYLANDI",
                          "tarih": Timestamp.fromDate(
                            DateTime(tarih.year, tarih.month, tarih.day),
                          ),
                          "userId": targetUserId,
                          "vardiya": vardiya,
                        });

                        print("   ✅ Firebase'e eklendi!");
                        yuklenenSayisi++;
                      } catch (e, stackTrace) {
                        print("❌ Satır ${i + 1} hatası: $e");
                        print("   Stack trace: $stackTrace");
                        hatalar.add("Satır ${i + 1}: $e");
                        atlanSayisi++;
                      }
                    }

                    // ✅ Loading kapat
                    Navigator.pop(context);

                    print("\n📊 İşlem tamamlandı:");
                    print("   Yüklenen: $yuklenenSayisi");
                    print("   Atlanan: $atlanSayisi");
                    print("   Hata sayısı: ${hatalar.length}");

                    // ✅ Sonuç göster
                    showDialog(
                      context: context,
                      builder: (context) => AlertDialog(
                        backgroundColor: AppColors.dialogBackground,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                        title: Text(
                          "✅ Excel Yüklendi",
                          style: TextStyle(
                            color: AppColors.dialogTitle,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        content: SingleChildScrollView(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                "✅ Yüklenen: $yuklenenSayisi kayıt",
                                style: TextStyle(
                                  color: AppColors.success,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 16,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                "⚠️ Atlanan: $atlanSayisi satır",
                                style: TextStyle(
                                  color: AppColors.warning,
                                  fontSize: 14,
                                ),
                              ),
                              if (hatalar.isNotEmpty) ...[
                                const SizedBox(height: 12),
                                Text(
                                  "Hatalar:",
                                  style: TextStyle(
                                    color: AppColors.error,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Container(
                                  constraints: BoxConstraints(maxHeight: 200),
                                  child: SingleChildScrollView(
                                    child: Text(
                                      hatalar.join("\n"),
                                      style: TextStyle(
                                        color: AppColors.textSecondary,
                                        fontSize: 12,
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                              if (listeDisiUyarilar.isNotEmpty) ...[
                                const SizedBox(height: 12),
                                Text(
                                  "Listede Olmayan Nedenler:",
                                  style: TextStyle(
                                    color: AppColors.warning,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Container(
                                  constraints: BoxConstraints(maxHeight: 200),
                                  child: SingleChildScrollView(
                                    child: Text(
                                      listeDisiUyarilar.join("\n"),
                                      style: TextStyle(
                                        color: AppColors.textSecondary,
                                        fontSize: 12,
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                        actions: [
                          ElevatedButton(
                            onPressed: () {
                              Navigator.pop(context);
                              // Takvimi yenile
                              if (selectedUser != null) {
                                _loadUserMesailer(selectedUser!);
                              } else if (currentUserUid != null) {
                                _loadUserMesailer(currentUserUid!);
                              }
                            },
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.primary,
                              foregroundColor: AppColors.textOnGold,
                            ),
                            child: const Text("Tamam"),
                          ),
                        ],
                      ),
                    );
                  } catch (e, stackTrace) {
                    // Hata durumunda loading'i kapat
                    if (Navigator.canPop(context)) {
                      Navigator.pop(context);
                    }

                    print("🔴 EXCEL YÜKLEME HATASI: $e");
                    print("Stack trace: $stackTrace");

                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Row(
                          children: [
                            const Icon(
                              Icons.error_outline,
                              color: Colors.white,
                            ),
                            const SizedBox(width: 12),
                            Expanded(child: Text("Hata oluştu: $e")),
                          ],
                        ),
                        backgroundColor: AppColors.error,
                        behavior: SnackBarBehavior.floating,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                    );
                  }
                }
              },
              itemBuilder: (context) {
                final currentUserEmail =
                    FirebaseAuth.instance.currentUser?.email ?? '';
                return [
                  PopupMenuItem(
                    value: "son_tarih",
                    child: ListTile(
                      dense: true,
                      leading: Icon(
                        Icons.star,
                        color: AppColors.primary, // ✅ Altın
                      ),
                      title: Text(
                        "Son Tarih",
                        style: TextStyle(color: AppColors.textPrimary), // ✅
                      ),
                    ),
                  ),
                  PopupMenuItem(
                    value: "bildirim",
                    child: ListTile(
                      dense: true,
                      leading: Icon(
                        Icons.notifications,
                        color: AppColors.info, // ✅ Orta gri
                      ),
                      title: Text(
                        "Bildirim Gönder",
                        style: TextStyle(color: AppColors.textPrimary), // ✅
                      ),
                    ),
                  ),
                  PopupMenuItem(
                    value: "rapor_cek",
                    child: ListTile(
                      dense: true,
                      leading: Icon(
                        Icons.file_download,
                        color: AppColors.selected, // ✅ Altın
                      ),
                      title: Text(
                        "Rapor Çek",
                        style: TextStyle(color: AppColors.textPrimary), // ✅
                      ),
                    ),
                  ),
                  if (currentUserEmail == 'fatihcelik@mesaitakip.com')
                    PopupMenuItem(
                      value: "yükle",
                      child: ListTile(
                        dense: true,
                        leading: Icon(
                          Icons.cloud_upload,
                          color: AppColors.info,
                        ),
                        title: Text(
                          "Yükle",
                          style: TextStyle(color: AppColors.textPrimary),
                        ),
                      ),
                    ),
                ];
              },
            ),
        ],
      ),

      body: Stack(
        children: [
          // Scrollable içerik
          Padding(
            padding: const EdgeInsets.all(16.0),
            child: SingleChildScrollView(
              padding: const EdgeInsets.only(bottom: 20),
              child: Column(
                children: [
                  const SizedBox(height: 10),
                  // Takvim
                  Container(
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      color: AppColors.surface, // ✅ Beyaz
                      borderRadius: BorderRadius.circular(16),
                      boxShadow: [
                        BoxShadow(
                          color: AppColors.border.withOpacity(0.3), // ✅
                          blurRadius: 8,
                          offset: const Offset(0, 4),
                        ),
                      ],
                    ),
                    child: CalendarCarousel<Event>(
                      onDayPressed: (DateTime date, List<Event> events) {
                        setState(() {
                          _currentDate = date;
                        });
                      },
                      weekendTextStyle: TextStyle(color: AppColors.error), // ✅
                      locale: 'tr_TR',
                      thisMonthDayBorderColor: AppColors.border, // ✅
                      weekFormat: false,
                      markedDatesMap: _markedDateMap,
                      height: 400.0,
                      selectedDateTime: _currentDate,
                      selectedDayButtonColor: AppColors.primary, // ✅ Altın
                      customGridViewPhysics:
                          const NeverScrollableScrollPhysics(),
                      daysHaveCircularBorder: false,
                      showOnlyCurrentMonthDate: true,
                      pageScrollPhysics: const PageScrollPhysics(),
                      firstDayOfWeek: 1,
                      todayButtonColor: Colors.transparent,
                      todayBorderColor: AppColors.primary, // ✅ Altın
                      todayTextStyle: TextStyle(
                        color: AppColors.primary, // ✅ Altın
                        fontWeight: FontWeight.bold,
                      ),
                      customDayBuilder:
                          (
                            bool isSelectable,
                            int index,
                            bool isSelectedDay,
                            bool isToday,
                            bool isPrevMonthDay,
                            TextStyle textStyle,
                            bool isNextMonthDay,
                            bool isThisMonthDay,
                            DateTime day,
                          ) {
                            final events = _markedDateMap.getEvents(day);
                            if (events.isNotEmpty) {
                              Color bgColor;
                              if (events.any(
                                (e) => e.title == "MESAİ SON TARİHİ",
                              )) {
                                bgColor = const Color.fromARGB(255, 104, 0, 76);
                              } else if (events.any(
                                (e) => e.title == "ONAYLANDI",
                              )) {
                                bgColor = AppColors.onaylandi; // ✅ Altın (onay)
                              } else {
                                bgColor =
                                    AppColors.kayit; // ✅ Açık sarı (kayıt)
                              }

                              return Container(
                                decoration: BoxDecoration(
                                  color: bgColor,
                                  shape: BoxShape.circle,
                                ),
                                child: Center(
                                  child: Text(
                                    '${day.day}',
                                    style: TextStyle(
                                      color: bgColor == AppColors.kayit
                                          ? AppColors.textOnGold
                                          : Colors.white,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ),
                              );
                            }
                            return null;
                          },
                    ),
                  ),
                  const SizedBox(height: 12),
                  // Seçili etkinlik detayları
                  Builder(
                    builder: (context) {
                      final events = _markedDateMap.getEvents(_currentDate);
                      if (events.isEmpty) return const SizedBox.shrink();

                      return Column(
                        children: events.map((event) {
                          if (event.title == "MESAİ SON TARİHİ") {
                            return Container(
                              width: double.infinity,
                              margin: const EdgeInsets.symmetric(vertical: 4),
                              padding: const EdgeInsets.all(16),
                              decoration: BoxDecoration(
                                color: AppColors.primaryLight.withOpacity(0.3),
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: AppColors.primary),
                              ),
                              child: Text(
                                "MESAİ SON TARİHİ",
                                style: TextStyle(
                                  fontWeight: FontWeight.bold,
                                  fontSize: 16,
                                  color: AppColors.primary,
                                ),
                              ),
                            );
                          } else {
                            final data = jsonDecode(event.description ?? '{}');
                            return GestureDetector(
                              onTap: () {
                                showModalBottomSheet(
                                  context: context,
                                  backgroundColor: AppColors.dialogBackground,
                                  shape: const RoundedRectangleBorder(
                                    borderRadius: BorderRadius.vertical(
                                      top: Radius.circular(20),
                                    ),
                                  ),
                                  builder: (ctx) => Padding(
                                    padding: const EdgeInsets.all(24),
                                    child: Column(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        // Drag handle
                                        Container(
                                          height: 5,
                                          width: 60,
                                          margin: const EdgeInsets.only(
                                            bottom: 16,
                                          ),
                                          decoration: BoxDecoration(
                                            color: AppColors.divider,
                                            borderRadius: BorderRadius.circular(
                                              10,
                                            ),
                                          ),
                                        ),

                                        // Başlık
                                        Text(
                                          "Mesai İşlemleri",
                                          style: TextStyle(
                                            fontSize: 18,
                                            fontWeight: FontWeight.bold,
                                            color: AppColors.textPrimary,
                                          ),
                                        ),
                                        const SizedBox(height: 24),

                                        // Onayla butonu
                                        SizedBox(
                                          width: double.infinity,
                                          child: ElevatedButton.icon(
                                            onPressed: () async {
                                              Navigator.pop(ctx);

                                              final mesaiId = data["id"];

                                              bool? confirm = await showDialog(
                                                context: context,
                                                builder: (context) => AlertDialog(
                                                  backgroundColor: AppColors
                                                      .dialogBackground,
                                                  shape: RoundedRectangleBorder(
                                                    borderRadius:
                                                        BorderRadius.circular(
                                                          16,
                                                        ),
                                                  ),
                                                  title: Text(
                                                    "Mesaiyi Onayla",
                                                    style: TextStyle(
                                                      color:
                                                          AppColors.dialogTitle,
                                                      fontWeight:
                                                          FontWeight.bold,
                                                    ),
                                                  ),
                                                  content: Text(
                                                    "Bu mesaiyi onaylamak istediğinize emin misiniz?",
                                                    style: TextStyle(
                                                      color: AppColors
                                                          .dialogContent,
                                                    ),
                                                  ),
                                                  actions: [
                                                    TextButton(
                                                      onPressed: () =>
                                                          Navigator.pop(
                                                            context,
                                                            false,
                                                          ),
                                                      child: Text(
                                                        "İptal",
                                                        style: TextStyle(
                                                          color: AppColors
                                                              .dialogCancelButtonText,
                                                        ),
                                                      ),
                                                    ),
                                                    ElevatedButton(
                                                      onPressed: () =>
                                                          Navigator.pop(
                                                            context,
                                                            true,
                                                          ),
                                                      style:
                                                          ElevatedButton.styleFrom(
                                                            backgroundColor:
                                                                AppColors
                                                                    .success,
                                                            foregroundColor:
                                                                AppColors
                                                                    .textOnGold,
                                                          ),
                                                      child: const Text(
                                                        "Onayla",
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              );

                                              if (confirm == true &&
                                                  mesaiId != null) {
                                                await FirebaseFirestore.instance
                                                    .collection("mesailer")
                                                    .doc(mesaiId)
                                                    .update({
                                                      "onayDurumu": "ONAYLANDI",
                                                    });
                                                await _loadUserMesailer(
                                                  _isAdmin
                                                      ? selectedUser!
                                                      : currentUserUid!,
                                                );
                                                ScaffoldMessenger.of(
                                                  context,
                                                ).showSnackBar(
                                                  SnackBar(
                                                    content: Row(
                                                      children: const [
                                                        Icon(
                                                          Icons.check_circle,
                                                          color: Colors.white,
                                                        ),
                                                        SizedBox(width: 12),
                                                        Text("Mesai onaylandı"),
                                                      ],
                                                    ),
                                                    backgroundColor:
                                                        AppColors.success,
                                                    behavior: SnackBarBehavior
                                                        .floating,
                                                    shape: RoundedRectangleBorder(
                                                      borderRadius:
                                                          BorderRadius.circular(
                                                            10,
                                                          ),
                                                    ),
                                                  ),
                                                );
                                              }
                                            },
                                            icon: const Icon(
                                              Icons.check_circle_outline,
                                            ),
                                            label: const Text("Mesai Onayla"),
                                            style: ElevatedButton.styleFrom(
                                              backgroundColor:
                                                  AppColors.onaylandi,
                                              foregroundColor: Colors.white,
                                              padding:
                                                  const EdgeInsets.symmetric(
                                                    vertical: 14,
                                                  ),
                                              shape: RoundedRectangleBorder(
                                                borderRadius:
                                                    BorderRadius.circular(12),
                                              ),
                                            ),
                                          ),
                                        ),
                                        const SizedBox(height: 12),

                                        // Düzenle butonu
                                        SizedBox(
                                          width: double.infinity,
                                          child: ElevatedButton.icon(
                                            onPressed: () {
                                              Navigator.pop(ctx);
                                              _showMesaiDuzenleSheet(
                                                context,
                                                _currentDate,
                                                mesaiId: data["id"],
                                              );
                                            },
                                            icon: const Icon(
                                              Icons.edit_outlined,
                                            ),
                                            label: const Text("Düzenle"),
                                            style: ElevatedButton.styleFrom(
                                              backgroundColor:
                                                  AppColors.primary,
                                              foregroundColor:
                                                  AppColors.textOnGold,
                                              padding:
                                                  const EdgeInsets.symmetric(
                                                    vertical: 14,
                                                  ),
                                              shape: RoundedRectangleBorder(
                                                borderRadius:
                                                    BorderRadius.circular(12),
                                              ),
                                            ),
                                          ),
                                        ),
                                        const SizedBox(height: 12),

                                        // Sil butonu
                                        SizedBox(
                                          width: double.infinity,
                                          child: OutlinedButton.icon(
                                            onPressed: () async {
                                              Navigator.pop(ctx);

                                              final mesaiId = data["id"];

                                              bool? confirm = await showDialog(
                                                context: context,
                                                builder: (context) => AlertDialog(
                                                  backgroundColor: AppColors
                                                      .dialogBackground,
                                                  shape: RoundedRectangleBorder(
                                                    borderRadius:
                                                        BorderRadius.circular(
                                                          16,
                                                        ),
                                                  ),
                                                  title: Text(
                                                    "Mesaiyi Sil",
                                                    style: TextStyle(
                                                      color:
                                                          AppColors.dialogTitle,
                                                      fontWeight:
                                                          FontWeight.bold,
                                                    ),
                                                  ),
                                                  content: Text(
                                                    "Bu mesaiyi silmek istediğinize emin misiniz?",
                                                    style: TextStyle(
                                                      color: AppColors
                                                          .dialogContent,
                                                    ),
                                                  ),
                                                  actions: [
                                                    TextButton(
                                                      onPressed: () =>
                                                          Navigator.pop(
                                                            context,
                                                            false,
                                                          ),
                                                      child: Text(
                                                        "İptal",
                                                        style: TextStyle(
                                                          color: AppColors
                                                              .dialogCancelButtonText,
                                                        ),
                                                      ),
                                                    ),
                                                    ElevatedButton(
                                                      onPressed: () =>
                                                          Navigator.pop(
                                                            context,
                                                            true,
                                                          ),
                                                      style:
                                                          ElevatedButton.styleFrom(
                                                            backgroundColor:
                                                                AppColors.error,
                                                            foregroundColor:
                                                                Colors.white,
                                                          ),
                                                      child: const Text("Sil"),
                                                    ),
                                                  ],
                                                ),
                                              );

                                              if (confirm == true &&
                                                  mesaiId != null) {
                                                await FirebaseFirestore.instance
                                                    .collection("mesailer")
                                                    .doc(mesaiId)
                                                    .delete();
                                                await _loadUserMesailer(
                                                  _isAdmin
                                                      ? selectedUser!
                                                      : currentUserUid!,
                                                );
                                                ScaffoldMessenger.of(
                                                  context,
                                                ).showSnackBar(
                                                  SnackBar(
                                                    content: Row(
                                                      children: const [
                                                        Icon(
                                                          Icons.delete_outline,
                                                          color: Colors.white,
                                                        ),
                                                        SizedBox(width: 12),
                                                        Text("Mesai silindi"),
                                                      ],
                                                    ),
                                                    backgroundColor:
                                                        AppColors.error,
                                                    behavior: SnackBarBehavior
                                                        .floating,
                                                    shape: RoundedRectangleBorder(
                                                      borderRadius:
                                                          BorderRadius.circular(
                                                            10,
                                                          ),
                                                    ),
                                                  ),
                                                );
                                              }
                                            },
                                            icon: const Icon(
                                              Icons.delete_outline,
                                            ),
                                            label: const Text("Mesai Sil"),
                                            style: OutlinedButton.styleFrom(
                                              foregroundColor: AppColors.error,
                                              side: BorderSide(
                                                color: AppColors.error,
                                              ),
                                              padding:
                                                  const EdgeInsets.symmetric(
                                                    vertical: 14,
                                                  ),
                                              shape: RoundedRectangleBorder(
                                                borderRadius:
                                                    BorderRadius.circular(12),
                                              ),
                                            ),
                                          ),
                                        ),
                                        const SizedBox(height: 8),
                                      ],
                                    ),
                                  ),
                                );
                              },
                              child: Container(
                                width: double.infinity,
                                margin: const EdgeInsets.symmetric(vertical: 4),
                                padding: const EdgeInsets.all(16),
                                decoration: BoxDecoration(
                                  color: data["onayDurumu"] == "ONAYLANDI"
                                      ? Colors.green.withOpacity(0.15)
                                      : Colors.amber.withOpacity(0.15),
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(
                                    color: data["onayDurumu"] == "ONAYLANDI"
                                        ? Colors.green
                                        : Colors.amber,
                                  ),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    if ((data["vardiya"] ?? '').toString().isNotEmpty) ...[
                                      Container(
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 10,
                                          vertical: 4,
                                        ),
                                        margin: const EdgeInsets.only(bottom: 8),
                                        decoration: BoxDecoration(
                                          color: AppColors.primary.withValues(alpha: 0.15),
                                          borderRadius: BorderRadius.circular(20),
                                          border: Border.all(
                                            color: AppColors.primary.withValues(alpha: 0.4),
                                          ),
                                        ),
                                        child: Text(
                                          data["vardiya"].toString(),
                                          style: TextStyle(
                                            color: AppColors.primary,
                                            fontWeight: FontWeight.bold,
                                            fontSize: 13,
                                          ),
                                        ),
                                      ),
                                    ],
                                    Row(
                                      mainAxisAlignment:
                                          MainAxisAlignment.spaceBetween,
                                      children: [
                                        Expanded(
                                          child: Text(
                                            "Başlangıç: ${data["baslangic"] ?? "-"}",
                                            style: TextStyle(
                                              fontWeight: FontWeight.bold,
                                              color: AppColors.textPrimary,
                                            ),
                                          ),
                                        ),
                                        Expanded(
                                          child: Text(
                                            "Bitiş: ${data["bitis"] ?? "-"}",
                                            textAlign: TextAlign.end,
                                            style: TextStyle(
                                              fontWeight: FontWeight.bold,
                                              color: AppColors.textPrimary,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 8),
                                    Row(
                                      mainAxisAlignment:
                                          MainAxisAlignment.spaceBetween,
                                      children: [
                                        Flexible(
                                          child: Text(
                                            "Mesai Süresi: ${data["sure"] ?? "-"}",
                                            style: TextStyle(
                                              fontWeight: FontWeight.bold,
                                              color: AppColors.textPrimary,
                                            ),
                                            overflow: TextOverflow.ellipsis,
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 8),
                                    Text(
                                      "Neden: ${data["aciklama"] ?? "-"}",
                                      style: TextStyle(
                                        color: AppColors.textSecondary,
                                      ),
                                    ),
                                    // Tıklanabilir olduğunu belirten ince ipucu
                                    const SizedBox(height: 8),
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.end,
                                      children: [
                                        Icon(
                                          Icons.more_horiz,
                                          color: AppColors.textSecondary,
                                          size: 20,
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            );
                          }
                        }).toList(),
                      );
                    },
                  ),
                ],
              ),
            ),
          ),
        ],
      ),

      bottomNavigationBar: butonlariGoster
          ? Container(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
              decoration: BoxDecoration(
                color: AppColors.surface,
                boxShadow: [
                  BoxShadow(
                    color: AppColors.border.withOpacity(0.2),
                    blurRadius: 12,
                    offset: const Offset(0, -3),
                  ),
                ],
                borderRadius: const BorderRadius.vertical(
                  top: Radius.circular(20),
                ),
              ),
              child: InkWell(
                onTap: () {
                  _showMesaiGirSheet(context, _currentDate);
                },
                borderRadius: BorderRadius.circular(16),
                child: Container(
                  width: double.infinity,
                  height: 56,
                  decoration: BoxDecoration(
                    gradient: AppColors.primaryGradient,
                    borderRadius: BorderRadius.circular(16),
                    boxShadow: [
                      BoxShadow(
                        color: AppColors.primary.withOpacity(0.35),
                        blurRadius: 10,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        Icons.add_circle_outline,
                        color: AppColors.textOnGold,
                        size: 22,
                      ),
                      const SizedBox(width: 10),
                      Text(
                        "MESAİ GİR",
                        style: TextStyle(
                          color: AppColors.textOnGold,
                          fontSize: 17,
                          fontWeight: FontWeight.bold,
                          letterSpacing: 1.2,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            )
          : null, // butonlariGoster false ise bottomNavigationBar yok
    );
  }
}
