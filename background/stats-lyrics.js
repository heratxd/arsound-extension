import { storageGet, storageSet } from '../shared/browser-compat.js';
import { getSettings, STORAGE_KEYS } from '../shared/settings.js';

function emptyStats() {
  return {
    events: [], // { ts, url, title, artist, durationMs }
    firstSeenArtists: {}, // artistKey -> firstTs
  };
}

function normalizeStatsUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    const u = new URL(rawUrl, 'https://soundcloud.com');
    return `${u.origin}${u.pathname}`.replace(/\/+$/, '');
  } catch {
    return String(rawUrl).split(/[?#]/)[0];
  }
}

function toLocalDateKey(ts) {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function resolveStatsArtist(rawArtist, rawTitle) {
  let artist = String(rawArtist || '').trim();
  const title = String(rawTitle || '').trim();
  if (title.includes(' - ')) {
    const parts = title.split(' - ');
    if (parts.length >= 2 && parts[0].trim().length > 1) {
      artist = parts[0].trim();
    }
  }
  return artist;
}

let statsWriteQueue = Promise.resolve();

export function recordListen({ url, title, artist, durationMs = 30000 }) {
  statsWriteQueue = statsWriteQueue.catch(() => {}).then(async () => {
    const settings = await getSettings();
    if (!settings.statsEnabled || !title) return null;

    const { [STORAGE_KEYS.STATS]: saved } = await storageGet(STORAGE_KEYS.STATS);
    const stats = { ...emptyStats(), ...(saved || {}) };

    const cleanTitle = title.trim();
    const cleanArtist = resolveStatsArtist(artist, cleanTitle);
    const cleanUrl = normalizeStatsUrl(url);
    const playedMs = Math.max(30000, Math.min(Number(durationMs) || 30000, 3600000));
    const ts = Date.now();

    stats.events.push({
      ts,
      url: cleanUrl,
      title: cleanTitle,
      artist: cleanArtist,
      playedMs,
    });
    if (stats.events.length > 10000) {
      stats.events = stats.events.slice(-10000);
    }

    if (cleanArtist) {
      const aKey = cleanArtist.toLowerCase();
      if (!stats.firstSeenArtists[aKey]) {
        stats.firstSeenArtists[aKey] = ts;
      }
    }

    await storageSet({ [STORAGE_KEYS.STATS]: stats });

    if (settings.listenBrainzEnabled && settings.listenBrainzToken) {
      scrobbleListenBrainz({
        token: settings.listenBrainzToken,
        artist: cleanArtist || 'Unknown Artist',
        title: cleanTitle,
        durationSec: Math.round(playedMs / 1000),
      }).catch(() => {});
    }

    return stats;
  });
  return statsWriteQueue;
}

export async function getStatsSummary(periodDays = 30) {
  const { [STORAGE_KEYS.STATS]: saved } = await storageGet(STORAGE_KEYS.STATS);
  const stats = { ...emptyStats(), ...(saved || {}) };

  const since = periodDays > 0 ? Date.now() - periodDays * 24 * 60 * 60 * 1000 : 0;
  const events = stats.events.filter((e) => e.ts >= since);

  let totalMs = 0;
  const trackMap = new Map();
  const artistMap = new Map();
  const accountMap = new Map();
  const dayMap = new Map();
  let unknownArtistPlays = 0;
  const newArtists = [];
  const reservedHandles = new Set(['you', 'discover', 'feed', 'search', 'sets', 'stations', 'charts', 'stream', 'messages', 'settings', 'upload', 'pro', 'go']);

  const extractScAccount = (urlStr) => {
    if (!urlStr) return '';
    try {
      const u = new URL(urlStr);
      if (!/^(m\.)?soundcloud\.com$/i.test(u.hostname)) return '';
      const seg = u.pathname.split('/').filter(Boolean)[0] || '';
      if (!seg || reservedHandles.has(seg.toLowerCase())) return '';
      return seg;
    } catch {
      return '';
    }
  };

  for (const e of events) {
    totalMs += Number(e.playedMs || 0);
    const cleanUrl = normalizeStatsUrl(e.url);
    const effArtist = resolveStatsArtist(e.artist, e.title);
    const tKey = cleanUrl || `${effArtist.toLowerCase()}::${String(e.title || '').toLowerCase()}`;
    const prevT = trackMap.get(tKey) || { title: e.title, artist: effArtist || 'Unknown', url: cleanUrl, count: 0, playedMs: 0 };
    prevT.count += 1;
    prevT.playedMs += Number(e.playedMs || 0);
    trackMap.set(tKey, prevT);

    if (effArtist) {
      const aKey = effArtist.toLowerCase();
      const prevA = artistMap.get(aKey) || { name: effArtist, count: 0, playedMs: 0 };
      prevA.count += 1;
      prevA.playedMs += Number(e.playedMs || 0);
      artistMap.set(aKey, prevA);
    } else {
      unknownArtistPlays++;
    }

    const scHandle = extractScAccount(cleanUrl);
    if (scHandle) {
      const accKey = scHandle.toLowerCase();
      const prevAcc = accountMap.get(accKey) || {
        handle: scHandle,
        url: `https://soundcloud.com/${scHandle}`,
        count: 0,
        playedMs: 0,
      };
      prevAcc.count += 1;
      prevAcc.playedMs += Number(e.playedMs || 0);
      accountMap.set(accKey, prevAcc);
    }

    const dayKey = toLocalDateKey(e.ts);
    const prevD = dayMap.get(dayKey) || { date: dayKey, count: 0, playedMs: 0 };
    prevD.count += 1;
    prevD.playedMs += Number(e.playedMs || 0);
    dayMap.set(dayKey, prevD);
  }

  for (const [aKey, firstTs] of Object.entries(stats.firstSeenArtists || {})) {
    if (firstTs >= since && artistMap.has(aKey)) {
      newArtists.push(artistMap.get(aKey).name);
    }
  }

  // Compute busiest day & longest streak
  const sortedDays = [...dayMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  let busiest = null;
  let longestStreak = 0;
  let curStreak = 0;
  let prevDayMs = null;

  for (const d of sortedDays) {
    if (!busiest || d.playedMs > busiest.playedMs) busiest = d;
    const dayMs = Date.parse(d.date);
    if (prevDayMs !== null && Math.round((dayMs - prevDayMs) / 86400000) === 1) {
      curStreak += 1;
    } else {
      curStreak = 1;
    }
    if (curStreak > longestStreak) longestStreak = curStreak;
    prevDayMs = dayMs;
  }

  return {
    plays: events.length,
    totalMs,
    tracks: trackMap.size,
    artists: artistMap.size,
    unknownArtistPlays,
    busiestDay: busiest,
    longestStreak,
    newArtistsCount: newArtists.length,
    newArtistNames: newArtists.slice(0, 6),
    topTracks: [...trackMap.values()].sort((a, b) => b.count - a.count || b.playedMs - a.playedMs).slice(0, 10),
    topArtists: [...artistMap.values()].sort((a, b) => b.playedMs - a.playedMs || b.count - a.count).slice(0, 10),
    topAccounts: [...accountMap.values()].sort((a, b) => b.playedMs - a.playedMs || b.count - a.count).slice(0, 10),
    buckets: sortedDays.slice(-14),
  };
}

export async function clearStats() {
  await storageSet({ [STORAGE_KEYS.STATS]: emptyStats() });
  return await getStatsSummary(30);
}

function parseLrc(lrcText) {
  if (!lrcText) return [];
  const lines = [];
  const regex = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\](.*)/;
  for (const raw of lrcText.split(/\r?\n/)) {
    const m = raw.match(regex);
    if (!m) continue;
    const min = parseInt(m[1], 10);
    const sec = parseInt(m[2], 10);
    const msPart = m[3] ? parseInt(m[3].padEnd(3, '0'), 10) : 0;
    const timeSec = min * 60 + sec + msPart / 1000;
    const text = m[4].trim();
    if (text) lines.push({ timeSec, text });
  }
  lines.sort((a, b) => a.timeSec - b.timeSec);
  for (let i = 0; i < lines.length; i++) {
    const nextTime = lines[i + 1]?.timeSec;
    const estimated = Math.max(2.4, Math.min(8.5, lines[i].text.length * 0.11));
    lines[i].endSec = nextTime && nextTime > lines[i].timeSec
      ? Math.min(nextTime, lines[i].timeSec + Math.max(estimated, Math.min(10, nextTime - lines[i].timeSec)))
      : lines[i].timeSec + estimated;
  }
  return lines;
}

function cleanTrackMeta(artist, title) {
  let t = String(title || '').trim();
  let a = String(artist || '').trim();
  // Strip decorative symbols / kaomoji blocks often used on SoundCloud titles
  t = t.replace(/[\u200B-\u200D\uFEFF\u2600-\u27BF\u2B00-\u2BFF]/g, ' ');
  t = t.replace(/[◛⑅·˚༘♡✧✦★☆♪♫✿❀❁✾⋆｡°✩]+/g, ' ');
  t = t.replace(/\s*[\[(](official|audio|video|lyric[s]?|visualizer|prod\.?[^)\]]*|feat\.?[^)\]]*|ft\.?[^)\]]*|with[^)\]]*)[\])]/gi, '');
  t = t.replace(/\s+(feat|ft)\.?\s+[^-|()[\]]+/gi, '');
  t = t.replace(/\s+/g, ' ').trim();
  if (t.includes(' - ') && (!a || t.toLowerCase().includes(a.toLowerCase()))) {
    const parts = t.split(' - ');
    if (parts.length >= 2 && parts[0].trim().length > 1) {
      if (!a || parts[0].trim().toLowerCase() === a.toLowerCase()) {
        a = a || parts[0].trim();
        t = parts.slice(1).join(' - ').trim();
      }
    }
  }
  a = a.replace(/[◛⑅·˚༘♡✧✦★☆♪♫✿❀❁✾]+/g, ' ').replace(/\s+/g, ' ').trim();
  return { artist: a, title: t };
}

