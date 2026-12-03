import { getVkSession } from './service-auth.js';
import { createPlaylist, likeTrack, searchTracks } from './soundcloud-api.js';
import { fetchYtMusicPlaylist } from './ytmusic.js';

export function parseTransferLink(rawUrl) {
  const urlStr = String(rawUrl || '').trim();
  let url;
  try {
    url = new URL(urlStr);
  } catch {
    throw new Error('Некорректная ссылка');
  }

  const host = url.hostname.toLowerCase();

  if (host.includes('youtube.com') || host.includes('youtu.be')) {
    const listId = url.searchParams.get('list');
    if (!listId) throw new Error('В ссылке YouTube нет параметра list=');
    return { service: 'ytmusic', listId };
  }

  if (host.includes('music.yandex.')) {
    const playlistMatch = url.pathname.match(/\/users\/([^/]+)\/playlists\/(\d+)/);
    if (playlistMatch) {
      return { service: 'yandex', kind: 'playlist', owner: playlistMatch[1], id: playlistMatch[2] };
    }
    const albumMatch = url.pathname.match(/\/album\/(\d+)/);
    if (albumMatch) {
      return { service: 'yandex', kind: 'album', id: albumMatch[1] };
    }
    throw new Error('Нужна ссылка на плейлист (/users/.../playlists/...) или альбом (/album/...) Яндекс Музыки');
  }

  if (host.includes('vk.com') || host.includes('vk.ru')) {
    const plMatch = url.pathname.match(/\/music\/(?:playlist|album)\/(-?\d+)_(\d+)(?:_([a-zA-Z0-9]+))?/);
    if (plMatch) {
      return {
        service: 'vk',
        kind: 'playlist',
        ownerId: plMatch[1],
        playlistId: plMatch[2],
        accessKey: plMatch[3] || '',
      };
    }
    const audiosMatch = url.pathname.match(/\/audios(-?\d+)/);
    if (audiosMatch) {
      return { service: 'vk', kind: 'audios', ownerId: audiosMatch[1] };
    }
    throw new Error('Не удалось распознать ссылку VK (/music/playlist/... или /audios...)');
  }

  throw new Error('Поддерживаются ссылки YouTube Music, Яндекс Музыки и VK.');
}

async function fetchYandexTracks(link) {
  if (link.kind === 'playlist') {
    let result = null;
    try {
      const res = await fetch(
        `https://api.music.yandex.net/users/${encodeURIComponent(link.owner)}/playlists/${link.id}`
      );
      if (res.ok) result = (await res.json())?.result;
    } catch {}

    // Fallback to logged-in browser session for private playlists & Likes
    if (!result?.tracks) {
      const webRes = await fetch(
        `https://music.yandex.ru/handlers/playlist.jsx?owner=${encodeURIComponent(link.owner)}&kinds=${link.id}`,
        { credentials: 'include' }
      );
      if (webRes.ok) result = (await webRes.json())?.playlist;
    }

    if (!result?.tracks) throw new Error('Плейлист Яндекс Музыки не найден или закрыт (попробуйте войти на music.yandex.ru)');
    return {
      title: result.title || 'Yandex Music Playlist',
      tracks: result.tracks.map((item) => {
        const t = item.track || item;
        return {
          title: t.title || '',
          artist: (t.artists || []).map((a) => a.name).join(', '),
          durationSec: Math.round((t.durationMs || 0) / 1000),
        };
      }),
    };
  }

  const res = await fetch(`https://api.music.yandex.net/albums/${link.id}/with-tracks`);
  if (!res.ok) throw new Error(`Яндекс Музыка HTTP ${res.status}`);
  const json = await res.json();
  const album = json?.result;
  const tracks = [];
  for (const vol of album?.volumes || []) {
    for (const t of vol) {
      tracks.push({
        title: t.title || '',
        artist: (t.artists || []).map((a) => a.name).join(', '),
        durationSec: Math.round((t.durationMs || 0) / 1000),
      });
    }
  }
  return { title: album?.title || 'Yandex Album', tracks };
}

