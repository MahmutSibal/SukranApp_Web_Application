import { useCallback, useEffect, useState } from 'react';
import { getGitHubToken, github, GitHubError, runStatusText } from '../../api/github.js';
import { GitHubConnect } from '../Developer/DeveloperTools.jsx';

/**
 * SuperAdmin > Onay Bekleyenler: Developer'ların gönderdiği kod değişiklikleri (Pull Request) ve yayın
 * istekleri. Onay ve birleştirme SuperAdmin'in kendi GitHub jetonuyla doğrudan GitHub'da yapılır;
 * GitHub kuralları (dal koruması, production ortamı onaylayıcısı) bu onayı zorunlu kılar.
 */
export default function SuperAdminApprovals() {
  const [connected, setConnected] = useState(Boolean(getGitHubToken()));
  const [pulls, setPulls] = useState([]);
  const [files, setFiles] = useState({});
  const [openPr, setOpenPr] = useState(null);
  const [waiting, setWaiting] = useState([]);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [prs, runs] = await Promise.all([github.openPullRequests(), github.deployRuns()]);
      setPulls(prs ?? []);
      const waitingRuns = (runs?.workflow_runs ?? []).filter((run) => run.status === 'waiting');
      const withEnvironments = await Promise.all(waitingRuns.map(async (run) => ({ run, pending: (await github.pendingDeployments(run.id)) ?? [] })));
      setWaiting(withEnvironments);
    } catch (err) {
      setMessage({ ok: false, text: err instanceof GitHubError ? err.message : 'GitHub okunamadı.' });
    }
  }, []);

  useEffect(() => {
    if (!connected) return undefined;
    const first = setTimeout(load, 0);
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), 15000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [connected, load]);

  const toggleFiles = async (number) => {
    if (openPr === number) {
      setOpenPr(null);
      return;
    }
    setOpenPr(number);
    if (!files[number]) {
      try {
        const list = await github.pullRequestFiles(number);
        setFiles((current) => ({ ...current, [number]: list }));
      } catch (err) {
        setMessage({ ok: false, text: err.message });
      }
    }
  };

  const act = async (fn, okText) => {
    setBusy(true);
    setMessage(null);
    try {
      await fn();
      setMessage({ ok: true, text: okText });
      await load();
    } catch (err) {
      setMessage({ ok: false, text: err instanceof GitHubError ? err.message : 'İşlem tamamlanamadı.' });
    } finally {
      setBusy(false);
    }
  };

  const approvePr = (pr) => {
    if (!window.confirm(`#${pr.number} “${pr.title}” onaylanıp main dalına birleştirilsin mi?`)) return;
    act(() => github.approveAndMerge(pr.number), `#${pr.number} onaylandı ve birleştirildi. Yayın için Developer'ın yayın isteğini onaylamanız gerekir.`);
  };

  const rejectPr = (pr) => {
    const reason = window.prompt(`#${pr.number} reddedilecek. Nedeni (Developer görecek):`, '');
    if (reason === null) return;
    act(() => github.rejectPullRequest(pr.number, reason), `#${pr.number} reddedildi ve kapatıldı.`);
  };

  const reviewDeploy = (item, approve) => {
    const text = approve ? `#${item.run.run_number} numaralı yayın onaylansın mı? Canlı site güncellenecek.` : `#${item.run.run_number} numaralı yayın reddedilsin mi?`;
    if (!window.confirm(text)) return;
    act(
      () => github.reviewDeployment(item.run.id, item.pending.map((pending) => pending.environment.id), approve),
      approve ? 'Yayın onaylandı, başlıyor.' : 'Yayın reddedildi.',
    );
  };

  return (
    <div className="max-w-[1400px] mx-auto flex flex-col gap-lg">
      <section className="flex flex-col gap-2">
        <h2 className="font-headline-lg text-headline-lg text-on-background">Onay Bekleyenler</h2>
        <p className="font-body-lg text-body-lg text-on-surface-variant">
          Developer'ların kod değişiklikleri ve yayın istekleri. Onayınız olmadan hiçbir değişiklik ana dala girmez ve canlıya yayınlanmaz.
        </p>
      </section>

      {!connected ? (
        <GitHubConnect purpose="superadmin" onChange={() => setConnected(Boolean(getGitHubToken()))} />
      ) : (
        <>
          <GitHubConnect purpose="superadmin" onChange={() => setConnected(Boolean(getGitHubToken()))} />
          {message && <p className={`text-body-md ${message.ok ? 'text-emerald-800' : 'text-error'}`}>{message.text}</p>}

          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-md ambient-shadow flex flex-col gap-3">
            <h3 className="font-headline-sm text-headline-sm flex items-center gap-2"><span className="material-symbols-outlined">rocket_launch</span>Bekleyen yayınlar</h3>
            {waiting.length === 0 ? <p className="text-on-surface-variant text-body-md">Onay bekleyen yayın yok.</p> : waiting.map((item) => (
              <div key={item.run.id} className="flex flex-wrap items-center justify-between gap-2 border border-outline-variant rounded-lg p-3">
                <div className="text-body-md">
                  <strong>#{item.run.run_number}</strong> · {runStatusText(item.run)} · {item.run.actor?.login} · {new Date(item.run.created_at).toLocaleString('tr-TR')}
                  <div className="text-[12px] text-on-surface-variant">Commit: {item.run.head_sha?.slice(0, 7)} · {item.run.display_title}</div>
                </div>
                <div className="flex gap-2">
                  <a href={item.run.html_url} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg border border-outline-variant text-[13px]">GitHub</a>
                  <button type="button" disabled={busy} onClick={() => reviewDeploy(item, false)} className="px-3 py-1.5 rounded-lg border border-red-300 text-red-700 text-[13px]">Reddet</button>
                  <button type="button" disabled={busy} onClick={() => reviewDeploy(item, true)} className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary-container text-[13px] font-semibold">Yayını onayla</button>
                </div>
              </div>
            ))}
          </section>

          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-md ambient-shadow flex flex-col gap-3">
            <h3 className="font-headline-sm text-headline-sm flex items-center gap-2"><span className="material-symbols-outlined">merge</span>Bekleyen kod değişiklikleri</h3>
            {pulls.length === 0 ? <p className="text-on-surface-variant text-body-md">Onay bekleyen değişiklik yok.</p> : pulls.map((pr) => (
              <div key={pr.id} className="border border-outline-variant rounded-lg">
                <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div className="text-body-md min-w-0">
                    <strong>#{pr.number}</strong> {pr.title}
                    <div className="text-[12px] text-on-surface-variant">{pr.user?.login} · {new Date(pr.created_at).toLocaleString('tr-TR')} · {pr.head?.ref} → {pr.base?.ref}</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => toggleFiles(pr.number)} className="px-3 py-1.5 rounded-lg border border-outline-variant text-[13px]">{openPr === pr.number ? 'Farkları gizle' : 'Farkları göster'}</button>
                    <a href={pr.html_url} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg border border-outline-variant text-[13px]">GitHub</a>
                    <button type="button" disabled={busy} onClick={() => rejectPr(pr)} className="px-3 py-1.5 rounded-lg border border-red-300 text-red-700 text-[13px]">Reddet</button>
                    <button type="button" disabled={busy} onClick={() => approvePr(pr)} className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary-container text-[13px] font-semibold">Onayla ve birleştir</button>
                  </div>
                </div>
                {openPr === pr.number && (
                  <div className="border-t border-outline-variant p-3 flex flex-col gap-3">
                    {pr.body && <p className="text-[13px] whitespace-pre-wrap text-on-surface-variant">{pr.body}</p>}
                    {(files[pr.number] ?? []).map((file) => (
                      <div key={file.filename}>
                        <p className="text-[12px] font-mono font-semibold">{file.filename} <span className="text-emerald-700">+{file.additions}</span> <span className="text-red-700">−{file.deletions}</span></p>
                        <pre className="text-[11px] font-mono bg-[#0b1220] text-slate-200 rounded p-2 overflow-x-auto max-h-[320px]">
                          {(file.patch ?? '(fark gösterilemiyor: dosya çok büyük ya da ikili)').split('\n').map((line, index) => (
                            <div key={index} className={line.startsWith('+') ? 'text-emerald-300' : line.startsWith('-') ? 'text-red-300' : line.startsWith('@@') ? 'text-sky-300' : ''}>{line}</div>
                          ))}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
