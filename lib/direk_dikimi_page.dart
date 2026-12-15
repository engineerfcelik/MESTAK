import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:mesai_takip/main.dart';
import 'package:mesai_takip/theme/colors.dart';

const List<String> direkIlceleri = [
  'OVACIK',
  'YENİCE',
  'EFLANİ',
  'SAFRANBOLU',
  'ESKİPAZAR',
  'MERKEZ',
];

const String _durumBekliyor = 'BEKLIYOR';
const String _durumTamamlandi = 'TAMAMLANDI';

double? _parseOlcu(String text) {
  final t = text.trim().replaceAll(',', '.');
  if (t.isEmpty) return null;
  return double.tryParse(t);
}

String _formatTarih(Timestamp? ts) {
  if (ts == null) return '-';
  final d = ts.toDate();
  final gun = d.day.toString().padLeft(2, '0');
  final ay = d.month.toString().padLeft(2, '0');
  final saat = d.hour.toString().padLeft(2, '0');
  final dakika = d.minute.toString().padLeft(2, '0');
  return '$gun.$ay.${d.year} $saat:$dakika';
}

/// Direk Dikimi bölümü kullanıcılara gösterilsin mi? false iken ana menüdeki kart gizlenir ve
/// KEPÇECİ / İNŞAAT METAL EKİBİ unvanlı kullanıcılar doğrudan bu sayfaya yönlendirilmez.
/// Sayfa kodu ve `direkler` koleksiyonu olduğu gibi durur; true yapınca eski davranış döner.
const bool direkDikimiGorunur = false;

class DirekDikimiPage extends StatefulWidget {
  final String userName;
  final String unvan;

  const DirekDikimiPage({
    super.key,
    required this.userName,
    required this.unvan,
  });

  @override
  State<DirekDikimiPage> createState() => _DirekDikimiPageState();
}

