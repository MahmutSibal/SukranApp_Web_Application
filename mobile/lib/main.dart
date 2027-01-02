import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:webview_flutter/webview_flutter.dart';

import 'service.dart';
import 'releases.dart';
import 'board.dart';

void main() => runApp(const StaffApp());
const forest = Color(0xff104c3c),
    mint = Color(0xffdef2e8),
    paper = Color(0xfff4f6f3),
    gold = Color(0xffffcf7c);

class StaffApp extends StatelessWidget {
  const StaffApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    builder: (_, child) => Updates(child: child!),
    debugShowCheckedModeBanner: false,
    title: 'Şükran Ekip',
    theme: ThemeData(
      colorScheme: ColorScheme.fromSeed(
        seedColor: forest,
        primary: forest,
        surface: Colors.white,
      ),
      scaffoldBackgroundColor: paper,
      appBarTheme: const AppBarTheme(backgroundColor: paper),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(15),
          borderSide: BorderSide.none,
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size(48, 50),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(15),
          ),
        ),
      ),
    ),
    home: const Login(),
  );
}

class Login extends StatefulWidget {
  const Login({super.key, this.restore = true});
  final bool restore;
  @override
  State<Login> createState() => _LoginState();
}

class _LoginState extends State<Login> {
  final api = Service(),
      mail = TextEditingController(),
      password = TextEditingController(),
      otp = TextEditingController();
  bool busy = false, ready = false, hidden = true;
  String? challenge, verification, ticket, issue;
  WebViewController? widgetController;
  @override
  void initState() {
    super.initState();
    init();
  }

  @override
  void dispose() {
    mail.dispose();
    password.dispose();
    otp.dispose();
    super.dispose();
  }

