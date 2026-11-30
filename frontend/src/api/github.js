/**
 * Tarayıcıdan doğrudan GitHub REST API'si (Developer paneli: kod, değişiklik isteği, yayın;
 * SuperAdmin: onay). Kişisel erişim jetonu (fine-grained PAT) YALNIZCA bu sekmenin sessionStorage'ında
 * tutulur ve yalnızca api.github.com'a gider; Şükran App sunucusuna hiç gönderilmez.
 *
 * Onay kuralları GitHub tarafında zorunludur: main dalı korumalıdır (SuperAdmin onaylı PR olmadan
 * değişiklik giremez) ve yayın iş akışı "production" ortamında SuperAdmin onayı bekler.
 */

const API = 'https://api.github.com';
const TOKEN_KEY = 'sukran_github_token';
const REPO_KEY = 'sukran_github_repo';
export const DEFAULT_REPO = 'MahmutSibal/SukranApp_Web_Application';
export const DEFAULT_BRANCH = 'main';
export const DEPLOY_WORKFLOW = 'deploy.yml';

export function getGitHubToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setGitHubToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token.trim());
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Depolama kapalıysa jeton yalnızca sayfa açıkken bellekte kalmaz; kullanıcı yeniden girer.
  }
}

// Önceki sürümün varsayılanı: bu değer kayıtlıysa bir kez yeni varsayılana (kendi deponuz) taşınır.
const LEGACY_DEFAULT_REPO = 'SukranApp/SukranApp_Web_Application';
const REPO_MIGRATED_KEY = 'sukran_github_repo_v2';

export function getRepo() {
  try {
    const stored = localStorage.getItem(REPO_KEY);
    if (stored === LEGACY_DEFAULT_REPO && !localStorage.getItem(REPO_MIGRATED_KEY)) {
      localStorage.setItem(REPO_KEY, DEFAULT_REPO);
      localStorage.setItem(REPO_MIGRATED_KEY, '1');
      return DEFAULT_REPO;
    }
    return stored || DEFAULT_REPO;
  } catch {
    return DEFAULT_REPO;
  }
}

export function setRepo(repo) {
  try {
    localStorage.setItem(REPO_MIGRATED_KEY, '1');
    localStorage.setItem(REPO_KEY, repo.trim());
  } catch {
    // yok say
  }
}

export class GitHubError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function gh(path, { method = 'GET', body, raw = false } = {}) {
  const token = getGitHubToken();
  const response = await fetch(path.startsWith('http') ? path : `${API}${path}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  if (response.status === 204) return null;
  const data = raw ? await response.text() : await response.json().catch(() => null);
  if (!response.ok) {
    // GitHub ayrıntıyı çoğu zaman errors[] içinde verir (ör. 422: "Can not approve your own pull request").
    const details = Array.isArray(data?.errors)
      ? data.errors.map((item) => (typeof item === 'string' ? item : item?.message ?? item?.code)).filter(Boolean).join('; ')
      : '';
    const message = `${data?.message ?? `GitHub ${response.status}`}${details ? `: ${details}` : ''}`;
    const hint = response.status === 401
      ? ' (jeton geçersiz ya da süresi dolmuş)'
      : response.status === 403 || response.status === 404
        ? ' (jetonun bu depoda yetkisi yok ya da kural engelliyor)'
        : '';
    throw new GitHubError(`${message}${hint}`, response.status);
  }
  return data;
}

const repoPath = (repo = getRepo()) => `/repos/${repo}`;

/** UTF-8 metni base64'e (btoa yalnızca Latin-1 bilir). */
function encodeBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

function decodeBase64(base64) {
  const binary = atob(base64.replace(/\n/g, ''));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export const github = {
  me: () => gh('/user'),
  repoInfo: () => gh(repoPath()),

  /** Dalın bütün dosyaları: [{ path, sha, size }] */
  async tree(branch = DEFAULT_BRANCH) {
    const data = await gh(`${repoPath()}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
    return (data?.tree ?? []).filter((item) => item.type === 'blob').map(({ path, sha, size }) => ({ path, sha, size }));
  },

  async file(sha) {
    const blob = await gh(`${repoPath()}/git/blobs/${sha}`);
    return decodeBase64(blob.content ?? '');
  },

