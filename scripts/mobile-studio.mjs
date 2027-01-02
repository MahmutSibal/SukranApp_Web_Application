import http from 'node:http';
import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { readFile } from 'node:fs/promises';
const cwd = fileURLToPath(new URL('../mobile/', import.meta.url));
const device = process.argv[2] || 'emulator-5554';
if (!/^emulator-\d+$/.test(device)) throw Error('Android emulator required');
const adb = (...args) =>
  promisify(execFile)(
    (process.env.ANDROID_HOME || process.env.LOCALAPPDATA + '\\Android\\Sdk') +
      '\\platform-tools\\adb.exe',
    ['-s', device, ...args],
    { windowsHide: true, encoding: 'buffer', timeout: 6000, maxBuffer: 16000000 },
  ).then((r) => r.stdout);
await adb('get-state');
const origins = new Set([
  'https://sukranapp.com',
  'https://www.sukranapp.com',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);
const code = randomBytes(12).toString('hex'),
  token = randomBytes(32).toString('hex');
let paired = '',
  appId,
  ready = false,
  busy = false,
  errors = '',
  seq = 0,
  request,
  frame;
const flutter = spawn('cmd.exe', ['/d', '/c', 'flutter run --machine --debug --no-pub -d ' + device], {
  cwd,
  windowsHide: true,
});
flutter.on('exit', () => {
  console.error('Flutter sonlandı');
  process.exit(1);
});
flutter.stderr.on('data', (d) => {
  errors = (errors + d).slice(-3000);
});
createInterface({ input: flutter.stdout }).on('line', (line) => {
  let msg;
  try {
    msg = JSON.parse(line)[0];
  } catch {
    return;
  }
  if (!msg) return;
  const p = msg.params || {};
  if (msg.event === 'app.start') appId = p.appId;
  if (msg.event === 'app.started') {
    ready = true;
    errors = '';
    console.log('Flutter hazır');
  }
  if (msg.event === 'app.log' && p.error) errors = (errors + p.log + '\n').slice(-3000);
  if (request && msg.id === request) {
    busy = false;
    request = null;
    if (msg.error || msg.result?.code)
      errors += msg.error?.message || msg.result?.message || 'Derleme başarısız';
    else errors = '';
    console.log('Flutter reload', msg.result?.code);
  }
});
async function focused() {
  const s = (await adb('shell', 'dumpsys', 'window')).toString();
  return /mCurrentFocus=.* com\.sukranapp\.sukran_staff\//.test(s);
}
async function screen() {
  if (!(await focused())) throw Error('Şükran Ekip emülatörde ön planda olmalı.');
  const png = await adb('exec-out', 'screencap', '-p');
  if (!(await focused())) throw Error('Ekran değişti.');
  return png;
}
http
  .createServer(async (req, res) => {
    const origin = req.headers.origin;
    const send = (obj, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(obj));
    };
    if (req.headers.host !== '127.0.0.1:47832' || !origins.has(origin)) return send({}, 403);
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') return send({});
    if (req.method !== 'POST') return send({}, 405);
    if (req.url === '/pair' && !paired && req.headers.authorization === 'Bearer ' + code) {
      paired = origin;
      return send({ token, device });
    }
    if (origin !== paired || req.headers.authorization !== 'Bearer ' + token)
      return send({ error: 'Bağlantı kodunu kontrol edin.' }, 403);
    try {
      if (req.url === '/status') return send({ ready, busy, errors });
      if (req.url === '/frame') {
        frame ??= screen().finally(() => (frame = null));
        const png = await frame;
        res.writeHead(200, { 'Content-Type': 'image/png' });
        return res.end(png);
      }
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 1024) return send({}, 413);
      }
      const data = JSON.parse(body || '{}');
      if (req.url === '/reload' && ready && !busy) {
        if (typeof data.file !== 'string' || !/^\w+\.dart$/.test(data.file)) return send({}, 400);
        const { createHash } = await import('node:crypto');
        if (
          createHash('sha256')
            .update(await readFile(cwd + 'lib/' + data.file))
            .digest('hex') !== data.hash
        )
          return send({ error: 'Aynı mobile klasörünü seçin ve dosyayı kaydedin.' }, 409);
        busy = true;
        errors = '';
        request = ++seq;
        flutter.stdin.write(
          JSON.stringify([
            {
              id: request,
              method: 'app.restart',
              params: {
                appId,
                fullRestart: data.restart === true,
                pause: false,
                reason: 'Mobile Studio',
              },
            },
          ]) + '\n',
        );
        return send({ busy });
      }
      if (req.url === '/touch' && ready && (await focused())) {
        const pts = data.points;
        if (
          !Array.isArray(pts) ||
          ![2, 4].includes(pts.length) ||
          !pts.every((n) => Number.isInteger(n) && n >= 0 && n < 10000)
        )
          return send({}, 400);
        await adb(
          'shell',
          'input',
          pts.length === 2 ? 'tap' : 'swipe',
          ...pts.map(String),
          ...(pts.length === 4 ? ['270'] : []),
        );
        return send({});
      }
      send({ error: 'Flutter hazır değil veya işlem sürüyor.' }, 409);
    } catch (e) {
      send(
        { error: e.message.startsWith('Şükran') ? e.message : 'Emülatör bağlantısını kontrol edin.' },
        503,
      );
    }
  })
  .listen(47832, '127.0.0.1', () => console.log('Mobil Stüdyo eşleştirme kodu:', code));
