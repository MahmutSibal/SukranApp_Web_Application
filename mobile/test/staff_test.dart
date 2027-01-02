import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sukran_staff/board.dart';
import 'package:sukran_staff/service.dart';
import 'package:sukran_staff/releases.dart';

void main() {
  test('only restaurant team accounts sign in', () {
    for (final r in Staff.values) {
      expect(Staff.parse(r.code), r);
    }
    for (final name in [
      'Developer',
      'MobileDeveloper',
      'Customer',
      'SuperAdmin',
      'Designer',
    ]) {
      expect(() => Staff.parse(name), throwsA(isA<String>()));
    }
  });
  test('role-specific fulfillment', () {
    expect(nextStage(Staff.kitchen, 1), 3);
    expect(nextStage(Staff.kitchen, 3), 4);
    expect(nextStage(Staff.kitchen, 4), null);
    expect(nextStage(Staff.waiter, 1), null);
    expect(nextStage(Staff.waiter, 4), 5);
  });
  test('stable releases only, require digest and higher version', () {
    final valid = {
      'tag_name': 'android-1002',
      'draft': false,
      'prerelease': false,
      'assets': [
        {'name': 'sukran-1002.apk', 'digest': 'sha256:${'a' * 64}'},
      ],
    };
    expect(latestAndroid([valid], 1001)?.code, 1002);
    expect(latestAndroid([valid], 1002), isNull);
    expect(
      latestAndroid([
        {...valid, 'prerelease': true},
        {...valid, 'draft': true},
        {...valid, 'assets': []},
      ], 1),
      isNull,
    );
  });
  for (final r in Staff.values) {
    testWidgets('demo ${r.title}', (tester) async {
      tester.view.physicalSize = r == Staff.kitchen
          ? const Size(1200, 800)
          : const Size(390, 850);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final api = Service()
        ..role = r
        ..demo = true;
      await tester.pumpWidget(
        MaterialApp(
          home: Board(api: api, onLogout: () => const SizedBox()),
        ),
      );
      expect(find.text(r.title), findsOneWidget);
      expect(
        find.text('Masalar'),
        r == Staff.kitchen ? findsNothing : findsOneWidget,
      );
      if (r == Staff.kitchen) {
        await tester.tap(find.text('Başlat').first);
        await tester.pump();
        expect(find.text('Hazırlanıyor'), findsWidgets);
      } else {
        await tester.tap(find.text('Masalar'));
        await tester.pumpAndSettle();
        expect(find.text('Masa 1'), findsOneWidget);
      }
    });
  }
}
