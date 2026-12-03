import { storageGet, storageSet } from '../shared/browser-compat.js';
import { getSettings, STORAGE_KEYS } from '../shared/settings.js';
import { downloadHlsAsBytes, isDrmTranscoding, uint8ToBase64 } from './downloader.js';
import {
  ensureClientId,
  getMyLikes,
  getRelatedTracks,
  getTrack,
  resolveUrl,
  scFetch,
  searchTracks,
} from './soundcloud-api.js';

const SKIP_REST_MS = 3 * 24 * 60 * 60 * 1000;
const MAX_HEARD_HISTORY = 120;

export async function getDislikedTracks() {
  const { [STORAGE_KEYS.DISLIKED_TRACKS]: map } = await storageGet(STORAGE_KEYS.DISLIKED_TRACKS);
  return map || {};
}

export async function addDislike(track) {
  if (!track?.id && !track?.permalink_url) return {};
  const map = await getDislikedTracks();
  const key = String(track.id || track.permalink_url);
  map[key] = {
    id: key,
    title: track.title || '',
    artist: track.artist || track.user?.username || '',
    url: track.permalink_url || track.url || '',
    addedAt: Date.now(),
  };
  await storageSet({ [STORAGE_KEYS.DISLIKED_TRACKS]: map });
  return map;
}

export async function removeDislike(trackId) {
  const map = await getDislikedTracks();
  delete map[String(trackId)];
  await storageSet({ [STORAGE_KEYS.DISLIKED_TRACKS]: map });
  return map;
}

export async function getWaveMemory() {
  const { [STORAGE_KEYS.WAVE_MEMORY]: mem } = await storageGet(STORAGE_KEYS.WAVE_MEMORY);
  return mem || { heard: [], skipped: {} };
}

export async function forgetWaveMemory() {
  const empty = { heard: [], skipped: {} };
  await storageSet({ [STORAGE_KEYS.WAVE_MEMORY]: empty });
  return empty;
}

export async function getLastWaveList() {
  const { [STORAGE_KEYS.WAVE_LAST_LIST]: list } = await storageGet(STORAGE_KEYS.WAVE_LAST_LIST);
  return Array.isArray(list) ? list : [];
}

export async function saveLastWaveList(tracks) {
  const compact = (tracks || []).slice(0, 30);
  await storageSet({ [STORAGE_KEYS.WAVE_LAST_LIST]: compact });
  return compact;
}

export async function recordHeard(trackId) {
  if (!trackId) return;
  const mem = await getWaveMemory();
  const idStr = String(trackId);
  mem.heard = [idStr, ...mem.heard.filter((id) => id !== idStr)].slice(0, MAX_HEARD_HISTORY);
  delete mem.skipped[idStr];
  await storageSet({ [STORAGE_KEYS.WAVE_MEMORY]: mem });
}

export async function recordSkipped(trackId) {
  if (!trackId) return;
  const mem = await getWaveMemory();
  mem.skipped[String(trackId)] = Date.now() + SKIP_REST_MS;
  await storageSet({ [STORAGE_KEYS.WAVE_MEMORY]: mem });
}

function normalizeKey(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/\s*[\[(](official|audio|video|lyrics|hq|hd)[^\])]*[\])]/gi, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function trackFingerprint(track) {
  const artist = track.publisher_metadata?.artist || track.user?.username || '';
  return `${normalizeKey(artist)}::${normalizeKey(track.title)}`;
}

async function fetchDeezerArtistRadio(artistName, limit = 12) {
  if (!artistName) return [];
  try {
    const searchRes = await fetch(
      `https://api.deezer.com/search/artist?limit=1&q=${encodeURIComponent(artistName)}`
    );
    if (!searchRes.ok) return [];
    const searchJson = await searchRes.json();
    const artistId = searchJson?.data?.[0]?.id;
    if (!artistId) return [];

    const radioRes = await fetch(`https://api.deezer.com/artist/${artistId}/radio?limit=${limit}`);
    if (!radioRes.ok) return [];
    const radioJson = await radioRes.json();
    return (radioJson?.data || []).map((t) => ({
      artist: t.artist?.name || '',
      title: t.title || '',
      source: 'deezer',
    }));
  } catch {
    return [];
  }
}

