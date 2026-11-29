import { useState } from 'react';

/**
 * Kurtarma kodlarını bir kez gösterir. Kullanıcı kaydettiğini onaylamadan devam edemez.
 * Kodlar sunucuda yalnızca özet olarak tutulur; bu ekran kapanınca bir daha gösterilemez.
 */
export default function RecoveryCodesView({ codes, onDone, doneLabel = 'Kaydettim, devam et' }) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = codes.join('\n');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const download = () => {
    const blob = new Blob([`Şükran App kurtarma kodları\n${new Date().toLocaleString('tr-TR')}\nHer kod yalnızca bir kez kullanılabilir.\n\n${text}\n`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sukranapp-kurtarma-kodlari.txt';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-[13px] text-amber-900 leading-relaxed">
        <strong>Bu kodları güvenli bir yere kaydedin.</strong> Telefonunuzu kaybederseniz giriş ekranında
        6 haneli kod yerine bunlardan birini yazarak girebilirsiniz. Her kod <strong>bir kez</strong> kullanılır ve
        bu ekran kapandıktan sonra bir daha gösterilmez.
      </div>
      <ol className="grid grid-cols-2 gap-2 font-mono text-[14px]">
        {codes.map((code) => (
          <li key={code} className="rounded-md bg-slate-100 px-2 py-1.5 text-center tracking-wider select-all">{code}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copy} className="px-3 py-1.5 rounded-md border border-slate-300 text-[13px] inline-flex items-center gap-1">
          <span className="material-symbols-outlined text-[18px]">content_copy</span>
          {copied ? 'Kopyalandı' : 'Kopyala'}
        </button>
        <button type="button" onClick={download} className="px-3 py-1.5 rounded-md border border-slate-300 text-[13px] inline-flex items-center gap-1">
          <span className="material-symbols-outlined text-[18px]">download</span>
          İndir (.txt)
        </button>
      </div>
      <label className="flex items-center gap-2 text-[13px]">
        <input type="checkbox" checked={saved} onChange={(event) => setSaved(event.target.checked)} />
        Kodları kaydettim
      </label>
      <button
        type="button"
        onClick={onDone}
        disabled={!saved}
        className="px-4 py-2 rounded-lg bg-[#06402b] text-white text-[14px] font-semibold disabled:opacity-40"
      >
        {doneLabel}
      </button>
    </div>
  );
}
