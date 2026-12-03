import { ext } from '../shared/browser-compat.js';
import { getYtmAuthHeaders } from './service-auth.js';

const YTM_BASE = 'https://music.youtube.com/youtubei/v1';
const WEB_REMIX_CONTEXT = {
  client: {
    clientName: 'WEB_REMIX',
    clientVersion: '1.20260121.03.00',
    hl: 'en',
  },
};

function findAllByKey(obj, key, out = []) {
  if (!obj || typeof obj !== 'object') return out;
  if (Array.isArray(obj)) {
    for (const item of obj) findAllByKey(item, key, out);
    return out;
  }
  if (Object.prototype.hasOwnProperty.call(obj, key)) out.push(obj[key]);
  for (const val of Object.values(obj)) {
    if (val && typeof val === 'object') findAllByKey(val, key, out);
  }
  return out;
}

function runsText(runs) {
  if (!Array.isArray(runs)) return '';
  return runs.map((r) => r?.text || '').join('').trim();
}

function parseDurationSec(text) {
  if (!text) return 0;
  const parts = String(text).trim().split(':').map((n) => parseInt(n, 10));
  if (parts.some(Number.isNaN)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function parseResponsiveItem(renderer) {
  if (!renderer) return null;
  const flex = renderer.flexColumns || [];
  const fixed = renderer.fixedColumns || [];

  const titleRuns = flex[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
  const title = runsText(titleRuns);
  const videoId =
    renderer.playlistItemData?.videoId ||
    titleRuns[0]?.navigationEndpoint?.watchEndpoint?.videoId ||
    renderer.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer
      ?.playNavigationEndpoint?.watchEndpoint?.videoId;

  if (!videoId || !title) return null;

  const artistRuns = flex[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
  const artistParts = [];
  for (const r of artistRuns) {
    const t = r?.text?.trim();
    if (!t || t === '•' || t === '&' || t === ',') continue;
    if (/^\d+:\d+$/.test(t) || /^\d+[KMB]?\s*plays?$/i.test(t)) continue;
    if (r.navigationEndpoint?.browseEndpoint?.browseId?.startsWith('UC') || artistParts.length === 0) {
      artistParts.push(t);
    }
  }
  const artist = artistParts.join(', ') || runsText(artistRuns).split('•')[0].trim();

  const durationText =
    runsText(fixed[0]?.musicResponsiveListItemFixedColumnRenderer?.text?.runs) ||
    runsText(artistRuns).match(/\b(\d+:\d{2})\b/)?.[1] ||
    '';

  const thumbs = renderer.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
  const thumbnail = thumbs[thumbs.length - 1]?.url || '';

  return {
    videoId,
    title,
    artist,
    durationText,
    durationSec: parseDurationSec(durationText),
    thumbnail,
  };
}

export async function searchYtMusic(query) {
  if (!query?.trim()) return [];
  const res = await fetch(`${YTM_BASE}/search?prettyPrint=false`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Origin': 'https://music.youtube.com',
    },
    body: JSON.stringify({
      context: WEB_REMIX_CONTEXT,
      query: query.trim(),
      params: 'EgWKAQIIAWoKEAMQBBAJEAoQBQ%3D%3D',
    }),
  });
  if (!res.ok) throw new Error(`YouTube Music HTTP ${res.status}`);
  const json = await res.json();
  const items = findAllByKey(json, 'musicResponsiveListItemRenderer');
  const tracks = [];
  const seen = new Set();
  for (const item of items) {
    const parsed = parseResponsiveItem(item);
    if (parsed && !seen.has(parsed.videoId)) {
      seen.add(parsed.videoId);
      tracks.push(parsed);
    }
  }
  return tracks;
}

export async function getYtAudioStream(videoId) {
  const clients = [
    {
      clientName: 'IOS',
      clientVersion: '19.45.4',
      deviceMake: 'Apple',
      deviceModel: 'iPhone16,2',
      osName: 'iOS',
      osVersion: '18.1.0.22B83',
    },
    {
      clientName: 'ANDROID_VR',
      clientVersion: '1.60.19',
      deviceMake: 'Oculus',
      deviceModel: 'Quest 3',
      osName: 'Android',
      osVersion: '12L',
    },
  ];

  for (const client of clients) {
    try {
      const res = await fetch(`${YTM_BASE}/player?prettyPrint=false`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: { client },
          videoId,
          contentCheckOk: true,
          racyCheckOk: true,
        }),
      });
      if (!res.ok) continue;
      const json = await res.json();
      const formats = json?.streamingData?.adaptiveFormats || [];
      const audioFormats = formats
        .filter((f) => f.mimeType?.startsWith('audio/') && f.url)
        .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));

      const m4a = audioFormats.find((f) => f.mimeType.includes('audio/mp4')) || audioFormats[0];
      if (m4a?.url) {
        return {
          url: m4a.url,
          mimeType: m4a.mimeType,
          ext: m4a.mimeType.includes('webm') ? 'webm' : 'm4a',
        };
      }
    } catch {}
  }
  throw new Error('Не удалось получить прямой поток YouTube Music');
}

export async function downloadYtMusicTrack(track) {
  const stream = await getYtAudioStream(track.videoId);
  const safeName = `${track.artist || 'YouTube'} - ${track.title || track.videoId}`
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .trim();

  await ext.downloads.download({
    url: stream.url,
    filename: `${safeName}.${stream.ext}`,
    saveAs: false,
  });
  return { filename: `${safeName}.${stream.ext}` };
}

export async function fetchYtMusicPlaylist(listId) {
  const browseId = listId === 'LM' ? 'VLLM' : listId.startsWith('VL') ? listId : `VL${listId}`;
  const authHdrs = await getYtmAuthHeaders();
  let payload = { context: WEB_REMIX_CONTEXT, browseId };
  const tracks = [];
  let title = listId === 'LM' ? 'YT Music Likes' : 'YouTube Music Playlist';
  let pages = 0;

  while (pages < 15) {
    const res = await fetch(`${YTM_BASE}/browse?prettyPrint=false`, {
      method: 'POST',
      credentials: authHdrs ? 'include' : 'omit',
      headers: {
        'Content-Type': 'application/json',
        'X-Origin': 'https://music.youtube.com',
        ...(authHdrs || {}),
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`YouTube Music Browse HTTP ${res.status}`);
    const json = await res.json();

    if (pages === 0) {
      const headers = findAllByKey(json, 'musicResponsiveHeaderRenderer');
      const headerTitle = runsText(headers[0]?.title?.runs);
      if (headerTitle) title = headerTitle;
    }

    const items = findAllByKey(json, 'musicResponsiveListItemRenderer');
    for (const item of items) {
      const parsed = parseResponsiveItem(item);
      if (parsed) tracks.push(parsed);
    }

    const contItems = findAllByKey(json, 'continuationCommand');
    const nextToken = contItems[0]?.token;
    if (!nextToken) break;

    payload = { context: WEB_REMIX_CONTEXT, continuation: nextToken };
    pages++;
  }

  return { title, tracks };
}
