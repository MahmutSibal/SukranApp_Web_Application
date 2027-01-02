import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

typedef Data = Map<String, dynamic>;

enum Staff {
  owner('RestaurantOwner', 'İşletme sahibi'),
  waiter('Waiter', 'Garson'),
  kitchen('Kitchen', 'Mutfak');

  const Staff(this.code, this.title);
  final String code, title;
  static Staff parse(String? role) => values.firstWhere(
    (r) => r.code == role,
    orElse: () => throw 'Bu uygulama yalnızca restoran ekibi içindir.',
  );
}

class SessionExpired implements Exception {}

class Service {
  static const host = 'https://mahmutapp.tryasp.net';
  static const vault = FlutterSecureStorage();
  final http.Client client = http.Client();
  String access = '', rid = '';
  late Staff role;
  bool demo = false, closed = false;
  Future<void>? refreshing;
  Future<dynamic> request(
    String path, {
    String method = 'GET',
    Data? body,
    String? captcha,
    bool retry = true,
  }) async {
    if (closed) throw SessionExpired();
    final auth = !path.startsWith('/auth/') || path == '/auth/logout';
    final req = http.Request(method, Uri.parse('$host/api$path'))
      ..followRedirects = false;
    req.headers.addAll({
      'Content-Type': 'application/json',
      if (auth) 'Authorization': 'Bearer $access',
      'X-Turnstile-Token': ?captcha,
    });
    if (body != null) req.bodyBytes = utf8.encode(jsonEncode(body));
    final result = await http.Response.fromStream(
      await client.send(req).timeout(const Duration(seconds: 14)),
    ).timeout(const Duration(seconds: 15));
    if (result.statusCode == 401 && auth && retry && path != '/auth/logout') {
      try {
        await (refreshing ??= resume().whenComplete(() => refreshing = null));
      } on SessionExpired {
        rethrow;
      }
      return request(path, method: method, body: body, retry: false);
    }
    if (result.statusCode == 401 && (auth || path == '/auth/refresh')) {
      throw SessionExpired();
    }
    if (result.statusCode == 429) throw 'Çok fazla istek. Biraz bekleyin.';
    if (result.statusCode >= 500) {
      throw 'Sunucuya ulaşılamadı. Yeniden deneyin.';
    }
    if (result.statusCode < 200 || result.statusCode >= 300) {
      if (path == '/auth/login') {
        throw 'Giriş bilgilerinizi ve güvenlik doğrulamasını kontrol edin.';
      }
      if (path.contains('2fa')) throw 'Kod geçersiz veya süresi doldu.';
      throw 'İşlem yapılamadı. Yetkinizi ve güncel durumu kontrol edin.';
    }
    return result.bodyBytes.isEmpty
        ? null
        : jsonDecode(utf8.decode(result.bodyBytes));
  }

  Future<void> accept(Data data) async {
    final raw = data['accessToken'] as String;
    final claims = jsonDecode(
      utf8.decode(base64Url.decode(base64Url.normalize(raw.split('.')[1]))),
    );
    final next = Staff.parse(
      claims['role'] ??
          claims['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'],
    );
    final restaurant = claims['restaurantId'] as String?;
    if (restaurant == null || restaurant.isEmpty) {
      throw 'Hesabınıza restoran atanmamış.';
    }
    if (closed || rid.isNotEmpty && (rid != restaurant || role != next)) {
      throw SessionExpired();
    }
    role = next;
    rid = restaurant;
    access = raw;
    final token = data['refreshToken'];
    if (token is String && token.isNotEmpty) {
      await vault.write(key: 'staff.refresh', value: token);
    }
  }

  Future<void> resume() async {
    final token = await vault.read(key: 'staff.refresh');
    if (token == null) throw SessionExpired();
    await accept(
      await request(
        '/auth/refresh',
        method: 'POST',
        body: {'refreshToken': token},
      ),
    );
  }

  Future<void> logout() async {
    if (!demo) {
      try {
        await refreshing;
      } catch (_) {}
      final token = await vault.read(key: 'staff.refresh');
      await vault.delete(key: 'staff.refresh');
      if (token != null) {
        try {
          await request(
            '/auth/logout',
            method: 'POST',
            body: {'refreshToken': token},
            retry: false,
          ).timeout(const Duration(seconds: 4));
        } catch (_) {}
      }
    }
    closed = true;
    access = '';
    client.close();
  }

  Future<List<Data>> orders() async {
    final list = <Data>[];
    for (var page = 1; ; page++) {
      final data = await request(
        '/orders/restaurant/$rid?sessionStatus=1&pageSize=200&page=$page',
      );
      list.addAll((data['items'] as List).cast<Data>());
      if (data['hasNext'] != true) break;
    }
    return list;
  }
}

String message(Object e) =>
    e is String ? e : 'Bağlantı kurulamadı. Lütfen tekrar deneyin.';
