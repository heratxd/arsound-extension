import { ext } from '../shared/browser-compat.js';
import { getSettings } from '../shared/settings.js';
import { ensureClientId, getTrack, hydratePlaylistTracks, resolveUrl, scFetch } from './soundcloud-api.js';

export function sanitizeFilename(name) {
  return String(name || 'track')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

export function formatTrackFilename(track, extension) {
  const artist = track.publisher_metadata?.artist || track.user?.username || 'Unknown Artist';
  const title = track.title || `soundcloud-${track.id}`;
  return `${sanitizeFilename(`${artist} - ${title}`)}.${extension}`;
}

export function isDrmTranscoding(t) {
  const preset = String(t.preset || '').toLowerCase();
  const proto = String(t.format?.protocol || '').toLowerCase();
  return (
    preset.includes('encrypted') ||
    proto.includes('encrypted') ||
    proto.includes('fairplay') ||
    proto.includes('widevine')
  );
}

function pickBestTranscoding(track, preferProgressive = true) {
  const transcodings = track?.media?.transcodings;
  if (!Array.isArray(transcodings) || !transcodings.length) {
    return { status: 'unavailable', reason: 'Нет доступных аудиопотоков' };
  }

  const playable = transcodings.filter((t) => !t.snipped && !isDrmTranscoding(t));
  if (!playable.length) {
    const hasSnipped = transcodings.some((t) => t.snipped);
    if (hasSnipped) {
      return { status: 'go_plus_preview', reason: 'Трек только для подписчиков Go+ (доступен только 30с отрывок)' };
    }
    return { status: 'drm', reason: 'Трек защищён DRM (FairPlay/Widevine) и не может быть сохранён' };
  }

  const progressive = playable.filter((t) => t.format?.protocol === 'progressive');
  const hls = playable.filter((t) => t.format?.protocol === 'hls');

  if (preferProgressive && progressive.length) {
    const mp3 = progressive.find((t) => t.format?.mime_type?.includes('mpeg'));
    return { status: 'ok', transcoding: mp3 || progressive[0] };
  }

  if (hls.length) {
    const mp4Hls = hls.find((t) => t.format?.mime_type?.includes('mp4'));
    return { status: 'ok', transcoding: mp4Hls || hls[0] };
  }

  return { status: 'ok', transcoding: progressive[0] };
}

export function uint8ToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function concatUint8Arrays(arrays) {
  const total = arrays.reduce((sum, a) => sum + a.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const arr of arrays) {
    out.set(arr, offset);
    offset += arr.byteLength;
  }
  return out;
}

function parseAttributes(str) {
  const attrs = {};
  const regex = /([A-Z0-9-]+)=("[^"]*"|[^,]*)/g;
  let m;
  while ((m = regex.exec(str)) !== null) {
    attrs[m[1]] = m[2].replace(/^"|"$/g, '');
  }
  return attrs;
}

function parseIv(ivHex, seq) {
  if (ivHex && ivHex.startsWith('0x')) {
    const clean = ivHex.slice(2).padStart(32, '0');
    const iv = new Uint8Array(16);
    for (let i = 0; i < 16; i++) {
      iv[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    }
    return iv;
  }
  const iv = new Uint8Array(16);
  new DataView(iv.buffer).setUint32(12, seq >>> 0);
  return iv;
}

async function fetchHlsMediaPlaylist(url, depth = 0) {
  if (depth > 4) throw new Error('Слишком глубокая вложенность HLS плейлиста');
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HLS playlist HTTP ${res.status}`);
  const text = await res.text();
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('#EXT-X-STREAM-INF')) {
      const nextUrl = lines[i + 1];
      if (nextUrl && !nextUrl.startsWith('#')) {
        return await fetchHlsMediaPlaylist(new URL(nextUrl, url).toString(), depth + 1);
      }
    }
  }

  let initUrl = null;
  let currentKey = null;
  let seq = 0;
  const segments = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('#EXT-X-MEDIA-SEQUENCE:')) {
      seq = parseInt(line.split(':')[1], 10) || 0;
    } else if (line.startsWith('#EXT-X-MAP:')) {
      const attrs = parseAttributes(line.slice('#EXT-X-MAP:'.length));
      if (attrs.URI) initUrl = new URL(attrs.URI, url).toString();
    } else if (line.startsWith('#EXT-X-KEY:')) {
      const attrs = parseAttributes(line.slice('#EXT-X-KEY:'.length));
      if (attrs.METHOD === 'NONE') {
        currentKey = null;
      } else if (attrs.METHOD === 'AES-128' && attrs.URI) {
        currentKey = {
          uri: new URL(attrs.URI, url).toString(),
          iv: attrs.IV || null,
        };
      }
    } else if (!line.startsWith('#')) {
      segments.push({
        url: new URL(line, url).toString(),
        key: currentKey,
        seq: seq++,
      });
    }
  }

  return { initUrl, segments };
}

export async function downloadHlsAsBytes(m3u8Url, onProgress) {
  const { initUrl, segments } = await fetchHlsMediaPlaylist(m3u8Url);
  if (!segments.length) throw new Error('HLS плейлист пуст');

  const keyCache = new Map();
  async function getCryptoKey(keyUri) {
    if (keyCache.has(keyUri)) return keyCache.get(keyUri);
    const res = await fetch(keyUri);
    if (!res.ok) throw new Error(`Key HTTP ${res.status}`);
    const raw = await res.arrayBuffer();
    const cryptoKey = await crypto.subtle.importKey('raw', raw, { name: 'AES-CBC' }, false, ['decrypt']);
    keyCache.set(keyUri, cryptoKey);
    return cryptoKey;
  }

  const parts = [];
  if (initUrl) {
    const initRes = await fetch(initUrl);
    if (initRes.ok) parts.push(new Uint8Array(await initRes.arrayBuffer()));
  }

  const results = new Array(segments.length);
  const CONCURRENCY = 4;
  let completed = 0;

  for (let i = 0; i < segments.length; i += CONCURRENCY) {
    const batch = segments.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (seg, idx) => {
        let lastErr;
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            const res = await fetch(seg.url);
            if (!res.ok) throw new Error(`Segment ${seg.seq} HTTP ${res.status}`);
            let buf = await res.arrayBuffer();
            if (seg.key) {
              const cryptoKey = await getCryptoKey(seg.key.uri);
              const iv = parseIv(seg.key.iv, seg.seq);
              buf = await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, cryptoKey, buf);
            }
            results[i + idx] = new Uint8Array(buf);
            completed++;
            onProgress?.(Math.round((completed / segments.length) * 100));
            return;
          } catch (err) {
            lastErr = err;
          }
        }
        throw lastErr;
      })
    );
  }

  return concatUint8Arrays([...parts, ...results]);
}

export async function downloadTrack({ trackId, trackUrl, trackObj }, onProgress) {
  const settings = await getSettings();
  let track = trackObj;
  if (!track || !track.media) {
    track = trackId ? await getTrack(trackId) : await resolveUrl(trackUrl);
  }
  if (!track || track.kind !== 'track') {
    throw new Error('Трек не найден');
  }

  const pick = pickBestTranscoding(track, settings.preferProgressive);
  if (pick.status !== 'ok') throw new Error(pick.reason);

  const { transcoding } = pick;
  const clientId = await ensureClientId();
  const streamUrl = new URL(transcoding.url);
  streamUrl.searchParams.set('client_id', clientId);
  if (track.track_authorization) {
    streamUrl.searchParams.set('track_authorization', track.track_authorization);
  }

  const resolved = await scFetch(streamUrl.toString());
  if (!resolved?.url) throw new Error('SoundCloud не вернул ссылку на аудиопоток');

  const mime = transcoding.format?.mime_type || '';
  const isMp4 = mime.includes('mp4');
  const extName = isMp4 ? 'm4a' : 'mp3';
  const filename = formatTrackFilename(track, extName);

  if (transcoding.format?.protocol === 'progressive') {
    await ext.downloads.download({ url: resolved.url, filename, saveAs: false });
    onProgress?.(100);
    return { filename, trackId: track.id, mode: 'progressive' };
  }

  const bytes = await downloadHlsAsBytes(resolved.url, onProgress);
  const dataMime = isMp4 ? 'audio/mp4' : 'audio/mpeg';
  const dataUrl = `data:${dataMime};base64,${uint8ToBase64(bytes)}`;

  await ext.downloads.download({ url: dataUrl, filename, saveAs: false });
  return { filename, trackId: track.id, mode: 'hls' };
}

export async function checkPlaylistDownloadability(playlistUrl) {
  const settings = await getSettings();
  const playlist = await resolveUrl(playlistUrl);
  if (!playlist || (playlist.kind !== 'playlist' && playlist.kind !== 'system-playlist')) {
    throw new Error('Плейлист или альбом не найден');
  }
  const tracks = await hydratePlaylistTracks(playlist);
  const downloadable = [];
  const unavailable = [];

  for (const track of tracks) {
    const pick = pickBestTranscoding(track, settings.preferProgressive);
    if (pick.status === 'ok') downloadable.push(track);
    else unavailable.push({ id: track.id, title: track.title, reason: pick.reason });
  }

  return {
    title: playlist.title,
    total: tracks.length,
    downloadable,
    unavailable,
  };
}
