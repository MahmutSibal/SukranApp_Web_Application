import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('Temporary outages preserve visits, closed sessions clear only their own data', async (t) => {
  const storage = () => {
    const values = new Map();
    return {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    };
  };
  globalThis.localStorage = storage();
  globalThis.sessionStorage = storage();
  globalThis.window = new EventTarget();
  const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', configFile: false, optimizeDeps: { noDiscovery: true, include: [] } });
  t.after(() => vite.close());
  const client = await vite.ssrLoadModule('/src/api/customerClient.js');
  const closed = [];
  window.addEventListener('sukran:visit-ended', e => closed.push(e.detail));
  let status = 503;
  t.mock.method(globalThis, 'fetch', async () => new Response(null, {status}));
  const old = { tableSessionId: 'old', accessToken: 'test' };
  client.setCustomerSession(old);
  localStorage.setItem('sukran_guest_old', 'history');
  localStorage.setItem('sukran_guest_other', 'unrelated');
  const verify = () => client.customerApi.get('/auth/qr-session/current');
  await assert.rejects(verify);
  assert.equal(client.getCustomerSession(), old);
  status = 204;
  await verify();
  assert.deepEqual(closed, []);
  status = 401;
  await assert.rejects(verify);
  assert.deepEqual(closed, ['old']);
  assert.equal(client.getCustomerSession(), null);
  assert.equal(localStorage.getItem('sukran_qr_session'), null);
  assert.equal(localStorage.getItem('sukran_guest_old'), null);
  assert.equal(localStorage.getItem('sukran_guest_other'), 'unrelated');
  const next = { tableSessionId: 'next', accessToken: 'test-next' };
  client.setCustomerSession(next);
  client.endCustomerSession(old);
  assert.equal(client.getCustomerSession(), next);
  status = 403;
  await assert.rejects(() => client.customerApi.get('/smart/live'));
  assert.equal(client.getCustomerSession(), next);
  await assert.rejects(verify);
  assert.deepEqual(closed, ['old','next']);
});
