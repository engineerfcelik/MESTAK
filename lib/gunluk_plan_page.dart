import 'dart:io';
import 'dart:ui' as ui;

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:mesai_takip/theme/colors.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart' show SharePlus, ShareParams, XFile;

class GunlukPlanPage extends StatefulWidget {
  final String userMp;
  final String userRole;

  const GunlukPlanPage({
    super.key,
    required this.userMp,
    required this.userRole,
  });

  @override
  State<GunlukPlanPage> createState() => _GunlukPlanPageState();
}

class PersonelSecimPage extends StatefulWidget {
  final List<Map<String, dynamic>> tumPersoneller;
  final List<Map<String, dynamic>> secilenPersoneller;

  const PersonelSecimPage({
    super.key,
    required this.tumPersoneller,
    required this.secilenPersoneller,
  });

  @override
  State<PersonelSecimPage> createState() => _PersonelSecimPageState();
}

class _PersonelSecimPageState extends State<PersonelSecimPage> {
  late List<Map<String, dynamic>> _secilen;
  String _arama = '';

  @override
  void initState() {
    super.initState();
    _secilen = List.from(widget.secilenPersoneller);
  }

  List<Map<String, dynamic>> get _filtrelenmis {
    if (_arama.isEmpty) return widget.tumPersoneller;
    final q = _arama.toLowerCase();
    return widget.tumPersoneller.where((p) {
      final ad = '${p['adi']} ${p['soyadi']}'.toLowerCase();
      return ad.contains(q);
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.appBar,
        flexibleSpace: Container(
          decoration: BoxDecoration(gradient: AppColors.appBarGradient),
        ),
        title: const Text(
          'Personel Seç',
          style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
        ),
        iconTheme: const IconThemeData(color: Colors.white),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, _secilen),
            child: const Text(
              'Tamam',
              style: TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.bold,
                fontSize: 16,
              ),
            ),
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: TextField(
              onChanged: (val) => setState(() => _arama = val),
              style: TextStyle(color: AppColors.textPrimary),
              decoration: InputDecoration(
                hintText: 'Personel ara...',
                hintStyle: TextStyle(color: AppColors.textHint),
                prefixIcon: Icon(Icons.search, color: AppColors.primary),
                filled: true,
                fillColor: AppColors.surface,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide.none,
                ),
              ),
            ),
          ),
          if (_secilen.isNotEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
              child: Row(
                children: [
                  Icon(Icons.check_circle, color: AppColors.primary, size: 16),
                  const SizedBox(width: 8),
                  Text(
                    '${_secilen.length} personel seçildi',
                    style: TextStyle(
                      color: AppColors.primary,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ],
              ),
            ),
          Expanded(
            child: ListView.builder(
              itemCount: _filtrelenmis.length,
              itemBuilder: (context, index) {
                final p = _filtrelenmis[index];
                final secili = _secilen.any((s) => s['id'] == p['id']);
                return ListTile(
                  onTap: () {
                    setState(() {
                      if (secili) {
                        _secilen.removeWhere((s) => s['id'] == p['id']);
                      } else {
                        _secilen.add(p);
                      }
                    });
                  },
                  leading: CircleAvatar(
                    backgroundColor: secili
                        ? AppColors.primary
                        : AppColors.surface,
                    child: Text(
                      p['adi'][0],
                      style: TextStyle(
                        color: secili
                            ? AppColors.textOnGold
                            : AppColors.textSecondary,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                  title: Text(
                    '${p['adi']} ${p['soyadi']}',
                    style: TextStyle(color: AppColors.textPrimary),
                  ),
                  subtitle: Text(
                    p['unvan'] ?? '',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12,
                    ),
                  ),
                  trailing: secili
                      ? Icon(Icons.check_circle, color: AppColors.primary)
                      : Icon(
                          Icons.circle_outlined,
                          color: AppColors.textSecondary,
                        ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _GunlukPlanPageState extends State<GunlukPlanPage> {
  DateTime _selectedDate = DateTime.now();
  List<Map<String, dynamic>> _planlar = [];
  bool _loading = true;

  bool get _isOfis => widget.userMp == 'OFİS';

  String _secilenMp = '';

  final GlobalKey _planKey = GlobalKey();

  final Map<String, String> mpFirestoreMap = {
    'EFLANİ MP': 'EFLANİ MP',
    'YENİCE MP': 'YENİCE MP',
    'ESKİPAZAR MP': 'ESKİPAZAR MP',
    'OVACIK MP': 'OVACIK',
    'MERKEZ MP': 'MERKEZ',
    'BAKIM': 'BAKIM',
  };

  final List<String> tumMpler = [
    'EFLANİ MP',
    'YENİCE MP',
    'ESKİPAZAR MP',
    'OVACIK MP',
    'MERKEZ MP',
    'BAKIM',
  ];

  final List<String> vardiyalar = [
    'Gece (00:00-08:00)',
    'Sabah (08:00-16:00)',
    'Aksam (16:00-24:00)',
    '08:00-18:00',
  ];

  final List<String> gunler = ['Pzt', 'Sal', 'Car', 'Per', 'Cum', 'Cmt', 'Paz'];

  @override
  void initState() {
    super.initState();
    _secilenMp = _isOfis ? tumMpler[0] : widget.userMp;
    _planlariYukle();
  }

  String get _tarihKey =>
      '${_selectedDate.year}-${_selectedDate.month.toString().padLeft(2, '0')}-${_selectedDate.day.toString().padLeft(2, '0')}';

  DateTime get _haftaninIlkGunu {
    final bugun = _selectedDate;
    return bugun.subtract(Duration(days: bugun.weekday - 1));
  }

  // ✅ Planları vardiyaya göre grupla
  Map<String, List<Map<String, dynamic>>> _planlariGrupla() {
    final Map<String, List<Map<String, dynamic>>> gruplar = {};
    for (final plan in _planlar) {
      final vardiya = plan['vardiya']?.toString() ?? 'Diger';
      gruplar.putIfAbsent(vardiya, () => []).add(plan);
    }
    return gruplar;
  }

  Future<void> _planlariYukle() async {
    setState(() => _loading = true);
    final String firestoreMp = mpFirestoreMap[_secilenMp] ?? _secilenMp;
    try {
      final snapshot = await FirebaseFirestore.instance
          .collection('gunluk_planlar')
          .where('tarih', isEqualTo: _tarihKey)
          .where('mp', isEqualTo: firestoreMp)
          .get();

      setState(() {
        _planlar = snapshot.docs.map((d) => {'id': d.id, ...d.data()}).toList()
          ..sort((a, b) {
            final aTime =
                (a['olusturulma'] as Timestamp?)?.millisecondsSinceEpoch ?? 0;
            final bTime =
                (b['olusturulma'] as Timestamp?)?.millisecondsSinceEpoch ?? 0;
            return aTime.compareTo(bTime);
          });
        _loading = false;
      });
    } catch (e) {
      setState(() => _loading = false);
    }
  }

  Future<void> _planSil(String id) async {
    final onay = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: AppColors.dialogBackground,
        title: Text(
          'Plani Sil',
          style: TextStyle(color: AppColors.dialogTitle),
        ),
        content: Text(
          'Bu plani silmek istediginize emin misiniz?',
          style: TextStyle(color: AppColors.dialogContent),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(
              'Iptal',
              style: TextStyle(color: AppColors.dialogCancelButtonText),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(context, true),
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.error),
            child: const Text('Sil', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
    if (onay == true) {
      await FirebaseFirestore.instance
          .collection('gunluk_planlar')
          .doc(id)
          .delete();
      _planlariYukle();
    }
  }

  void _planEkleDialog() {
    final String firestoreMp = mpFirestoreMap[_secilenMp] ?? _secilenMp;
    showDialog(
      context: context,
      builder: (context) => _PlanEkleDialog(
        mp: firestoreMp,
        vardiyalar: vardiyalar,
        onKaydet: (vardiya, personeller, arac, aciklamaText, telsizKodu) async {
          await FirebaseFirestore.instance.collection('gunluk_planlar').add({
            'tarih': _tarihKey,
            'mp': firestoreMp,
            'vardiya': vardiya,
            'personeller': personeller,
            'arac': arac,
            'aciklama': aciklamaText,
            'telsizKodu': telsizKodu, // ✅ telsiz kodu kaydediliyor
            'olusturulma': FieldValue.serverTimestamp(),
          });
          _planlariYukle();
        },
      ),
    );
  }

  void _planDuzenleDialog(Map<String, dynamic> plan) {
    final String firestoreMp = mpFirestoreMap[_secilenMp] ?? _secilenMp;
    showDialog(
      context: context,
      builder: (context) => _PlanEkleDialog(
        mp: firestoreMp,
        vardiyalar: vardiyalar,
        mevcutPlan: plan,
        onKaydet: (vardiya, personeller, arac, aciklamaText, telsizKodu) async {
          await FirebaseFirestore.instance
              .collection('gunluk_planlar')
              .doc(plan['id'])
              .update({
            'vardiya': vardiya,
            'personeller': personeller,
            'arac': arac,
            'aciklama': aciklamaText,
            'telsizKodu': telsizKodu,
          });
          _planlariYukle();
        },
      ),
    );
  }

  Future<void> _whatsappPaylas() async {
    if (_planlar.isEmpty) return;

    try {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Row(
              children: [
                const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.white,
                  ),
                ),
                const SizedBox(width: 12),
                const Text('Gorsel hazirlaniyor...'),
              ],
            ),
            duration: const Duration(seconds: 3),
            backgroundColor: const Color(0xFF25D366),
          ),
        );
      }

      const double imgW = 1080.0;
      const double outerPad = 52.0;
      const double innerPad = 36.0;
      const double contentW = imgW - 2 * outerPad;
      const double innerW = contentW - 2 * innerPad;
      const double cardRadius = 20.0;
      const double badgeRadius = 22.0;
      const double cardGap = 28.0;

      const Color bgCol = Color(0xFF1C1C1E);
      const Color cardCol = Color(0xFF2C2C2E);
      const Color goldCol = Color(0xFFFFC107);
      const Color goldDim = Color(0xFFAA8800);
      const Color textHi = Color(0xFFFFFFFF);
      const Color textLo = Color(0xFFAAAAAA);
      const Color divCol = Color(0xFF444446);

      const tsTitle = TextStyle(
        color: textHi,
        fontSize: 42.0,
        fontWeight: FontWeight.bold,
      );
      const tsDate = TextStyle(color: goldDim, fontSize: 30.0);
      const tsVardiya = TextStyle(
        color: goldCol,
        fontSize: 28.0,
        fontWeight: FontWeight.bold,
      );
      const tsName = TextStyle(
        color: textHi,
        fontSize: 30.0,
        fontWeight: FontWeight.w600,
      );
      const tsTelsiz = TextStyle(
        color: goldCol,
        fontSize: 28.0,
        fontWeight: FontWeight.bold,
      );
      const tsSub = TextStyle(color: textLo, fontSize: 28.0);

      final gruplar = _planlariGrupla();
      final dateStr =
          '${_selectedDate.day}.${_selectedDate.month}.${_selectedDate.year}'
          '  ${gunler[_selectedDate.weekday - 1]}';

      // Metin yuksekligini olc
      double textH(String text, TextStyle style, {double maxW = innerW}) {
        final tp = TextPainter(
          text: TextSpan(text: text, style: style),
          textDirection: TextDirection.ltr,
        );
        tp.layout(maxWidth: maxW);
        return tp.height;
      }

      // Her kart icin yukseklik hesapla
      double totalH = outerPad;
      totalH += textH(_secilenMp, tsTitle, maxW: contentW) + 10;
      totalH += textH(dateStr, tsDate, maxW: contentW) + outerPad;

      final Map<String, double> cardHeights = {};
      for (final entry in gruplar.entries) {
        double ch = innerPad;
        ch += 48 + 16; // badge + alt bosluk
        for (int i = 0; i < entry.value.length; i++) {
          if (i > 0) ch += 32;
          final plan = entry.value[i];
          final personeller =
              List<Map<String, dynamic>>.from(plan['personeller'] ?? []);
          final isimler = personeller
              .map((p) => '${p['adi']} ${p['soyadi']}')
              .join(' → ');
          final telsiz = plan['telsizKodu']?.toString() ?? '';
          final arac = plan['arac'];
          final aciklama = plan['aciklama']?.toString() ?? '';

          if (telsiz.isNotEmpty) ch += textH('78-$telsiz', tsTelsiz) + 10;
          ch += textH(isimler, tsName) + 10;
          if (arac != null) {
            ch += textH('${arac['plaka']}  ${arac['tip']}', tsSub) + 8;
          }
          if (aciklama.isNotEmpty) ch += textH(aciklama, tsSub) + 8;
        }
        ch += innerPad;
        cardHeights[entry.key] = ch;
        totalH += ch + cardGap;
      }
      totalH += outerPad;

      // Canvas olustur ve ciz
      final recorder = ui.PictureRecorder();
      final canvas = Canvas(recorder);

      void fillRR(
        double x,
        double y,
        double w,
        double h,
        Color col, {
        double r = 0,
      }) {
        final p = Paint()..color = col;
        r > 0
            ? canvas.drawRRect(
                RRect.fromRectAndRadius(
                  Rect.fromLTWH(x, y, w, h),
                  Radius.circular(r),
                ),
                p,
              )
            : canvas.drawRect(Rect.fromLTWH(x, y, w, h), p);
      }

      void strokeRR(
        double x,
        double y,
        double w,
        double h,
        Color col, {
        double r = 0,
        double sw = 2,
      }) {
        final p = Paint()
          ..color = col
          ..style = PaintingStyle.stroke
          ..strokeWidth = sw;
        r > 0
            ? canvas.drawRRect(
                RRect.fromRectAndRadius(
                  Rect.fromLTWH(x, y, w, h),
                  Radius.circular(r),
                ),
                p,
              )
            : canvas.drawRect(Rect.fromLTWH(x, y, w, h), p);
      }

      double paintTxt(
        String text,
        TextStyle style,
        double x,
        double y, {
        double? maxW,
      }) {
        final tp = TextPainter(
          text: TextSpan(text: text, style: style),
          textDirection: TextDirection.ltr,
        );
        tp.layout(maxWidth: maxW ?? innerW);
        tp.paint(canvas, Offset(x, y));
        return tp.height;
      }

      // Arkaplan
      fillRR(0, 0, imgW, totalH, bgCol);

      double y = outerPad;

      // Baslik
      y += paintTxt(_secilenMp, tsTitle, outerPad, y, maxW: contentW) + 10;
      y += paintTxt(dateStr, tsDate, outerPad, y, maxW: contentW) + outerPad;

      // Kartlar
      for (final entry in gruplar.entries) {
        final vardiya = entry.key;
        final planlar = entry.value;
        final ch = cardHeights[vardiya]!;

        fillRR(outerPad, y, contentW, ch, cardCol, r: cardRadius);
        strokeRR(
          outerPad,
          y,
          contentW,
          ch,
          goldCol.withValues(alpha: 0.25),
          r: cardRadius,
          sw: 1.5,
        );

        double cy = y + innerPad;

        // Vardiya rozeti
        final badgeTP = TextPainter(
          text: TextSpan(text: vardiya, style: tsVardiya),
          textDirection: TextDirection.ltr,
        );
        badgeTP.layout();
        const double bh = 48.0;
        const double bph = 20.0;
        final bw = badgeTP.width + bph * 2;
        fillRR(
          outerPad + innerPad,
          cy,
          bw,
          bh,
          goldCol.withValues(alpha: 0.15),
          r: badgeRadius,
        );
        strokeRR(
          outerPad + innerPad,
          cy,
          bw,
          bh,
          goldCol.withValues(alpha: 0.45),
          r: badgeRadius,
          sw: 1.5,
        );
        badgeTP.paint(
          canvas,
          Offset(outerPad + innerPad + bph, cy + (bh - badgeTP.height) / 2),
        );
        cy += bh + 16;

        for (int i = 0; i < planlar.length; i++) {
          if (i > 0) {
            canvas.drawLine(
              Offset(outerPad + innerPad, cy + 6),
              Offset(outerPad + contentW - innerPad, cy + 6),
              Paint()
                ..color = divCol
                ..strokeWidth = 1.0,
            );
            cy += 32;
          }

          final plan = planlar[i];
          final personeller =
              List<Map<String, dynamic>>.from(plan['personeller'] ?? []);
          final isimler = personeller
              .map((p) => '${p['adi']} ${p['soyadi']}')
              .join(' → ');
          final telsiz = plan['telsizKodu']?.toString() ?? '';
          final arac = plan['arac'];
          final aciklama = plan['aciklama']?.toString() ?? '';

          final ix = outerPad + innerPad;

          if (telsiz.isNotEmpty) {
            cy += paintTxt('78-$telsiz', tsTelsiz, ix, cy) + 10;
          }
          cy += paintTxt(isimler, tsName, ix, cy) + 10;
          if (arac != null) {
            cy += paintTxt(
                  '${arac['plaka']}  ${arac['tip']}',
                  tsSub,
                  ix,
                  cy,
                ) +
                8;
          }
          if (aciklama.isNotEmpty) {
            cy += paintTxt(aciklama, tsSub, ix, cy) + 8;
          }
        }

        y += ch + cardGap;
      }

      // Gorsel olarak kaydet ve paylas
      final pic = recorder.endRecording();
      final img = await pic.toImage(imgW.toInt(), totalH.toInt());
      final bd = await img.toByteData(format: ui.ImageByteFormat.png);
      if (bd == null) throw Exception('Gorsel olusturulamadi');

      final bytes = bd.buffer.asUint8List();
      final tmpDir = await getTemporaryDirectory();
      final file = File('${tmpDir.path}/gunluk_plan_$_tarihKey.png');
      await file.writeAsBytes(bytes);

      if (!mounted) return;
      await SharePlus.instance.share(
        ShareParams(
          files: [XFile(file.path)],
          subject: '$_secilenMp - $dateStr',
        ),
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Text('Gorsel olusturulamadi'),
            backgroundColor: AppColors.error,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final ilkGun = _haftaninIlkGunu;
    final sonGun = ilkGun.add(const Duration(days: 6));

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.appBar,
        flexibleSpace: Container(
          decoration: BoxDecoration(gradient: AppColors.appBarGradient),
        ),
        title: const Text(
          'Gunluk Plan',
          style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
        ),
        iconTheme: const IconThemeData(color: Colors.white),
        actions: [
          if (widget.userRole == 'admin')
            IconButton(
              icon: const Icon(Icons.add, color: Colors.white),
              tooltip: 'Plan Ekle',
              onPressed: _planEkleDialog,
            ),
        ],
      ),
      body: Column(
        children: [
          // MP Secimi - sadece OFİS gorebilir
          if (_isOfis)
            Container(
              margin: const EdgeInsets.fromLTRB(16, 16, 16, 0),
              padding: const EdgeInsets.symmetric(horizontal: 16),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AppColors.primary, width: 1.5),
              ),
              child: DropdownButtonHideUnderline(
                child: DropdownButton<String>(
                  value: _secilenMp,
                  isExpanded: true,
                  dropdownColor: AppColors.surface,
                  icon: Icon(Icons.arrow_drop_down, color: AppColors.primary),
                  items: tumMpler
                      .map(
                        (mp) => DropdownMenuItem(
                          value: mp,
                          child: Text(
                            mp,
                            style: TextStyle(color: AppColors.textPrimary),
                          ),
                        ),
                      )
                      .toList(),
                  onChanged: (val) {
                    setState(() => _secilenMp = val!);
                    _planlariYukle();
                  },
                ),
              ),
            ),

          const SizedBox(height: 12),

          // Hafta gezintisi
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                IconButton(
                  onPressed: () {
                    setState(() {
                      _selectedDate = _selectedDate.subtract(
                        const Duration(days: 7),
                      );
                    });
                    _planlariYukle();
                  },
                  icon: Icon(Icons.chevron_left, color: AppColors.primary),
                ),
                Text(
                  '${ilkGun.day}.${ilkGun.month} - ${sonGun.day}.${sonGun.month}.${sonGun.year}',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.bold,
                    fontSize: 13,
                  ),
                ),
                IconButton(
                  onPressed: () {
                    setState(() {
                      _selectedDate = _selectedDate.add(
                        const Duration(days: 7),
                      );
                    });
                    _planlariYukle();
                  },
                  icon: Icon(Icons.chevron_right, color: AppColors.primary),
                ),
              ],
            ),
          ),

          // Gun secici
          SizedBox(
            height: 70,
            child: ListView.builder(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              itemCount: 7,
              itemBuilder: (context, index) {
                final gun = ilkGun.add(Duration(days: index));
                final secili =
                    gun.day == _selectedDate.day &&
                    gun.month == _selectedDate.month &&
                    gun.year == _selectedDate.year;
                final bugun =
                    gun.day == DateTime.now().day &&
                    gun.month == DateTime.now().month &&
                    gun.year == DateTime.now().year;

                return GestureDetector(
                  onTap: () {
                    setState(() => _selectedDate = gun);
                    _planlariYukle();
                  },
                  child: Container(
                    width: 46,
                    margin: const EdgeInsets.symmetric(
                      horizontal: 4,
                      vertical: 6,
                    ),
                    decoration: BoxDecoration(
                      color: secili ? AppColors.primary : AppColors.surface,
                      borderRadius: BorderRadius.circular(12),
                      border: bugun && !secili
                          ? Border.all(color: AppColors.primary, width: 1.5)
                          : null,
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          gunler[index],
                          style: TextStyle(
                            color: secili
                                ? AppColors.textOnGold
                                : AppColors.textSecondary,
                            fontSize: 11,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          '${gun.day}',
                          style: TextStyle(
                            color: secili
                                ? AppColors.textOnGold
                                : AppColors.textPrimary,
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),

          // Secili gun etiketi
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
            child: Row(
              children: [
                Icon(Icons.calendar_today, color: AppColors.primary, size: 16),
                const SizedBox(width: 8),
                Text(
                  '${_selectedDate.day}.${_selectedDate.month}.${_selectedDate.year}  ${gunler[_selectedDate.weekday - 1]}',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontWeight: FontWeight.bold,
                    fontSize: 15,
                  ),
                ),
              ],
            ),
          ),

          // ✅ Plan listesi - vardiyaya gore gruplu
          Expanded(
            child: _loading
                ? Center(
                    child: CircularProgressIndicator(
                      valueColor: AlwaysStoppedAnimation<Color>(
                        AppColors.primary,
                      ),
                    ),
                  )
                : _planlar.isEmpty
                ? Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(
                          Icons.event_note,
                          size: 64,
                          color: AppColors.textSecondary.withOpacity(0.5),
                        ),
                        const SizedBox(height: 16),
                        Text(
                          'Bu tarih icin plan yok',
                          style: TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 16,
                          ),
                        ),
                      ],
                    ),
                  )
                : RepaintBoundary(
                    key: _planKey,
                    child: Container(
                      color: AppColors.background,
                      child: Builder(
                        builder: (context) {
                          final gruplar = _planlariGrupla();
                          final vardiyaListesi = gruplar.keys.toList();

                          return ListView.builder(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 16,
                              vertical: 8,
                            ),
                            itemCount: vardiyaListesi.length,
                            itemBuilder: (context, index) {
                              final vardiya = vardiyaListesi[index];
                              final planlar = gruplar[vardiya]!;

                              return Card(
                                color: AppColors.surface,
                                margin: const EdgeInsets.only(bottom: 16),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                elevation: 2,
                                child: Padding(
                                  padding: const EdgeInsets.all(16),
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      // ✅ Vardiya basligı
                                      Container(
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 14,
                                          vertical: 7,
                                        ),
                                        decoration: BoxDecoration(
                                          color: AppColors.primary.withOpacity(
                                            0.15,
                                          ),
                                          borderRadius: BorderRadius.circular(
                                            20,
                                          ),
                                          border: Border.all(
                                            color: AppColors.primary
                                                .withOpacity(0.4),
                                          ),
                                        ),
                                        child: Text(
                                          vardiya,
                                          style: TextStyle(
                                            color: AppColors.primary,
                                            fontWeight: FontWeight.bold,
                                            fontSize: 14,
                                          ),
                                        ),
                                      ),

                                      const SizedBox(height: 12),

                                      // ✅ O vardiyaya ait girişler
                                      ...planlar.asMap().entries.map((entry) {
                                        final i = entry.key;
                                        final plan = entry.value;
                                        final personeller =
                                            List<Map<String, dynamic>>.from(
                                              plan['personeller'] ?? [],
                                            );

                                        // Telsiz kodu
                                        final telsizKodu =
                                            plan['telsizKodu']?.toString() ??
                                            '';

                                        // Isimler " -> " ile birlestir (unvan yok)
                                        final isimler = personeller
                                            .map(
                                              (p) =>
                                                  '${p['adi']} ${p['soyadi']}',
                                            )
                                            .join(' -> ');

                                        return Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            // Girişler arasına ince cizgi
                                            if (i > 0)
                                              Divider(
                                                color: AppColors.divider,
                                                height: 20,
                                                thickness: 0.5,
                                              ),

                                            // ✅ TELSIZ KODU - en üstte
                                            if (telsizKodu.isNotEmpty) ...[
                                              Row(
                                                children: [
                                                  Icon(
                                                    Icons
                                                        .settings_input_antenna,
                                                    color: AppColors.primary,
                                                    size: 15,
                                                  ),
                                                  const SizedBox(width: 6),
                                                  Text(
                                                    '78-$telsizKodu',
                                                    style: TextStyle(
                                                      color: AppColors.primary,
                                                      fontWeight:
                                                          FontWeight.bold,
                                                      fontSize: 13,
                                                    ),
                                                  ),
                                                ],
                                              ),
                                              const SizedBox(height: 4),
                                            ],

                                            // Isimler + sil butonu
                                            Row(
                                              crossAxisAlignment:
                                                  CrossAxisAlignment.start,
                                              children: [
                                                Icon(
                                                  Icons.people_outline,
                                                  color:
                                                      AppColors.textSecondary,
                                                  size: 16,
                                                ),
                                                const SizedBox(width: 6),
                                                Expanded(
                                                  child: Text(
                                                    isimler,
                                                    style: TextStyle(
                                                      color:
                                                          AppColors.textPrimary,
                                                      fontWeight:
                                                          FontWeight.w600,
                                                      fontSize: 13,
                                                    ),
                                                  ),
                                                ),
                                                if (widget.userRole == 'admin')
                                                  Column(
                                                    mainAxisSize:
                                                        MainAxisSize.min,
                                                    children: [
                                                      GestureDetector(
                                                        onTap: () =>
                                                            _planDuzenleDialog(
                                                              plan,
                                                            ),
                                                        child: Container(
                                                          padding:
                                                              const EdgeInsets
                                                                  .all(7),
                                                          decoration: BoxDecoration(
                                                            color: AppColors
                                                                .primary
                                                                .withValues(
                                                                  alpha: 0.15,
                                                                ),
                                                            shape:
                                                                BoxShape.circle,
                                                          ),
                                                          child: Icon(
                                                            Icons.edit_outlined,
                                                            color: AppColors
                                                                .primary,
                                                            size: 20,
                                                          ),
                                                        ),
                                                      ),
                                                      const SizedBox(height: 6),
                                                      GestureDetector(
                                                        onTap: () => _planSil(
                                                          plan['id'],
                                                        ),
                                                        child: Container(
                                                          padding:
                                                              const EdgeInsets
                                                                  .all(7),
                                                          decoration: BoxDecoration(
                                                            color: AppColors
                                                                .error
                                                                .withValues(
                                                                  alpha: 0.15,
                                                                ),
                                                            shape:
                                                                BoxShape.circle,
                                                          ),
                                                          child: Icon(
                                                            Icons.delete_outline,
                                                            color:
                                                                AppColors.error,
                                                            size: 20,
                                                          ),
                                                        ),
                                                      ),
                                                    ],
                                                  ),
                                              ],
                                            ),

                                            // Arac bilgisi
                                            if (plan['arac'] != null) ...[
                                              const SizedBox(height: 4),
                                              Row(
                                                children: [
                                                  Icon(
                                                    Icons
                                                        .directions_car_outlined,
                                                    color:
                                                        AppColors.textSecondary,
                                                    size: 15,
                                                  ),
                                                  const SizedBox(width: 6),
                                                  Text(
                                                    '${plan['arac']['plaka']} - ${plan['arac']['tip']}',
                                                    style: TextStyle(
                                                      color: AppColors
                                                          .textSecondary,
                                                      fontSize: 12,
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ],

                                            // Aciklama
                                            if (plan['aciklama'] != null &&
                                                plan['aciklama']
                                                    .toString()
                                                    .isNotEmpty) ...[
                                              const SizedBox(height: 4),
                                              Row(
                                                crossAxisAlignment:
                                                    CrossAxisAlignment.start,
                                                children: [
                                                  Icon(
                                                    Icons.notes_outlined,
                                                    color:
                                                        AppColors.textSecondary,
                                                    size: 15,
                                                  ),
                                                  const SizedBox(width: 6),
                                                  Expanded(
                                                    child: Text(
                                                      plan['aciklama'],
                                                      style: TextStyle(
                                                        color: AppColors
                                                            .textSecondary,
                                                        fontSize: 12,
                                                      ),
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ],
                                          ],
                                        );
                                      }),
                                    ],
                                  ),
                                ),
                              );
                            },
                          );
                        },
                      ),
                    ),
                  ),
          ),
        ],
      ),
      floatingActionButton: _planlar.isNotEmpty
          ? FloatingActionButton.extended(
              onPressed: _whatsappPaylas,
              backgroundColor: const Color(0xFF25D366),
              icon: const Icon(Icons.share, color: Colors.white),
              label: const Text(
                'WhatsApp',
                style: TextStyle(color: Colors.white),
              ),
            )
          : null,
    );
  }
}

class _PlanEkleDialog extends StatefulWidget {
  final String mp;
  final List<String> vardiyalar;
  final Map<String, dynamic>? mevcutPlan;
  final Function(
    String,
    List<Map<String, dynamic>>,
    Map<String, dynamic>?,
    String,
    String,
  )
  onKaydet;

  const _PlanEkleDialog({
    required this.mp,
    required this.vardiyalar,
    required this.onKaydet,
    this.mevcutPlan,
  });

  @override
  State<_PlanEkleDialog> createState() => _PlanEkleDialogState();
}

class _PlanEkleDialogState extends State<_PlanEkleDialog> {
  String _secilenVardiya = '';
  List<Map<String, dynamic>> _tumPersoneller = [];
  List<Map<String, dynamic>> _secilenPersoneller = [];
  List<Map<String, dynamic>> _tumAraclar = [];
  String? _secilenAracId; // null=araç yok, '__DIGER__'=diğer, otherwise=araç.id
  String _aciklama = '';
  String _telsizSuffix = '';
  bool _loading = true;
  bool _tipSecili = false;
  bool _diger = false;

  final TextEditingController _telsizController = TextEditingController();
  final TextEditingController _digerPlakaController = TextEditingController();
  final TextEditingController _aciklamaController = TextEditingController();

  Map<String, dynamic>? get _getArac {
    if (_secilenAracId == null) return null;
    if (_secilenAracId == '__DIGER__') {
      final plaka = _digerPlakaController.text.trim();
      return plaka.isEmpty ? null : {'plaka': plaka, 'tip': 'Diğer'};
    }
    try {
      return _tumAraclar.firstWhere((a) => a['id'] == _secilenAracId);
    } catch (_) {
      return null;
    }
  }

  @override
  void initState() {
    super.initState();
    if (widget.mevcutPlan != null) {
      final plan = widget.mevcutPlan!;
      _secilenVardiya = plan['vardiya']?.toString() ?? widget.vardiyalar[0];
      _telsizSuffix = plan['telsizKodu']?.toString() ?? '';
      _telsizController.text = _telsizSuffix;
      final aciklama = plan['aciklama']?.toString() ?? '';
      _tipSecili = aciklama == 'YA-YB-YK-YL-YR-SEYT';
      _aciklama = _tipSecili ? '' : aciklama;
      _aciklamaController.text = _aciklama;
      _secilenPersoneller = List<Map<String, dynamic>>.from(
        plan['personeller'] ?? [],
      );
    } else {
      _secilenVardiya = widget.vardiyalar[0];
    }
    _verileriYukle();
  }

  @override
  void dispose() {
    _telsizController.dispose();
    _digerPlakaController.dispose();
    _aciklamaController.dispose();
    super.dispose();
  }

  Future<void> _verileriYukle() async {
    final personelSnap = await FirebaseFirestore.instance
        .collection('users')
        .where('mp', isEqualTo: widget.mp)
        .where('unvan', whereIn: ['OPERATÖR', 'İSG KAPTANI', 'BAKIM OPERATÖRÜ'])
        .get();

    final aracSnap = await FirebaseFirestore.instance
        .collection('araclar')
        .where('mp', isEqualTo: widget.mp)
        .where('aktif', isEqualTo: true)
        .get();

    final tumPersoneller = personelSnap.docs
        .map((d) => {'id': d.id, ...d.data()})
        .toList();
    final tumAraclar = aracSnap.docs
        .map((d) => {'id': d.id, ...d.data()})
        .toList();

    List<Map<String, dynamic>> secilenPersoneller = _secilenPersoneller;
    String? secilenAracId;
    bool diger = false;

    if (widget.mevcutPlan != null) {
      final plan = widget.mevcutPlan!;
      final planPersoneller = List<Map<String, dynamic>>.from(
        plan['personeller'] ?? [],
      );
      secilenPersoneller = planPersoneller.map((pp) {
        final matched = tumPersoneller
            .where((tp) => tp['adi'] == pp['adi'] && tp['soyadi'] == pp['soyadi'])
            .toList();
        return matched.isNotEmpty ? matched.first : pp;
      }).toList();

      if (plan['arac'] != null) {
        final aracData = plan['arac'] as Map<String, dynamic>;
        final plaka = aracData['plaka']?.toString() ?? '';
        final matched = tumAraclar.where((a) => a['plaka'] == plaka).toList();
        if (matched.isNotEmpty) {
          secilenAracId = matched.first['id'] as String?;
        } else if (plaka.isNotEmpty) {
          secilenAracId = '__DIGER__';
          _digerPlakaController.text = plaka;
          diger = true;
        }
      }
    }

    setState(() {
      _tumPersoneller = tumPersoneller;
      _tumAraclar = tumAraclar;
      _secilenPersoneller = secilenPersoneller;
      _secilenAracId = secilenAracId;
      _diger = diger;
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      backgroundColor: AppColors.dialogBackground,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      title: Row(
        children: [
          Icon(
            widget.mevcutPlan != null ? Icons.edit : Icons.add_task,
            color: AppColors.primary,
          ),
          const SizedBox(width: 12),
          Text(
            widget.mevcutPlan != null ? 'Plan Düzenle' : 'Plan Ekle',
            style: TextStyle(
              color: AppColors.dialogTitle,
              fontWeight: FontWeight.bold,
            ),
          ),
        ],
      ),
      content: _loading
          ? SizedBox(
              height: 100,
              child: Center(
                child: CircularProgressIndicator(
                  valueColor: AlwaysStoppedAnimation<Color>(AppColors.primary),
                ),
              ),
            )
          : SizedBox(
              width: double.maxFinite,
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // VARDIYA
                    Text(
                      'Vardiya',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 8),
                    DropdownButtonFormField<String>(
                      value: _secilenVardiya,
                      decoration: InputDecoration(
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                        filled: true,
                        fillColor: AppColors.surface,
                      ),
                      items: widget.vardiyalar
                          .map(
                            (v) => DropdownMenuItem(
                              value: v,
                              child: Text(
                                v,
                                style: TextStyle(color: AppColors.textPrimary),
                              ),
                            ),
                          )
                          .toList(),
                      onChanged: (val) =>
                          setState(() => _secilenVardiya = val!),
                    ),
                    const SizedBox(height: 16),

                    // ✅ TELSİZ KODU
                    Text(
                      'Telsiz Kodu',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        // Sabit "78-" kısmı
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 16,
                            vertical: 14,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.primary.withOpacity(0.15),
                            borderRadius: const BorderRadius.only(
                              topLeft: Radius.circular(12),
                              bottomLeft: Radius.circular(12),
                            ),
                            border: Border.all(
                              color: AppColors.primary.withOpacity(0.4),
                            ),
                          ),
                          child: Text(
                            '78 -',
                            style: TextStyle(
                              color: AppColors.primary,
                              fontWeight: FontWeight.bold,
                              fontSize: 16,
                            ),
                          ),
                        ),
                        // El ile girilen 2 haneli kod
                        Expanded(
                          child: TextField(
                            controller: _telsizController,
                            keyboardType: TextInputType.number,
                            maxLength: 2,
                            inputFormatters: [
                              FilteringTextInputFormatter.digitsOnly,
                            ],
                            onChanged: (val) =>
                                setState(() => _telsizSuffix = val),
                            style: TextStyle(
                              color: AppColors.textPrimary,
                              fontSize: 16,
                              fontWeight: FontWeight.bold,
                            ),
                            decoration: InputDecoration(
                              hintText: '??',
                              hintStyle: TextStyle(color: AppColors.textHint),
                              counterText: '', // maxLength sayacını gizle
                              filled: true,
                              fillColor: AppColors.surface,
                              border: const OutlineInputBorder(
                                borderRadius: BorderRadius.only(
                                  topRight: Radius.circular(12),
                                  bottomRight: Radius.circular(12),
                                ),
                              ),
                              enabledBorder: OutlineInputBorder(
                                borderRadius: const BorderRadius.only(
                                  topRight: Radius.circular(12),
                                  bottomRight: Radius.circular(12),
                                ),
                                borderSide: BorderSide(
                                  color: AppColors.borderLight,
                                ),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderRadius: const BorderRadius.only(
                                  topRight: Radius.circular(12),
                                  bottomRight: Radius.circular(12),
                                ),
                                borderSide: BorderSide(
                                  color: AppColors.primary,
                                  width: 2,
                                ),
                              ),
                              contentPadding: const EdgeInsets.symmetric(
                                horizontal: 16,
                                vertical: 14,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),

                    // PERSONEL
                    Text(
                      'Personel',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 8),
                    if (_secilenPersoneller.isNotEmpty)
                      Wrap(
                        spacing: 8,
                        runSpacing: 4,
                        children: _secilenPersoneller.map((p) {
                          return Chip(
                            backgroundColor: AppColors.primary.withOpacity(0.2),
                            label: Text(
                              '${p['adi']} ${p['soyadi']}',
                              style: TextStyle(
                                color: AppColors.primary,
                                fontSize: 12,
                              ),
                            ),
                            deleteIconColor: AppColors.primary,
                            onDeleted: () {
                              setState(() {
                                _secilenPersoneller.removeWhere(
                                  (s) => s['id'] == p['id'],
                                );
                              });
                            },
                          );
                        }).toList(),
                      ),
                    const SizedBox(height: 8),
                    OutlinedButton.icon(
                      onPressed: () async {
                        final sonuc =
                            await Navigator.push<List<Map<String, dynamic>>>(
                              context,
                              MaterialPageRoute(
                                builder: (_) => PersonelSecimPage(
                                  tumPersoneller: _tumPersoneller,
                                  secilenPersoneller: _secilenPersoneller,
                                ),
                              ),
                            );
                        if (sonuc != null) {
                          setState(() => _secilenPersoneller = sonuc);
                        }
                      },
                      icon: Icon(Icons.people, color: AppColors.primary),
                      label: Text(
                        _secilenPersoneller.isEmpty
                            ? 'Personel Sec'
                            : 'Personeli Duzenle',
                        style: TextStyle(color: AppColors.primary),
                      ),
                      style: OutlinedButton.styleFrom(
                        side: BorderSide(color: AppColors.primary),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),

                    // ARAC
                    Text(
                      'Arac',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 8),
                    DropdownButtonFormField<String>(
                      value: _secilenAracId,
                      isExpanded: true,
                      decoration: InputDecoration(
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                        filled: true,
                        fillColor: AppColors.surface,
                        hintText: 'Arac seciniz',
                      ),
                      items: [
                        DropdownMenuItem<String>(
                          value: null,
                          child: Text(
                            'Arac yok',
                            style: TextStyle(color: AppColors.textSecondary),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        ..._tumAraclar.map(
                          (a) => DropdownMenuItem<String>(
                            value: a['id'] as String,
                            child: Text(
                              '${a['plaka']} - ${a['tip']}',
                              style: TextStyle(color: AppColors.textPrimary),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ),
                        DropdownMenuItem<String>(
                          value: '__DIGER__',
                          child: Text(
                            'Diğer (El ile gir)',
                            style: TextStyle(color: AppColors.primary),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                      onChanged: (val) => setState(() {
                        _secilenAracId = val;
                        _diger = val == '__DIGER__';
                      }),
                    ),
                    if (_diger) ...[
                      const SizedBox(height: 8),
                      TextField(
                        controller: _digerPlakaController,
                        textCapitalization: TextCapitalization.characters,
                        style: TextStyle(color: AppColors.textPrimary),
                        decoration: InputDecoration(
                          hintText: 'Plaka giriniz (örn: 78 AB 123)',
                          hintStyle: TextStyle(color: AppColors.textHint),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          filled: true,
                          fillColor: AppColors.surface,
                        ),
                        onChanged: (_) => setState(() {}),
                      ),
                    ],
                    const SizedBox(height: 16),
                    // GÖREV TİPİ SEÇİMİ
                    Text(
                      'Gorev Tipi (opsiyonel)',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 8),

                    GestureDetector(
                      onTap: () {
                        setState(() {
                          // true/false değiştir
                          _tipSecili = !_tipSecili;
                        });
                      },
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 12,
                        ),
                        decoration: BoxDecoration(
                          color: _tipSecili
                              ? AppColors.primary
                              : AppColors.surface,
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(
                            color: _tipSecili
                                ? AppColors.primary
                                : AppColors.borderLight,
                            width: 1.5,
                          ),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            if (_tipSecili)
                              Padding(
                                padding: const EdgeInsets.only(right: 8),
                                child: Icon(
                                  Icons.check,
                                  color: AppColors.textOnGold,
                                  size: 16,
                                ),
                              ),

                            Text(
                              'YA-YB-YK-YL-YR-SEYT',
                              style: TextStyle(
                                color: _tipSecili
                                    ? AppColors.textOnGold
                                    : AppColors.textPrimary,
                                fontWeight: FontWeight.bold,
                                fontSize: 13,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),

                    const SizedBox(height: 16),

                    // AÇIKLAMA
                    if (!_tipSecili) ...[
                      Text(
                        'Aciklama',
                        style: TextStyle(
                          color: AppColors.textSecondary,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 8),

                      TextFormField(
                        controller: _aciklamaController,
                        maxLines: 3,
                        decoration: InputDecoration(
                          hintText: 'Ne is yapilacak?',
                          hintStyle: TextStyle(color: AppColors.textHint),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          filled: true,
                          fillColor: AppColors.surface,
                        ),
                        style: TextStyle(color: AppColors.textPrimary),
                        onChanged: (val) => setState(() => _aciklama = val),
                      ),
                    ] else ...[
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppColors.primary.withOpacity(0.1),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: AppColors.primary.withOpacity(0.3),
                          ),
                        ),
                        child: Row(
                          children: [
                            Icon(
                              Icons.check_circle,
                              color: AppColors.primary,
                              size: 16,
                            ),
                            const SizedBox(width: 8),
                            Text(
                              'Standart gorev tipi secildi',
                              style: TextStyle(
                                color: AppColors.primary,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(
            'Iptal',
            style: TextStyle(color: AppColors.dialogCancelButtonText),
          ),
        ),
        ElevatedButton.icon(
          onPressed:
              (_secilenPersoneller.isEmpty ||
                  (!_tipSecili && _aciklama.trim().isEmpty) ||
                  (_diger && _digerPlakaController.text.trim().isEmpty))
              ? null
              : () async {
                  Navigator.pop(context);

                  await widget.onKaydet(
                    _secilenVardiya,
                    _secilenPersoneller
                        .map(
                          (p) => {
                            'adi': p['adi'],
                            'soyadi': p['soyadi'],
                            'unvan': p['unvan'],
                          },
                        )
                        .toList(),
                    _getArac,
                    _tipSecili ? 'YA-YB-YK-YL-YR-SEYT' : _aciklama,
                    _telsizSuffix,
                  );
                },

          icon: const Icon(Icons.save),
          label: const Text('Kaydet'),

          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.primary,
            foregroundColor: AppColors.textOnGold,
          ),
        ),
      ],
    );
  }
}