async function fetchLastFmSimilar(artistName, title, apiKey, limit = 10) {
  if (!apiKey || !artistName || !title) return [];
  try {
    const url = new URL('https://ws.audioscrobbler.com/2.0/');
    url.searchParams.set('method', 'track.getsimilar');
    url.searchParams.set('artist', artistName);
    url.searchParams.set('track', title);
    url.searchParams.set('autocorrect', '1');
    url.searchParams.set('limit', String(limit));
    url.searchParams.set('api_key', apiKey);
    url.searchParams.set('format', 'json');

    const res = await fetch(url.toString());
    if (!res.ok) return [];
    const json = await res.json();
    const list = json?.similartracks?.track;
    if (!Array.isArray(list)) return [];
    return list.map((t) => ({
      artist: t.artist?.name || '',
      title: t.name || '',
      source: 'lastfm',
    }));
  } catch {
    return [];
  }
}

export async function buildWaveBatch({ seedTrackUrl, currentTrackUrl, count = 15, alreadyQueuedIds = [] }) {
  const settings = await getSettings();
  const disliked = settings.dislikeEnabled ? await getDislikedTracks() : {};
  const mem = await getWaveMemory();
  const now = Date.now();

  const hardNever = new Set(alreadyQueuedIds.map(String));
  for (const id of Object.keys(disliked)) hardNever.add(id);
  for (const [id, until] of Object.entries(mem.skipped || {})) {
    if (until > now) hardNever.add(id);
  }

  const isPlayableTrack = (t) => t?.id && t.media?.transcodings?.some((tr) => !tr.snipped && !isDrmTranscoding(tr));

  const seeds = [];
  for (const u of [seedTrackUrl, currentTrackUrl]) {
    if (!u || seeds.length) continue;
    try {
      const resolved = await resolveUrl(u);
      if (resolved?.id) seeds.push(resolved);
    } catch {}
  }

  try {
    const likes = await getMyLikes(25);
    for (const t of likes) {
      if (t?.id && !hardNever.has(String(t.id))) seeds.push(t);
    }
  } catch {}

  if (!seeds.length && mem.heard?.length) {
    for (const id of mem.heard.slice(0, 4)) {
      try {
        const t = await getTrack(id);
        if (t?.id) seeds.push(t);
      } catch {}
    }
  }

  if (!seeds.length) {
    try {
      const charts = await scFetch('/charts?kind=top&genre=soundcloud:genres:all-music&limit=15');
      for (const item of charts?.collection || []) {
        const t = item?.track || item;
        if (t?.id && !hardNever.has(String(t.id))) seeds.push(t);
      }
    } catch {}
  }

  if (!seeds.length) {
    try {
      const fallbackSearch = await searchTracks('electronic', 12);
      for (const t of fallbackSearch) {
        if (t?.id && !hardNever.has(String(t.id))) seeds.push(t);
      }
    } catch {}
  }

  if (!seeds.length) {
    throw new Error('Не удалось подобрать треки для Моей волны — проверьте подключение к SoundCloud.');
  }

  const pickedSeeds = [];
  const seenArtists = new Set();
  for (const s of seeds) {
    const a = normalizeKey(s.user?.username || s.publisher_metadata?.artist);
    if (!seenArtists.has(a) || pickedSeeds.length === 0) {
      pickedSeeds.push(s);
      seenArtists.add(a);
    }
    if (pickedSeeds.length >= 4) break;
  }

  const candidates = [];
  const nameQueries = [];

  await Promise.all(
    pickedSeeds.map(async (seed) => {
      const artist = seed.publisher_metadata?.artist || seed.user?.username || '';
      const tasks = [];

      if (settings.waveSources.soundcloud) {
        tasks.push(
          getRelatedTracks(seed.id, 15)
            .then((tracks) => tracks.forEach((t) => candidates.push({ track: t, source: 'soundcloud' })))
            .catch(() => {})
        );
      }
      if (settings.waveSources.deezer && artist) {
        tasks.push(
          fetchDeezerArtistRadio(artist, 8).then((songs) => nameQueries.push(...songs))
        );
      }
      if (settings.waveSources.lastfm && settings.lastFmApiKey && artist && seed.title) {
        tasks.push(
          fetchLastFmSimilar(artist, seed.title, settings.lastFmApiKey, 8).then((songs) =>
            nameQueries.push(...songs)
          )
        );
      }
      await Promise.all(tasks);
    })
  );

  const shuffledQueries = nameQueries.sort(() => Math.random() - 0.5).slice(0, 14);
  await Promise.all(
    shuffledQueries.map(async (q) => {
      if (!q.artist || !q.title) return;
      try {
        const found = await searchTracks(`${q.artist} - ${q.title}`, 3);
        const playable = found.find(isPlayableTrack);
        if (playable) candidates.push({ track: playable, source: q.source });
      } catch {}
    })
  );

  const shuffled = candidates.sort(() => Math.random() - 0.5);
  const result = [];
  const seenFingerprints = new Set();
  const artistCounts = new Map();

  for (const { track, source } of shuffled) {
    if (!isPlayableTrack(track)) continue;
    const idStr = String(track.id);
    if (hardNever.has(idStr)) continue;

    const fp = trackFingerprint(track);
    if (seenFingerprints.has(fp)) continue;

    const artistKey = normalizeKey(track.publisher_metadata?.artist || track.user?.username || idStr);
    const ac = artistCounts.get(artistKey) || 0;
    if (ac >= 2) continue;

    seenFingerprints.add(fp);
    hardNever.add(idStr);
    artistCounts.set(artistKey, ac + 1);

    result.push({
      id: track.id,
      title: track.title,
      artist: track.publisher_metadata?.artist || track.user?.username || 'Unknown',
      duration: track.duration,
      artwork_url: track.artwork_url || track.user?.avatar_url || '',
      permalink_url: track.permalink_url,
      track_authorization: track.track_authorization,
      media: track.media,
      source,
    });

    if (result.length >= count) break;
  }

  if (result.length) {
    await saveLastWaveList(result);
  }
  return result;
}

