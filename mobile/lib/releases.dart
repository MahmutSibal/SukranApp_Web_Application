import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;

typedef Release = ({int code, String digest});
Release? latestAndroid(List<dynamic> releases, int installed) {
  Release? best;
  for (final row in releases) {
    if (row['draft'] != false || row['prerelease'] != false) continue;
    final tag = RegExp(r'^android-([0-9]+)$').firstMatch(row['tag_name'] ?? '');
    if (tag == null) continue;
    final code = int.tryParse(tag[1]!);
    if (code == null ||
        code <= (best?.code ?? installed) ||
        code > 2100000000) {
      continue;
    }
    for (final asset in row['assets'] as List) {
      final digest = asset['digest'];
      if (asset['name'] == 'sukran-$code.apk' &&
          digest is String &&
          RegExp(r'^sha256:[a-f0-9]{64}$').hasMatch(digest)) {
        best = (code: code, digest: digest);
      }
    }
  }
  return best;
}

class Updates extends StatefulWidget {
  final Widget child;
  const Updates({super.key, required this.child});
  @override
  State<Updates> createState() => _UpdatesState();
}

class _UpdatesState extends State<Updates> with WidgetsBindingObserver {
  static const bridge = MethodChannel('sukran/releases');
  Timer? timer;
  bool working = false, foreground = true;
  DateTime? last;
  Release? ready;
  String? error;
  @override
  void initState() {
    super.initState();
    if (!Platform.isAndroid) return;
    WidgetsBinding.instance.addObserver(this);
    check();
    timer = Timer.periodic(const Duration(minutes: 15), (_) => check());
  }

  @override
  void dispose() {
    timer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    foreground = state == AppLifecycleState.resumed;
    if (foreground) check();
  }

  Future<void> check() async {
    if (working ||
        !foreground ||
        ready != null ||
        last != null &&
            DateTime.now().difference(last!) < const Duration(minutes: 3)) {
      return;
    }
    working = true;
    last = DateTime.now();
    try {
      final code = await bridge.invokeMethod<int>('version');
      final response = await http
          .get(
            Uri.https(
              'api.github.com',
              '/repos/MahmutSibal/SukranApp_Web_Application/releases',
            ),
            headers: {'User-Agent': 'Sukran-Ekip'},
          )
          .timeout(const Duration(seconds: 12));
      if (response.statusCode != 200 || code == null) return;
      final release = latestAndroid(jsonDecode(response.body), code);
      if (release == null) return;
      await bridge.invokeMethod('download', {
        'code': release.code,
        'digest': release.digest,
      });
      if (mounted) setState(() => ready = release);
    } catch (_) {
      // The restaurant stays usable offline or while GitHub is unavailable.
    } finally {
      working = false;
    }
  }

  Future<void> install() async {
    try {
      final ok = await bridge.invokeMethod<bool>('install');
      if (mounted) {
        setState(
          () => error = ok == true
              ? null
              : 'Android iznini verdikten sonra tekrar Kur’a dokunun.',
        );
      }
    } catch (_) {
      if (mounted) setState(() => error = 'Kurulum başlatılamadı.');
    }
  }

  @override
  Widget build(BuildContext context) => Column(
    children: [
      if (ready != null)
        Material(
          color: const Color(0xffffedbf),
          child: SafeArea(
            bottom: false,
            child: ListTile(
              title: Text(error ?? 'Yeni sürüm hazır · ${ready!.code}'),
              trailing: TextButton(
                onPressed: install,
                child: const Text('Kur'),
              ),
            ),
          ),
        ),
      Expanded(child: widget.child),
    ],
  );
}
