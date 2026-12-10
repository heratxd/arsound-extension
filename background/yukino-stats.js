import { ext, storageGet, storageSet } from '../shared/browser-compat.js';
import { STORAGE_KEYS } from '../shared/settings.js';
import { getStatsSummary } from './stats-lyrics.js';

export const YUKINO_ALARM = 'arsound-yukino-sync';
export const YUKINO_OPTIONS = 'shared/yukino-options.html';
const BASE = 'https://stats.yukino.my';
const KEY = 'arsoundYukinoPair';
const tokenPattern = /^ar1_[A-Za-z0-9_-]{43}$/;
let queue = Promise.resolve();
const serialized = (task) => {
  const result = queue.then(task, task);
  queue = result.catch(() => {});
  return result;
};

const trim = (v) => Array.from(String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim()).slice(0, 160).join('');
const int = (v, max) => Number.isFinite(Number(v)) ? Math.max(0, Math.min(Math.round(Number(v)), max)) : 0;
const track = (v) => ({ name: trim(v?.title), artist: trim(v?.artist) || 'Не указан',
  plays: int(v?.count, 10000), ms: int(v?.playedMs, 36000000000) });
export function packYukinoSnapshot(summary, events, now = Date.now()) {
  const recent = (Array.isArray(events) ? events : []).filter(e => Number.isFinite(e?.ts) &&
     e.ts >= now - 30 * 86400000 && e.ts <= now && trim(e.title))
    .sort((a, b) => b.ts - a.ts).slice(0, 15).map(e => ({name: trim(e.title),
      artist: trim(e.artist) || 'Не указан', endedAt: new Date(e.ts).toISOString()}));
  return {version: 1, plays: int(summary?.plays, 10000), totalMs: int(summary?.totalMs, 36000000000),
    tracks: int(summary?.tracks, 10000), artists: int(summary?.artists, 10000),
    topTracks: (summary?.topTracks || []).slice(0, 10).map(track).filter(t => t.name),
    topArtists: (summary?.topArtists || []).slice(0, 10).map(a => ({
      name: trim(a?.name), plays: int(a?.count,10000), ms: int(a?.playedMs,36000000000)
    })).filter(a => a.name), recent};
}

async function current() {
  const state = await storageGet(KEY);
  return state[KEY] || {};
}

async function upload(token) {
  const [{ [STORAGE_KEYS.STATS]: stats }, summary] = await Promise.all([
    storageGet(STORAGE_KEYS.STATS), getStatsSummary(30)
  ]);
  try {
    const res = await fetch(BASE + '/api/arsound/sync', {method: 'PUT', cache: 'no-store',
      credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
      headers: {'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'},
      body: JSON.stringify(packYukinoSnapshot(summary, stats?.events)),
      signal: AbortSignal.timeout(10000)});
    if (res.status === 401) return {ok: false, error: 'revoked'};
    if (res.status === 429) return {ok: false, error: 'rate-limit'};
    if (!res.ok) return {ok: false, error: 'unavailable'};
    const data = await res.json();
    return data.status === 'saved' ? {ok: true, savedAt: data.savedAt} : {ok: false, error: 'unavailable'};
  } catch { return {ok: false, error: 'network'}; }
}

export async function yukinoState() {
  const state = await current();
  return {linked: !!state.token, savedAt: state.savedAt || null, error: state.error || null};
}

export function pairYukino(raw) {
  return serialized(async () => {
    const token = typeof raw === 'string' ? raw.trim() : '';
    if (!tokenPattern.test(token)) return {ok: false, error: 'invalid'};
    const result = await upload(token);
    if (result.ok) await storageSet({[KEY]: {token, savedAt: result.savedAt}});
    return result;
  });
}

export function stopYukino() {
  return serialized(async () => {
    await storageSet({[KEY]: {}});
    await ext.alarms.clear(YUKINO_ALARM);
    return {ok: true};
  });
}

export function syncYukino() {
  return serialized(async () => {
    const state = await current();
    if (!state.token) return {ok: false, error: 'unlinked'};
    const result = await upload(state.token);
    if (result.ok) await storageSet({[KEY]: {token: state.token, savedAt: result.savedAt}});
    else if (result.error === 'revoked') await storageSet({[KEY]: {error: result.error}});
    else await storageSet({[KEY]: {...state, error: result.error}});
    return result;
  });
}

export async function queueYukinoSync() {
  if (!(await current()).token || await ext.alarms.get(YUKINO_ALARM)) return;
  await ext.alarms.create(YUKINO_ALARM, {delayInMinutes: 1});
}