export async function resolvePlayableStream(trackInput) {
  let track = trackInput;
  if (!track?.media?.transcodings?.length && (track?.id || track?.permalink_url)) {
    track = track.id ? await getTrack(track.id) : await resolveUrl(track.permalink_url);
  }
  const transcodings = (track?.media?.transcodings || []).filter((t) => !t.snipped && !isDrmTranscoding(t));
  const progressive = transcodings.find((t) => t.format?.protocol === 'progressive');
  const hls =
    transcodings.find((t) => t.format?.protocol === 'hls' && t.format?.mime_type?.includes('mp4')) ||
    transcodings.find((t) => t.format?.protocol === 'hls' && t.format?.mime_type?.includes('mpeg')) ||
    transcodings.find((t) => t.format?.protocol === 'hls');

  const chosen = progressive || hls;
  if (!chosen) throw new Error('Нет доступного потока для воспроизведения');

  const clientId = await ensureClientId();
  const url = new URL(chosen.url);
  url.searchParams.set('client_id', clientId);
  if (track.track_authorization) {
    url.searchParams.set('track_authorization', track.track_authorization);
  }
  const data = await scFetch(url.toString());
  if (chosen.format?.protocol === 'progressive') {
    return {
      url: data.url,
      protocol: 'progressive',
    };
  }

  // Browser <audio> does not natively play HLS .m3u8; assemble segments cleanly for playback
  const bytes = await downloadHlsAsBytes(data.url);
  const mime = chosen.format?.mime_type?.includes('mp4') ? 'audio/mp4' : 'audio/mpeg';
  return {
    dataUrl: `data:${mime};base64,${uint8ToBase64(bytes)}`,
    protocol: 'hls',
  };
}
