import { useEffect, useRef, useState } from 'react';

import { call } from './androidBridge.js';
export default function AndroidPreview({ link, connect, restart, canRestart }) {
  const [info, setInfo] = useState({});
  const [error, report] = useState('');
  const [code, type] = useState('');
  const [source, show] = useState('');
  const start = useRef();
  useEffect(() => {
    if (!link) return;
    let stopped = false,
      timer,
      url;
    async function poll() {
      let delay = 900;
      try {
        const state = await call(link.token, 'status');
        if (stopped) return;
        setInfo(state);
        if (state.ready) {
          const image = await call(link.token, 'frame');
          if (stopped) return;
          const old = url;
          url = URL.createObjectURL(image);
          show(url);
          if (old) URL.revokeObjectURL(old);
          delay = 90;
        }
        report('');
      } catch (e) {
        if (!stopped) {
          show('');
          report(e.message);
        }
      }
      if (!stopped) timer = setTimeout(poll, delay);
    }
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [link]);
  function point(e) {
    const img = e.currentTarget,
      r = img.getBoundingClientRect();
    return [
      [e.clientX - r.left, r.width, img.naturalWidth],
      [e.clientY - r.top, r.height, img.naturalHeight],
    ].map(([pos, size, n]) => Math.min(n - 1, Math.max(0, Math.floor((pos * n) / size))));
  }
  function touch(e) {
    const p = start.current;
    start.current = null;
    if (!p) return;
    const q = point(e);
    const points = Math.hypot(q[0] - p[0], q[1] - p[1]) < 15 ? p : [...p, ...q];
    call(link.token, 'touch', { points }).catch((err) => report(err.message));
  }
  return (
    <section className="rounded-2xl bg-slate-900 text-white p-5 min-w-0">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="font-bold">Android · {link?.device || 'Yerel emülatör'}</h2>
        {link && (
          <button
            className="text-sm disabled:opacity-50"
            disabled={!canRestart || !info.ready || info.busy}
            onClick={restart}
          >
            Uygulamayı yeniden başlat
          </button>
        )}
      </div>
      {!link ? (
        <form
          className="max-w-md mx-auto my-10 space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const session = await call(code.trim(), 'pair');
              type('');
              report('');
              connect(session);
            } catch (err) {
              report(
                err instanceof TypeError
                  ? 'Yerel aracı başlatın ve tarayıcıda yerel ağ erişimine izin verin.'
                  : err.message,
              );
            }
          }}
        >
          <h3 className="text-2xl font-semibold">Emülatörü bağla</h3>
          <p>
            Android Studio’da test emülatörünü açın. Proje ana klasöründe bu komutu çalıştırın ve
            terminali açık tutun.
          </p>
          <code className="block rounded-lg bg-black p-3 break-all">node scripts/mobile-studio.mjs</code>
          <p>
            Yalnızca test verileri kullanın. Ekran görüntüsü bu tarayıcı ile bilgisayarınız arasında
            kalır.
          </p>
          <input
            required
            aria-label="Eşleştirme kodu"
            placeholder="Terminaldeki tek kullanımlık kod"
            autoComplete="off"
            type="password"
            className="w-full rounded-lg p-3 text-slate-900"
            value={code}
            onChange={(e) => type(e.target.value)}
          />
          <button className="bg-emerald-700 rounded-lg p-3">Bağlan</button>
        </form>
      ) : (
        <>
          <p className="text-sm text-emerald-200 my-3">
            {error
              ? 'Bağlantı bekleniyor'
              : !info.ready
                ? 'Flutter derleniyor…'
                : info.busy
                  ? 'Değişiklikler uygulanıyor…'
                  : source
                    ? 'Canlı · Dokunun veya kaydırın'
                    : 'Ekran alınıyor…'}
          </p>
          {info.errors && (
            <pre className="whitespace-pre-wrap break-all max-h-48 overflow-auto text-red-200">
              {info.errors}
            </pre>
          )}
          {source && (
            <img
              src={source}
              alt="Android emülatörü"
              draggable={false}
              className="mx-auto max-w-full max-h-[72vh] rounded-2xl touch-none cursor-pointer"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                start.current = point(e);
              }}
              onPointerCancel={() => {
                start.current = null;
              }}
              onPointerUp={touch}
            />
          )}
          <button
            className="mt-4 text-sm text-slate-300"
            onClick={() => {
              connect(null);
              show('');
              report('');
              setInfo({});
            }}
          >
            Bağlantıyı kes
          </button>
          <p className="text-xs text-slate-400">
            Yeni kod için terminalde aracı kapatıp tekrar başlatın.
          </p>
        </>
      )}
      {error && (
        <p role="alert" className="text-orange-200">
          {error}
        </p>
      )}
    </section>
  );
}
