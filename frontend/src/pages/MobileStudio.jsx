import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const palette = { forest: '#104c3c', mint: '#def2e8', gold: '#ffcf7c', paper: '#f4f6f3' };
const labels = ['Ana renk', 'Masa', 'Vurgu', 'Zemin'];
const staff = ['İşletme sahibi', 'Garson', 'Mutfak'];
const token = (key) => new RegExp(String.raw`(${key}\s*=\s*Color\(0xff)([a-f0-9]{6})`, 'i');

export default function MobileStudio() {
  const { logout } = useAuth();
  const [files, setFiles] = useState({});
  const [name, choose] = useState('main.dart');
  const [role, setRole] = useState(0);
  const [tablet, resize] = useState(false);
  const [status, setStatus] = useState('');
  const [stage, advance] = useState(0);
  const active = files[name];
  const dirty = Object.values(files).some((f) => f.text !== f.saved);
  const colors = Object.fromEntries(
    Object.entries(palette).map(([k, v]) => [
      k,
      files['main.dart']?.text.match(token(k))?.[2] ? '#' + files['main.dart'].text.match(token(k))[2] : v,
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
  async function save() {
    try {
      if ((await (await active.handle.getFile()).text()) !== active.saved)
        return setStatus('Dosya dışarıda değişti. Üzerine yazılmadı.');
      const writer = await active.handle.createWritable();
      await writer.write(active.text);
      await writer.close();
      setFiles((prev) => ({ ...prev, [name]: { ...prev[name], saved: active.text } }));
      setStatus('Yerel dosyaya kaydedildi. Emülatör için Flutter terminalinde R tuşuna basın.');
    } catch {
      setStatus('Kayıt başarısız. Yazma iznini kontrol edin.');
    }
  }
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
              disabled={!active || active.text === active.saved}
              className="disabled:opacity-40"
              onClick={save}
            >
              Dosyayı kaydet
            </button>
            <button disabled={!active} onClick={() => change(name, active.saved)}>
              Değişikliği geri al
            </button>
          </div>
          <p className="my-4 text-sm" role="status">
            {status || 'Bilgisayarınızdaki mobile klasörünü seçin. Dosyalar yalnızca bu cihazda düzenlenir.'}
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
                      files['main.dart'].text.replace(token(k), (_, prefix) => prefix + e.target.value.slice(1)),
                    );
                  }}
                />
              </label>
            ))}
          </div>
          <h2 className="font-bold">Android emülatöründe çalıştır</h2>
          <p className="text-sm my-2">
            Android Studio üzerinden sanal cihazı başlatın. mobile klasöründe aşağıdaki komutu çalıştırın.
            Kaydettikten sonra terminalde büyük R tuşu uygulamayı yeniden başlatır.
          </p>
          <code>flutter run -d emulator-5554</code>
          <p className="text-sm mt-3">
            Kaydetmek canlı sürümü değiştirmez. Değişiklikleri inceleme için GitHub üzerinden gönderin.
          </p>
        </section>
        <section className="min-w-0">
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <select
              aria-label="Önizleme rolü"
              value={role}
              onChange={(e) => {
                setRole(Number(e.target.value));
                advance(0);
              }}
            >
              {staff.map((r, i) => (
                <option key={r} value={i}>
                  {r}
                </option>
              ))}
            </select>
            <button onClick={() => resize(!tablet)}>{tablet ? 'Telefona geç' : 'Tablete geç'}</button>
          </div>
          <div
            style={{ background: colors.paper, maxWidth: tablet ? 740 : 360 }}
            className="border-[9px] border-slate-900 rounded-[32px] mx-auto p-4 min-h-[510px]"
          >
            <h2 className="font-bold text-lg mb-4">{staff[role]}</h2>
            <div className="p-5 rounded-2xl text-white" style={{ background: colors.forest }}>
              <b style={{ color: colors.gold }}>ŞÜKRAN / EKİP</b>
              <div className="flex justify-between mt-4">
                <span>2 sipariş</span>
                <span>{stage === 2 ? 1 : 0} hazır</span>
              </div>
            </div>
            <div className={'grid gap-3 mt-4 ' + (tablet ? 'grid-cols-2' : '')}>
              {['Köfte', 'Türk kahvesi'].map((dish, i) => (
                <div key={dish} className="bg-white rounded-xl p-4">
                  <strong>Masa {i + 3}</strong>
                  <p>{dish}</p>
                  <p className="text-sm mb-2">
                    {i ? 'Yeni' : ['Yeni', 'Hazırlanıyor', 'Servise hazır', 'Teslim edildi'][stage]}
                  </p>
                  {!i && (
                    <button
                      style={{ background: colors.mint }}
                      className="rounded-lg p-2"
                      onClick={() => advance((stage + 1) % 4)}
                    >
                      {['Başlat', 'Hazır', 'Teslim et', 'Tekrar dene'][stage]}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
          <p className="mt-4 text-sm text-slate-600">
            Temsili önizleme renk değişikliklerini anında gösterir. Dart kodunun tamamını Android emülatöründe
            deneyin.
          </p>
        </section>
      </main>
    </div>
  );
}