  /**
   * Değişiklikleri tek commit olarak YENİ bir dala yazar ve main'e Pull Request açar. main'e doğrudan
   * yazılmaz: birleştirme SuperAdmin onayıyla yapılır.
   * files:   [{ path, content }]   yeni ya da düzenlenmiş dosyalar (içerik yüklenir)
   * copies:  [{ path, sha }]       içeriği değişmeden yeni yola taşınan dosyalar (yeniden adlandırma)
   * deletes: [path]                silinen dosyalar (yeniden adlandırmanın eski yolu dahil)
   */
  async proposeChanges({ files = [], copies = [], deletes = [], title, description, base = DEFAULT_BRANCH }) {
    if (!files.length && !copies.length && !deletes.length) throw new GitHubError('Değişiklik yok.', 400);
    const me = await gh('/user');
    const ref = await gh(`${repoPath()}/git/ref/heads/${encodeURIComponent(base)}`);
    const baseSha = ref.object.sha;
    const baseCommit = await gh(`${repoPath()}/git/commits/${baseSha}`);

    const tree = [];
    for (const file of files) {
      const blob = await gh(`${repoPath()}/git/blobs`, { method: 'POST', body: { content: encodeBase64(file.content), encoding: 'base64' } });
      tree.push({ path: file.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    for (const copy of copies) tree.push({ path: copy.path, mode: '100644', type: 'blob', sha: copy.sha });
    // sha: null -> dosya ağaçtan çıkarılır (silme).
    for (const path of deletes) tree.push({ path, mode: '100644', type: 'blob', sha: null });
    const newTree = await gh(`${repoPath()}/git/trees`, { method: 'POST', body: { base_tree: baseCommit.tree.sha, tree } });
    const commit = await gh(`${repoPath()}/git/commits`, {
      method: 'POST',
      body: { message: `${title}\n\n${description ?? ''}`.trim(), tree: newTree.sha, parents: [baseSha] },
    });

    const branch = `developer/${me.login}-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}`;
    await gh(`${repoPath()}/git/refs`, { method: 'POST', body: { ref: `refs/heads/${branch}`, sha: commit.sha } });
    const pr = await gh(`${repoPath()}/pulls`, {
      method: 'POST',
      body: {
        title,
        head: branch,
        base,
        body: `${description ?? ''}\n\n---\nDeveloper panelinden gönderildi (${me.login}).\n${[
          ...files.map((f) => `- yeni/düzenlendi: \`${f.path}\``),
          ...copies.map((c) => `- yeniden adlandırıldı: \`${c.path}\``),
          ...deletes.map((d) => `- silindi: \`${d}\``),
        ].join('\n')}\n\nSuperAdmin onayı olmadan main'e birleştirilmez ve yayınlanmaz.`,
      },
    });
    return pr;
  },

  openPullRequests: () => gh(`${repoPath()}/pulls?state=open&per_page=30`),
  pullRequestFiles: (number) => gh(`${repoPath()}/pulls/${number}/files?per_page=100`),

  /** SuperAdmin: onayla ve birleştir (squash). */
  async approveAndMerge(number, comment) {
    // GitHub kişinin kendi açtığı PR'ı onaylamasına izin vermez (422). Kendi PR'ında onay adımı atlanır;
    // depo yöneticisi olarak doğrudan birleştirilir. Developer'ların PR'larında onay kaydı düşülür.
    const [me, pr] = await Promise.all([gh('/user'), gh(`${repoPath()}/pulls/${number}`)]);
    if (pr.user?.login !== me.login) {
      await gh(`${repoPath()}/pulls/${number}/reviews`, { method: 'POST', body: { event: 'APPROVE', body: comment || 'SuperAdmin onayı (Şükran App paneli).' } });
    }
    // Normal birleştirme (merge commit): uzun ömürlü dallarda geçmiş korunur, sonraki PR'larda sahte çakışma olmaz.
    return gh(`${repoPath()}/pulls/${number}/merge`, { method: 'PUT', body: { merge_method: 'merge' } });
  },

  /** SuperAdmin: reddet ve kapat. */
  async rejectPullRequest(number, reason) {
    const text = reason || 'SuperAdmin tarafından reddedildi.';
    const [me, pr] = await Promise.all([gh('/user'), gh(`${repoPath()}/pulls/${number}`)]);
    // Kendi PR'ına "değişiklik iste" verilemez (422): yalnızca yorum bırakılıp kapatılır.
    if (pr.user?.login !== me.login) {
      await gh(`${repoPath()}/pulls/${number}/reviews`, { method: 'POST', body: { event: 'REQUEST_CHANGES', body: text } });
    } else {
      await gh(`${repoPath()}/issues/${number}/comments`, { method: 'POST', body: { body: `Reddedildi: ${text}` } });
    }
    return gh(`${repoPath()}/pulls/${number}`, { method: 'PATCH', body: { state: 'closed' } });
  },

  /** Yayını başlatır (main'den). production ortamı SuperAdmin onayı bekler. */
  dispatchDeploy: (note) => gh(`${repoPath()}/actions/workflows/${DEPLOY_WORKFLOW}/dispatches`, {
    method: 'POST',
    body: { ref: DEFAULT_BRANCH, inputs: { aciklama: note ?? '' } },
  }),

  deployRuns: () => gh(`${repoPath()}/actions/workflows/${DEPLOY_WORKFLOW}/runs?per_page=10`),
  runJobs: (runId) => gh(`${repoPath()}/actions/runs/${runId}/jobs`),
  pendingDeployments: (runId) => gh(`${repoPath()}/actions/runs/${runId}/pending_deployments`),

  /** SuperAdmin: bekleyen yayını onayla/reddet. */
  reviewDeployment: (runId, environmentIds, approve, comment) => gh(`${repoPath()}/actions/runs/${runId}/pending_deployments`, {
    method: 'POST',
    body: { environment_ids: environmentIds, state: approve ? 'approved' : 'rejected', comment: comment || (approve ? 'SuperAdmin onayı.' : 'SuperAdmin reddetti.') },
  }),
};

export function runStatusText(run) {
  if (!run) return '—';
  if (run.status === 'waiting') return 'SuperAdmin onayı bekleniyor';
  if (run.status === 'queued' || run.status === 'requested' || run.status === 'pending') return 'Sırada';
  if (run.status === 'in_progress') return 'Yayınlanıyor';
  if (run.status === 'completed') {
    return {
      success: 'Başarılı',
      failure: 'Başarısız',
      cancelled: 'İptal edildi',
      skipped: 'Atlandı (main dışından tetiklendi)',
      action_required: 'Onay gerekiyor',
    }[run.conclusion] ?? run.conclusion;
  }
  return run.status;
}