async function fetchVkTracks(link) {
  const vk = await getVkSession();
  if (!vk.connected) {
    throw new Error('Для переноса из VK войдите в vk.ru / vk.com в этом браузере');
  }
  const { accessToken: token, domain } = vk;
  const params = new URLSearchParams({
    access_token: token,
    owner_id: link.ownerId,
    count: '200',
    offset: '0',
  });
  if (link.kind === 'playlist') {
    params.set('playlist_id', link.playlistId);
    if (link.accessKey) params.set('access_key', link.accessKey);
  }

  const res = await fetch(`https://api.${domain}/method/audio.get?v=5.246&client_id=6287487`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  if (!res.ok) throw new Error(`VK API HTTP ${res.status}`);
  const json = await res.json();
  if (json.error) {
    throw new Error(`VK API ошибка ${json.error.error_code}: ${json.error.error_msg}`);
  }
  const items = json?.response?.items || [];
  return {
    title: link.kind === 'audios' ? 'VK Моя музыка' : `VK Playlist ${link.playlistId}`,
    tracks: items.map((t) => ({
      title: t.title || '',
      artist: t.artist || '',
      durationSec: t.duration || 0,
    })),
  };
}

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function pickBestSoundCloudMatch(srcTrack, candidates) {
  const srcTitle = norm(srcTrack.title);
  const srcArtist = norm(srcTrack.artist);
  let best = null;
  let bestScore = -1;

  for (const c of candidates) {
    if (!c?.id || c.media?.transcodings?.every((t) => t.snipped)) continue;
    const cTitle = norm(c.title);
    const cArtist = norm(c.publisher_metadata?.artist || c.user?.username);
    const cDur = Math.round((c.duration || 0) / 1000);

    let score = 0;
    if (cTitle.includes(srcTitle) || srcTitle.includes(cTitle)) score += 3;
    if (cArtist && srcArtist && (cArtist.includes(srcArtist) || srcArtist.includes(cArtist))) {
      score += 3;
    }
    if (srcTrack.durationSec > 0 && cDur > 0) {
      const diff = Math.abs(srcTrack.durationSec - cDur);
      if (diff <= 5) score += 3;
      else if (diff <= 15) score += 1;
      else score -= 3;
    }
    if (score > bestScore && score >= 3) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

export async function runPlaylistTransfer({ url, likeFound = false }) {
  const link = parseTransferLink(url);
  let source;
  if (link.service === 'ytmusic') source = await fetchYtMusicPlaylist(link.listId);
  else if (link.service === 'yandex') source = await fetchYandexTracks(link);
  else source = await fetchVkTracks(link);

  if (!source.tracks.length) throw new Error('Список треков пуст');

  const matchedIds = [];
  const missed = [];

  for (const src of source.tracks) {
    try {
      const query = `${src.artist} ${src.title}`.trim();
      const candidates = await searchTracks(query, 8);
      const match = pickBestSoundCloudMatch(src, candidates);
      if (match) matchedIds.push(match.id);
      else missed.push(`${src.artist} - ${src.title}`);
    } catch {
      missed.push(`${src.artist} - ${src.title}`);
    }
  }

  if (!matchedIds.length) {
    throw new Error('Ни один трек из списка не найден на SoundCloud');
  }

  const createdPlaylists = [];
  for (let i = 0; i < matchedIds.length; i += 500) {
    const chunk = matchedIds.slice(i, i + 500);
    const partTitle =
      matchedIds.length > 500 ? `${source.title} (${Math.floor(i / 500) + 1})` : source.title;
    const pl = await createPlaylist(partTitle, chunk, 'private');
    createdPlaylists.push(pl);
  }

  let likedCount = 0;
  if (likeFound) {
    const toLike = matchedIds.slice(0, 50);
    for (const id of toLike) {
      try {
        if (await likeTrack(id)) likedCount++;
      } catch {}
      await new Promise((r) => setTimeout(r, 1000));
    }
  }

  return {
    title: source.title,
    totalSource: source.tracks.length,
    matched: matchedIds.length,
    missed,
    likedCount,
    playlistUrl: createdPlaylists[0]?.permalink_url || '',
  };
}
