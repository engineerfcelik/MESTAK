import 'dart:async';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';
import 'package:mesai_takip/utils/sure_parser.dart';

class RaporlarPage extends StatefulWidget {
  const RaporlarPage({super.key});

  @override
  State<RaporlarPage> createState() => _RaporlarPageState();
}

class _RaporlarPageState extends State<RaporlarPage> {
  String selectedRapor = "Mesai";
  String selectedMp = "Tüm OM";

  Map<int, double> ayToplamlari = {};
  List<Map<String, dynamic>> topUsers = [];

  bool isLoading = true;
  String? loadError;

  final List<String> mpList = [
    "Tüm OM",
    "MERKEZ",
    "EFLANİ MP",
    "YENİCE MP",
    "ESKİPAZAR MP",
    "OVACIK MP",
    "BAKIM",
  ];

  final Map<int, String> ayKisaltma = {
    1: "Oca",
    2: "Şub",
    3: "Mar",
    4: "Nis",
    5: "May",
    6: "Haz",
    7: "Tem",
    8: "Ağu",
    9: "Eyl",
    10: "Eki",
    11: "Kas",
    12: "Ara",
  };

  @override
  void initState() {
    super.initState();
    loadMesaiRapor();
  }

  Future<void> loadMesaiRapor() async {
    setState(() {
      isLoading = true;
      loadError = null;
    });

    try {
      final mesaiSnapshot = await FirebaseFirestore.instance
          .collection("mesailer")
          .get()
          .timeout(const Duration(seconds: 15));

      final mesailer = mesaiSnapshot.docs.map((doc) {
        final data = doc.data();
        return {
          "userId": data['userId'] ?? '',
          "calismaSuresi": sureStringToDouble(
            data['calismaSuresi']?.toString(),
          ),
          "tarih": (data['tarih'] as Timestamp?)?.toDate(),
        };
      }).toList();

      final userSnapshot = await FirebaseFirestore.instance
          .collection("users")
          .get()
          .timeout(const Duration(seconds: 15));

      final Map<String, String> userMp = {};
      final Map<String, String> userNames = {};

      for (var doc in userSnapshot.docs) {
        final data = doc.data();
        userMp[doc.id] = (data['mp'] ?? 'Bilinmiyor').toString();
        userNames[doc.id] = "${data['adi'] ?? ''} ${data['soyadi'] ?? ''}"
            .trim();
      }

      final Map<int, double> aylik = {for (int i = 1; i <= 12; i++) i: 0.0};

      for (var m in mesailer) {
        final date = m["tarih"];
        if (date == null) continue;

        final ay = date.month;
        final sure = m["calismaSuresi"] as double;

        final mp = userMp[m["userId"]] ?? "Bilinmiyor";

        if (selectedMp != "Tüm OM" && selectedMp != mp) continue;

        aylik[ay] = (aylik[ay] ?? 0) + sure;
      }

      final Map<String, double> userTotals = {};

      for (var m in mesailer) {
        final userId = m["userId"];
        final mp = userMp[userId] ?? "Bilinmiyor";

        if (selectedMp != "Tüm OM" && selectedMp != mp) continue;

        userTotals[userId] =
            (userTotals[userId] ?? 0) + (m["calismaSuresi"] as double);
      }

      final top =
          userTotals.entries
              .map(
                (e) => {
                  "userId": e.key,
                  "userName": userNames[e.key] ?? e.key,
                  "sure": e.value,
                },
              )
              .toList()
            ..sort(
              (a, b) => (b["sure"] as double).compareTo(a["sure"] as double),
            );

      setState(() {
        ayToplamlari = aylik;
        topUsers = top.take(5).toList();
        isLoading = false;
      });
    } catch (e) {
      setState(() {
        loadError = "Veri yüklenirken hata oluştu.";
        isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final raporButtons = [
      {
        "title": "Mesai",
        "icon": Icons.access_time,
        "color": Colors.blue,
        "gradient": [Colors.blue.shade400, Colors.blue.shade700],
        "onTap": () async {
          setState(() => selectedRapor = "Mesai");
          await loadMesaiRapor();
        },
      },
      {
        "title": "Günlük Plan",
        "icon": Icons.today,
        "color": Colors.orange,
        "gradient": [Colors.orange.shade400, Colors.orange.shade700],
        "onTap": () {
          setState(() => selectedRapor = "Günlük Plan");
        },
      },
      {
        "title": "Sipariş Detay",
        "icon": Icons.receipt_long,
        "color": Colors.green,
        "gradient": [Colors.green.shade400, Colors.green.shade700],
        "onTap": () {
          setState(() => selectedRapor = "Sipariş Detay");
        },
      },
    ];

    return Scaffold(
      appBar: AppBar(title: const Text("Raporlar"), elevation: 0),
      body: isLoading
          ? const Center(child: CircularProgressIndicator())
          : loadError != null
          ? Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    Icons.error_outline,
                    size: 60,
                    color: Colors.red.shade300,
                  ),
                  const SizedBox(height: 16),
                  Text(
                    loadError!,
                    style: TextStyle(color: Colors.grey[700], fontSize: 16),
                  ),
                ],
              ),
            )
          : Column(
              children: [
                // ✨ ÜST RAPOR BUTONLARI (Gradient + Shadow)
                Container(
                  height: 120,
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    itemCount: raporButtons.length,
                    separatorBuilder: (_, __) => const SizedBox(width: 16),
                    itemBuilder: (_, i) {
                      final btn = raporButtons[i];
                      final isSelected = selectedRapor == btn["title"];

                      return GestureDetector(
                        onTap: btn["onTap"] as VoidCallback,
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 200),
                          width: 110,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(16),
                            gradient: isSelected
                                ? LinearGradient(
                                    colors: btn["gradient"] as List<Color>,
                                    begin: Alignment.topLeft,
                                    end: Alignment.bottomRight,
                                  )
                                : null,
                            color: isSelected ? null : Colors.grey.shade100,
                            boxShadow: isSelected
                                ? [
                                    BoxShadow(
                                      color: (btn["color"] as Color)
                                          .withOpacity(0.4),
                                      blurRadius: 12,
                                      offset: const Offset(0, 6),
                                    ),
                                  ]
                                : [
                                    BoxShadow(
                                      color: Colors.grey.withOpacity(0.2),
                                      blurRadius: 6,
                                      offset: const Offset(0, 3),
                                    ),
                                  ],
                          ),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                btn["icon"] as IconData,
                                color: isSelected
                                    ? Colors.white
                                    : btn["color"] as Color,
                                size: 36,
                              ),
                              const SizedBox(height: 8),
                              Text(
                                btn["title"] as String,
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  color: isSelected
                                      ? Colors.white
                                      : Colors.grey.shade700,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 13,
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),

                // 🎯 MP SEÇİMİ (Modern Dropdown)
                Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 8,
                  ),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(12),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.grey.withOpacity(0.2),
                          blurRadius: 8,
                          offset: const Offset(0, 2),
                        ),
                      ],
                    ),
                    child: Row(
                      children: [
                        Icon(Icons.filter_list, color: Colors.blue.shade700),
                        const SizedBox(width: 12),
                        Expanded(
                          child: DropdownButton<String>(
                            value: selectedMp,
                            isExpanded: true,
                            underline: const SizedBox(),
                            icon: Icon(
                              Icons.keyboard_arrow_down,
                              color: Colors.blue.shade700,
                            ),
                            style: TextStyle(
                              color: Colors.grey.shade800,
                              fontSize: 15,
                              fontWeight: FontWeight.w500,
                            ),
                            items: mpList
                                .map(
                                  (mp) => DropdownMenuItem(
                                    value: mp,
                                    child: Text(mp),
                                  ),
                                )
                                .toList(),
                            onChanged: (mp) async {
                              if (mp == null) return;
                              setState(() => selectedMp = mp);
                              await loadMesaiRapor();
                            },
                          ),
                        ),
                      ],
                    ),
                  ),
                ),

                Expanded(
                  child: selectedRapor == "Mesai"
                      ? SingleChildScrollView(
                          child: Column(
                            children: [
                              // 📊 ÇUBUK GRAFİK (Modern Card)
                              Container(
                                margin: const EdgeInsets.all(16),
                                padding: const EdgeInsets.all(20),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(20),
                                  boxShadow: [
                                    BoxShadow(
                                      color: Colors.grey.withOpacity(0.15),
                                      blurRadius: 15,
                                      offset: const Offset(0, 5),
                                    ),
                                  ],
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Container(
                                          padding: const EdgeInsets.all(10),
                                          decoration: BoxDecoration(
                                            gradient: LinearGradient(
                                              colors: [
                                                Colors.blue.shade400,
                                                Colors.blue.shade700,
                                              ],
                                            ),
                                            borderRadius: BorderRadius.circular(
                                              12,
                                            ),
                                          ),
                                          child: const Icon(
                                            Icons.bar_chart,
                                            color: Colors.white,
                                            size: 24,
                                          ),
                                        ),
                                        const SizedBox(width: 12),
                                        const Text(
                                          "Aylık Mesai Grafiği",
                                          style: TextStyle(
                                            fontSize: 18,
                                            fontWeight: FontWeight.bold,
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 24),
                                    SizedBox(
                                      height:
                                          280, // ✅ Yükseklik biraz artırıldı (dikey yazılar için)
                                      child: BarChart(
                                        BarChartData(
                                          borderData: FlBorderData(show: false),
                                          gridData: FlGridData(
                                            show: true,
                                            drawVerticalLine: false,
                                            horizontalInterval: 50,
                                            getDrawingHorizontalLine: (value) {
                                              return FlLine(
                                                color: Colors.grey.shade200,
                                                strokeWidth: 1,
                                              );
                                            },
                                          ),
                                          titlesData: FlTitlesData(
                                            leftTitles: AxisTitles(
                                              sideTitles: SideTitles(
                                                showTitles: true,
                                                reservedSize: 40,
                                                getTitlesWidget: (value, meta) {
                                                  return Text(
                                                    '${value.toInt()}',
                                                    style: TextStyle(
                                                      color:
                                                          Colors.grey.shade600,
                                                      fontSize: 11,
                                                    ),
                                                  );
                                                },
                                              ),
                                            ),
                                            rightTitles: const AxisTitles(
                                              sideTitles: SideTitles(
                                                showTitles: false,
                                              ),
                                            ),
                                            topTitles: const AxisTitles(
                                              sideTitles: SideTitles(
                                                showTitles: false,
                                              ),
                                            ),
                                            bottomTitles: AxisTitles(
                                              sideTitles: SideTitles(
                                                showTitles: true,
                                                reservedSize:
                                                    50, // ✅ Dikey yazı için daha fazla alan
                                                getTitlesWidget: (value, meta) {
                                                  final ay = value.toInt();
                                                  if (ay < 1 || ay > 12) {
                                                    return const SizedBox();
                                                  }

                                                  // ✅ DİKEY YAZI
                                                  return Padding(
                                                    padding:
                                                        const EdgeInsets.only(
                                                          top: 8,
                                                        ),
                                                    child: RotatedBox(
                                                      quarterTurns:
                                                          3, // ✅ 270 derece döndür (dikey)
                                                      child: Text(
                                                        ayKisaltma[ay] ?? "",
                                                        style: TextStyle(
                                                          fontSize: 12,
                                                          fontWeight:
                                                              FontWeight.bold,
                                                          color: Colors
                                                              .grey
                                                              .shade700,
                                                        ),
                                                      ),
                                                    ),
                                                  );
                                                },
                                              ),
                                            ),
                                          ),
                                          barGroups: ayToplamlari.entries
                                              .map(
                                                (e) => BarChartGroupData(
                                                  x: e.key,
                                                  barRods: [
                                                    BarChartRodData(
                                                      toY: e.value,
                                                      width:
                                                          12, // ✅ 20'den 12'ye düşürüldü (daha ince)
                                                      borderRadius:
                                                          const BorderRadius.vertical(
                                                            top: Radius.circular(
                                                              4,
                                                            ), // ✅ 6'dan 4'e (daha zarif)
                                                          ),
                                                      gradient: LinearGradient(
                                                        colors: [
                                                          Colors.blue.shade300,
                                                          Colors.blue.shade600,
                                                        ],
                                                        begin: Alignment
                                                            .bottomCenter,
                                                        end:
                                                            Alignment.topCenter,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              )
                                              .toList(),
                                          maxY: ayToplamlari.values.isEmpty
                                              ? 100
                                              : ayToplamlari.values.reduce(
                                                      (a, b) => a > b ? a : b,
                                                    ) *
                                                    1.2,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),

                              // 🏆 EN ÇOK MESAİ YAPANLAR (Leaderboard)
                              Container(
                                margin: const EdgeInsets.fromLTRB(
                                  16,
                                  0,
                                  16,
                                  16,
                                ),
                                padding: const EdgeInsets.all(20),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(20),
                                  boxShadow: [
                                    BoxShadow(
                                      color: Colors.grey.withOpacity(0.15),
                                      blurRadius: 15,
                                      offset: const Offset(0, 5),
                                    ),
                                  ],
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Container(
                                          padding: const EdgeInsets.all(10),
                                          decoration: BoxDecoration(
                                            gradient: LinearGradient(
                                              colors: [
                                                Colors.purple.shade400,
                                                Colors.purple.shade700,
                                              ],
                                            ),
                                            borderRadius: BorderRadius.circular(
                                              12,
                                            ),
                                          ),
                                          child: const Icon(
                                            Icons.leaderboard,
                                            color: Colors.white,
                                            size: 24,
                                          ),
                                        ),
                                        const SizedBox(width: 12),
                                        const Text(
                                          "En Çok Mesai Yapanlar",
                                          style: TextStyle(
                                            fontSize: 18,
                                            fontWeight: FontWeight.bold,
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 16),
                                    ...topUsers.asMap().entries.map((entry) {
                                      final i = entry.key;
                                      final u = entry.value;

                                      return Container(
                                        margin: const EdgeInsets.only(
                                          bottom: 12,
                                        ),
                                        padding: const EdgeInsets.all(16),
                                        decoration: BoxDecoration(
                                          color: Colors.grey.shade50,
                                          borderRadius: BorderRadius.circular(
                                            12,
                                          ),
                                          border: Border.all(
                                            color: Colors.grey.shade200,
                                          ),
                                        ),
                                        child: Row(
                                          children: [
                                            // SIRA NUMARASI
                                            Container(
                                              width: 36,
                                              height: 36,
                                              decoration: BoxDecoration(
                                                gradient: LinearGradient(
                                                  colors: [
                                                    Colors.blue.shade400,
                                                    Colors.blue.shade600,
                                                  ],
                                                ),
                                                shape: BoxShape.circle,
                                              ),
                                              child: Center(
                                                child: Text(
                                                  "${i + 1}",
                                                  style: const TextStyle(
                                                    fontWeight: FontWeight.bold,
                                                    color: Colors.white,
                                                    fontSize: 16,
                                                  ),
                                                ),
                                              ),
                                            ),
                                            const SizedBox(width: 16),

                                            // İSİM
                                            Expanded(
                                              child: Text(
                                                u["userName"],
                                                style: TextStyle(
                                                  fontSize: 15,
                                                  fontWeight: FontWeight.w600,
                                                  color: Colors.grey.shade800,
                                                ),
                                              ),
                                            ),

                                            // SAAT
                                            Container(
                                              padding:
                                                  const EdgeInsets.symmetric(
                                                    horizontal: 12,
                                                    vertical: 6,
                                                  ),
                                              decoration: BoxDecoration(
                                                gradient: LinearGradient(
                                                  colors: [
                                                    Colors.blue.shade50,
                                                    Colors.blue.shade100,
                                                  ],
                                                ),
                                                borderRadius:
                                                    BorderRadius.circular(20),
                                              ),
                                              child: Row(
                                                mainAxisSize: MainAxisSize.min,
                                                children: [
                                                  Icon(
                                                    Icons.access_time,
                                                    size: 16,
                                                    color: Colors.blue.shade700,
                                                  ),
                                                  const SizedBox(width: 4),
                                                  Text(
                                                    "${u['sure'].toStringAsFixed(1)}h",
                                                    style: TextStyle(
                                                      fontWeight:
                                                          FontWeight.bold,
                                                      color:
                                                          Colors.blue.shade700,
                                                      fontSize: 14,
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ),
                                          ],
                                        ),
                                      );
                                    }).toList(),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        )
                      : Center(
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                Icons.construction,
                                size: 80,
                                color: Colors.grey.shade300,
                              ),
                              const SizedBox(height: 16),
                              Text(
                                "Bu rapor yakında hazır olacak",
                                style: TextStyle(
                                  color: Colors.grey.shade600,
                                  fontSize: 16,
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                            ],
                          ),
                        ),
                ),
              ],
            ),
    );
  }
}
