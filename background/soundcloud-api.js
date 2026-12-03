import { ext, storageGet, storageSet } from '../shared/browser-compat.js';
import { STORAGE_KEYS } from '../shared/settings.js';

const API_V2 = 'https://api-v2.soundcloud.com';
const CLIENT_ID_TTL_MS = 24 * 60 * 60 * 1000;

let memoryAuth = {
  clientId: null,
  oauthToken: null,
  clientIdAt: 0,
  meId: null,
};

export async function loadAuth() {
  if (!memoryAuth.clientId) {
    const { [STORAGE_KEYS.SC_AUTH]: saved } = await storageGet(STORAGE_KEYS.SC_AUTH);
    if (saved) memoryAuth = { ...memoryAuth, ...saved };
  }
  if (!memoryAuth.oauthToken && ext.cookies?.get) {
    try {
      const ck = await ext.cookies.get({ url: 'https://soundcloud.com', name: 'oauth_token' });
      if (ck?.value) {
        memoryAuth.oauthToken = ck.value.startsWith('OAuth ') ? ck.value : `OAuth ${ck.value}`;
      }
    } catch {}
  }
  return memoryAuth;
}

export async function saveAuth(patch) {
  await loadAuth();
  memoryAuth = { ...memoryAuth, ...patch };
  if (patch.clientId) memoryAuth.clientIdAt = Date.now();
  await storageSet({ [STORAGE_KEYS.SC_AUTH]: memoryAuth });
  return memoryAuth;
}

export async function ensureClientId() {
  await loadAuth();
  if (memoryAuth.clientId && Date.now() - (memoryAuth.clientIdAt || 0) < CLIENT_ID_TTL_MS) {
    return memoryAuth.clientId;
  }

  const htmlRes = await fetch('https://soundcloud.com/', { credentials: 'omit' });
  if (!htmlRes.ok) throw new Error(`SoundCloud HTTP ${htmlRes.status}`);
  const html = await htmlRes.text();

  const scriptUrls = [...html.matchAll(/<script[^>]+src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js)"/g)]
    .map((m) => m[1])
    .reverse();

  for (const scriptUrl of scriptUrls.slice(0, 8)) {
    try {
      const jsRes = await fetch(scriptUrl);
      if (!jsRes.ok) continue;
      const js = await jsRes.text();
      const match = js.match(/client_id\s*[:=]\s*"([A-Za-z0-9]{20,})"/);
      if (match) {
        await saveAuth({ clientId: match[1] });
        return match[1];
      }
    } catch {
      // try next script
    }
  }
  throw new Error('Не удалось получить SoundCloud client_id');
}

export async function scFetch(pathOrUrl, options = {}) {
  const clientId = await ensureClientId();
  await loadAuth();

  const url = new URL(pathOrUrl.startsWith('http') ? pathOrUrl : `${API_V2}${pathOrUrl}`);
  if (!url.searchParams.has('client_id')) {
    url.searchParams.set('client_id', clientId);
  }

  const headers = new Headers(options.headers || {});
  if (memoryAuth.oauthToken && !headers.has('Authorization')) {
    headers.set('Authorization', memoryAuth.oauthToken);
  }

  const res = await fetch(url.toString(), { ...options, headers });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`SoundCloud API ${res.status}: ${text.slice(0, 140)}`);
  }
  return await res.json();
}

export async function resolveUrl(targetUrl) {
  return await scFetch(`/resolve?url=${encodeURIComponent(targetUrl)}`);
}

export async function getTrack(trackId) {
  return await scFetch(`/tracks/${trackId}`);
}

export async function getTracksByIds(ids) {
  if (!ids.length) return [];
  const results = [];
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const data = await scFetch(`/tracks?ids=${chunk.join(',')}`);
    if (Array.isArray(data)) results.push(...data);
  }
  return results;
}

export async function hydratePlaylistTracks(playlist) {
  const rawTracks = playlist.tracks || [];
  const missingIds = rawTracks.filter((t) => !t.title && t.id).map((t) => t.id);
  if (!missingIds.length) return rawTracks;

  const fetched = await getTracksByIds(missingIds);
  const byId = new Map(fetched.map((t) => [t.id, t]));
  return rawTracks.map((t) => (t.title ? t : byId.get(t.id) || t));
}

export async function searchTracks(query, limit = 15) {
  const data = await scFetch(`/search/tracks?q=${encodeURIComponent(query)}&limit=${limit}`);
  return data.collection || [];
}

export async function getRelatedTracks(trackId, limit = 20) {
  const data = await scFetch(`/tracks/${trackId}/related?limit=${limit}`);
  return data.collection || [];
}

export async function getMe() {
  const me = await scFetch('/me');
  if (me?.id) await saveAuth({ meId: me.id });
  return me;
}

export async function getMyLikes(limit = 50) {
  const data = await scFetch(`/me/track_likes?limit=${limit}`);
  return (data.collection || []).map((item) => item.track).filter(Boolean);
}

export async function createPlaylist(title, trackIds, sharing = 'private') {
  return await scFetch('/playlists', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playlist: {
        title,
        sharing,
        tracks: trackIds.map((id) => ({ id: Number(id) })),
      },
    }),
  });
}

export async function likeTrack(trackId) {
  await loadAuth();
  let meId = memoryAuth.meId;
  if (!meId) {
    const me = await getMe();
    meId = me.id;
  }
  const clientId = await ensureClientId();
  const url = `${API_V2}/users/${meId}/track_likes/${trackId}?client_id=${clientId}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: { Authorization: memoryAuth.oauthToken },
  });
  return res.ok;
}
