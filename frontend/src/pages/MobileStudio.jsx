import { refreshDevice } from './androidBridge.js';
import AndroidPreview from './AndroidPreview.jsx';
import { useState, useEffect, useEffectEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const palette = { forest: '#104c3c', mint: '#def2e8', gold: '#ffcf7c', paper: '#f4f6f3' };
const labels = ['Ana renk', 'Masa', 'Vurgu', 'Zemin'];
const token = (key) => new RegExp(String.raw`(${key}\s*=\s*Color\(0xff)([a-f0-9]{6})`, 'i');

export default function MobileStudio() {
  const { logout } = useAuth();
  const [files, setFiles] = useState({});
  const [name, choose] = useState('main.dart');
  const [link, connect] = useState(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');

  const [auto, setAuto] = useState(false);
  const active = files[name];
  const dirty = Object.values(files).some((f) => f.text !== f.saved);
  const colors = Object.fromEntries(
    Object.entries(palette).map(([k, v]) => [
      k,
      files['main.dart']?.text.match(token(k))?.[2]
        ? '#' + files['main.dart'].text.match(token(k))[2]
        : v,
    ]),
  );
  function change(key, text) {
    setFiles((prev) => ({ ...prev, [key]: { ...prev[key], text } }));
    setStatus('Yerel taslak');
  }
  async function open() {
    if (!window.showDirectoryPicker)
      return setStatus('Klasör erişimi için masaüstünde Chrome veya Edge kullanın.');
    try {
      const folder = await window.showDirectoryPicker();
      const project = await (await folder.getFileHandle('pubspec.yaml')).getFile();
      if (!(await project.text()).includes('name: sukran_staff')) throw new Error();
      const lib = await folder.getDirectoryHandle('lib');
      const next = {};
      for await (const [key, handle] of lib.entries()) {
        if (handle.kind !== 'file' || !/^[a-zA-Z0-9_]+[.]dart$/.test(key)) continue;
        const text = await (await handle.getFile()).text();
        next[key] = { handle, text, saved: text };
      }
      if (!next['main.dart']) throw new Error();
      setFiles(next);
      choose('main.dart');
      setStatus('Mobil kaynak dosyaları açıldı.');
    } catch (e) {
      if (e.name !== 'AbortError') setStatus('Şükran projesindeki mobile klasörünü seçin.');
    }
  }
  async function reload(restart = false) {
    try {
      await refreshDevice(link, name, active.text, restart);
      setStatus('Flutter değişikliği aldı. Derleme durumunu sağdan izleyin.');
    } catch (e) {
      setStatus('Önizleme yenilenemedi. ' + e.message);
    }
  }
  async function save() {
    if (saving || !active) return;
    if (active.text === active.saved) return link && reload();
    setSaving(true);
    try {
      if ((await (await active.handle.getFile()).text()) !== active.saved) {
        setAuto(false);
        return setStatus('Dosya dışarıda değişti. Üzerine yazılmadı.');
      }
      const writer = await active.handle.createWritable();
      await writer.write(active.text);
      await writer.close();
      setFiles((prev) => ({ ...prev, [name]: { ...prev[name], saved: active.text } }));
      setStatus('Dosya kaydedildi.');
      if (link) await reload();
    } catch {
      setAuto(false);
      setStatus('Kayıt başarısız. Yazma iznini kontrol edin.');
    } finally {
      setSaving(false);
    }
  }
  const applyEdit = useEffectEvent(() => save());
  useEffect(() => {
    if (!auto || !link || saving || !active || active.text === active.saved) return;
    const timer = setTimeout(() => applyEdit(), 1200);
    return () => clearTimeout(timer);
  }, [active, auto, link, saving]);
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="flex flex-wrap items-center gap-5 bg-emerald-950 text-white p-5">
        <h1 className="text-xl font-bold mr-auto">Şükran / Mobil Stüdyo</h1>
        <Link to="/hesabim">Hesabım</Link>
        <button onClick={logout}>Çıkış</button>
      </header>
      <main className="grid xl:grid-cols-2 gap-6 p-5">
        <section className="min-w-0 bg-white rounded-2xl p-5">
          <div className="flex items-center flex-wrap gap-4">
            <button
              className="bg-emerald-900 rounded-lg px-4 py-2 text-white disabled:opacity-40"
              disabled={dirty}
              onClick={open}
            >
              Mobil klasörü aç
            </button>
            <button
              disabled={saving || !active || (!link && active.text === active.saved)}
              className="disabled:opacity-40"
              onClick={save}
            >
              {link ? 'Kaydet ve uygula' : 'Dosyayı kaydet'}
            </button>
            <button disabled={!active} onClick={() => change(name, active.saved)}>
              Değişikliği geri al
            </button>
          </div>
          {link && active && (
            <label className="flex items-center gap-2 mt-4 text-sm">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
              Düzenlemeyi bıraktıktan 1,2 saniye sonra açık dosyayı kaydet ve uygula
            </label>
          )}
          <p className="my-4 text-sm" role="status">
            {status ||
              'Bilgisayarınızdaki mobile klasörünü seçin. Dosyalar yalnızca bu cihazda düzenlenir.'}
          </p>
          <div className="flex flex-wrap gap-2 mb-3">
            {Object.entries(files).map(([k, f]) => (
              <button
                key={k}
                className={name === k ? 'font-bold text-emerald-800 underline' : ''}
                onClick={() => choose(k)}
              >
                {k}
                {f.text !== f.saved ? ' *' : ''}
              </button>
            ))}
          </div>
          {active && (
            <textarea
              aria-label="Dart kodu"
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                  e.preventDefault();
                  save();
                }
              }}
              spellCheck={false}
              className="w-full h-[440px] font-mono text-sm rounded-xl p-4 bg-slate-950 text-slate-100"
              value={active.text}
              onChange={(e) => change(name, e.target.value)}
            />
          )}
          <div className="flex flex-wrap gap-4 my-4">
            {Object.keys(palette).map((k, i) => (
              <label key={k} className="grid gap-1 text-sm">
                {labels[i]}
                <input
                  type="color"
                  value={colors[k]}
                  disabled={!files['main.dart']?.text.match(token(k))}
                  onChange={(e) => {
                    choose('main.dart');
                    change(
                      'main.dart',
                      files['main.dart'].text.replace(
                        token(k),
                        (_, prefix) => prefix + e.target.value.slice(1),
                      ),
                    );
                  }}
                />
              </label>
            ))}
          </div>
          <p className="text-sm text-slate-600">
            Ctrl + S ile açık dosyayı kaydedin. Bağlı emülatör yeni kodu uygular. Başlangıç kodu
            değiştiyse uygulamayı yeniden başlatın. Kaydetmek yayın yapmaz.
          </p>
        </section>
        <AndroidPreview
          link={link}
          connect={(value) => {
            connect(value);
            setAuto(false);
          }}
          restart={() => reload(true)}
          canRestart={!!active && !dirty && !saving}
        />
      </main>
    </div>
  );
}
