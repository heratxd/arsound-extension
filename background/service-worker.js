import { ext, onMessage, storageGet, storageSet } from '../shared/browser-compat.js';
import { exportBackup, getSettings, importBackup, STORAGE_KEYS, updateSettings } from '../shared/settings.js';
import { checkPlaylistDownloadability, downloadTrack } from './downloader.js';
import {
  addDislike,
  buildWaveBatch,
  forgetWaveMemory,
  getDislikedTracks,
  getLastWaveList,
  getWaveMemory,
  recordHeard,
  recordSkipped,
  removeDislike,
  resolvePlayableStream,
} from './my-wave.js';
import { checkAllServiceSessions, listUserCollections } from './service-auth.js';
import { createPlaylist, likeTrack, resolveUrl, saveAuth } from './soundcloud-api.js';
import { checkAvailableLyricsProviders, clearStats, fetchLyrics, getStatsSummary, recordListen } from './stats-lyrics.js';
import { runPlaylistTransfer } from './transfer.js';
import { downloadYtMusicTrack, getYtAudioStream, searchYtMusic } from './ytmusic.js';

import { YUKINO_ALARM, YUKINO_OPTIONS, pairYukino, queueYukinoSync, stopYukino, syncYukino, yukinoState } from './yukino-stats.js';

const SLEEP_ALARM = 'arsound_sleep_timer';

ext.action?.onClicked?.addListener(async (clickedTab) => {
  try {
    let target = clickedTab?.id && clickedTab.url?.includes('soundcloud.com') ? clickedTab : null;
    if (!target) {
      const tabs = await ext.tabs.query({ url: ['*://*.soundcloud.com/*'] });
      target = tabs.find((t) => t.active) || tabs[0] || null;
    }
    if (target?.id) {
      if (target.windowId != null && ext.windows?.update) {
        await ext.windows.update(target.windowId, { focused: true }).catch(() => {});
      }
      await ext.tabs.update(target.id, { active: true });
      try {
        await ext.tabs.sendMessage(target.id, { type: 'ARSOUND_OPEN_SETTINGS', payload: { toggle: true } });
      } catch {
        const u = new URL(target.url || 'https://soundcloud.com/');
        u.searchParams.set('arsound', 'settings');
        await ext.tabs.update(target.id, { url: u.toString() });
      }
      return;
    }
    await ext.tabs.create({ url: 'https://soundcloud.com/?arsound=settings' });
  } catch {
    await ext.tabs.create({ url: 'https://soundcloud.com/?arsound=settings' }).catch(() => {});
  }
});

ext.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === YUKINO_ALARM) {
    await syncYukino().catch(() => {});
    return;
  }
  if (alarm.name === SLEEP_ALARM) {
    const tabs = await ext.tabs.query({ url: ['*://*.soundcloud.com/*'] });
    for (const tab of tabs) {
      ext.tabs.sendMessage(tab.id, { type: 'ARSOUND_PAUSE_PLAYBACK' }).catch(() => {});
    }
  }
});

async function broadcastStateToTabs() {
  const settings = await getSettings();
  const disliked = await getDislikedTracks();
  const dislikedIds = Object.keys(disliked);

  const tabs = await ext.tabs.query({ url: ['*://*.soundcloud.com/*'] });
  for (const tab of tabs) {
    ext.tabs.sendMessage(tab.id, {
      type: 'ARSOUND_STATE_UPDATED',
      payload: { settings, dislikedIds },
    }).catch(() => {});
  }
}

