import 'dart:async';

import 'package:flutter/material.dart';
import 'package:signalr_netcore/signalr_client.dart';

import 'main.dart' show forest, mint, gold;
import 'service.dart';

List<Data> items(Data order) => (order['items'] as List).cast<Data>();
const stages = [
  '',
  'Yeni',
  'Mutfakta',
  'Hazırlanıyor',
  'Servise hazır',
  'Teslim edildi',
];
int? nextStage(Staff role, int s) {
  if (s == 4) return role == Staff.kitchen ? null : 5;
  if (role == Staff.waiter) return null;
  return switch (s) {
    1 || 2 => 3,
    3 => 4,
    _ => null,
  };
}

class Board extends StatefulWidget {
  const Board({super.key, required this.api, required this.onLogout});
  final Service api;
  final Widget Function() onLogout;
  @override
  State<Board> createState() => _BoardState();
}

class _BoardState extends State<Board> with WidgetsBindingObserver {
  Service get api => widget.api;
  Staff get role => api.role;
  List<Data> orders = [], tables = [];
  final calls = <int, String>{};
  Timer? timer;
  HubConnection? hub;
  bool loading = false,
      busy = false,
      live = false,
      leaving = false,
      again = false;
  String? error;
  int page = 0;
  bool get kitchen => role == Staff.kitchen;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (api.demo) {
      tables = List.generate(
        8,
        (i) => {
          'tableNo': i + 1,
          'status': [2, 4, 6].contains(i) ? 'Occupied' : 'Available',
        },
      );
      orders = List.generate(
        3,
        (i) => {
          'id': 'demo$i',
          'tableNo': 3 + i * 2,
          'items': [
            {
              'name': ['Izgara köfte', 'Mercimek çorbası', 'Türk kahvesi'][i],
              'status': [1, 3, 4][i],
              'price': [32000, 11000, 9500][i],
              'extras': [
                ['Az pişmiş'],
                [],
                ['Sade'],
              ][i],
            },
            if (i != 2)
              {
                'name': 'Ayran',
                'status': i == 0 ? 1 : 3,
                'price': 4500,
                'extras': [],
              },
          ],
        },
      );
      calls[5] = 'Hesap istiyor';
    } else {
      refresh();
      connect();
      timer = Timer.periodic(const Duration(seconds: 30), (_) => refresh());
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && !api.demo) {
      refresh();
      if (hub?.state == HubConnectionState.Disconnected) connect();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    timer?.cancel();
    hub?.stop();
    super.dispose();
  }

  Future<void> connect() async {
    if (leaving || !mounted) return;
    final h = HubConnectionBuilder()
        .withUrl(
          '${Service.host}/hubs/orders',
          options: HttpConnectionOptions(
            accessTokenFactory: () async => api.access,
          ),
        )
        .withAutomaticReconnect()
        .build();
    hub = h;
    void status(bool value) {
      if (mounted && hub == h) setState(() => live = value);
    }

    for (final e in ['orderUpdated', 'orderCreated']) {
      h.on(e, (_) => refresh());
    }
    h.on('waiterCalled', (args) {
      if (kitchen || !mounted || args == null || args.isEmpty) return;
      final data = args.first as Map;
      setState(
        () => calls[data['tableNo']] = data['reason'] == 1
            ? 'Hesap istiyor'
            : 'Garson çağırıyor',
      );
    });
    h.onreconnecting(({error}) => status(false));
    h.onclose(({error}) => status(false));
    h.onreconnected(({connectionId}) {
      status(true);
      refresh();
    });
    try {
      await h.start();
      status(true);
      refresh();
    } catch (_) {
      status(false);
    }
  }