function unpackSLObjPack(payload) {
  if (!Array.isArray(payload) || payload.length !== 2 || !Array.isArray(payload[0]) || !Array.isArray(payload[1])) {
    return payload;
  }
  const [values, stream] = payload;
  let pos = 0;
  function decode() {
    const tag = stream[pos++];
    if (tag === 0) return null;
    if (tag === 1) return values[stream[pos++]];
    if (tag === 2) {
      const len = stream[pos++];
      const arr = new Array(len);
      for (let i = 0; i < len; i++) arr[i] = decode();
      return arr;
    }
    if (tag === 3) {
      const len = stream[pos++];
      const obj = {};
      for (let i = 0; i < len; i++) {
        const key = String(values[stream[pos++]]);
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
          decode();
          continue;
        }
        obj[key] = decode();
      }
      return obj;
    }
    return null;
  }
  return decode();
}

function isArtistSimilar(expectedArtist, candidateArtist) {
  const e = String(expectedArtist || '').toLowerCase().replace(/[^a-zа-яё0-9]+/gi, ' ').trim();
  const c = String(candidateArtist || '').toLowerCase().replace(/[^a-zа-яё0-9]+/gi, ' ').trim();
  if (!e || !c) return true;
  if (c === e) return true;
  const eTokens = e.split(/\s+/).filter(Boolean);
  const cTokens = c.split(/\s+/).filter(Boolean);
  // Avoid matching "DJ Gomi" to "Gomi" unless title also matches closely
  return eTokens.length === cTokens.length && eTokens.every((t) => cTokens.includes(t));
}