onMessage(async (msg, sender) => {
  const { type, payload } = msg || {};

  if (typeof type === 'string' && type.startsWith('ARSOUND_YUKINO_')) {
    const senderUrl = String(sender?.url || '');
    const fromOptions = senderUrl === ext.runtime.getURL(YUKINO_OPTIONS);
    const fromSoundCloud = /^https:\/\/(m\.)?soundcloud\.com\//i.test(senderUrl);
    if (sender?.id !== ext.runtime.id || (!fromOptions && !fromSoundCloud)) {
      return { ok: false, error: 'forbidden' };
    }
  }

  switch (type) {
    case 'ARSOUND_OPEN_YUKINO_OPTIONS':
      await ext.tabs.create({url: ext.runtime.getURL(YUKINO_OPTIONS)});
      return {opened: true};
    case 'ARSOUND_YUKINO_STATE':
      return await yukinoState();
    case 'ARSOUND_YUKINO_PAIR':
      return await pairYukino(payload?.token);
    case 'ARSOUND_YUKINO_STOP':
      return await stopYukino();
    case 'ARSOUND_YUKINO_SYNC':
      return await syncYukino();
    case 'ARSOUND_AUTH_CAPTURED':
      await saveAuth(payload || {});
      return { saved: true };

    case 'ARSOUND_GET_STATE': {
      const settings = await getSettings();
      const disliked = await getDislikedTracks();
      const waveMem = await getWaveMemory();
      const lastWave = await getLastWaveList();
      return {
        settings,
        dislikedIds: Object.keys(disliked),
        dislikedTracks: disliked,
        waveMemoryStats: {
          heardCount: waveMem.heard?.length || 0,
          skippedCount: Object.keys(waveMem.skipped || {}).length,
        },
        lastWave,
      };
    }

    case 'ARSOUND_UPDATE_SETTINGS': {
      const next = await updateSettings(payload || {});
      await broadcastStateToTabs();
      return next;
    }

    case 'ARSOUND_DOWNLOAD_TRACK':
      return await downloadTrack(payload || {}, (pct) => {
        if (sender?.tab?.id) {
          ext.tabs.sendMessage(sender.tab.id, {
            type: 'ARSOUND_DOWNLOAD_PROGRESS',
            payload: { trackUrl: payload?.trackUrl, trackId: payload?.trackId, pct },
          }).catch(() => {});
        }
      });

    case 'ARSOUND_CHECK_PLAYLIST':
      return await checkPlaylistDownloadability(payload?.playlistUrl);

    case 'ARSOUND_RESOLVE_URL':
      return await resolveUrl(payload?.url);

    case 'ARSOUND_ADD_DISLIKE': {
      const map = await addDislike(payload?.track);
      await broadcastStateToTabs();
      return { dislikedIds: Object.keys(map), dislikedTracks: map };
    }

    case 'ARSOUND_REMOVE_DISLIKE': {
      const map = await removeDislike(payload?.trackId);
      await broadcastStateToTabs();
      return { dislikedIds: Object.keys(map), dislikedTracks: map };
    }

    case 'ARSOUND_RECORD_HEARD':
      await recordHeard(payload?.trackId);
      return { ok: true };

    case 'ARSOUND_RECORD_SKIPPED':
      await recordSkipped(payload?.trackId);
      return { ok: true };

    case 'ARSOUND_FORGET_WAVE':
      return await forgetWaveMemory();

    case 'ARSOUND_BUILD_WAVE':
      return await buildWaveBatch(payload || {});

    case 'ARSOUND_RESOLVE_STREAM':
      return await resolvePlayableStream(payload?.track);

    case 'ARSOUND_WAVE_SAVE_PLAYLIST': {
      const title = payload?.title || `Моя волна · ${new Date().toLocaleDateString('ru-RU')}`;
      const trackIds = (payload?.trackIds || []).filter(Boolean);
      return await createPlaylist(title, trackIds, 'private');
    }

    case 'ARSOUND_WAVE_LIKE_ALL': {
      const trackIds = (payload?.trackIds || []).filter(Boolean);
      let liked = 0;
      for (const id of trackIds) {
        try {
          if (await likeTrack(id)) liked++;
        } catch {}
        await new Promise((r) => setTimeout(r, 900));
      }
      return { liked, total: trackIds.length };
    }

    case 'ARSOUND_YTM_SEARCH':
      return await searchYtMusic(payload?.query);

    case 'ARSOUND_YTM_STREAM':
      return await getYtAudioStream(payload?.videoId);

    case 'ARSOUND_YTM_DOWNLOAD':
      return await downloadYtMusicTrack(payload?.track);

    case 'ARSOUND_TRANSFER_PLAYLIST':
      return await runPlaylistTransfer(payload || {});

    case 'ARSOUND_CHECK_SESSIONS':
      return await checkAllServiceSessions();

    case 'ARSOUND_LIST_COLLECTIONS':
      return await listUserCollections(payload?.service);

    case 'ARSOUND_OPEN_LOGIN_TAB': {
      const urls = {
        yandex: 'https://music.yandex.ru/',
        vk: 'https://vk.ru/',
        ytmusic: 'https://music.youtube.com/',
      };
      const target = urls[payload?.service];
      if (target) await ext.tabs.create({ url: target });
      return { opened: true };
    }

    case 'ARSOUND_EXPORT_BACKUP':
      return await exportBackup();

    case 'ARSOUND_IMPORT_BACKUP': {
      const settings = await importBackup(payload?.backup);
      await broadcastStateToTabs();
      return settings;
    }

    case 'ARSOUND_RECORD_LISTEN':
      {
        const updated = await recordListen(payload || {});
        if (updated) await queueYukinoSync().catch(() => {});
        return updated;
      }

    case 'ARSOUND_GET_STATS':
      return await getStatsSummary(payload?.periodDays ?? 30);

    case 'ARSOUND_CLEAR_STATS':
      {
        const summary = await clearStats();
        await queueYukinoSync().catch(() => {});
        return summary;
      }

    case 'ARSOUND_FETCH_LYRICS':
      return await fetchLyrics(payload || {});

    case 'ARSOUND_CHECK_LYRICS_PROVIDERS':
      return await checkAvailableLyricsProviders(payload || {});

    case 'ARSOUND_SET_SLEEP_TIMER': {
      const minutes = Number(payload?.minutes) || 0;
      await ext.alarms.clear(SLEEP_ALARM);
      if (minutes > 0) {
        ext.alarms.create(SLEEP_ALARM, { delayInMinutes: minutes });
        return { active: true, scheduledTime: Date.now() + minutes * 60000 };
      }
      return { active: false, scheduledTime: null };
    }

    case 'ARSOUND_GET_SLEEP_TIMER': {
      const alarm = await ext.alarms.get(SLEEP_ALARM);
      return alarm ? { active: true, scheduledTime: alarm.scheduledTime } : { active: false, scheduledTime: null };
    }

    case 'ARSOUND_GET_BROWSER_THEME': {
      if (ext.theme?.getCurrent) {
        try {
          const t = await ext.theme.getCurrent();
          const c = t?.colors;
          if (c) {
            return {
              bg: c.frame || c.ntp_background || null,
              surface: c.toolbar || c.frame || null,
              accent: c.tab_line || c.toolbar_field_border_focus || c.button_background_active || null,
              text: c.toolbar_text || c.bookmark_text || null,
            };
          }
        } catch {}
      }
      return null;
    }

    case 'ARSOUND_RECORD_LIKE_24H': {
      const { [STORAGE_KEYS.LIKES_24H]: list = [] } = await storageGet(STORAGE_KEYS.LIKES_24H);
      const cutoff = Date.now() - 24 * 60 * 60 * 1000;
      const fresh = [...list.filter((ts) => ts > cutoff), Date.now()];
      await storageSet({ [STORAGE_KEYS.LIKES_24H]: fresh });
      return { count: fresh.length, warn: fresh.length >= 60 };
    }

    case 'ARSOUND_SEARCH_WALLHAVEN': {
      const q = encodeURIComponent(payload?.query || 'abstract dark');
      const sorting = encodeURIComponent(payload?.sorting || 'relevance');
      const res = await fetch(`https://wallhaven.cc/api/v1/search?q=${q}&purity=100&sorting=${sorting}`);
      if (!res.ok) throw new Error(`Wallhaven HTTP ${res.status}`);
      const json = await res.json();
      return (json?.data || []).slice(0, 12).map((w) => ({
        id: w.id,
        thumb: w.thumbs?.small || w.thumbs?.original,
        url: w.path,
      }));
    }

    default:
      throw new Error(`Unknown message type: ${type}`);
  }
});
