import 'package:dio/dio.dart';
import 'package:firebase_remote_config/firebase_remote_config.dart';
import 'package:open_filex/open_filex.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';

class UpdateService {
  static final _remoteConfig = FirebaseRemoteConfig.instance;

  static Future<void> init() async {
    await _remoteConfig.setConfigSettings(
      RemoteConfigSettings(
        fetchTimeout: const Duration(seconds: 10),
        minimumFetchInterval: const Duration(minutes: 0),
      ),
    );
    await _remoteConfig.fetchAndActivate();
  }

  static Future<UpdateInfo?> checkUpdate() async {
    final packageInfo = await PackageInfo.fromPlatform();
    final currentVersion = packageInfo.version;
    final latestVersion = _remoteConfig.getString('latest_version');
    final apkUrl = _remoteConfig.getString('apk_download_url');
    final forceUpdate = _remoteConfig.getBool('force_update');
    final message = _remoteConfig.getString('update_message');

    if (_isNewerVersion(latestVersion, currentVersion)) {
      return UpdateInfo(
        latestVersion: latestVersion,
        apkUrl: apkUrl,
        forceUpdate: forceUpdate,
        message: message,
      );
    }
    return null;
  }

  static bool _isNewerVersion(String latest, String current) {
    final l = latest.split('.').map(int.parse).toList();
    final c = current.split('.').map(int.parse).toList();
    for (int i = 0; i < 3; i++) {
      if (l[i] > c[i]) return true;
      if (l[i] < c[i]) return false;
    }
    return false;
  }

  static Future<void> downloadAndInstall(
    String url, {
    Function(int, int)? onProgress,
    CancelToken? cancelToken,
  }) async {
    if (!await Permission.requestInstallPackages.isGranted) {
      await Permission.requestInstallPackages.request();
    }

    final dir = await getExternalStorageDirectory();
    final savePath = '${dir!.path}/update.apk';

    final dio = Dio();
    dio.options.connectTimeout = const Duration(seconds: 30);
    dio.options.receiveTimeout = const Duration(minutes: 5);

    await dio.download(
      url,
      savePath,
      onReceiveProgress: onProgress,
      cancelToken: cancelToken, // ✅ eklendi
      options: Options(headers: {'Accept-Encoding': 'identity'}),
      deleteOnError: false,
    );

    await OpenFilex.open(savePath);
  }
}

class UpdateInfo {
  final String latestVersion;
  final String apkUrl;
  final bool forceUpdate;
  final String message;

  UpdateInfo({
    required this.latestVersion,
    required this.apkUrl,
    required this.forceUpdate,
    required this.message,
  });
}