async function resolveExternalTrackIds(artist, title, clean, durationSec) {
  const candidates = [];
  const a = clean.artist || artist || '';
  const t = clean.title || title || '';
  if (!t) return candidates;

  const durOk = (candSec) => !durationSec || !candSec || Math.abs(candSec - durationSec) <= 10;

  // 1. Deezer strict + loose (gives ISRC)
  try {
    const queries = [];
    if (a) queries.push(`artist:"${a}" track:"${t}"`);
    queries.push(`${a} ${t}`.trim());
    for (const q of queries) {
      const res = await fetch(`https://api.deezer.com/search?limit=5&q=${encodeURIComponent(q)}`);
      if (!res.ok) continue;
      const json = await res.json();
      const match = (json?.data || []).find((item) => isArtistSimilar(a, item?.artist?.name) && durOk(item?.duration));
      if (!match?.id) continue;
      const trackRes = await fetch(`https://api.deezer.com/track/${match.id}`);
      if (trackRes.ok) {
        const trackJson = await trackRes.json();
        if (trackJson?.isrc) {
          candidates.push(trackJson.isrc);
          break;
        }
      }
    }
  } catch {}

  // 2. iTunes Search (returns Apple Music trackId which SpicyLyrics /v1/lyrics/{id} accepts directly)
  try {
    const term = `${a} ${t}`.trim();
    const res = await fetch(`https://itunes.apple.com/search?media=music&entity=song&limit=5&term=${encodeURIComponent(term)}`);
    if (res.ok) {
      const json = await res.json();
      const item = (json?.results || []).find(
        (r) => isArtistSimilar(a, r?.artistName) && durOk((r?.trackTimeMillis || 0) / 1000)
      );
      if (item?.trackId) candidates.push(String(item.trackId));
    }
  } catch {}

  return candidates;
}

function normalizeSpicyBody(rawJson, durationSec) {
  const unpacked = unpackSLObjPack(rawJson);
  const candidate = unpacked?.Body || unpacked?.body || unpacked?.lyrics?.Body || unpacked?.lyrics || unpacked?.data?.Body || unpacked?.data || unpacked;
  const body = candidate && (candidate.Content || candidate.content || candidate.Lines || candidate.lines) ? candidate : null;
  if (!body) return null;

  const items = Array.isArray(body.Content)
    ? body.Content
    : Array.isArray(body.content)
      ? body.content
      : Array.isArray(body.Lines)
        ? body.Lines
        : Array.isArray(body.lines)
          ? body.lines
          : [];
  if (!items.length) return null;

  const rawEndTrack = Number(body.EndTime ?? body.endTime ?? body.StartTime ?? body.startTime ?? 0);
  let maxTime = rawEndTrack;
  if (!maxTime) {
    for (const it of items) {
      const lead = it?.Lead || it?.lead;
      const syls = lead?.Syllables || lead?.syllables || it?.Syllables || it?.syllables;
      const lastSyl = Array.isArray(syls) && syls.length ? syls[syls.length - 1] : null;
      const cand = Number(
        it?.EndTime ?? it?.endTime ?? lead?.EndTime ?? lead?.endTime ??
        lastSyl?.EndTime ?? lastSyl?.endTime ?? it?.StartTime ?? it?.startTime ??
        lead?.StartTime ?? lead?.startTime ?? 0
      );
      if (cand > maxTime) maxTime = cand;
    }
  }
  const timeScale = maxTime > (durationSec > 0 ? Math.max(durationSec * 4, 900) : 2400) ? 0.001 : 1;
  const toSec = (v) => Number(v || 0) * timeScale;

  const rawType = String(body.Type || body.type || 'Line');
  const synced = [];
  const plainLines = [];
  let hasSyllables = false;

  const mapSyllables = (syls, fallbackStart, fallbackEnd) =>
    syls.map((s, idx) => {
      const s0 = toSec(s.StartTime ?? s.startTime ?? fallbackStart ?? 0);
      const nextS = syls[idx + 1];
      const nextS0 = nextS ? (nextS.StartTime ?? nextS.startTime) : null;
      const rawS1 = s.EndTime ?? s.endTime ?? nextS0 ?? fallbackEnd;
      const s1 = rawS1 != null ? toSec(rawS1) : s0 + 0.35;
      return {
        text: s.Text ?? s.text ?? '',
        partOfWord: Boolean(s.IsPartOfWord ?? s.isPartOfWord),
        startSec: s0,
        endSec: Math.max(s0 + 0.06, s1),
      };
    });

  const parseBackgrounds = (item, fallbackStart, fallbackEnd) => {
    const bgs = item?.Background || item?.background;
    if (!Array.isArray(bgs) || !bgs.length) return undefined;
    const list = [];
    for (const b of bgs) {
      const bs = b?.Syllables || b?.syllables;
      const bRawStart = b?.StartTime ?? b?.startTime ?? (Array.isArray(bs) ? (bs[0]?.StartTime ?? bs[0]?.startTime) : null) ?? fallbackStart;
      const bRawEnd = b?.EndTime ?? b?.endTime ?? (Array.isArray(bs) ? (bs[bs.length - 1]?.EndTime ?? bs[bs.length - 1]?.endTime) : null) ?? fallbackEnd;
      if (Array.isArray(bs) && bs.length) {
        const bText = bs.map((s) => (s.Text ?? s.text ?? '') + ((s.IsPartOfWord ?? s.isPartOfWord) ? '' : ' ')).join('').trim();
        if (!bText) continue;
        const bStart = toSec(bRawStart ?? 0);
        const bEnd = toSec(bRawEnd ?? Number(bRawStart ?? 0) + 1.8 / timeScale);
        list.push({
          timeSec: bStart,
          endSec: Math.max(bStart + 0.1, bEnd),
          text: bText,
          syllables: mapSyllables(bs, bRawStart, bRawEnd),
        });
      } else {
        const bText = String(b?.Text ?? b?.text ?? '').trim();
        if (!bText) continue;
        const bStart = toSec(bRawStart ?? 0);
        const bEnd = toSec(bRawEnd ?? Number(bRawStart ?? 0) + 1.8 / timeScale);
        list.push({
          timeSec: bStart,
          endSec: Math.max(bStart + 0.1, bEnd),
          text: bText,
        });
      }
    }
    return list.length ? list : undefined;
  };

  for (const item of items) {
    const lead = item?.Lead || item?.lead || null;
    const syls = lead?.Syllables || lead?.syllables || item?.Syllables || item?.syllables;
    const oppositeAligned = Boolean(item?.OppositeAligned ?? item?.oppositeAligned ?? lead?.OppositeAligned ?? lead?.oppositeAligned);

    if (Array.isArray(syls) && syls.length) {
      hasSyllables = true;
      const text = syls.map((s) => (s.Text ?? s.text ?? '') + ((s.IsPartOfWord ?? s.isPartOfWord) ? '' : ' ')).join('').trim();
      if (!text) continue;
      const firstS = syls[0];
      const lastS = syls[syls.length - 1];
      const rawStart = lead?.StartTime ?? lead?.startTime ?? firstS?.StartTime ?? firstS?.startTime ?? item?.StartTime ?? item?.startTime;
      const rawEnd = lead?.EndTime ?? lead?.endTime ?? lastS?.EndTime ?? lastS?.endTime ?? item?.EndTime ?? item?.endTime;
      const hasTimes = rawStart != null || firstS?.StartTime != null || firstS?.startTime != null;

      plainLines.push(text);
      if (hasTimes) {
        const startSec = toSec(rawStart ?? 0);
        const endSec = toSec(rawEnd ?? Number(rawStart ?? 0) + 2 / timeScale);
        const backgrounds = parseBackgrounds(item, rawStart, rawEnd);
        synced.push({
          timeSec: startSec,
          endSec: Math.max(startSec + 0.1, endSec),
          text,
          oppositeAligned,
          backgrounds,
          syllables: mapSyllables(syls, rawStart, rawEnd),
        });
      }
      continue;
    }

    const text = String(item?.Text ?? item?.text ?? lead?.Text ?? lead?.text ?? '').trim();
    if (!text) continue;
    plainLines.push(text);
    const rawStart = item?.StartTime ?? item?.startTime ?? lead?.StartTime ?? lead?.startTime;
    const rawEnd = item?.EndTime ?? item?.endTime ?? lead?.EndTime ?? lead?.endTime;
    if (rawStart != null) {
      const sSec = toSec(rawStart);
      const eSec = rawEnd != null ? toSec(rawEnd) : sSec + 3;
      const backgrounds = parseBackgrounds(item, rawStart, rawEnd);
      synced.push({
        timeSec: sSec,
        endSec: Math.max(sSec + 0.2, eSec),
        text,
        oppositeAligned,
        backgrounds,
      });
    }
  }

  for (let i = 0; i < synced.length; i++) {
    const nxt = synced[i + 1]?.timeSec;
    if (synced[i].endSec <= synced[i].timeSec + 0.12 && nxt && nxt > synced[i].timeSec) {
      synced[i].endSec = Math.min(nxt, synced[i].timeSec + 4);
    }
  }

  const providerMap = {
    spt: 'Spotify',
    aml: 'Apple Music',
    spl: 'Spicy Lyrics',
    uns: 'Unison',
    spicy_lyrics: 'Spicy Lyrics',
    musixmatch: 'Musixmatch',
  };
  const rawProvider = String(body.source || unpacked?.source || '').toLowerCase();
  const provider = providerMap[rawProvider] || (rawProvider ? rawProvider : 'Spicy Lyrics');
  const uploadMeta = body.UploadAttribution || unpacked?.UploadAttribution || body.TTMLUploadMetadata;
  const communityCredits = uploadMeta
    ? {
        maker: uploadMeta?.Maker?.username || null,
        uploader: uploadMeta?.Uploader?.username || null,
      }
    : undefined;

  return {
    source: 'SpicyLyrics',
    provider,
    communityCredits,
    syncKind: synced.length ? (hasSyllables ? 'syllable' : 'line') : 'static',
    type: rawType,
    songWriters: Array.isArray(body.SongWriters || body.songWriters) ? (body.SongWriters || body.songWriters) : undefined,
    startTimeSec: (body.StartTime ?? body.startTime) != null ? toSec(body.StartTime ?? body.startTime) : undefined,
    instrumental: false,
    synced: synced.length ? synced : null,
    plain: plainLines.join('\n'),
  };
}

