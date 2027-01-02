export async function call(key, path, body) {
  const res = await fetch('http://127.0.0.1:47832/' + path, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key },
    body: JSON.stringify(body || {}),
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error((await res.json()).error || 'Bağlantı reddedildi.');
  return path === 'frame' ? res.blob() : res.json();
}

export async function refreshDevice(link, file, text, restart = false) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const hash = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
  return call(link.token, 'reload', { file, hash, restart });
}
