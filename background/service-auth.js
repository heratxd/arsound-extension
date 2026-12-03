import { ext } from '../shared/browser-compat.js';

async function sha1Hex(text) {
  const buf = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest('SHA-1', buf);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function getYtmAuthHeaders() {
  try {
    const cookies = await ext.cookies.getAll({ url: 'https://music.youtube.com' });
    const sapisid =
      cookies.find((c) => c.name === 'SAPISID')?.value ||
      cookies.find((c) => c.name === '__Secure-3PAPISID')?.value;
    if (!sapisid) return null;

    const ts = Math.floor(Date.now() / 1000);
    const origin = 'https://music.youtube.com';
    const hash = await sha1Hex(`${ts} ${sapisid} ${origin}`);
    return {
      Authorization: `SAPISIDHASH ${ts}_${hash}`,
      'X-Origin': origin,
      'X-Goog-AuthUser': '0',
    };
  } catch {
    return null;
  }
}

export async function getVkSession() {
  for (const domain of ['vk.ru', 'vk.com']) {
    try {
      const res = await fetch(`https://login.${domain}/?act=web_token`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Origin: `https://${domain}`,
        },
        body: 'version=1&app_id=6287487&access_token=',
      });
      if (!res.ok) continue;
      const json = await res.json();
      if (json?.type === 'okay' && json?.data?.access_token) {
        return {
          connected: true,
          domain,
          userId: json.data.user_id,
          accessToken: json.data.access_token,
        };
      }
    } catch {}
  }
  return { connected: false };
}

export async function getYandexSession() {
  try {
    const cookies = await ext.cookies.getAll({ url: 'https://music.yandex.ru' });
    const hasSession = cookies.some((c) => c.name === 'Session_id' || c.name === 'yandex_login');
    const login = cookies.find((c) => c.name === 'yandex_login')?.value || '';
    if (!hasSession) return { connected: false };

    const res = await fetch('https://music.yandex.ru/api/v2.1/handlers/auth', {
      credentials: 'include',
      headers: { 'X-Retpath-Y': 'https://music.yandex.ru/' },
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.loggedIn || data?.uid) {
        return { connected: true, login: data.login || login, uid: data.uid };
      }
    }
    return hasSession ? { connected: true, login, uid: null } : { connected: false };
  } catch {
    return { connected: false };
  }
}

export async function checkAllServiceSessions() {
  const [ytmHdrs, vk, yandex] = await Promise.all([
    getYtmAuthHeaders(),
    getVkSession(),
    getYandexSession(),
  ]);
  return {
    ytmusic: { connected: !!ytmHdrs },
    vk: { connected: !!vk.connected, userId: vk.userId || null },
    yandex: { connected: !!yandex.connected, login: yandex.login || null, uid: yandex.uid || null },
  };
}

export async function listUserCollections(service) {
  if (service === 'vk') {
    const vk = await getVkSession();
    if (!vk.connected) throw new Error('Сначала войдите на vk.ru / vk.com');
    const lists = [
      { title: 'Моя музыка (VK)', url: `https://${vk.domain}/audios${vk.userId}` },
    ];
    try {
      const params = new URLSearchParams({
        access_token: vk.accessToken,
        owner_id: String(vk.userId),
        count: '50',
        offset: '0',
      });
      const res = await fetch(`https://api.${vk.domain}/method/audio.getPlaylists?v=5.246&client_id=6287487`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });
      const json = await res.json();
      for (const pl of json?.response?.items || []) {
        const orig = pl.original || pl;
        const owner = orig.owner_id ?? pl.owner_id;
        const id = orig.playlist_id ?? pl.id;
        const key = orig.access_key ?? pl.access_key ?? '';
        lists.push({
          title: `${pl.title} (${pl.count || 0})`,
          url: `https://${vk.domain}/music/playlist/${owner}_${id}${key ? '_' + key : ''}`,
        });
      }
    } catch {}
    return lists;
  }

  if (service === 'yandex') {
    const ya = await getYandexSession();
    if (!ya.connected) throw new Error('Сначала войдите на music.yandex.ru');
    const owner = ya.login || ya.uid;
    const lists = [];
    if (owner) {
      lists.push({ title: 'Мне нравится (Яндекс Музыка)', url: `https://music.yandex.ru/users/${owner}/playlists/3` });
      try {
        const res = await fetch(`https://music.yandex.ru/handlers/library.jsx?owner=${encodeURIComponent(owner)}&filter=playlists`, {
          credentials: 'include',
        });
        if (res.ok) {
          const json = await res.json();
          for (const pl of json?.playlists || []) {
            lists.push({
              title: `${pl.title} (${pl.trackCount || 0})`,
              url: `https://music.yandex.ru/users/${pl.owner?.login || owner}/playlists/${pl.kind}`,
            });
          }
        }
      } catch {}
    }
    return lists;
  }

  if (service === 'ytmusic') {
    const hdrs = await getYtmAuthHeaders();
    if (!hdrs) throw new Error('Сначала войдите на music.youtube.com');
    const lists = [{ title: 'Понравившаяся музыка (YT Music)', url: 'https://music.youtube.com/playlist?list=LM' }];
    try {
      const res = await fetch('https://music.youtube.com/youtubei/v1/browse?prettyPrint=false', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...hdrs },
        body: JSON.stringify({
          context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20260121.03.00', hl: 'en' } },
          browseId: 'FEmusic_liked_playlists',
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const walk = (obj) => {
          if (!obj || typeof obj !== 'object') return;
          if (obj.musicTwoRowItemRenderer) {
            const r = obj.musicTwoRowItemRenderer;
            const bid = r.navigationEndpoint?.browseEndpoint?.browseId;
            const title = (r.title?.runs || []).map((x) => x.text).join('');
            if (bid && bid.startsWith('VL') && bid !== 'VLLM' && bid !== 'VLSE' && title) {
              lists.push({ title, url: `https://music.youtube.com/playlist?list=${bid.slice(2)}` });
            }
          }
          Object.values(obj).forEach(walk);
        };
        walk(json);
      }
    } catch {}
    return lists;
  }

  return [];
}