class _DirekDikimiPageState extends State<DirekDikimiPage>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  bool _cikisYapiliyor = false;

  bool get _isKepceci => widget.unvan == 'KEPÇECİ';
  bool get _isInsaatMetal => widget.unvan == 'İNŞAAT METAL EKİBİ';

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _tabController.addListener(() {
      if (!_tabController.indexIsChanging) setState(() {});
    });
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _cikisYap() async {
    bool? onay = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: AppColors.dialogBackground,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'Çıkış Onayı',
          style: TextStyle(color: AppColors.dialogTitle),
        ),
        content: Text(
          'Çıkış yapmak istediğinize emin misiniz?',
          style: TextStyle(color: AppColors.dialogContent),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(
              'İptal',
              style: TextStyle(color: AppColors.dialogCancelButtonText),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(context).pop(true),
            style: ElevatedButton.styleFrom(backgroundColor: AppColors.error),
            child: const Text('Çıkış Yap', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );

    if (onay != true || !mounted) return;

    // Sayfa signOut sırasında kapansa bile yığın temizlenebilsin.
    final navigator = Navigator.of(context);

    // signOut'tan önce 'direkler' dinleyicileri kapansın: liste ağaçtan
    // kaldırılır ve StreamBuilder'ların dispose olduğu frame beklenir.
    setState(() => _cikisYapiliyor = true);
    await WidgetsBinding.instance.endOfFrame;

    try {
      await FirebaseAuth.instance.signOut();
    } catch (e) {
      if (!mounted) return;
      setState(() => _cikisYapiliyor = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Hata: $e'), backgroundColor: AppColors.error),
      );
      return;
    }

    navigator.pushAndRemoveUntil(
      MaterialPageRoute(builder: (context) => const LoginPage()),
      (route) => false,
    );
  }

  void _yeniDirekDialog() {
    final formKey = GlobalKey<FormState>();
    String secilenIlce = direkIlceleri[0];
    final koyMahalleController = TextEditingController();
    final derinlikController = TextEditingController();
    final enController = TextEditingController();
    final boyController = TextEditingController();
    bool gonderiliyor = false;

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
            final derinlik = _parseOlcu(derinlikController.text);
            final en = _parseOlcu(enController.text);
            final boy = _parseOlcu(boyController.text);
            final hacim = (derinlik != null && en != null && boy != null)
                ? derinlik * en * boy
                : null;

            return Padding(
              padding: EdgeInsets.only(
                bottom: MediaQuery.of(context).viewInsets.bottom,
                left: 16,
                right: 16,
                top: 16,
              ),
              child: Form(
                key: formKey,
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Icon(Icons.add_location_alt, color: AppColors.primary),
                          const SizedBox(width: 8),
                          Text(
                            'Yeni Direk',
                            style: TextStyle(
                              color: AppColors.dialogTitle,
                              fontWeight: FontWeight.bold,
                              fontSize: 18,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),

                      DropdownButtonFormField<String>(
                        value: secilenIlce,
                        decoration: InputDecoration(
                          labelText: 'İlçe *',
                          labelStyle: TextStyle(color: AppColors.textSecondary),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          filled: true,
                          fillColor: AppColors.surface,
                        ),
                        items: direkIlceleri
                            .map(
                              (e) => DropdownMenuItem(
                                value: e,
                                child: Text(
                                  e,
                                  style: TextStyle(color: AppColors.textPrimary),
                                ),
                              ),
                            )
                            .toList(),
                        onChanged: (val) =>
                            setStateDialog(() => secilenIlce = val!),
                      ),
                      const SizedBox(height: 12),

                      TextFormField(
                        controller: koyMahalleController,
                        decoration: InputDecoration(
                          labelText: 'Köy / Mahalle *',
                          labelStyle: TextStyle(color: AppColors.textSecondary),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          filled: true,
                          fillColor: AppColors.surface,
                        ),
                        style: TextStyle(color: AppColors.textPrimary),
                        validator: (val) => val == null || val.trim().isEmpty
                            ? 'Köy/Mahalle zorunludur'
                            : null,
                      ),
                      const SizedBox(height: 12),

                      Row(
                        children: [
                          Expanded(
                            child: TextFormField(
                              controller: derinlikController,
                              keyboardType:
                                  const TextInputType.numberWithOptions(
                                    decimal: true,
                                  ),
                              decoration: InputDecoration(
                                labelText: 'Derinlik (m) *',
                                labelStyle: TextStyle(
                                  color: AppColors.textSecondary,
                                ),
                                border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                filled: true,
                                fillColor: AppColors.surface,
                              ),
                              style: TextStyle(color: AppColors.textPrimary),
                              onChanged: (_) => setStateDialog(() {}),
                              validator: (val) => _parseOlcu(val ?? '') == null
                                  ? 'Geçersiz'
                                  : null,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: TextFormField(
                              controller: enController,
                              keyboardType:
                                  const TextInputType.numberWithOptions(
                                    decimal: true,
                                  ),
                              decoration: InputDecoration(
                                labelText: 'En (m) *',
                                labelStyle: TextStyle(
                                  color: AppColors.textSecondary,
                                ),
                                border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                filled: true,
                                fillColor: AppColors.surface,
                              ),
                              style: TextStyle(color: AppColors.textPrimary),
                              onChanged: (_) => setStateDialog(() {}),
                              validator: (val) => _parseOlcu(val ?? '') == null
                                  ? 'Geçersiz'
                                  : null,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: TextFormField(
                              controller: boyController,
                              keyboardType:
                                  const TextInputType.numberWithOptions(
                                    decimal: true,
                                  ),
                              decoration: InputDecoration(
                                labelText: 'Boy (m) *',
                                labelStyle: TextStyle(
                                  color: AppColors.textSecondary,
                                ),
                                border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                filled: true,
                                fillColor: AppColors.surface,
                              ),
                              style: TextStyle(color: AppColors.textPrimary),
                              onChanged: (_) => setStateDialog(() {}),
                              validator: (val) => _parseOlcu(val ?? '') == null
                                  ? 'Geçersiz'
                                  : null,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),

                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppColors.primary.withOpacity(0.15),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Row(
                          children: [
                            Icon(Icons.straighten, color: AppColors.primary),
                            const SizedBox(width: 8),
                            Text(
                              hacim != null
                                  ? 'Hacim: ${hacim.toStringAsFixed(2)} m³'
                                  : 'Hacim: - m³',
                              style: TextStyle(
                                color: AppColors.textPrimary,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 20),

                      SizedBox(
                        width: double.infinity,
                        child: ElevatedButton.icon(
                          onPressed: gonderiliyor
                              ? null
                              : () async {
                                  if (!formKey.currentState!.validate()) return;

                                  setStateDialog(() => gonderiliyor = true);

                                  try {
                                    final user = FirebaseAuth.instance.currentUser;
                                    await FirebaseFirestore.instance
                                        .collection('direkler')
                                        .add({
                                          'ilce': secilenIlce,
                                          'koyMahalle': koyMahalleController.text
                                              .trim(),
                                          'derinlik': derinlik,
                                          'en': en,
                                          'boy': boy,
                                          'hacimM3': hacim,
                                          'durum': _durumBekliyor,
                                          'kepceciUid': user?.uid,
                                          'kepceciAdi': widget.userName,
                                          'girisTarihi':
                                              FieldValue.serverTimestamp(),
                                          'siparisEdilenBetonM3': null,
                                          'tamamlayanAdi': null,
                                          'tamamlanmaTarihi': null,
                                        });

                                    if (!context.mounted) return;
                                    Navigator.pop(context);
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(
                                        content: const Text(
                                          'Direk kaydı gönderildi!',
                                        ),
                                        backgroundColor: AppColors.success,
                                        behavior: SnackBarBehavior.floating,
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(
                                            10,
                                          ),
                                        ),
                                      ),
                                    );
                                  } catch (e) {
                                    setStateDialog(() => gonderiliyor = false);
                                    if (!context.mounted) return;
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(
                                        content: Text('Hata: $e'),
                                        backgroundColor: AppColors.error,
                                      ),
                                    );
                                  }
                                },
                          icon: gonderiliyor
                              ? const SizedBox(
                                  width: 18,
                                  height: 18,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: Colors.white,
                                  ),
                                )
                              : const Icon(Icons.send),
                          label: const Text('Gönder'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppColors.primary,
                            foregroundColor: AppColors.textOnGold,
                            padding: const EdgeInsets.symmetric(vertical: 14),
                          ),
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

  void _detayDialog(DocumentSnapshot doc) {
    final data = doc.data() as Map<String, dynamic>;
    final tamamlanmis = data['durum'] == _durumTamamlandi;
    final canComplete = _isInsaatMetal && !tamamlanmis;

    final betonController = TextEditingController();
    bool gonderiliyor = false;

    showDialog(
      context: context,
      builder: (context) {
        return StatefulBuilder(
          builder: (context, setStateDialog) {
            return AlertDialog(
              backgroundColor: AppColors.dialogBackground,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
              title: Row(
                children: [
                  Icon(Icons.location_on, color: AppColors.primary),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      '${data['ilce'] ?? ''} - ${data['koyMahalle'] ?? ''}',
                      style: TextStyle(
                        color: AppColors.dialogTitle,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ],
              ),
              content: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _detaySatiri(
                      'Ölçüler',
                      '${(data['derinlik'] as num?)?.toStringAsFixed(2) ?? '-'} x '
                          '${(data['en'] as num?)?.toStringAsFixed(2) ?? '-'} x '
                          '${(data['boy'] as num?)?.toStringAsFixed(2) ?? '-'} m',
                    ),
                    _detaySatiri(
                      'Kazılan Hacim',
                      '${(data['hacimM3'] as num?)?.toStringAsFixed(2) ?? '-'} m³',
                    ),
                    _detaySatiri('Kepçeci', data['kepceciAdi'] ?? '-'),
                    _detaySatiri(
                      'Giriş Tarihi',
                      _formatTarih(data['girisTarihi'] as Timestamp?),
                    ),
                    if (tamamlanmis) ...[
                      const Divider(height: 24),
                      _detaySatiri(
                        'Sipariş Edilen Beton',
                        '${(data['siparisEdilenBetonM3'] as num?)?.toStringAsFixed(2) ?? '-'} m³',
                      ),
                      _detaySatiri(
                        'Sipariş Tarihi',
                        _formatTarih(data['tamamlanmaTarihi'] as Timestamp?),
                      ),
                      _detaySatiri('Tamamlayan', data['tamamlayanAdi'] ?? '-'),
                    ],
                    if (canComplete) ...[
                      const Divider(height: 24),
                      TextFormField(
                        controller: betonController,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        decoration: InputDecoration(
                          labelText: 'Sipariş Edilen Beton (m³) *',
                          labelStyle: TextStyle(
                            color: AppColors.textSecondary,
                          ),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                          filled: true,
                          fillColor: AppColors.surface,
                        ),
                        style: TextStyle(color: AppColors.textPrimary),
                      ),
                    ],
                  ],
                ),
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(context),
                  child: Text(
                    'Kapat',
                    style: TextStyle(color: AppColors.dialogCancelButtonText),
                  ),
                ),
                if (canComplete)
                  ElevatedButton.icon(
                    onPressed: gonderiliyor
                        ? null
                        : () async {
                            final beton = _parseOlcu(betonController.text);
                            if (beton == null || beton <= 0) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: const Text(
                                    'Geçerli bir beton miktarı giriniz',
                                  ),
                                  backgroundColor: AppColors.error,
                                ),
                              );
                              return;
                            }

                            setStateDialog(() => gonderiliyor = true);

                            try {
                              final user = FirebaseAuth.instance.currentUser;
                              await doc.reference.update({
                                'durum': _durumTamamlandi,
                                'siparisEdilenBetonM3': beton,
                                'tamamlayanUid': user?.uid,
                                'tamamlayanAdi': widget.userName,
                                'tamamlanmaTarihi':
                                    FieldValue.serverTimestamp(),
                              });

                              if (!context.mounted) return;
                              Navigator.pop(context);
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: const Text('İş tamamlandı olarak işaretlendi!'),
                                  backgroundColor: AppColors.success,
                                  behavior: SnackBarBehavior.floating,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                ),
                              );
                            } catch (e) {
                              setStateDialog(() => gonderiliyor = false);
                              if (!context.mounted) return;
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text('Hata: $e'),
                                  backgroundColor: AppColors.error,
                                ),
                              );
                            }
                          },
                    icon: gonderiliyor
                        ? const SizedBox(
                            width: 16,
                            height: 16,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : const Icon(Icons.check),
                    label: const Text('Tamamlandı'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: AppColors.textOnGold,
                    ),
                  ),
              ],
            );
          },
        );
      },
    );
  }

  Widget _detaySatiri(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 130,
            child: Text(
              label,
              style: TextStyle(
                color: AppColors.textSecondary,
                fontWeight: FontWeight.w600,
                fontSize: 13,
              ),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: TextStyle(color: AppColors.textPrimary, fontSize: 13),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildListe({required bool tamamlanmis}) {
    return StreamBuilder<QuerySnapshot>(
      stream: FirebaseFirestore.instance
          .collection('direkler')
          .where('durum', isEqualTo: tamamlanmis ? _durumTamamlandi : _durumBekliyor)
          .snapshots(),
      builder: (context, snapshot) {
        if (snapshot.hasError) {
          return Center(
            child: Text(
              'Bir hata oluştu: ${snapshot.error}',
              style: TextStyle(color: AppColors.error),
            ),
          );
        }
        if (!snapshot.hasData) {
          return Center(
            child: CircularProgressIndicator(
              valueColor: AlwaysStoppedAnimation<Color>(AppColors.primary),
            ),
          );
        }

        final docs = snapshot.data!.docs.toList()
          ..sort((a, b) {
            final aData = a.data() as Map<String, dynamic>;
            final bData = b.data() as Map<String, dynamic>;
            final aTs =
                (aData[tamamlanmis ? 'tamamlanmaTarihi' : 'girisTarihi']
                        as Timestamp?)
                    ?.millisecondsSinceEpoch ??
                0;
            final bTs =
                (bData[tamamlanmis ? 'tamamlanmaTarihi' : 'girisTarihi']
                        as Timestamp?)
                    ?.millisecondsSinceEpoch ??
                0;
            return bTs.compareTo(aTs);
          });

        if (docs.isEmpty) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(
                  tamamlanmis ? Icons.check_circle_outline : Icons.hourglass_empty,
                  size: 64,
                  color: AppColors.textSecondary.withOpacity(0.5),
                ),
                const SizedBox(height: 16),
                Text(
                  tamamlanmis ? 'Tamamlanan iş yok' : 'Bekleyen iş yok',
                  style: TextStyle(color: AppColors.textSecondary, fontSize: 16),
                ),
              ],
            ),
          );
        }

        return ListView.builder(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 90),
          itemCount: docs.length,
          itemBuilder: (context, index) {
            final doc = docs[index];
            final data = doc.data() as Map<String, dynamic>;

            return Card(
              color: AppColors.surface,
              margin: const EdgeInsets.only(bottom: 12),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
              elevation: 2,
              child: InkWell(
                borderRadius: BorderRadius.circular(12),
                onTap: () => _detayDialog(doc),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: (tamamlanmis
                                  ? AppColors.success
                                  : AppColors.warning)
                              .withOpacity(0.2),
                          shape: BoxShape.circle,
                        ),
                        child: Icon(
                          tamamlanmis ? Icons.check_circle : Icons.hourglass_top,
                          color: tamamlanmis
                              ? AppColors.successDark
                              : AppColors.warningDark,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '${data['ilce'] ?? ''} - ${data['koyMahalle'] ?? ''}',
                              style: TextStyle(
                                color: AppColors.textPrimary,
                                fontWeight: FontWeight.bold,
                                fontSize: 14,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              'Hacim: ${(data['hacimM3'] as num?)?.toStringAsFixed(2) ?? '-'} m³',
                              style: TextStyle(
                                color: AppColors.textSecondary,
                                fontSize: 12,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              tamamlanmis
                                  ? 'Sipariş Tarihi: ${_formatTarih(data['tamamlanmaTarihi'] as Timestamp?)}'
                                  : 'Giriş Tarihi: ${_formatTarih(data['girisTarihi'] as Timestamp?)}',
                              style: TextStyle(
                                color: AppColors.textSecondary,
                                fontSize: 12,
                              ),
                            ),
                          ],
                        ),
                      ),
                      Icon(Icons.chevron_right, color: AppColors.textHint),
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
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.appBar,
        flexibleSpace: Container(
          decoration: BoxDecoration(gradient: AppColors.appBarGradient),
        ),
        title: const Text(
          'Direk Dikimi',
          style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
        ),
        iconTheme: const IconThemeData(color: Colors.white),
        actions: [
          IconButton(
            icon: const Icon(Icons.logout, color: Colors.white),
            tooltip: 'Çıkış yap',
            onPressed: _cikisYapiliyor ? null : _cikisYap,
          ),
        ],
        bottom: TabBar(
          controller: _tabController,
          indicatorColor: AppColors.primary,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white70,
          labelStyle: const TextStyle(fontWeight: FontWeight.bold),
          tabs: const [
            Tab(text: 'Beklenen'),
            Tab(text: 'Tamamlanan'),
          ],
        ),
      ),
      body: _cikisYapiliyor
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabController,
              children: [
                _buildListe(tamamlanmis: false),
                _buildListe(tamamlanmis: true),
              ],
            ),
      floatingActionButton: (_isKepceci && _tabController.index == 0)
          ? FloatingActionButton.extended(
              onPressed: _yeniDirekDialog,
              backgroundColor: AppColors.primary,
              foregroundColor: AppColors.textOnGold,
              icon: const Icon(Icons.add_location_alt),
              label: const Text('Yeni Direk'),
            )
          : null,
    );
  }
}