async function fetchSpicyLyrics({ apiKey, isrc, artist, title, clean, durationSec }) {
  if (!apiKey) return null;
  const idsToTry = [];
  if (isrc) idsToTry.push(isrc);
  const resolved = await resolveExternalTrackIds(artist, title, clean, durationSec);
  for (const id of resolved) {
    if (id && !idsToTry.includes(id)) idsToTry.push(id);
  }
  if (!idsToTry.length) return null;

  let staticFallback = null;
  for (const trackId of idsToTry) {
    try {
      const res = await fetch(`https://api.spicylyrics.org/v1/lyrics/${encodeURIComponent(trackId)}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!res.ok) continue;
      const json = await res.json();
      const parsed = normalizeSpicyBody(json, durationSec);
      if (!parsed) continue;
      const full = { ...parsed, trackName: title, artistName: artist };
      if (full.synced?.length) return full;
      if (!staticFallback && full.plain) staticFallback = full;
    } catch {}
  }
  return staticFallback;
}

export async function fetchLyrics({ artist, title, durationSec = 0, isrc = null, url = '', provider = 'auto' } = {}) {
  const settings = await getSettings();
  const rawArtist = String(artist || '').trim();
  const rawTitle = String(title || '').trim();
  const clean = cleanTrackMeta(rawArtist, rawTitle);
  const targetArtist = clean.artist || rawArtist;
  const targetTitle = clean.title || rawTitle;

  if (provider && provider !== 'auto') {
    if (provider === 'spicy') {
      if (!settings.spicyLyricsApiKey) throw new Error('Не указан SpicyLyrics API Key в настройках Arsound');
      const spicy = await fetchSpicyLyrics({ apiKey: settings.spicyLyricsApiKey, isrc, artist: rawArtist, title: rawTitle, clean, durationSec });
      if (spicy) return spicy;
      throw new Error('Текст в SpicyLyrics не найден');
    }
    if (provider === 'yukino') {
      const yukino = await fetchYukinoLyrics({ url, artist: targetArtist, title: targetTitle, durationSec });
      if (yukino) return yukino;
      throw new Error('Текст в Yukino Lyrics не найден');
    }
    if (provider === 'yandex') {
      const ya = await fetchYandexLyrics({ artist: targetArtist, title: targetTitle, durationSec });
      if (ya) return ya;
      throw new Error('Текст в Яндекс Музыке не найден');
    }
    if (provider === 'kugou') {
      const kugou = await fetchKugouLyrics({ artist: targetArtist, title: targetTitle, durationSec });
      if (kugou) return kugou;
      throw new Error('Текст в Kugou не найден');
    }
    if (provider === 'genius') {
      const genius = await fetchGeniusLyrics({ artist: targetArtist, title: targetTitle });
      if (genius) return genius;
      throw new Error('Текст в Genius не найден');
    }
    if (provider === 'ovh') {
      const ovh = await fetchLyricsOvh({ artist: targetArtist, title: targetTitle });
      if (ovh) return ovh;
      throw new Error('Текст в lyrics.ovh не найден');
    }
  }

  if (provider === 'auto' || !provider) {
    try {
      const yukino = await fetchYukinoLyrics({
        url: typeof url === 'string' ? url : '',
        artist: targetArtist,
        title: targetTitle,
        durationSec,
      });
      if (yukino) return yukino;
    } catch {}
  }

  let spicyStaticFallback = null;
  if (provider !== 'lrclib' && settings.spicyLyricsApiKey) {
    try {
      const spicy = await fetchSpicyLyrics({
        apiKey: settings.spicyLyricsApiKey,
        isrc,
        artist: rawArtist,
        title: rawTitle,
        clean,
        durationSec,
      });
      if (spicy?.synced?.length || spicy?.instrumental) return spicy;
      if (spicy?.plain) spicyStaticFallback = spicy;
    } catch {}
  }

  let record = null;
  const attempts = [];
  if (clean.artist && clean.title) attempts.push([clean.artist, clean.title]);
  if (rawArtist && rawTitle && (rawArtist !== clean.artist || rawTitle !== clean.title)) {
    attempts.push([rawArtist, rawTitle]);
  }

  for (const [a, t] of attempts) {
    const getUrl = new URL('https://lrclib.net/api/get');
    getUrl.searchParams.set('artist_name', a);
    getUrl.searchParams.set('track_name', t);
    if (durationSec > 0) getUrl.searchParams.set('duration', String(Math.round(durationSec)));
    try {
      const res = await fetch(getUrl.toString(), { headers: { 'User-Agent': 'ArsoundExtension/1.0.0' } });
      if (res.ok) {
        const candidate = await res.json();
        if (candidate?.syncedLyrics || !record) record = candidate;
        if (record?.syncedLyrics) break;
      }
    } catch {}
  }

  if (!record?.syncedLyrics) {
    const targetTitle = clean.title || rawTitle;
    const targetArtist = clean.artist || rawArtist;
    const queries = [`${clean.artist} ${clean.title}`.trim(), clean.title].filter(Boolean);
    for (const q of queries) {
      const searchUrl = new URL('https://lrclib.net/api/search');
      searchUrl.searchParams.set('q', q);
      try {
        const res = await fetch(searchUrl.toString(), { headers: { 'User-Agent': 'ArsoundExtension/1.0.0' } });
        if (!res.ok) continue;
        const list = await res.json();
        if (Array.isArray(list) && list.length) {
          const isMatch = (r) =>
            isTitleSimilar(targetTitle, r.trackName) &&
            (!targetArtist || isArtistSimilar(targetArtist, r.artistName));
          const syncedHit = list.find((r) => r.syncedLyrics && isMatch(r));
          if (syncedHit) {
            record = syncedHit;
            break;
          }
          if (!record) {
            const plainHit = list.find((r) => r.plainLyrics && isMatch(r));
            if (plainHit) record = plainHit;
          }
        }
      } catch {}
    }
  }

  const lrcSynced = record?.syncedLyrics ? parseLrc(record.syncedLyrics) : [];
  if (lrcSynced.length) {
    return {
      source: 'LRCLIB',
      syncKind: 'line',
      trackName: record.trackName,
      artistName: record.artistName,
      instrumental: !!record.instrumental,
      synced: lrcSynced,
      plain: record.plainLyrics || '',
    };
  }

  if (provider === 'lrclib') {
    if (record?.plainLyrics) {
      return {
        source: 'LRCLIB',
        syncKind: 'static',
        trackName: record.trackName,
        artistName: record.artistName,
        instrumental: !!record.instrumental,
        synced: null,
        plain: record.plainLyrics,
      };
    }
    throw new Error('Текст в LRCLIB не найден');
  }

  // 2b. Yukino Lyrics (lyrics.yukino.my)
  let yukinoStaticFallback = null;
  try {
    const yukino = await fetchYukinoLyrics({
      url: typeof url === 'string' ? url : '',
      artist: targetArtist,
      title: targetTitle,
      durationSec,
    });
    if (yukino?.synced?.length) return yukino;
    if (yukino?.plain) yukinoStaticFallback = yukino;
  } catch {}

  // 2c. Yandex Music synced LRC fallback (great for RU/CIS tracks)
  let yaStaticFallback = null;
  try {
    const ya = await fetchYandexLyrics({ artist: clean.artist || rawArtist, title: clean.title || rawTitle, durationSec });
    if (ya?.synced?.length) return ya;
    if (ya?.plain) yaStaticFallback = ya;
  } catch {}

  // 2c. Kugou synced LRC fallback
  try {
    const kugou = await fetchKugouLyrics({ artist: clean.artist || rawArtist, title: clean.title || rawTitle, durationSec });
    if (kugou?.synced?.length) return kugou;
  } catch {}

  if (spicyStaticFallback) return spicyStaticFallback;
  if (record?.plainLyrics) {
    return {
      source: 'LRCLIB',
      syncKind: 'static',
      trackName: record.trackName,
      artistName: record.artistName,
      instrumental: !!record.instrumental,
      synced: null,
      plain: record.plainLyrics,
    };
  }
  if (yukinoStaticFallback) return yukinoStaticFallback;
  if (yaStaticFallback) return yaStaticFallback;

  // 3. Static fallbacks: Genius -> lyrics.ovh
  try {
    const genius = await fetchGeniusLyrics({ artist: clean.artist || rawArtist, title: clean.title || rawTitle });
    if (genius?.plain) return genius;
  } catch {}

  try {
    const ovh = await fetchLyricsOvh({ artist: clean.artist || rawArtist, title: clean.title || rawTitle });
    if (ovh?.plain) return ovh;
  } catch {}

  throw new Error('Текст песни не найден (проверены Yukino Lyrics, SpicyLyrics, LRCLIB, Яндекс Музыка, Kugou, Genius и lyrics.ovh)');
}

export async function checkAvailableLyricsProviders({ artist, title, durationSec = 0, isrc = null, url = '' } = {}) {
  const settings = await getSettings();
  const rawArtist = String(artist || '').trim();
  const rawTitle = String(title || '').trim();
  const clean = cleanTrackMeta(rawArtist, rawTitle);
  const targetArtist = clean.artist || rawArtist;
  const targetTitle = clean.title || rawTitle;

  const checks = [
    ['yukino', () => fetchYukinoLyrics({ url, artist: targetArtist, title: targetTitle, durationSec })],
    ['lrclib', () => fetchLyrics({ artist: rawArtist, title: rawTitle, durationSec, isrc, url, provider: 'lrclib' })],
    ['yandex', () => fetchYandexLyrics({ artist: targetArtist, title: targetTitle, durationSec })],
    ['genius', () => fetchGeniusLyrics({ artist: targetArtist, title: targetTitle })],
    ['kugou', () => fetchKugouLyrics({ artist: targetArtist, title: targetTitle, durationSec })],
    ['ovh', () => fetchLyricsOvh({ artist: targetArtist, title: targetTitle })],
  ];
  if (settings.spicyLyricsApiKey) {
    checks.push(['spicy', () => fetchSpicyLyrics({ apiKey: settings.spicyLyricsApiKey, isrc, artist: rawArtist, title: rawTitle, clean, durationSec })]);
  }

  const results = await Promise.allSettled(
    checks.map(async ([key, fn]) => {
      const res = await fn();
      return res && (res.synced?.length || res.plain || res.instrumental) ? key : null;
    })
  );
  return results
    .filter((r) => r.status === 'fulfilled' && r.value)
    .map((r) => r.value);
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function decodeBase64Utf8(b64) {
  const bin = atob(String(b64 || '').replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8').decode(bytes);
}

function isTitleSimilar(a, b) {
  const norm = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/[\[(][^\])]*[\])]/g, ' ')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return false;
  if (na === nb || na.includes(nb) || nb.includes(na)) return true;
  const wa = new Set(na.split(/\s+/).filter((w) => w.length > 1));
  const wb = new Set(nb.split(/\s+/).filter((w) => w.length > 1));
  if (!wa.size || !wb.size) return false;
  let hits = 0;
  for (const w of wa) if (wb.has(w)) hits++;
  return hits >= Math.ceil(Math.min(wa.size, wb.size) * 0.7);
}

async function fetchKugouLyrics({ artist, title, durationSec }) {
  const q = `${artist} ${title}`.trim();
  if (!q) return null;
  const sUrl = `https://mobileservice.kugou.com/api/v3/search/song?format=json&keyword=${encodeURIComponent(q)}&page=1&pagesize=5`;
  const sRes = await fetch(sUrl);
  if (!sRes.ok) return null;
  const sJson = await sRes.json();
  const list = sJson?.data?.info || [];
  if (!list.length) return null;

  const picked = list.find(
    (it) =>
      isArtistSimilar(artist, it.singername) &&
      isTitleSimilar(title, it.songname) &&
      (!durationSec || !it.duration || Math.abs(it.duration - durationSec) <= 20)
  );
  if (!picked?.hash) return null;

  const cUrl = `https://krcs.kugou.com/search?ver=1&man=yes&client=mobi&keyword=&duration=${Math.round((durationSec || picked.duration || 0) * 1000)}&hash=${picked.hash}`;
  const cRes = await fetch(cUrl);
  if (!cRes.ok) return null;
  const cJson = await cRes.json();
  const cand = cJson?.candidates?.[0];
  if (!cand?.id || !cand?.accesskey) return null;

  const dUrl = `https://lyrics.kugou.com/download?ver=1&client=pc&id=${encodeURIComponent(cand.id)}&accesskey=${encodeURIComponent(cand.accesskey)}&fmt=lrc&charset=utf8`;
  const dRes = await fetch(dUrl);
  if (!dRes.ok) return null;
  const dJson = await dRes.json();
  if (!dJson?.content) return null;

  const rawLrc = decodeBase64Utf8(dJson.content);
  const synced = parseLrc(rawLrc).filter((l) => !/^(?:ti|ar|al|by|offset)\s*:/i.test(l.text));
  if (!synced.length) return null;

  return {
    source: 'Kugou',
    syncKind: 'line',
    trackName: picked.songname || title,
    artistName: picked.singername || artist,
    instrumental: false,
    synced,
    plain: synced.map((l) => l.text).join('\n'),
  };
}

function stripBalancedDivAttr(html, attrFragment) {
  let out = html;
  const openRe = new RegExp(`<div[^>]*${attrFragment}[^>]*>`, 'i');
  let m;
  while ((m = openRe.exec(out))) {
    let depth = 1;
    let end = out.length;
    const tagRe = /<(\/?)div\b[^>]*>/gi;
    tagRe.lastIndex = m.index + m[0].length;
    let t;
    while ((t = tagRe.exec(out))) {
      if (t[1] === '/') depth--;
      else depth++;
      if (depth === 0) {
        end = t.index + t[0].length;
        break;
      }
    }
    out = out.slice(0, m.index) + out.slice(end);
  }
  return out;
}

function extractGeniusContainers(html) {
  const parts = [];
  const openRe = /<div[^>]*data-lyrics-container="true"[^>]*>/gi;
  let m;
  while ((m = openRe.exec(html))) {
    const start = m.index + m[0].length;
    let depth = 1;
    let end = html.length;
    const tagRe = /<(\/?)div\b[^>]*>/gi;
    tagRe.lastIndex = start;
    let t;
    while ((t = tagRe.exec(html))) {
      if (t[1] === '/') depth--;
      else depth++;
      if (depth === 0) {
        end = t.index;
        break;
      }
    }
    let chunk = html.slice(start, end);
    chunk = stripBalancedDivAttr(chunk, 'data-exclude-from-selection="true"');
    chunk = chunk.replace(/<br\s*\/?>/gi, '\n');
    chunk = chunk.replace(/<\/(p|div|li)>/gi, '\n');
    chunk = chunk.replace(/<[^>]+>/g, '');
    chunk = decodeHtmlEntities(chunk).trim();
    if (chunk) parts.push(chunk);
  }
  return parts.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

async function fetchGeniusLyrics({ artist, title }) {
  const q = `${artist} ${title}`.trim();
  if (!q) return null;
  const sRes = await fetch(`https://genius.com/api/search/song?q=${encodeURIComponent(q)}`);
  if (!sRes.ok) return null;
  const sJson = await sRes.json();
  const hits = sJson?.response?.sections?.[0]?.hits || [];
  if (!hits.length) return null;

  const picked = hits.find(
    (h) =>
      isTitleSimilar(title, h.result?.title) &&
      (!artist || isArtistSimilar(artist, h.result?.primary_artist?.name || h.result?.artist_names))
  );
  const songUrl = picked?.result?.url;
  if (!songUrl) return null;

  const pageRes = await fetch(songUrl);
  if (!pageRes.ok) return null;
  const html = await pageRes.text();
  const plain = extractGeniusContainers(html);
  if (!plain) return null;

  return {
    source: 'Genius',
    syncKind: 'static',
    trackName: picked.result?.title || title,
    artistName: picked.result?.artist_names || artist,
    instrumental: false,
    synced: null,
    plain,
  };
}

async function fetchYukinoLyrics({ url, artist, title, durationSec }) {
  const normalizePayload = async (data) => {
    if (!data) return null;
    const rawLines = Array.isArray(data.lines) ? data.lines : [];
    let hasSyllables = false;
    const synced = rawLines
      .map((ln) => {
        const text = String(ln?.text || '').trim();
        const startMs = Number(ln?.startMs);
        if (!text || !Number.isFinite(startMs)) return null;
        const endMs = Number(ln?.endMs);
        const rawSyls = Array.isArray(ln?.segments)
          ? ln.segments
          : Array.isArray(ln?.syllables)
            ? ln.syllables
            : Array.isArray(ln?.words)
              ? ln.words
              : null;
        const syllables = rawSyls?.length
          ? rawSyls
              .map((s) => {
                const sText = String(s?.text ?? '');
                const sStart = Number(s?.startMs);
                if (!sText || !Number.isFinite(sStart)) return null;
                const sEnd = Number(s?.endMs);
                const hasTrailingSpace = /\s$/.test(sText);
                return {
                  text: sText.trimEnd(),
                  partOfWord: typeof s?.partOfWord === 'boolean' ? s.partOfWord : !hasTrailingSpace,
                  startSec: sStart / 1000,
                  endSec: Number.isFinite(sEnd) && sEnd > sStart ? sEnd / 1000 : sStart / 1000 + 0.35,
                };
              })
              .filter(Boolean)
          : null;
        if (syllables?.length) hasSyllables = true;
        return {
          timeSec: startMs / 1000,
          endSec: Number.isFinite(endMs) && endMs > startMs ? endMs / 1000 : undefined,
          text,
          ...(syllables?.length ? { syllables } : {}),
        };
      })
      .filter(Boolean);
    const plain = String(data.plainLyrics || '').trim();
    if (!synced.length && !plain) return null;
    const srcTag = data.source && String(data.source).toLowerCase() !== 'local'
      ? `Yukino (${data.source})`
      : 'Yukino Lyrics';
    let annotations = [];
    if (data.id && Number(data.annotationCount) > 0) {
      try {
        const aUrl = new URL('https://lyrics.yukino.my/backend/v1/annotations');
        aUrl.searchParams.set('id', data.id);
        const aRes = await fetch(aUrl.toString());
        if (aRes.ok) {
          const aJson = await aRes.json();
          if (Array.isArray(aJson?.annotations)) annotations = aJson.annotations;
        }
      } catch {}
    }
    return {
      source: srcTag,
      syncKind: hasSyllables ? 'syllable' : synced.length ? 'line' : 'static',
      trackName: data.title || title,
      artistName: data.artist || artist,
      instrumental: false,
      synced: synced.length ? synced : null,
      plain,
      annotations,
    };
  };

  if (url && /^https?:\/\//i.test(url)) {
    try {
      const byUrl = new URL('https://lyrics.yukino.my/backend/v1/lyrics');
      byUrl.searchParams.set('url', url);
      const res = await fetch(byUrl.toString());
      if (res.ok) {
        const parsed = await normalizePayload(await res.json());
        if (parsed) return parsed;
      }
    } catch {}
  }

  const targetTitle = String(title || '').trim();
  const targetArtist = String(artist || '').trim();
  if (!targetTitle) return null;

  const searchUrl = new URL('https://lyrics.yukino.my/backend/v1/search');
  if (targetArtist) searchUrl.searchParams.set('artist', targetArtist);
  searchUrl.searchParams.set('title', targetTitle);
  searchUrl.searchParams.set('q', `${targetArtist} ${targetTitle}`.trim());

  const sRes = await fetch(searchUrl.toString());
  if (!sRes.ok) return null;
  const sJson = await sRes.json();
  const results = Array.isArray(sJson?.results) ? sJson.results : [];
  if (!results.length) return null;

  const candidates = results
    .filter((r) => isTitleSimilar(targetTitle, r.title) && (!targetArtist || isArtistSimilar(targetArtist, r.artist)))
    .sort((a, b) => {
      const aSync = a.syncKind && a.syncKind !== 'none' ? 1 : 0;
      const bSync = b.syncKind && b.syncKind !== 'none' ? 1 : 0;
      if (bSync !== aSync) return bSync - aSync;
      if (durationSec > 0 && a.duration && b.duration) {
        return Math.abs(a.duration - durationSec) - Math.abs(b.duration - durationSec);
      }
      return 0;
    });

  for (const cand of candidates.slice(0, 3)) {
    if (!cand?.id) continue;
    try {
      const lUrl = new URL('https://lyrics.yukino.my/backend/v1/lyrics');
      lUrl.searchParams.set('id', cand.id);
      const lRes = await fetch(lUrl.toString());
      if (!lRes.ok) continue;
      const parsed = await normalizePayload(await lRes.json());
      if (parsed) return parsed;
    } catch {}
  }
  return null;
}

async function fetchLyricsOvh({ artist, title }) {
  if (!artist || !title) return null;
  const res = await fetch(`https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`);
  if (!res.ok) return null;
  const json = await res.json();
  const plain = String(json?.lyrics || '').trim();
  if (!plain) return null;
  return {
    source: 'lyrics.ovh',
    syncKind: 'static',
    trackName: title,
    artistName: artist,
    instrumental: false,
    synced: null,
    plain,
  };
}

async function hmacSha256Base64(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  let bin = '';
  const bytes = new Uint8Array(sig);
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

async function fetchYandexLyrics({ artist, title, durationSec }) {
  const fullQuery = [artist, title].filter(Boolean).join(' ').trim();
  const titleQuery = String(title || '').trim();
  const queries = [...new Set([fullQuery, titleQuery].filter(Boolean))];
  if (!queries.length) return null;

  const yaClients = [
    { base: 'https://api.music.yandex.ru', client: 'YandexMusicWebNext/4.1787.0', secret: '7tvSmFbyf5hJnIHhCimDDD' },
    { base: 'https://api.music.yandex.net', client: 'YandexMusicWebNext/4.1787.0', secret: '7tvSmFbyf5hJnIHhCimDDD' },
    { base: 'https://api.music.yandex.net', client: 'YandexMusicDesktopAppWindows/5.13.2', secret: 'kzqU4XhfCaY6B6JTHODeq5' },
  ];

  const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const cleanArtist = norm(artist);
  const cleanTitle = norm(title);

  const extractTracks = (json) => {
    const std = json?.result?.tracks?.results || json?.tracks?.results;
    if (Array.isArray(std) && std.length) return std;
    const mixed = json?.result?.results || json?.results || [];
    if (!Array.isArray(mixed)) return [];
    return mixed
      .filter((r) => r && (r.type === 'track' || r.type === 'ugc_track' || r.track?.id || r.id))
      .map((r) => r.track || r)
      .filter((tr) => tr && tr.id && tr.title);
  };

  let rawCandidates = [];
  let matchedClient = yaClients[0];

  for (const cfg of yaClients) {
    const headers = { 'X-Yandex-Music-Client': cfg.client, Accept: 'application/json' };
    for (const q of queries) {
      const urls = [
        `${cfg.base}/search?text=${encodeURIComponent(q)}&type=track&page=0`,
        `${cfg.base}/search/instant/mixed?text=${encodeURIComponent(q)}&type=track,ugc_track&page=0`,
      ];
      for (const u of urls) {
        try {
          const res = await fetch(u, { headers, credentials: 'include' });
          if (!res.ok) continue;
          const json = await res.json().catch(() => null);
          const list = extractTracks(json);
          if (list.length) {
            rawCandidates = list;
            matchedClient = cfg;
            break;
          }
        } catch {}
      }
      if (rawCandidates.length) break;
    }
    if (rawCandidates.length) break;
  }

  if (!rawCandidates.length) return null;

  const ranked = [];
  for (const tr of rawCandidates) {
    if (!tr?.id || !isTitleSimilar(tr.title, title)) continue;
    const trArtists = (tr.artists || []).map((a) => norm(a?.name)).filter(Boolean);
    const artistOk = !cleanArtist || !trArtists.length || trArtists.some((a) => a.includes(cleanArtist) || cleanArtist.includes(a));
    if (!artistOk) continue;

    let score = 0;
    if (norm(tr.title) === cleanTitle) score += 40;
    if (cleanArtist && trArtists.some((a) => a === cleanArtist)) score += 30;
    if (tr.lyricsInfo?.hasAvailableSyncLyrics) score += 25;
    else if (tr.lyricsInfo?.hasAvailableTextLyrics || tr.lyricsAvailable) score += 15;
    if (durationSec > 0 && tr.durationMs > 0) {
      const diff = Math.abs(tr.durationMs / 1000 - durationSec);
      if (diff <= 15) score += 15;
      else if (diff <= 35) score += 5;
      else if (diff > 120) score -= 20;
    }
    ranked.push({ tr, score });
  }
  ranked.sort((a, b) => b.score - a.score);
  if (!ranked.length) return null;

  const clientTryOrder = [matchedClient, ...yaClients.filter((c) => c !== matchedClient)];

  for (const { tr } of ranked.slice(0, 3)) {
    const artistName = (tr.artists || []).map((a) => a?.name).filter(Boolean).join(', ') || artist;
    for (const cfg of clientTryOrder) {
      const headers = { 'X-Yandex-Music-Client': cfg.client, Accept: 'application/json' };
      const ts = Math.floor(Date.now() / 1000);
      const sign = await hmacSha256Base64(cfg.secret, `${tr.id}${ts}`);

      for (const format of ['LRC', 'TEXT']) {
        try {
          const lRes = await fetch(
            `${cfg.base}/tracks/${encodeURIComponent(tr.id)}/lyrics?format=${format}&timeStamp=${ts}&sign=${encodeURIComponent(sign)}`,
            { headers, credentials: 'include' }
          );
          if (!lRes.ok) continue;
          const lJson = await lRes.json().catch(() => null);
          const dlUrl = lJson?.result?.downloadUrl || lJson?.downloadUrl;
          if (!dlUrl) continue;
          const txtRes = await fetch(dlUrl);
          if (!txtRes.ok) continue;
          const text = (await txtRes.text()).trim();
          if (!text) continue;

          if (format === 'LRC') {
            const synced = parseLrc(text);
            if (synced.length) {
              return {
                source: 'Яндекс Музыка',
                syncKind: 'line',
                trackName: tr.title || title,
                artistName,
                instrumental: false,
                synced,
                plain: synced.map((l) => l.text).join('\n'),
              };
            }
          }
          return {
            source: 'Яндекс Музыка',
            syncKind: 'static',
            trackName: tr.title || title,
            artistName,
            instrumental: false,
            synced: null,
            plain: text,
          };
        } catch {}
      }
    }
  }
  return null;
}

export async function scrobbleListenBrainz({ token, artist, title, durationSec }) {
  if (!token) return;
  await fetch('https://api.listenbrainz.org/1/submit-listens', {
    method: 'POST',
    headers: {
      Authorization: `Token ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      listen_type: 'single',
      payload: [
        {
          listened_at: Math.floor(Date.now() / 1000),
          track_metadata: {
            artist_name: artist,
            track_name: title,
            additional_info: durationSec > 0 ? { duration_ms: durationSec * 1000 } : undefined,
          },
        },
      ],
    }),
  });
}
