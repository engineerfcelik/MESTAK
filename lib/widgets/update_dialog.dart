import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import '../services/update_service.dart';

class UpdateDialog extends StatefulWidget {
  final UpdateInfo updateInfo;
  const UpdateDialog({super.key, required this.updateInfo});

  @override
  State<UpdateDialog> createState() => _UpdateDialogState();
}

class _UpdateDialogState extends State<UpdateDialog> {
  bool _downloading = false;
  double _progress = 0;
  CancelToken? _cancelToken; // ✅ İptal token'ı

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: !widget.updateInfo.forceUpdate && !_downloading,
      child: AlertDialog(
        title: const Text('🚀 Güncelleme Mevcut'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(widget.updateInfo.message),
            const SizedBox(height: 8),
            Text(
              'Yeni sürüm: ${widget.updateInfo.latestVersion}',
              style: const TextStyle(fontWeight: FontWeight.bold),
            ),
            if (_downloading) ...[
              const SizedBox(height: 16),
              LinearProgressIndicator(value: _progress),
              const SizedBox(height: 8),
              Text('%${(_progress * 100).toStringAsFixed(0)} indiriliyor...'),
            ],
          ],
        ),
        actions: [
          // ✅ İndirme yokken "Sonra" butonu
          if (!widget.updateInfo.forceUpdate && !_downloading)
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Sonra'),
            ),
          // ✅ İndirme sırasında "İptal" butonu
          if (_downloading)
            TextButton(
              onPressed: _cancelDownload,
              child: const Text('İptal', style: TextStyle(color: Colors.red)),
            ),
          // ✅ Güncelle butonu
          ElevatedButton(
            onPressed: _downloading ? null : _startDownload,
            child: Text(_downloading ? 'İndiriliyor...' : 'Güncelle'),
          ),
        ],
      ),
    );
  }

  Future<void> _startDownload() async {
    _cancelToken = CancelToken(); // ✅ Her indirmede yeni token
    setState(() {
      _downloading = true;
      _progress = 0;
    });
    try {
      await UpdateService.downloadAndInstall(
        widget.updateInfo.apkUrl,
        cancelToken: _cancelToken,
        onProgress: (received, total) {
          if (total > 0) {
            setState(() => _progress = received / total);
          }
        },
      );
    } catch (e) {
      if (mounted) {
        setState(() {
          _downloading = false;
          _progress = 0;
        });
        if (e is! DioException || e.type != DioExceptionType.cancel) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('İndirme başarısız, tekrar deneyin.'),
              backgroundColor: Colors.red,
            ),
          );
        }
      }
    }
  }

  void _cancelDownload() {
    _cancelToken?.cancel('Kullanıcı iptal etti.');
    setState(() {
      _downloading = false;
      _progress = 0;
    });
  }
}
