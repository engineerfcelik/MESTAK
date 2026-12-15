import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:mesai_takip/main.dart';
import 'package:mesai_takip/mesai_saatlerim_page.dart';
import 'package:mesai_takip/raporlar_page.dart';
import 'package:mesai_takip/theme/colors.dart';
import 'package:mesai_takip/services/update_service.dart';
import 'package:mesai_takip/widgets/update_dialog.dart';
import 'package:mesai_takip/gunluk_plan_page.dart';
import 'package:mesai_takip/direk_dikimi_page.dart';

class HomePage extends StatefulWidget {
  final String userName;
  final String userRole;
  final String userMp;
  final String userUnvan;

  const HomePage({
    Key? key,
    required this.userName,
    required this.userRole,
    required this.userMp,
    this.userUnvan = '',
  }) : super(key: key);

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage>
    with SingleTickerProviderStateMixin {
  late AnimationController _animationController;
  late Animation<double> _fadeAnimation;

  UpdateInfo? _updateInfo;

  @override
  void initState() {
    super.initState();

    _animationController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 800),
    );

    _fadeAnimation = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(parent: _animationController, curve: Curves.easeInOut),
    );

    _animationController.forward();

    // ✅ Güncelleme kontrolü ekle
    _checkForUpdate();
  }

  Future<void> _checkForUpdate() async {
    final update = await UpdateService.checkUpdate();
    if (update != null && mounted) {
      setState(() => _updateInfo = update);
    }
  }

  @override
  void dispose() {
    _animationController.dispose();
    super.dispose();
  }

  // ✅ Kullanıcı ekleme dialog'u - SADECE MAVİ YAKA
  void _showKullaniciEkleDialog() {
    final formKey = GlobalKey<FormState>();

    String adi = '';
    String soyadi = '';
    String phone = '';
    String unvan = '';
    int? sicil;
    String bolge = 'KUZEY'; // ✅ Varsayılan
    String dom = 'KARABÜK DOM'; // ✅ Varsayılan
    String mp = 'EFLANİ MP'; // Varsayılan
    String om = 'KARABÜK OM'; // ✅ Varsayılan

    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: AppColors.dialogBackground,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Row(
          children: [
            Icon(Icons.person_add, color: AppColors.primary),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                'Mavi Yaka Kullanıcı Ekle',
                style: TextStyle(
                  color: AppColors.dialogTitle,
                  fontWeight: FontWeight.bold,
                  fontSize: 18,
                ),
              ),
            ),
          ],
        ),
        content: SizedBox(
          width: double.maxFinite,
          child: SingleChildScrollView(
            child: Form(
              key: formKey,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  // ADI
                  TextFormField(
                    decoration: InputDecoration(
                      labelText: 'Adı *',
                      labelStyle: TextStyle(color: AppColors.textSecondary),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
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
                    onChanged: (val) => adi = val.trim(),
                    validator: (val) => val == null || val.trim().isEmpty
                        ? 'Adı zorunludur'
                        : null,
                  ),
                  const SizedBox(height: 12),

                  // SOYADI
                  TextFormField(
                    decoration: InputDecoration(
                      labelText: 'Soyadı *',
                      labelStyle: TextStyle(color: AppColors.textSecondary),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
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
                    onChanged: (val) => soyadi = val.trim(),
                    validator: (val) => val == null || val.trim().isEmpty
                        ? 'Soyadı zorunludur'
                        : null,
                  ),
                  const SizedBox(height: 12),

                  // SİCİL
                  TextFormField(
                    decoration: InputDecoration(
                      labelText: 'Sicil *',
                      labelStyle: TextStyle(color: AppColors.textSecondary),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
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
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    onChanged: (val) => sicil = int.tryParse(val),
                    validator: (val) {
                      if (val == null || val.trim().isEmpty) {
                        return 'Sicil zorunludur';
                      }
                      if (int.tryParse(val) == null) {
                        return 'Geçerli bir sayı giriniz';
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: 12),

                  // TELEFON
                  TextFormField(
                    decoration: InputDecoration(
                      labelText: 'Telefon *',
                      labelStyle: TextStyle(color: AppColors.textSecondary),
                      hintText: '+905XXXXXXXXX',
                      hintStyle: TextStyle(color: AppColors.textHint),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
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
                    keyboardType: TextInputType.phone,
                    onChanged: (val) => phone = val.trim(),
                    validator: (val) {
                      if (val == null || val.trim().isEmpty) {
                        return 'Telefon zorunludur';
                      }
                      if (!val.startsWith('+90')) {
                        return '+90 ile başlamalıdır';
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: 12),

                  // UNVAN (Dropdown)
                  DropdownButtonFormField<String>(
                    value: unvan.isEmpty ? null : unvan,
                    decoration: InputDecoration(
                      labelText: 'Unvan *',
                      labelStyle: TextStyle(color: AppColors.textSecondary),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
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
                    hint: Text(
                      'Unvan seçiniz',
                      style: TextStyle(color: AppColors.textHint),
                    ),
                    items:
                        [
                              'İSG KAPTANI',
                              'OPERATÖR',
                              'TELSİZ OPERATÖRÜ',
                              'BAKIM KAPTANI',
                              'BAKIM OPERATÖRÜ',
                              'İDARİ OFİS GÖREVLİSİ',
                              'KEPÇECİ',
                              'İNŞAAT METAL EKİBİ',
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
                    onChanged: (val) => unvan = val!,
                    validator: (val) =>
                        val == null || val.isEmpty ? 'Unvan seçiniz' : null,
                  ),
                  const SizedBox(height: 12),
                  // MP (Dropdown)
                  DropdownButtonFormField<String>(
                    value: mp,
                    decoration: InputDecoration(
                      labelText: 'MP *',
                      labelStyle: TextStyle(color: AppColors.textSecondary),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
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
                              'EFLANİ MP',
                              'YENİCE MP',
                              'MERKEZ',
                              'ESKİPAZAR MP',
                              'OFİS',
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
                    onChanged: (val) => mp = val!,
                    validator: (val) =>
                        val == null || val.isEmpty ? 'MP seçiniz' : null,
                  ),
                  const SizedBox(height: 12),

                  // BÖLGE
                  TextFormField(
                    initialValue: bolge, // ✅ Varsayılan değer göster
                    decoration: InputDecoration(
                      labelText: 'Bölge',
                      labelStyle: TextStyle(color: AppColors.textSecondary),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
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
                    onChanged: (val) => bolge = val.trim(),
                  ),
                  const SizedBox(height: 12),

                  // DOM
                  TextFormField(
                    initialValue: dom, // ✅ Varsayılan değer göster
                    decoration: InputDecoration(
                      labelText: 'DOM',
                      labelStyle: TextStyle(color: AppColors.textSecondary),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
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
                    onChanged: (val) => dom = val.trim(),
                  ),
                  const SizedBox(height: 12),

                  // OM
                  TextFormField(
                    initialValue: om, // ✅ Varsayılan değer göster
                    decoration: InputDecoration(
                      labelText: 'OM',
                      labelStyle: TextStyle(color: AppColors.textSecondary),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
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
                    onChanged: (val) => om = val.trim(),
                  ),
                ],
              ),
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text(
              'İptal',
              style: TextStyle(color: AppColors.dialogCancelButtonText),
            ),
          ),
          ElevatedButton.icon(
            onPressed: () async {
              if (!formKey.currentState!.validate()) return;

              // Loading göster
              showDialog(
                context: context,
                barrierDismissible: false,
                builder: (context) => Center(
                  child: CircularProgressIndicator(
                    valueColor: AlwaysStoppedAnimation<Color>(
                      AppColors.primary,
                    ),
                  ),
                ),
              );

              try {
                // Firestore'a ekle
                await FirebaseFirestore.instance.collection('users').add({
                  'adi': adi,
                  'soyadi': soyadi,
                  'sicil': sicil,
                  'phone': phone,
                  'unvan': unvan,
                  'mp': mp,
                  'bölge': bolge,
                  'dom': dom,
                  'om': om,
                  'role': 'user',
                  'yaka': 'MAVİ',
                  'createdAt': FieldValue.serverTimestamp(),
                });

                // Loading kapat
                Navigator.pop(context);
                // Dialog kapat
                Navigator.pop(context);

                // Başarı mesajı
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Row(
                      children: const [
                        Icon(Icons.check_circle, color: Colors.white),
                        SizedBox(width: 12),
                        Text('Kullanıcı başarıyla eklendi!'),
                      ],
                    ),
                    backgroundColor: AppColors.success,
                    behavior: SnackBarBehavior.floating,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                );
              } catch (e) {
                // Loading kapat
                Navigator.pop(context);

                // Hata mesajı
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Row(
                      children: [
                        const Icon(Icons.error_outline, color: Colors.white),
                        const SizedBox(width: 12),
                        Expanded(child: Text('Hata: $e')),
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
            },
            icon: const Icon(Icons.save),
            label: const Text('Kaydet'),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: AppColors.textOnGold,
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    // Admin menüleri - Tüm menüler
    final List<Map<String, dynamic>> adminMenus = [
      {
        'icon': Icons.access_time,
        'title': 'Mesai\nSaatlerim',
        'color': AppColors.siparisDetayIcon,
        'gradient': AppColors.greyGradient,
      },
      {
        'icon': Icons.today,
        'title': 'Günlük\nPlan',
        'color': AppColors.siparisDetayIcon,
        'gradient': AppColors.greyGradient,
      },
      if (direkDikimiGorunur)
      {
        'icon': Icons.add_location_alt,
        'title': 'Direk\nDikimi',
        'color': AppColors.siparisDetayIcon,
        'gradient': AppColors.greyGradient,
      },
      {
        'icon': Icons.receipt_long,
        'title': 'Sipariş\nDetay',
        'color': AppColors.siparisDetayIcon,
        'gradient': AppColors.greyGradient,
      },
      {
        'icon': Icons.assessment,
        'title': 'Raporlar',
        'color': AppColors.siparisDetayIcon,
        'gradient': AppColors.greyGradient,
      },
      {
        'icon': Icons.settings,
        'title': 'Ayarlar',
        'color': AppColors.siparisDetayIcon,
        'gradient': AppColors.greyGradient,
      },
    ];

    // User menüleri - Sınırlı menüler
    final List<Map<String, dynamic>> userMenus = [
      {
        'icon': Icons.access_time,
        'title': 'Mesai\nSaatlerim',
        'color': AppColors.siparisDetayIcon,
        'gradient': AppColors.greyGradient,
      },
      {
        'icon': Icons.today,
        'title': 'Günlük\nPlan',
        'color': AppColors.siparisDetayIcon,
        'gradient': AppColors.greyGradient,
      },
      if (direkDikimiGorunur)
      {
        'icon': Icons.add_location_alt,
        'title': 'Direk\nDikimi',
        'color': AppColors.siparisDetayIcon,
        'gradient': AppColors.greyGradient,
      },
      {
        'icon': Icons.receipt_long,
        'title': 'Sipariş\nDetay',
        'color': AppColors.siparisDetayIcon,
        'gradient': AppColors.greyGradient,
      },
    ];

    // Role göre menü seç
    final menus = widget.userRole == 'admin' ? adminMenus : userMenus;

    return Scaffold(
      backgroundColor: AppColors.background,
      body: Column(
        children: [
          // ✅ Güncelleme banner'ı
          if (_updateInfo != null)
            GestureDetector(
              onTap: () {
                showDialog(
                  context: context,
                  barrierDismissible: !_updateInfo!.forceUpdate,
                  builder: (_) => UpdateDialog(updateInfo: _updateInfo!),
                );
              },
              child: SafeArea(
                bottom: false,
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(
                    vertical: 10,
                    horizontal: 16,
                  ),
                  color: Colors.green,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: const [
                      Icon(Icons.system_update, color: Colors.white, size: 18),
                      SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          '🚀 Yeni güncelleme mevcut! Tıklayın.',
                          style: TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                            fontSize: 13,
                          ),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          // Mevcut içerik
          Expanded(
            child: CustomScrollView(
              slivers: [
                // ✅ Modern AppBar
                SliverAppBar(
                  expandedHeight: 110,
                  floating: false,
                  pinned: true,
                  backgroundColor: AppColors.appBar,
                  flexibleSpace: FlexibleSpaceBar(
                    background: Container(
                      decoration: BoxDecoration(
                        gradient: AppColors.appBarGradient,
                      ),
                      child: SafeArea(
                        child: Padding(
                          padding: const EdgeInsets.all(24.0),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.end,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              FadeTransition(
                                opacity: _fadeAnimation,
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      "Hoş Geldiniz 👋",
                                      style: TextStyle(
                                        fontSize: 14,
                                        color: Colors.white.withOpacity(0.9),
                                        fontWeight: FontWeight.w400,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      widget.userName,
                                      style: const TextStyle(
                                        fontSize: 24,
                                        fontWeight: FontWeight.bold,
                                        color: Colors.white,
                                        letterSpacing: 0.5,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                  actions: [
                    // ✅ Güncelleme butonu
                    if (_updateInfo != null)
                      IconButton(
                        icon: const Icon(
                          Icons.system_update,
                          color: Colors.greenAccent,
                        ),
                        tooltip: 'Güncelleme mevcut!',
                        onPressed: () {
                          showDialog(
                            context: context,
                            barrierDismissible: !_updateInfo!.forceUpdate,
                            builder: (_) =>
                                UpdateDialog(updateInfo: _updateInfo!),
                          );
                        },
                      ),
                    // ✅ Kullanıcı ekleme butonu (sadece admin görür)
                    if (widget.userRole == 'admin')
                      IconButton(
                        icon: const Icon(Icons.person_add, color: Colors.white),
                        tooltip: 'Mavi Yaka Kullanıcı Ekle',
                        onPressed: _showKullaniciEkleDialog,
                      ),
                    // Çıkış butonu
                    IconButton(
                      icon: const Icon(Icons.logout, color: Colors.white),
                      tooltip: 'Çıkış yap',
                      onPressed: () async {
                        bool? cikisOnayi = await showDialog<bool>(
                          context: context,
                          builder: (context) {
                            return AlertDialog(
                              backgroundColor: AppColors.dialogBackground,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(20),
                              ),
                              title: Row(
                                children: [
                                  Icon(
                                    Icons.logout,
                                    color: AppColors.dialogTitle,
                                  ),
                                  const SizedBox(width: 12),
                                  Text(
                                    'Çıkış Onayı',
                                    style: TextStyle(
                                      color: AppColors.dialogTitle,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ],
                              ),
                              content: Text(
                                'Çıkış yapmak istediğinize emin misiniz?',
                                style: TextStyle(
                                  color: AppColors.dialogContent,
                                  fontSize: 16,
                                ),
                              ),
                              actions: [
                                TextButton(
                                  onPressed: () =>
                                      Navigator.of(context).pop(false),
                                  child: Text(
                                    'İptal',
                                    style: TextStyle(
                                      color: AppColors.dialogCancelButtonText,
                                      fontSize: 16,
                                    ),
                                  ),
                                ),
                                ElevatedButton(
                                  onPressed: () =>
                                      Navigator.of(context).pop(true),
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: AppColors.error,
                                    foregroundColor: Colors.white,
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                  ),
                                  child: const Text(
                                    'Çıkış Yap',
                                    style: TextStyle(
                                      fontWeight: FontWeight.bold,
                                      fontSize: 16,
                                    ),
                                  ),
                                ),
                              ],
                            );
                          },
                        );

                        if (cikisOnayi == true) {
                          await FirebaseAuth.instance.signOut();
                          if (!mounted) return;
                          Navigator.pushReplacement(
                            context,
                            MaterialPageRoute(
                              builder: (context) => const LoginPage(),
                            ),
                          );
                        }
                      },
                    ),
                  ],
                ),

                // Kart butonlar
                SliverPadding(
                  padding: const EdgeInsets.all(20.0),
                  sliver: SliverGrid(
                    gridDelegate:
                        const SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: 2,
                          crossAxisSpacing: 16,
                          mainAxisSpacing: 16,
                          childAspectRatio: 1.0,
                        ),
                    delegate: SliverChildBuilderDelegate((context, index) {
                      return FadeTransition(
                        opacity: _fadeAnimation,
                        child: _buildModernMenuCard(
                          context,
                          menus[index]['icon'],
                          menus[index]['title'],
                          menus[index]['gradient'],
                          index,
                        ),
                      );
                    }, childCount: menus.length),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildModernMenuCard(
    BuildContext context,
    IconData icon,
    String title,
    List<Color> gradientColors,
    int index,
  ) {
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0.0, end: 1.0),
      duration: Duration(milliseconds: 400 + (index * 100)),
      curve: Curves.easeOutCubic,
      builder: (context, value, child) {
        return Transform.scale(scale: value, child: child);
      },
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(20),
          gradient: LinearGradient(
            colors: gradientColors,
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
          boxShadow: [
            BoxShadow(
              color: gradientColors[0].withOpacity(0.3),
              blurRadius: 12,
              offset: const Offset(0, 6),
            ),
          ],
        ),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(20),
            onTap: () {
              if (title == "Mesai\nSaatlerim") {
                Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (context) =>
                        MesaiSaatlerimPage(userRole: widget.userRole),
                  ),
                );
              } else if (title == "Raporlar") {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (context) => const RaporlarPage()),
                );
              } else if (title == "Günlük\nPlan") {
                Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (context) => GunlukPlanPage(
                      userMp: widget.userMp,
                      userRole: widget.userRole,
                    ),
                  ),
                );
              } else if (direkDikimiGorunur && title == "Direk\nDikimi") {
                Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (context) => DirekDikimiPage(
                      userName: widget.userName,
                      unvan: widget.userUnvan,
                    ),
                  ),
                );
              } else {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Row(
                      children: [
                        const Icon(Icons.info_outline, color: Colors.white),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(
                            '${title.replaceAll('\n', ' ')} sayfası henüz aktif değil.',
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
            },
            child: Padding(
              padding: const EdgeInsets.all(16.0),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(0.3),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(icon, size: 32, color: Colors.white),
                  ),
                  const SizedBox(height: 10),
                  Flexible(
                    child: Text(
                      title,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.bold,
                        color: Colors.white,
                        height: 1.1,
                      ),
                      maxLines: 3,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