  Future<void> refresh() async {
    if (!mounted || api.demo || leaving) return;
    if (loading) {
      again = true;
      return;
    }
    loading = true;
    try {
      final values = await Future.wait<dynamic>([
        api.orders(),
        if (!kitchen) api.request('/restaurants/${api.rid}/tables'),
      ]);
      if (!mounted) return;
      setState(() {
        orders = values.first as List<Data>;
        if (!kitchen) tables = (values[1] as List).cast<Data>();
        error = null;
      });
    } on SessionExpired {
      await logout();
    } catch (e) {
      if (mounted) setState(() => error = message(e));
    } finally {
      loading = false;
      if (again) {
        again = false;
        refresh();
      }
    }
  }

  Future<void> logout() async {
    if (leaving) return;
    leaving = true;
    timer?.cancel();
    await hub?.stop();
    if (api.demo) {
      if (mounted) Navigator.pop(context);
      return;
    }
    await api.logout();
    if (mounted) {
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(builder: (_) => widget.onLogout()),
        (_) => false,
      );
    }
  }

  Future<void> run(Future<void> Function() fn) async {
    if (busy) return;
    setState(() => busy = true);
    try {
      await fn();
      await refresh();
    } on SessionExpired {
      await logout();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(message(e))));
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  void update(Data o, Data i, int s) => run(() async {
    if (api.demo) {
      i['status'] = s;
      return;
    }
    await api.request(
      '/orders/${o["id"]}/items/${i["orderItemId"]}/status',
      method: 'PUT',
      body: {'status': s},
    );
  });
  Future<void> tableAction(Data table) async {
    final n = table['tableNo'], open = table['status'] == 'Occupied';
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text('Masa $n'),
        content: Text(
          open
              ? 'Oturum kapatılınca mevcut QR bağlantısı geçersiz olur. Hesabın kapandığından emin olun.'
              : 'Yeni masa oturumu açılsın mı?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c),
            child: const Text('Vazgeç'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(c, true),
            child: Text(open ? 'Oturumu kapat' : 'Masayı aç'),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    run(() async {
      if (api.demo) {
        table['status'] = open ? 'Closed' : 'Occupied';
        return;
      }
      await api.request(
        '/restaurants/${api.rid}/tables/$n/session/${open ? 'close' : 'open'}',
        method: 'POST',
      );
    });
  }

  Widget ticket(Data order) {
    final lines = items(order);
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(20),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Icon(Icons.table_restaurant_outlined, color: forest),
                const SizedBox(width: 9),
                Text(
                  'Masa ${order["tableNo"]}',
                  style: const TextStyle(
                    fontSize: 21,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const Spacer(),
                Text('${lines.length} ürün'),
              ],
            ),
            for (final i in lines) ...[
              const Divider(height: 26, color: Color(0xffe8ece9)),
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          i['name'],
                          style: const TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        if ((i['extras'] as List?)?.isNotEmpty == true)
                          Text((i['extras'] as List).join(', ')),
                        Text(
                          stages[i['status']],
                          style: TextStyle(
                            fontWeight: FontWeight.w600,
                            color: i['status'] == 4 ? forest : Colors.blueGrey,
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (nextStage(role, i['status']) case final int s)
                    FilledButton.tonal(
                      onPressed: busy ? null : () => update(order, i, s),
                      style: FilledButton.styleFrom(
                        backgroundColor: s == 4 ? gold : mint,
                        foregroundColor: forest,
                      ),
                      child: Text(
                        {3: 'Başlat', 4: 'Hazır', 5: 'Teslim et'}[s]!,
                      ),
                    ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget tableCard(Data t) {
    final n = t['tableNo'], open = t['status'] == 'Occupied';
    return Material(
      color: open ? mint : Colors.white,
      borderRadius: BorderRadius.circular(18),
      child: ListTile(
        onTap: busy ? null : () => tableAction(t),
        title: Text(
          'Masa $n',
          style: const TextStyle(fontWeight: FontWeight.bold),
        ),
        subtitle: Text(
          open
              ? 'Açık'
              : t['status'] == 'Reserved'
              ? 'Rezerve'
              : 'Boş',
        ),
        trailing: const Icon(Icons.chevron_right),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final active = orders
        .where((o) => items(o).any((i) => i['status'] != 5))
        .toList();
    final ready = orders.expand(items).where((i) => i['status'] == 4).length;
    final occupied = tables.where((t) => t['status'] == 'Occupied').length;
    final entries = page == 1 ? tables : active;
    final wide = MediaQuery.sizeOf(context).width >= 700;
    final cols = wide ? (MediaQuery.sizeOf(context).width >= 1100 ? 3 : 2) : 1;
    return Scaffold(
      appBar: AppBar(
        title: Text(
          role.title,
          style: const TextStyle(fontWeight: FontWeight.bold),
        ),
        actions: [
          if (!api.demo)
            IconButton(
              tooltip: 'Yenile',
              onPressed: refresh,
              icon: const Icon(Icons.refresh),
            ),
          IconButton(
            tooltip: api.demo ? 'Demodan çık' : 'Çıkış yap',
            onPressed: logout,
            icon: const Icon(Icons.logout),
          ),
        ],
      ),
      bottomNavigationBar: kitchen
          ? null
          : NavigationBar(
              selectedIndex: page,
              onDestinationSelected: (i) => setState(() => page = i),
              destinations: const [
                NavigationDestination(
                  icon: Icon(Icons.receipt_long_outlined),
                  label: 'Siparişler',
                ),
                NavigationDestination(
                  icon: Icon(Icons.table_restaurant_outlined),
                  label: 'Masalar',
                ),
              ],
            ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: refresh,
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 6, 16, 30),
            children: [
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: forest,
                  borderRadius: BorderRadius.circular(22),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Text(
                          'ŞÜKRAN  /  EKİP',
                          style: TextStyle(
                            color: gold,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 1.4,
                          ),
                        ),
                        const Spacer(),
                        Text(
                          api.demo
                              ? 'DEMO'
                              : live
                              ? 'Canlı'
                              : '30 sn yenileme',
                          style: const TextStyle(color: Colors.white),
                        ),
                      ],
                    ),
                    const SizedBox(height: 20),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        metric('${active.length}', 'Sipariş'),
                        metric('$ready', 'Hazır'),
                        if (!kitchen)
                          metric('$occupied / ${tables.length}', 'Açık masa'),
                      ],
                    ),
                  ],
                ),
              ),
              if (error != null)
                ListTile(
                  title: Text(error!),
                  trailing: TextButton(
                    onPressed: refresh,
                    child: const Text('Yenile'),
                  ),
                ),
              if (!kitchen)
                for (final n in calls.keys)
                  Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: Material(
                      color: const Color(0xffffefd3),
                      borderRadius: BorderRadius.circular(16),
                      child: ListTile(
                        leading: const Icon(
                          Icons.notifications_active_outlined,
                        ),
                        title: Text('Masa $n · ${calls[n]}'),
                        trailing: TextButton(
                          onPressed: () => setState(() => calls.remove(n)),
                          child: const Text('Tamam'),
                        ),
                      ),
                    ),
                  ),
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 18),
                child: Text(
                  page == 1
                      ? 'Salon'
                      : kitchen
                      ? 'Mutfak sırası'
                      : 'Aktif siparişler',
                  style: const TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              if (entries.isEmpty)
                Center(
                  child: loading
                      ? const CircularProgressIndicator()
                      : Text(
                          page == 1
                              ? 'Kayıtlı masa yok.'
                              : 'Bekleyen sipariş yok.',
                        ),
                ),
              LayoutBuilder(
                builder: (_, c) => Wrap(
                  spacing: 12,
                  runSpacing: 12,
                  children: [
                    for (final entry in entries)
                      SizedBox(
                        width: (c.maxWidth - 12 * (cols - 1)) / cols,
                        child: page == 1 ? tableCard(entry) : ticket(entry),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget metric(String n, String label) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        n,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 25,
          fontWeight: FontWeight.bold,
        ),
      ),
      Text(label, style: const TextStyle(color: mint)),
    ],
  );
}