  void open() {
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(
        builder: (_) =>
            Board(api: api, onLogout: () => const Login(restore: false)),
      ),
    );
  }

  Future<void> init() async {
    if (widget.restore) {
      try {
        await api.resume();
        open();
        return;
      } on SessionExpired {
        await Service.vault.delete(key: 'staff.refresh');
      } catch (_) {}
    }
    if (mounted) await configure();
  }

  Future<void> configure() async {
    try {
      final config = await api.request('/auth/human-verification');
      if (!mounted) return;
      if (config['enabled'] == true) {
        final key = config['siteKey'] as String;
        if (!RegExp(r'^[A-Za-z0-9_-]+$').hasMatch(key)) {
          throw 'Doğrulama yüklenemedi.';
        }
        challenge = key;
        final view = WebViewController();
        widgetController = view;
        await view.setJavaScriptMode(JavaScriptMode.unrestricted);
        await view.addJavaScriptChannel(
          'Verification',
          onMessageReceived: (m) {
            if (mounted) {
              setState(
                () => verification = m.message.isEmpty ? null : m.message,
              );
            }
          },
        );
        await view.setNavigationDelegate(
          NavigationDelegate(
            onNavigationRequest: (req) =>
                req.isMainFrame &&
                    Uri.tryParse(req.url)?.host != 'sukranapp.com'
                ? NavigationDecision.prevent
                : NavigationDecision.navigate,
          ),
        );
        await view.loadHtmlString(
          '''<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#f4f6f3}</style>
 <script>function done(t){Verification.postMessage(t)} function reset(){done('')}</script>
 <div class="cf-turnstile" data-sitekey="$key" data-size="flexible" data-callback="done" data-expired-callback="reset" data-error-callback="reset"></div>
 <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>''',
          baseUrl: 'https://sukranapp.com/',
        );
      }
      if (mounted) setState(() => ready = true);
    } catch (e) {
      if (mounted) setState(() => issue = message(e));
    }
  }

  Future<void> login() async {
    if (busy) return;
    setState(() {
      busy = true;
      issue = null;
    });
    try {
      final result = ticket == null
          ? await api.request(
              '/auth/login',
              method: 'POST',
              body: {'email': mail.text.trim(), 'password': password.text},
              captcha: verification,
            )
          : await api.request(
              '/auth/2fa/verify',
              method: 'POST',
              body: {'ticket': ticket, 'code': otp.text.trim()},
            );
      if (result['twoFactorRequired'] == true) {
        if (result['setupRequired'] == true) {
          throw 'İlk doğrulama kurulumunu web panelinde tamamlayın.';
        }
        ticket = result['ticket'];
        password.clear();
        return;
      }
      await api.accept(result);
      open();
    } catch (e) {
      issue = message(e);
      if (ticket == null && challenge != null) {
        verification = null;
        await widgetController
            ?.runJavaScript('window.turnstile?.reset()')
            .catchError((_) {});
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> demo() async {
    final role = await showModalBottomSheet<Staff>(
      context: context,
      showDragHandle: true,
      builder: (c) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text(
              'Demo hesabı seç',
              style: TextStyle(fontWeight: FontWeight.bold, fontSize: 19),
            ),
            const Text('Gerçek sipariş ve ödeme oluşturulmaz.'),
            for (final r in Staff.values)
              ListTile(
                leading: Icon(
                  [
                    Icons.storefront,
                    Icons.room_service_outlined,
                    Icons.soup_kitchen_outlined,
                  ][r.index],
                ),
                title: Text(r.title),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => Navigator.pop(c, r),
              ),
          ],
        ),
      ),
    );
    if (role == null || !mounted) return;
    final mock = Service()
      ..demo = true
      ..role = role;
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) =>
            Board(api: mock, onLogout: () => const Login(restore: false)),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final wide = MediaQuery.sizeOf(context).width >= 820;
    final brand = Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(27),
            border: Border.all(color: const Color(0xffb6984d)),
            boxShadow: const [
              BoxShadow(
                color: Colors.black38,
                blurRadius: 30,
                offset: Offset(0, 12),
              ),
            ],
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(26),
            child: Image.asset('launcher.png', width: wide ? 168 : 112),
          ),
        ),
        const SizedBox(height: 20),
        const Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            SizedBox(width: 31, child: Divider(color: Color(0xffc8a654))),
            SizedBox(width: 13),
            Text(
              'EKİP PORTALI',
              style: TextStyle(
                fontSize: 11,
                letterSpacing: 3,
                fontWeight: FontWeight.w700,
                color: gold,
              ),
            ),
            SizedBox(width: 13),
            SizedBox(width: 31, child: Divider(color: Color(0xffc8a654))),
          ],
        ),
        if (wide)
          const Padding(
            padding: EdgeInsets.only(top: 24),
            child: Text(
              'Salon ve mutfak,\naynı masada.',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 34,
                color: Colors.white,
                fontFamily: 'serif',
              ),
            ),
          ),
      ],
    );
    final form = Theme(
      data: Theme.of(context).copyWith(
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: const Color(0xfff6f7f4),
          prefixIconColor: forest,
          labelStyle: const TextStyle(color: Color(0xff53625a)),
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: const BorderSide(color: Color(0xffdde3dd)),
          ),
        ),
      ),
      child: Container(
        padding: EdgeInsets.fromLTRB(wide ? 34 : 22, 28, wide ? 34 : 22, 20),
        decoration: BoxDecoration(
          color: const Color(0xfffffefa),
          borderRadius: BorderRadius.circular(28),
          boxShadow: const [
            BoxShadow(
              color: Colors.black26,
              blurRadius: 36,
              offset: Offset(0, 12),
            ),
          ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              ticket == null ? 'Hoş geldiniz' : 'İki adımlı doğrulama',
              style: const TextStyle(
                fontFamily: 'serif',
                fontSize: 29,
                fontWeight: FontWeight.w700,
                color: forest,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              ticket == null
                  ? 'Devam etmek için ekip hesabınızla giriş yapın.'
                  : 'Authenticator veya kurtarma kodunuzu girin.',
              style: const TextStyle(color: Color(0xff64716a), height: 1.45),
            ),
            const SizedBox(height: 22),
            if (ticket == null) ...[
              TextField(
                controller: mail,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(
                  labelText: 'E-posta adresi',
                  prefixIcon: Icon(Icons.mail_outline),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: password,
                obscureText: hidden,
                decoration: InputDecoration(
                  labelText: 'Şifre',
                  prefixIcon: const Icon(Icons.lock_outline),
                  suffixIcon: IconButton(
                    onPressed: () => setState(() => hidden = !hidden),
                    icon: Icon(
                      hidden
                          ? Icons.visibility_outlined
                          : Icons.visibility_off_outlined,
                    ),
                  ),
                ),
              ),
              if (widgetController != null)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: SizedBox(
                    height: 78,
                    child: WebViewWidget(controller: widgetController!),
                  ),
                ),
            ] else
              TextField(
                controller: otp,
                decoration: const InputDecoration(labelText: 'Doğrulama kodu'),
              ),
            if (issue != null)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 10),
                child: Text(issue!, style: const TextStyle(color: Colors.red)),
              ),
            if (!ready && issue != null)
              TextButton(
                onPressed: configure,
                child: const Text('Tekrar bağlan'),
              ),
            const SizedBox(height: 16),
            FilledButton(
              onPressed:
                  busy ||
                      !ready ||
                      ticket == null &&
                          challenge != null &&
                          verification == null
                  ? null
                  : login,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(
                    busy
                        ? 'Kontrol ediliyor…'
                        : ticket != null
                        ? 'Doğrula'
                        : 'Giriş yap',
                    style: const TextStyle(
                      fontWeight: FontWeight.bold,
                      fontSize: 16,
                    ),
                  ),
                  const SizedBox(width: 12),
                  const Icon(Icons.arrow_forward_rounded, size: 20),
                ],
              ),
            ),
            if (ticket != null)
              TextButton(
                onPressed: busy
                    ? null
                    : () => Navigator.pushReplacement(
                        context,
                        MaterialPageRoute(
                          builder: (_) => const Login(restore: false),
                        ),
                      ),
                child: const Text('Girişe dön'),
              ),

            const SizedBox(height: 8),
            TextButton.icon(
              onPressed: busy ? null : demo,
              icon: const Icon(Icons.play_circle_outline, size: 19),
              label: const Text('Demo ile keşfet'),
            ),
          ],
        ),
      ),
    );
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        backgroundColor: const Color(0xff03271e),
        body: DecoratedBox(
          decoration: const BoxDecoration(
            gradient: RadialGradient(
              center: Alignment(-.4, -.55),
              radius: 1,
              colors: [forest, Color(0xff03271e)],
            ),
          ),
          child: Stack(
            fit: StackFit.expand,
            children: [
              const CustomPaint(painter: Filigree()),
              SafeArea(
                child: Center(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 18,
                      vertical: 24,
                    ),
                    child: ConstrainedBox(
                      constraints: BoxConstraints(maxWidth: wide ? 960 : 440),
                      child: wide
                          ? Row(
                              children: [
                                Expanded(child: brand),
                                Expanded(child: form),
                              ],
                            )
                          : Column(
                              children: [
                                brand,
                                const SizedBox(height: 27),
                                form,
                              ],
                            ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class Filigree extends CustomPainter {
  const Filigree();
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = const Color(0x25e2c780)
      ..style = PaintingStyle.stroke
      ..strokeWidth = .8;
    for (final o in [
      Offset(-120, size.height * .1),
      Offset(size.width + 130, size.height * .86),
    ]) {
      for (int i = 0; i < 12; i++) {
        canvas.drawCircle(o, 170 + i * 12, p);
      }
    }
  }

  @override
  bool shouldRepaint(Filigree oldDelegate) => false;
}
