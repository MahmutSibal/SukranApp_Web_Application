import test from 'node:test';
import assert from 'node:assert/strict';
import { arrange, reconcile, symbols } from '../src/pages/SmartMap/layout.js';

test('Every table gets a distinct position inside the floor', () => {
  for (const count of [0, 1, 5, 32, 100]) {
    const seats = arrange(Array.from({ length: count }, (_, i) => ({ tableNo: i + 1 })));
    assert.equal(new Set(seats.map(({ x, y }) => x + ',' + y)).size, count);
    assert.ok(seats.every(({ x, y }) => x > 0 && x < 100 && y > 0 && y < 100));
  }
});

test('Refresh preserves edits, removes deleted tables and never stores QR tokens', () => {
  const saved = { tableNo: 2, floor: 'Teras', x: 13, y: 35 };
  const result = reconcile({ tables: [saved, { tableNo: 1 }] }, [
    { tableNo: 2 }, { tableNo: 3, qrToken: 'unused' },
  ]);
  assert.deepEqual(result.tables[0], saved);
  assert.equal(result.tables[1].floor, 'Yeni masalar');
  assert.equal(result.tables[1].tableNo, 3);
  assert.ok(!('qrToken' in result.tables[1]));
});

test('A local sketch with two separate table symbols is recognised', () => {
  const image = new Uint8ClampedArray(40000).fill(255);
  for (const left of [15, 65]) {
    for (let y = 15; y < 30; y++) {
      for (let x = left; x < left + 15; x++) image.fill(0, 4 * (100 * y + x), 4 * (100 * y + x) + 3);
    }
  }
  assert.equal(symbols(image, 100, 100).length, 2);
});
