(() => {
  const ext = globalThis.browser ?? globalThis.chrome;

  let currentSettings = null;
  let currentDislikedIds = [];

  function postToPage(type, payload) {
    window.postMessage({ source: 'arsound-bridge', type, payload }, '*');
  }

  async function rpc(type, payload = {}) {
    if (!ext?.runtime?.sendMessage) {
      throw new Error('Расширение было обновлено — обновите вкладку (F5)');
    }
    let res;
    try {
      res = await ext.runtime.sendMessage({ type, payload });
    } catch (err) {
      const msg = String(err?.message || err || '');
      if (msg.includes('Extension context invalidated')) {
        throw new Error('Расширение было обновлено — обновите вкладку (F5)');
      }
      throw err;
    }
    if (!res?.ok) throw new Error(res?.error || 'Ошибка Arsound');
    return res.data;
  }

  function showToast(message, isError = false) {
    let wrap = document.querySelector('.arsound-toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'arsound-toast-wrap';
      document.body.appendChild(wrap);
    }
    const toast = document.createElement('div');
    toast.className = `arsound-toast${isError ? ' arsound-toast--error' : ''}`;
    toast.textContent = message;
    wrap.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
  }

  function updateProgressPill(text) {
    let pill = document.querySelector('.arsound-pill');
    if (!text) {
      pill?.remove();
      return;
    }
    if (!pill) {
      pill = document.createElement('div');
      pill.className = 'arsound-pill';
      pill.innerHTML = '<span class="arsound-pill__dot"></span><span class="arsound-pill__text"></span>';
      document.body.appendChild(pill);
    }
    pill.querySelector('.arsound-pill__text').textContent = text;
  }

  async function syncState() {
    try {
      const state = await rpc('ARSOUND_GET_STATE');
      currentSettings = state.settings;
      currentDislikedIds = state.dislikedIds || [];
      await window.__ARSOUND_APPLY_THEME__?.(currentSettings);
      postToPage('ARSOUND_SYNC_STATE', { settings: currentSettings, dislikedIds: currentDislikedIds });
    } catch {}
  }

  const pendingNativeWave = new Map();

  function playNativeWave(tracks, startIdx = 0) {
    return new Promise((resolve) => {
      const target = tracks[startIdx];
      if (!target) {
        resolve(false);
        return;
      }
      const reqId = `nw_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const timer = setTimeout(() => {
        pendingNativeWave.delete(reqId);
        resolve(false);
      }, 600);
      pendingNativeWave.set(reqId, (ok) => {
        clearTimeout(timer);
        resolve(Boolean(ok));
      });
      const cleanTracks = tracks.map((t) => ({
        ...t,
        urn: t.urn || `soundcloud:tracks:${t.id}`,
        kind: 'track',
      }));
      postToPage('ARSOUND_WAVE_PLAY_NATIVE', {
        reqId,
        tracks: cleanTracks,
        startUrn: cleanTracks[startIdx].urn,
      });
    });
  }

  window.addEventListener('message', async (event) => {
    if (event.source !== window || event.data?.source !== 'arsound-page') return;
    const { type, payload } = event.data;
    if (type === 'ARSOUND_AUTH_CAPTURED') {
      await rpc('ARSOUND_AUTH_CAPTURED', payload).catch(() => {});
    } else if (type === 'ARSOUND_MEDIA_TIME' && payload) {
      updateMediaClock(payload);
    } else if (type === 'ARSOUND_WAVE_NATIVE_RESULT' && payload?.reqId) {
      const cb = pendingNativeWave.get(payload.reqId);
      if (cb) {
        pendingNativeWave.delete(payload.reqId);
        cb(payload.ok);
      }
    } else if (type === 'ARSOUND_LIKE_SENT') {
      const res = await rpc('ARSOUND_RECORD_LIKE_24H').catch(() => null);
      if (res?.warn) {
        showToast(`Осторожно: уже ${res.count} лайков за 24ч — SoundCloud может временно ограничить лайки.`, true);
      }
    }
  });

  ext.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'ARSOUND_STATE_UPDATED') {
      currentSettings = msg.payload.settings;
      currentDislikedIds = msg.payload.dislikedIds || [];
      window.__ARSOUND_APPLY_THEME__?.(currentSettings);
      postToPage('ARSOUND_SYNC_STATE', msg.payload);
      syncFxButtonState();
    } else if (msg?.type === 'ARSOUND_PAUSE_PLAYBACK') {
      postToPage('ARSOUND_PAUSE_PLAYBACK');
      window.__ARSOUND_PAUSE_WAVE__?.();
      showToast('Таймер сна: воспроизведение остановлено');
    } else if (msg?.type === 'ARSOUND_OPEN_SETTINGS') {
      const existing = document.getElementById('arsound-settings-modal') || document.getElementById('arsound-settings-page');
      if (msg.payload?.toggle && existing) {
        if (existing.id === 'arsound-settings-page') existing.querySelector('#as-back')?.click();
        else existing.remove();
      } else {
        openArsoundSettings(msg.payload?.section || null);
      }
    } else if (msg?.type === 'ARSOUND_DOWNLOAD_PROGRESS') {
      const { pct } = msg.payload || {};
      updateProgressPill(pct < 100 ? `Сборка HLS: ${pct}%` : null);
    }
  });

  function openArsoundSettings(section = null) {
    const inlineHost = isMobileWeb() && location.pathname.startsWith('/settings')
      ? document.querySelector('main')
      : null;
    window.__ARSOUND_OPEN_SETTINGS__?.(
      {
        rpc,
        showToast,
        getSettings: () => currentSettings || {},
        setSettings: (next) => {
          currentSettings = next;
          window.__ARSOUND_APPLY_THEME__?.(next);
          postToPage('ARSOUND_SYNC_STATE', { settings: next, dislikedIds: currentDislikedIds });
        },
        getDislikedTracks: async () => {
          const st = await rpc('ARSOUND_GET_STATE');
          return st.dislikedTracks || {};
        },
      },
      section,
      { inlineHost }
    );
  }

  function openMyWave(seedTrackUrl = null, seedArtist = null) {
    window.__ARSOUND_OPEN_WAVE__?.(
      {
        rpc,
        showToast,
        updateProgressPill,
        getSettings: () => currentSettings || {},
        setSettings: (next) => {
          currentSettings = next;
          window.__ARSOUND_APPLY_THEME__?.(next);
          postToPage('ARSOUND_SYNC_STATE', { settings: next, dislikedIds: currentDislikedIds });
        },
        openSettings: (sec) => openArsoundSettings(sec),
        playNativeWave,
      },
      seedTrackUrl,
      seedArtist
    );
  }

  async function handleDownloadTrack(trackUrl, btn) {
    const orig = btn?.innerHTML;
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳';
    }
    try {
      const res = await rpc('ARSOUND_DOWNLOAD_TRACK', { trackUrl });
      showToast(`Скачано: ${res.filename}`);
    } catch (err) {
      showToast(err.message, true);
    } finally {
      updateProgressPill(null);
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = orig;
      }
    }
  }

  async function handleDownloadPlaylist(playlistUrl) {
    try {
      updateProgressPill('Проверка плейлиста...');
      const check = await rpc('ARSOUND_CHECK_PLAYLIST', { playlistUrl });
      if (!check.downloadable.length) {
        updateProgressPill(null);
        showToast(`Нечего скачивать (недоступно: ${check.unavailable.length})`, true);
        return;
      }
      const total = check.downloadable.length;
      for (let i = 0; i < total; i++) {
        updateProgressPill(`${i + 1} из ${total}`);
        try {
          await rpc('ARSOUND_DOWNLOAD_TRACK', { trackObj: check.downloadable[i] });
        } catch {}
      }
      updateProgressPill(null);
      showToast(`Скачано: ${total} из ${check.total}`);
    } catch (err) {
      updateProgressPill(null);
      showToast(err.message, true);
    }
  }

  function isMobileWeb() {
    return location.hostname === 'm.soundcloud.com' ||
      Boolean(document.querySelector('[class*="NavBar_NavBarContainer"], [data-testid="miniplayer"]'));
  }

  function getPlayingTrackInfo() {
    const titleEl = document.querySelector('.playbackSoundBadge__titleLink');
    const artistEl = document.querySelector('.playbackSoundBadge__lightLink');
    if (titleEl) {
      return {
        url: new URL(titleEl.href, location.origin).toString(),
        title: titleEl.title || titleEl.textContent?.trim() || '',
        artist: artistEl?.title || artistEl?.textContent?.trim() || '',
      };
    }

    // Mobile Web SoundCloud (m.soundcloud.com)
    const fpTitle = document.querySelector('a[class*="FullPlayer_FullPlayerTrack"]');
    const fpArtist = document.querySelector('a[class*="FullPlayer_FullPlayerArtistName"]');
    if (fpTitle?.textContent?.trim()) {
      return {
        url: fpTitle.href ? new URL(fpTitle.href, location.origin).toString() : location.href,
        title: fpTitle.textContent.trim(),
        artist: fpArtist?.textContent?.trim() || '',
      };
    }

    const mpTitle = document.querySelector('[class*="MiniPlayer_MiniPlayerTrack"]');
    const mpArtist = document.querySelector('[class*="MiniPlayer_MiniPlayerArtist"]');
    const mTitle = mpTitle?.textContent?.trim() || '';
    const mArtist = mpArtist?.textContent?.trim() || '';
    if (mTitle) {
      let resolvedUrl = '';
      const headerTitle = document.querySelector('[class*="PlayableHeader_Title"]')?.textContent?.trim();
      if (headerTitle && headerTitle === mTitle) {
        resolvedUrl = location.href;
      } else {
        for (const a of document.querySelectorAll('a[data-testid="cell-entity-link"], a[class*="Cell_CellLink"]')) {
          const t = a.getAttribute('aria-label') || a.querySelector('[class*="Information_CellTitle"]')?.textContent?.trim();
          if (t && t.trim() === mTitle && a.href) {
            resolvedUrl = new URL(a.href, location.origin).toString();
            break;
          }
        }
      }
      return {
        url: resolvedUrl || `sc-mobile://${encodeURIComponent(mArtist)}/${encodeURIComponent(mTitle)}`,
        title: mTitle,
        artist: mArtist,
        syntheticUrl: !resolvedUrl,
      };
    }

    const phTitle = document.querySelector('[class*="PlayableHeader_Title"]')?.textContent?.trim();
    const phArtist = document.querySelector('[class*="PlayableHeader_SubtitleLink"], [class*="PlayableHeader_Subtitle"]')?.textContent?.trim() || '';
    if (phTitle) {
      return { url: location.href, title: phTitle, artist: phArtist };
    }
    return null;
  }

  async function handleDislikeCurrent() {
    const info = getPlayingTrackInfo();
    if (!info) return;
    try {
      let resolved = null;
      if (!info.syntheticUrl && /^https?:\/\//.test(info.url || '')) {
        try { resolved = await rpc('ARSOUND_RESOLVE_URL', { url: info.url }); } catch {}
      }
      const res = await rpc('ARSOUND_ADD_DISLIKE', {
        track: resolved?.id ? resolved : { id: info.url, title: info.title, artist: info.artist, permalink_url: info.syntheticUrl ? '' : info.url },
      });
      currentDislikedIds = res.dislikedIds;
      postToPage('ARSOUND_SYNC_STATE', { settings: currentSettings, dislikedIds: currentDislikedIds });
      showToast(`Скрыто: ${info.title}`);
      postToPage('ARSOUND_SKIP_NEXT');
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function parseTimeSec(text) {
    const parts = String(text || '').trim().split(':').map((n) => parseInt(n, 10));
    if (parts.some(Number.isNaN)) return 0;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return 0;
  }

  function getCurrentTimeSec() {
    const el = document.querySelector('.playbackTimeline__timePassed span[aria-hidden="true"], .playbackTimeline__timePassed');
    if (el?.textContent?.trim()) return parseTimeSec(el.textContent);
    const fpPos = document.querySelector('[class*="FullPlayer_FullPlayerCurrentPosition"]');
    if (fpPos?.textContent?.trim()) return parseTimeSec(fpPos.textContent);
    const mpProg = document.querySelector('progress[data-testid="miniplayer-progressbar"]');
    if (mpProg && Number.isFinite(Number(mpProg.value)) && Number(mpProg.value) > 0) {
      return Number(mpProg.value);
    }
    const fpProg = document.querySelector('[data-testid="fullplayer-progress"]');
    const nowMs = fpProg ? Number(fpProg.getAttribute('aria-valuenow')) : NaN;
    return Number.isFinite(nowMs) && nowMs > 0 ? nowMs / 1000 : 0;
  }

  function getTotalTimeSec() {
    const wrapper = document.querySelector('.playbackTimeline__progressWrapper');
    const ariaMax = wrapper ? Number(wrapper.getAttribute('aria-valuemax')) : NaN;
    if (Number.isFinite(ariaMax) && ariaMax > 0) return ariaMax;
    const el = document.querySelector('.playbackTimeline__duration span[aria-hidden="true"], .playbackTimeline__duration');
    if (el?.textContent?.trim()) {
      const raw = String(el.textContent).trim().replace(/^-/, '');
      const parsed = parseTimeSec(raw);
      if (parsed > 0) return parsed;
    }
    const fpDur = document.querySelector('[class*="FullPlayer_FullPlayerDuration"]');
    if (fpDur?.textContent?.trim()) return parseTimeSec(fpDur.textContent);
    const mpProg = document.querySelector('progress[data-testid="miniplayer-progressbar"]');
    if (mpProg && Number.isFinite(Number(mpProg.max)) && Number(mpProg.max) > 0) {
      return Number(mpProg.max);
    }
    const fpProg = document.querySelector('[data-testid="fullplayer-progress"]');
    const maxMs = fpProg ? Number(fpProg.getAttribute('aria-valuemax')) : NaN;
    return Number.isFinite(maxMs) && maxMs > 0 ? maxMs / 1000 : 0;
  }

  // Local Stats tracker (>=30s or >=50% short track, supports replays & background tabs) + Monet dynamic artwork update
  let lastTrackedKey = null;
  let trackedThisPlay = false;
  let activeListenSec = 0;
  let maxPassedSeen = 0;
  let lastStatsTickMs = 0;
  let lastMonetArt = '';

  function isPlayerPlaying() {
    return Boolean(
      document.querySelector('.playControl.playing, [data-testid="miniplayer-pause"], [data-testid="fullplayer-pause"], [class*="ControlButton_ControlButton"][aria-label="Pause"]')
    ) || (!mediaClock.paused && performance.now() - mediaClock.atMs < 4500);
  }

  function checkListenStats() {
    const info = getPlayingTrackInfo();
    const isPlayingUi = isPlayerPlaying();
    if (!info || !isPlayingUi) {
      lastStatsTickMs = 0;
      return;
    }
    const cleanUrl = info.url.split(/[?#]/)[0];
    if (cleanUrl !== lastTrackedKey) {
      lastTrackedKey = cleanUrl;
      trackedThisPlay = false;
      activeListenSec = 0;
      maxPassedSeen = 0;
      lastStatsTickMs = Date.now();
    }
    const now = Date.now();
    const dtSec = lastStatsTickMs > 0 ? Math.min(120, Math.max(0, (now - lastStatsTickMs) / 1000)) : 0;
    lastStatsTickMs = now;

    const passed = mediaClock.url && info.url === mediaClock.url && mediaClock.atMs > 0 && performance.now() - mediaClock.atMs < 4500
      ? mediaClock.timeSec
      : getCurrentTimeSec();
    const total = getTotalTimeSec();

    // Detect track replay / restart
    if (trackedThisPlay && passed < 6 && maxPassedSeen >= 15) {
      trackedThisPlay = false;
      activeListenSec = 0;
      maxPassedSeen = 0;
    }
    if (passed > maxPassedSeen) maxPassedSeen = passed;
    activeListenSec += dtSec;

    if (trackedThisPlay) return;
    const hitStandard = activeListenSec >= 26 || (passed >= 30 && activeListenSec >= 4);
    const hitShort = total > 0 && total < 60 && (activeListenSec >= total * 0.5 || (passed >= total * 0.5 && activeListenSec >= 4));
    if (hitStandard || hitShort) {
      trackedThisPlay = true;
      rpc('ARSOUND_RECORD_LISTEN', {
        url: cleanUrl,
        title: info.title,
        artist: info.artist,
        durationMs: (total || 180) * 1000,
      }).catch(() => {});
    }
  }

  setInterval(() => {
    if (currentSettings?.theme === 'monet') {
      const art =
        document.querySelector('.playbackSoundBadge__avatar span')?.style?.backgroundImage ||
        document.querySelector('[class*="FullPlayer_FullPlayerArtworkImage"], [class*="MiniPlayer_MiniPlayerArtworkImage"]')?.src ||
        '';
      if (art && art !== lastMonetArt) {
        lastMonetArt = art;
        window.__ARSOUND_APPLY_THEME__?.(currentSettings);
      }
    }
    const info = getPlayingTrackInfo();
    if (lyricsDrawerEl?.classList.contains('m-visible')) {
      mountLyricsDrawer(lyricsDrawerEl);
      syncLyricsPlayBar();
      if (info?.url && info.url !== lyricsLoadedUrl) {
        loadLyricsForCurrentTrack();
      }
    }
    checkListenStats();
  }, 2000);

  let lyricsDrawerEl = null;
  let lyricsLoadedUrl = null;
  let lyricsAutoScroll = true;
  let lyricsUserScrollPauseUntil = 0;
  let lyricsRafId = null;
  let lyricsFetchSeq = 0;
  let lyricsActiveIdx = -1;
  let lastDomSec = -1;
  let lastDomSyncAt = 0;
  const mediaClock = { timeSec: 0, atMs: 0, paused: true, rate: 1, url: '' };

  function updateMediaClock(data) {
    const info = getPlayingTrackInfo();
    mediaClock.timeSec = Number(data.timeSec || 0);
    mediaClock.atMs = performance.now();
    mediaClock.paused = Boolean(data.paused);
    mediaClock.rate = Number(data.rate || 1);
    mediaClock.url = info?.url || '';
    if (!mediaClock.paused) {
      checkListenStats();
    }
  }

  function getSmoothTimeSec() {
    const playing = isPlayerPlaying();
    const info = getPlayingTrackInfo();
    const now = performance.now();
    if (mediaClock.url && info?.url === mediaClock.url && mediaClock.atMs > 0 && now - mediaClock.atMs < 4500) {
      if (!playing || mediaClock.paused) return mediaClock.timeSec;
      return mediaClock.timeSec + ((now - mediaClock.atMs) / 1000) * mediaClock.rate;
    }

    const total = getTotalTimeSec();
    const wrapper = document.querySelector('.playbackTimeline__progressWrapper');
    const ariaVal = wrapper ? Number(wrapper.getAttribute('aria-valuenow')) : NaN;
    const bar = document.querySelector('.playbackTimeline__progressBar');
    const barPct = bar ? parseFloat(bar.style.width) : NaN;
    const domSecRaw = getCurrentTimeSec();
    const domSec = Number.isFinite(ariaVal) && ariaVal >= 0 ? ariaVal : domSecRaw;
    if (domSec !== lastDomSec) {
      lastDomSec = domSec;
      lastDomSyncAt = now;
    }
    if (Number.isFinite(barPct) && total > 0) {
      const barSec = (barPct / 100) * total;
      if (Math.abs(barSec - domSec) <= 1.8) {
        return barSec;
      }
    }
    if (!playing) return domSec;
    const frac = lastDomSyncAt ? Math.min(0.98, Math.max(0, (now - lastDomSyncAt) / 1000)) : 0;
    return domSec + frac;
  }

  function formatSec(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  }

  function seekPlaybackTo(sec) {
    if (sec < 0) return;
    const total = getTotalTimeSec();
    const wrapper = document.querySelector('.playbackTimeline__progressWrapper');
    if (wrapper && total > 0) {
      const rect = wrapper.getBoundingClientRect();
      if (rect.width) {
        const ratio = Math.max(0, Math.min(1, sec / total));
        const x = rect.left + ratio * rect.width;
        const y = rect.top + rect.height / 2;
        for (const type of ['mousedown', 'mouseup', 'click']) {
          wrapper.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 }));
        }
      }
    } else {
      postToPage('ARSOUND_SEEK_TO', { timeSec: sec });
    }
    mediaClock.timeSec = sec;
    mediaClock.atMs = performance.now();
  }

  function syncDrawerInkVars(drawer) {
    if (drawer.classList.contains('arsound-lyrics-drawer--mobile-layer')) {
      drawer.style.setProperty('--sl-ink-rgb', '255, 255, 255');
      return;
    }
    try {
      const rgbStr = getComputedStyle(drawer.querySelector('.arsound-lyrics-queue') || drawer).color || '';
      const m = rgbStr.match(/\d+/g);
      if (m && m.length >= 3) {
        drawer.style.setProperty('--sl-ink-rgb', `${m[0]}, ${m[1]}, ${m[2]}`);
      }
      const probe = drawer.querySelector('#as-lyr-follow') || drawer;
      const acc = getComputedStyle(probe).color || '';
      const am = acc.match(/\d+/g);
      if (am && am.length >= 3) {
        drawer.style.setProperty('--sl-accent-rgb', `${am[0]}, ${am[1]}, ${am[2]}`);
      }
    } catch {}
  }

  function setLyricsButtonActive(active) {
    document.querySelectorAll('.arsound-player-lyrics').forEach((btn) => {
      btn.classList.toggle('sc-button-selected', Boolean(active));
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  let lyricsPlayBarEl = null;
  let pendingMobileLyricsOpen = false;

  function syncLyricsPlayBar() {
    if (!lyricsPlayBarEl || !document.contains(lyricsPlayBarEl)) return;
    const playing = isPlayerPlaying();
    const glyph = lyricsPlayBarEl.querySelector('.as-lpb-glyph');
    const lbl = lyricsPlayBarEl.querySelector('.as-lpb-lbl');
    if (glyph) {
      glyph.innerHTML = playing
        ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/></svg>'
        : '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
    }
    if (lbl) lbl.textContent = playing ? 'Пауза' : 'Воспроизвести';
  }

  function getOpenMobileFullPlayer() {
    if (!isMobileWeb()) return null;
    const overlays = document.querySelectorAll('[class*="Modal_ModalOverlayisVisible__"]');
    for (const ov of overlays) {
      const fp = ov.querySelector('[class*="FullPlayer_FullPlayer__"]');
      if (!fp) continue;
      const rect = fp.getBoundingClientRect();
      if (rect.width >= 120 && rect.height >= 200) return fp;
    }
    return null;
  }

  let mobilePortalResyncTimer = null;
  function getMobileFullViewportBox(fullPlayer) {
    const fpRect = fullPlayer.getBoundingClientRect();
    const isPhoneSheet = fpRect.width >= window.innerWidth - 2;
    return isPhoneSheet
      ? { left: 0, width: window.innerWidth, top: 0, bottom: window.innerHeight, height: window.innerHeight }
      : fpRect;
  }

  function ensureLyricsPlayBar(fullPlayer, fullActionsEl) {
    if (!fullPlayer) return null;
    let bar = document.getElementById('arsound-lyrics-playbar');
    if (!bar) {
      bar = document.createElement('button');
      bar.type = 'button';
      bar.id = 'arsound-lyrics-playbar';
      bar.className = 'arsound-lyrics-playbar';
      bar.innerHTML = '<span class="as-lpb-glyph"></span><span class="as-lpb-lbl">Пауза</span>';
      bar.addEventListener('click', (e) => {
        e.stopPropagation();
        const ctrl = document.querySelector('[data-testid="fullplayer-pause"], [data-testid="fullplayer-play"], [data-testid="miniplayer-pause"], [data-testid="miniplayer-play"]');
        ctrl?.click();
        setTimeout(syncLyricsPlayBar, 60);
      });
    }
    if (bar.parentElement !== document.body) document.body.appendChild(bar);
    const box = getMobileFullViewportBox(fullPlayer);
    const faBottom = parseFloat(fullActionsEl?.style?.bottom || '0');
    const bottomPx = faBottom > 0 ? Math.round(faBottom + 50) : Math.max(96, Math.round(window.innerHeight - box.bottom + 142));
    bar.style.left = `${Math.max(12, Math.round(box.left + 16))}px`;
    bar.style.width = `${Math.max(160, Math.round(box.width - 32))}px`;
    bar.style.bottom = `${bottomPx}px`;
    lyricsPlayBarEl = bar;
    syncLyricsPlayBar();
    return bar;
  }

  function mountLyricsDrawer(drawer) {
    if (!drawer) return;
    const fullPlayer = isMobileWeb() ? getOpenMobileFullPlayer() : null;
    if (fullPlayer) {
      if (drawer.parentElement !== document.body) {
        document.body.appendChild(drawer);
      }
      if (drawer.classList.contains('m-visible')) {
        const fullActionsEl = injectMobilePlayerButtons();
        drawer.classList.remove('arsound-lyrics-drawer--fixed');
        drawer.classList.add('arsound-lyrics-drawer--mobile-layer');
        document.documentElement.setAttribute('data-arsound-lyrics-open', 'true');
        const box = getMobileFullViewportBox(fullPlayer);
        const titleEl = fullPlayer.querySelector('[class*="FullPlayer_FullPlayerTitle__"]');
        const titleH = titleEl?.offsetHeight || 48;
        const topPx = Math.round(box.top + Math.max(66, Math.min(132, 18 + titleH + 8)));
        const bar = ensureLyricsPlayBar(fullPlayer, fullActionsEl);
        const barBottom = parseFloat(bar?.style?.bottom || '0');
        const bottomPx = barBottom > 0 ? Math.round(barBottom + 52) : 196;
        drawer.style.left = `${Math.round(box.left)}px`;
        drawer.style.width = `${Math.round(box.width)}px`;
        drawer.style.right = 'auto';
        drawer.style.top = `${topPx}px`;
        drawer.style.bottom = `${bottomPx}px`;
      } else {
        document.documentElement.removeAttribute('data-arsound-lyrics-open');
        document.getElementById('arsound-lyrics-playbar')?.remove();
      }
      return;
    }
    drawer.style.removeProperty('top');
    drawer.style.removeProperty('bottom');
    drawer.style.removeProperty('left');
    drawer.style.removeProperty('width');
    drawer.style.removeProperty('right');
    document.documentElement.removeAttribute('data-arsound-lyrics-open');
    document.getElementById('arsound-lyrics-playbar')?.remove();

    // Mobile FullPlayer was dismissed while inline lyrics were open -> close state cleanly
    if (drawer.classList.contains('arsound-lyrics-drawer--mobile-layer') && drawer.classList.contains('m-visible')) {
      closeLyricsDrawer();
      return;
    }
    drawer.classList.remove('arsound-lyrics-drawer--mobile-layer');

    const host = document.querySelector('.playControls__wrapper');
    if (host) {
      drawer.classList.remove('arsound-lyrics-drawer--fixed');
      if (drawer.parentElement !== host) host.appendChild(drawer);
    } else {
      drawer.classList.add('arsound-lyrics-drawer--fixed');
      if (drawer.parentElement !== document.body) document.body.appendChild(drawer);
    }
  }

  function stopLyricsRaf() {
    if (lyricsRafId != null) {
      cancelAnimationFrame(lyricsRafId);
      lyricsRafId = null;
    }
  }

  let floatingDrawerZ = 12;

  function makeDrawerDraggable(drawerEl, handleEl, storageKey) {
    if (!drawerEl || !handleEl || handleEl.dataset.asDragBound === '1') return;
    handleEl.dataset.asDragBound = '1';

    let curX = 0;
    let curY = 0;

    const applyPos = (x, y, persist = false) => {
      curX = Math.round(x);
      curY = Math.round(y);
      const moved = curX !== 0 || curY !== 0;
      drawerEl.classList.toggle('is-dragged', moved);
      if (moved) {
        drawerEl.style.setProperty('--as-drag-x', `${curX}px`);
        drawerEl.style.setProperty('--as-drag-y', `${curY}px`);
      } else {
        drawerEl.style.removeProperty('--as-drag-x');
        drawerEl.style.removeProperty('--as-drag-y');
      }
      if (persist) {
        try {
          if (moved) localStorage.setItem(storageKey, JSON.stringify({ x: curX, y: curY }));
          else localStorage.removeItem(storageKey);
        } catch {}
      }
    };

    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
        applyPos(saved.x, saved.y, false);
      }
    } catch {}

    drawerEl.addEventListener('pointerdown', () => {
      drawerEl.style.zIndex = String(++floatingDrawerZ);
    });

    handleEl.title = handleEl.title || 'Потяните, чтобы переместить (двойной клик — сбросить)';

    handleEl.addEventListener('dblclick', (e) => {
      if (e.target.closest('button, a, input, select')) return;
      applyPos(0, 0, true);
    });

    let drag = null;
    handleEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button, a, input, select')) return;
      e.preventDefault();
      drawerEl.style.zIndex = String(++floatingDrawerZ);
      const rect = drawerEl.getBoundingClientRect();
      drag = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        baseX: curX,
        baseY: curY,
        rect,
      };
      drawerEl.classList.add('is-dragging');
      try { handleEl.setPointerCapture(e.pointerId); } catch {}
    });

    handleEl.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const rawDx = e.clientX - drag.startX;
      const rawDy = e.clientY - drag.startY;
      const minDx = 8 - drag.rect.left;
      const maxDx = Math.max(minDx, window.innerWidth - drag.rect.width - 8 - drag.rect.left);
      const minDy = 8 - drag.rect.top;
      const maxDy = Math.max(minDy, window.innerHeight - drag.rect.height - 56 - drag.rect.top);
      const dx = Math.max(minDx, Math.min(maxDx, rawDx));
      const dy = Math.max(minDy, Math.min(maxDy, rawDy));
      applyPos(drag.baseX + dx, drag.baseY + dy, false);
    });

    const finishDrag = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drawerEl.classList.remove('is-dragging');
      try { handleEl.releasePointerCapture(e.pointerId); } catch {}
      drag = null;
      applyPos(curX, curY, true);
    };
    handleEl.addEventListener('pointerup', finishDrag);
    handleEl.addEventListener('pointercancel', finishDrag);
  }

  function ensureQueueDraggable() {
    const queueWrap = document.querySelector('.playControls__queue');
    const queueHandle = queueWrap?.querySelector('.queue__panel');
    if (queueWrap && queueHandle) {
      makeDrawerDraggable(queueWrap, queueHandle, 'arsound_pos_queue');
    }
  }

  function closeLyricsDrawer() {
    stopLyricsRaf();
    pendingMobileLyricsOpen = false;
    if (lyricsDrawerEl?.classList.contains('m-visible')) {
      lyricsDrawerEl.classList.remove('m-visible');
    }
    document.documentElement.removeAttribute('data-arsound-lyrics-open');
    document.getElementById('arsound-lyrics-playbar')?.remove();
    setLyricsButtonActive(false);
  }

  function ensureLyricsDrawer() {
    if (lyricsDrawerEl && document.contains(lyricsDrawerEl)) {
      mountLyricsDrawer(lyricsDrawerEl);
      syncDrawerInkVars(lyricsDrawerEl);
      return lyricsDrawerEl;
    }
    document.getElementById('arsound-lyrics-drawer')?.remove();

    const drawer = document.createElement('div');
    drawer.id = 'arsound-lyrics-drawer';
    drawer.className = 'arsound-lyrics-drawer';
    drawer.innerHTML = `
      <div class="queue m-visible arsound-lyrics-queue">
        <div class="queue__panel sc-p-2x sc-pb-1x arsound-lyrics-panel">
          <div class="queue__title sc-px-2x sc-py-1x arsound-lyrics-head">
            <div class="sc-font-light sc-type-medium sc-text-h2 arsound-lyrics-title" id="as-lyr-t">Текст песни</div>
            <div class="arsound-lyrics-sub" id="as-lyr-a"></div>
          </div>
          <select class="arsound-lyrics-provider" id="as-lyr-provider" title="Источник текста">
            <option value="auto">Авто</option>
            <option value="yukino">Yukino</option>
            <option value="lrclib">LRCLIB</option>
            <option value="yandex">Яндекс</option>
            <option value="genius">Genius</option>
            <option value="kugou">Kugou</option>
            <option value="ovh">lyrics.ovh</option>
            <option value="spicy">SpicyLyrics</option>
          </select>
          <button type="button" class="queue__clear sc-button sc-button-medium sc-text-h4 sc-px-1.5x sc-py-0.75x sc-mr-1x arsound-lyrics-action" id="as-lyr-notes" title="Пояснения к тексту" style="display:none;">Пояснения</button>
          <button type="button" class="queue__clear sc-button sc-button-medium sc-text-h4 sc-px-1.5x sc-py-0.75x sc-mr-1x arsound-lyrics-action active" id="as-lyr-follow" title="Автопрокрутка">Авто</button>
          <button type="button" class="queue__hide sc-button sc-button-small sc-button-secondary sc-button-icon sc-mr-2x" id="as-lyr-close" title="Скрыть текст">
            <div><svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M6.94 8l-4.47 4.47 1.06 1.06L8 9.06l4.47 4.47 1.06-1.06L9.06 8l4.47-4.47-1.06-1.06L8 6.94 3.53 2.47 2.47 3.53 6.94 8z" fill="currentColor"></path></svg></div>
          </button>
        </div>
        <div class="queue__scrollable g-scrollable g-scrollable-v arsound-lyrics-scrollOuter">
          <div class="queue__scrollableInner g-scrollable-inner arsound-lyrics-scrollInner" id="as-lyr-body">
            <div class="arsound-lyrics-state">Ищем текст...</div>
          </div>
        </div>
      </div>
    `;

    drawer.querySelector('#as-lyr-close').addEventListener('click', closeLyricsDrawer);
    const providerSel = drawer.querySelector('#as-lyr-provider');
    if (providerSel) {
      providerSel.addEventListener('change', () => {
        loadLyricsForCurrentTrack(true, providerSel.value || 'auto');
      });
    }
    const followBtn = drawer.querySelector('#as-lyr-follow');
    followBtn.addEventListener('click', () => {
      lyricsAutoScroll = !lyricsAutoScroll;
      followBtn.classList.toggle('active', lyricsAutoScroll);
      if (lyricsAutoScroll) {
        lyricsUserScrollPauseUntil = 0;
        const body = drawer.querySelector('#as-lyr-body');
        const activeEl = body?.querySelector('.sl-line.is-active');
        if (activeEl && body) {
          body.scrollTo({ top: Math.max(0, activeEl.offsetTop - body.clientHeight * 0.34), behavior: 'smooth' });
        }
      }
    });

    const body = drawer.querySelector('#as-lyr-body');
    const pauseFollow = () => {
      lyricsUserScrollPauseUntil = Date.now() + 4500;
    };
    body.addEventListener('wheel', pauseFollow, { passive: true });
    body.addEventListener('touchstart', pauseFollow, { passive: true });

    mountLyricsDrawer(drawer);
    syncDrawerInkVars(drawer);
    makeDrawerDraggable(drawer, drawer.querySelector('.arsound-lyrics-panel'), 'arsound_pos_lyrics');
    lyricsDrawerEl = drawer;
    return drawer;
  }

  function createInterludeRow(startSec, endSec) {
    const row = document.createElement('div');
    row.className = 'sl-interlude';
    const dots = [0, 1, 2].map(() => {
      const d = document.createElement('span');
      d.className = 'sl-dot';
      row.appendChild(d);
      return d;
    });
    return { kind: 'interlude', startSec, endSec, el: row, dots };
  }

  function buildLineTokens(line, leadWrap, rtlRe) {
    const tokens = [];
    if (Array.isArray(line.syllables) && line.syllables.length) {
      let currentGroup = null;
      const flushSpace = () => {
        const sp = document.createElement('span');
        sp.className = 'sl-space';
        sp.textContent = ' ';
        leadWrap.appendChild(sp);
      };
      for (let i = 0; i < line.syllables.length; i++) {
        const s = line.syllables[i];
        if (!currentGroup) {
          currentGroup = document.createElement('span');
          currentGroup.className = 'sl-wordWrap';
          leadWrap.appendChild(currentGroup);
        }
        const span = document.createElement('span');
        span.className = 'sl-word';
        span.textContent = s.text || '';
        currentGroup.appendChild(span);
        const s0 = Number(s.startSec ?? line.timeSec);
        const s1 = Math.max(s0 + 0.08, Number(s.endSec ?? line.timeSec + 0.35));
        tokens.push({ el: span, startSec: s0, endSec: s1 });
        if (!s.partOfWord) {
          currentGroup = null;
          if (i < line.syllables.length - 1 && !/\s$/.test(s.text || '')) {
            flushSpace();
          }
        }
      }
      return tokens;
    }

    // SpicyLyrics Line mode renders each line as plain text without synthetic word sweeps.
    const txt = String(line.text || '♪').trim();
    leadWrap.textContent = txt;
    if (rtlRe && rtlRe.test(txt)) leadWrap.classList.add('is-rtl');
    return tokens;
  }

  function openAnnotationsModal(trackTitle, notes) {
    document.getElementById('arsound-lyrics-annotations-modal')?.remove();
    const modal = document.createElement('div');
    modal.id = 'arsound-lyrics-annotations-modal';
    modal.className = 'arsound-annotations-modal';

    const card = document.createElement('div');
    card.className = 'arsound-annotations-card';

    const head = document.createElement('div');
    head.className = 'arsound-annotations-head';
    const titleEl = document.createElement('div');
    titleEl.className = 'arsound-annotations-title';
    titleEl.textContent = `Пояснения · ${trackTitle}`;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'arsound-annotations-close';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => modal.remove());
    head.appendChild(titleEl);
    head.appendChild(closeBtn);
    card.appendChild(head);

    const list = document.createElement('div');
    list.className = 'arsound-annotations-list';
    for (const item of notes) {
      const box = document.createElement('div');
      box.className = 'arsound-annotation-item';
      const quote = String(item?.quote || item?.fragment || item?.lineText || item?.selectedText || '').trim();
      const bodyTxt = String(item?.body || item?.text || item?.content || item?.explanation || '').trim();
      const authorName = String(
        item?.author?.displayName || item?.author?.name || item?.author?.handle || item?.authorName || ''
      ).trim();

      if (quote) {
        const qEl = document.createElement('div');
        qEl.className = 'arsound-annotation-quote';
        qEl.textContent = `«${quote}»`;
        box.appendChild(qEl);
      }
      if (bodyTxt) {
        const bEl = document.createElement('div');
        bEl.className = 'arsound-annotation-body';
        bEl.textContent = bodyTxt;
        box.appendChild(bEl);
      }
      if (authorName) {
        const aEl = document.createElement('div');
        aEl.className = 'arsound-annotation-author';
        aEl.textContent = `— ${authorName}`;
        box.appendChild(aEl);
      }
      list.appendChild(box);
    }
    card.appendChild(list);
    modal.appendChild(card);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });
    document.body.appendChild(modal);
  }

  async function loadLyricsForCurrentTrack(force = false, providerOverride = null) {
    const info = getPlayingTrackInfo();
    if (!info) return;
    if (!force && lyricsLoadedUrl === info.url && lyricsDrawerEl?.dataset.loaded === '1') return;

    const drawer = ensureLyricsDrawer();
    const providerSel = drawer.querySelector('#as-lyr-provider');
    const selectedProvider = providerOverride || providerSel?.value || 'auto';
    if (providerSel && providerOverride) providerSel.value = providerOverride;
    const seq = ++lyricsFetchSeq;
    lyricsLoadedUrl = info.url;
    lyricsActiveIdx = -1;
    drawer.dataset.loaded = '0';
    stopLyricsRaf();
    postToPage('ARSOUND_QUERY_MEDIA_TIME');

    drawer.querySelector('#as-lyr-t').textContent = info.title || 'Текст песни';
    drawer.querySelector('#as-lyr-a').textContent = info.artist || '';
    const body = drawer.querySelector('#as-lyr-body');
    delete body.dataset.lyricsType;
    body.innerHTML = '<div class="arsound-lyrics-state">Ищем текст...</div>';
    body.scrollTop = 0;

    try {
      let isrc = null;
      if (!info.syntheticUrl && /^https?:\/\//.test(info.url || '')) {
        try {
          const cleanUrl = new URL(info.url);
          cleanUrl.search = '';
          const tr = await rpc('ARSOUND_RESOLVE_URL', { url: cleanUrl.toString() });
          isrc = tr?.publisher_metadata?.isrc || null;
        } catch {}
      }
      const data = await rpc('ARSOUND_FETCH_LYRICS', {
        artist: info.artist,
        title: info.title,
        durationSec: getTotalTimeSec(),
        isrc,
        url: info.syntheticUrl ? '' : info.url,
        provider: selectedProvider,
      });
      if (seq !== lyricsFetchSeq || !drawer.classList.contains('m-visible')) return;
      if (providerSel) {
        rpc('ARSOUND_CHECK_LYRICS_PROVIDERS', {
          artist: info.artist,
          title: info.title,
          durationSec: getTotalTimeSec(),
          isrc,
          url: info.syntheticUrl ? '' : info.url,
        })
          .then((avail) => {
            if (seq !== lyricsFetchSeq || !Array.isArray(avail)) return;
            const allowed = new Set(['auto', ...avail]);
            for (const opt of providerSel.options) {
              const ok = allowed.has(opt.value);
              opt.hidden = !ok;
              opt.disabled = !ok;
            }
          })
          .catch(() => {});
      }
      drawer.dataset.loaded = '1';
      syncDrawerInkVars(drawer);

      const followBtn = drawer.querySelector('#as-lyr-follow');
      if (followBtn) followBtn.style.display = data.synced?.length ? '' : 'none';

      const notesBtn = drawer.querySelector('#as-lyr-notes');
      if (notesBtn) {
        const notes = Array.isArray(data.annotations) ? data.annotations : [];
        if (notes.length) {
          notesBtn.style.display = '';
          notesBtn.textContent = `Пояснения (${notes.length})`;
          notesBtn.onclick = (e) => {
            e.stopPropagation();
            openAnnotationsModal(info.title || 'Пояснения', notes);
          };
        } else {
          notesBtn.style.display = 'none';
          notesBtn.onclick = null;
        }
      }

      if (data.source) {
        const kindLabel = data.syncKind === 'syllable'
          ? 'караоке'
          : data.syncKind === 'line'
            ? 'синхр.'
            : data.synced?.length
              ? 'синхр.'
              : 'без тайминга';
        const tag = `${data.source} (${kindLabel})`;
        const isInlineMobile = drawer.classList.contains('arsound-lyrics-drawer--mobile-layer');
        drawer.querySelector('#as-lyr-a').textContent = isInlineMobile ? tag : (info.artist ? `${info.artist} · ${tag}` : tag);
      }
      if (data.instrumental) {
        body.innerHTML = '<div class="arsound-lyrics-state">Инструментальный трек</div>';
        return;
      }
      const appendCreditsBlock = (parent, d) => {
        const rows = [];
        if (d.songWriters?.length) rows.push(`Авторы: ${d.songWriters.join(', ')}`);
        if (d.provider || d.source) rows.push(`Источник: ${d.provider || d.source}`);
        if (d.communityCredits?.maker || d.communityCredits?.uploader) {
          const names = [d.communityCredits.maker, d.communityCredits.uploader].filter(Boolean);
          rows.push(`Сообщество: ${names.join(' · ')}`);
        }
        if (!rows.length) return;
        const credits = document.createElement('div');
        credits.className = 'sl-credits';
        for (const lineTxt of rows) {
          const rowEl = document.createElement('div');
          rowEl.textContent = lineTxt;
          credits.appendChild(rowEl);
        }
        parent.appendChild(credits);
      };
      if (data.synced?.length) {
        body.innerHTML = '';
        const syncedLines = data.synced;
        const rtlRe = /[\u0591-\u07FF\uFB1D-\uFDFD\uFE70-\uFEFC]/;
        const hasAnySyllables = data.syncKind === 'syllable' || syncedLines.some(
          (l) => l.syllables?.length || (Array.isArray(l.backgrounds) && l.backgrounds.some((b) => b.syllables?.length))
        );
        body.dataset.lyricsType = hasAnySyllables ? 'Syllable' : 'Line';
        const timelineItems = [];
        const interludes = [];

        if (syncedLines[0].timeSec >= 4.0) {
          const intro = createInterludeRow(0, syncedLines[0].timeSec);
          interludes.push(intro);
          body.appendChild(intro.el);
        }

        const appendLineRow = (lineData, lineEndSec, { isBg = false, oppositeAligned = false, leadOrder = 0 } = {}) => {
          const row = document.createElement('div');
          const hasRtl = rtlRe.test(String(lineData.text || ''));
          row.className = `sl-line${isBg ? ' sl-bgLine' : ''}${oppositeAligned ? ' is-opposite' : ''}${hasRtl ? ' is-rtl' : ''}`;
          const lineRow = document.createElement('div');
          lineRow.className = 'sl-lineRow';
          const leadWrap = document.createElement('div');
          leadWrap.className = 'sl-lineLead';

          const tokens = buildLineTokens(lineData, leadWrap, rtlRe);

          const timeEl = document.createElement('span');
          timeEl.className = 'sl-time';
          timeEl.textContent = formatSec(lineData.timeSec);
          lineRow.appendChild(leadWrap);
          lineRow.appendChild(timeEl);
          row.appendChild(lineRow);

          row.addEventListener('click', () => {
            seekPlaybackTo(lineData.timeSec);
            lyricsUserScrollPauseUntil = 0;
          });
          body.appendChild(row);
          timelineItems.push({ timeSec: lineData.timeSec, endSec: lineEndSec, el: row, tokens, isBg, leadOrder, lastBlur: '' });
        };

        for (let i = 0; i < syncedLines.length; i++) {
          const line = syncedLines[i];
          const nextTime = syncedLines[i + 1]?.timeSec;
          const fallbackEnd = line.timeSec + Math.max(2.4, Math.min(9, (line.text || '').length * 0.11));
          const lineEndSec = line.endSec && line.endSec > line.timeSec
            ? line.endSec
            : nextTime && nextTime > line.timeSec
              ? Math.min(nextTime, line.timeSec + Math.max(2.4, Math.min(10, nextTime - line.timeSec)))
              : fallbackEnd;

          appendLineRow(line, lineEndSec, { isBg: false, oppositeAligned: Boolean(line.oppositeAligned), leadOrder: i });

          if (Array.isArray(line.backgrounds)) {
            for (const bg of line.backgrounds) {
              const bgEnd = bg.endSec && bg.endSec > bg.timeSec ? bg.endSec : Math.max(bg.timeSec + 1.2, lineEndSec);
              appendLineRow(bg, bgEnd, { isBg: true, oppositeAligned: Boolean(line.oppositeAligned), leadOrder: i });
            }
          } else if (line.bgText) {
            appendLineRow({ timeSec: line.timeSec, text: line.bgText }, lineEndSec, {
              isBg: true,
              oppositeAligned: Boolean(line.oppositeAligned),
              leadOrder: i,
            });
          }

          if (nextTime && nextTime - lineEndSec >= 5.5) {
            const brk = createInterludeRow(lineEndSec, nextTime);
            interludes.push(brk);
            body.appendChild(brk.el);
          }
        }

        appendCreditsBlock(body, data);

        const renderFrame = () => {
          if (!drawer.classList.contains('m-visible') || !document.contains(drawer) || seq !== lyricsFetchSeq) {
            stopLyricsRaf();
            return;
          }
          const t = getSmoothTimeSec();
          let activeLeadOrder = -1;
          let activeLeadIdx = -1;
          for (let i = 0; i < timelineItems.length; i++) {
            const it = timelineItems[i];
            if (!it.isBg && it.timeSec <= t) {
              activeLeadOrder = it.leadOrder;
              activeLeadIdx = i;
            }
          }

          for (let i = 0; i < timelineItems.length; i++) {
            const item = timelineItems[i];
            const hasTokens = item.tokens.length > 0;
            const active = item.isBg
              ? (t >= item.timeSec && t <= item.endSec + (hasTokens ? 0.35 : 0.1))
              : hasTokens
                ? ((i === activeLeadIdx && t <= item.endSec + 0.55) || (t >= item.timeSec && t <= item.endSec + 0.35))
                : ((i === activeLeadIdx && t <= item.endSec) || (t >= item.timeSec && t < item.endSec));
            const sung = !active && (item.isBg
              ? t > item.endSec
              : (item.leadOrder < activeLeadOrder || (i === activeLeadIdx && t >= item.endSec)));
            const dist = active ? 0 : Math.abs(item.leadOrder - (activeLeadOrder < 0 ? 0 : activeLeadOrder));
            const far = dist >= 3;
            const blurPx = (active || dist === 0) ? '0px' : `${Math.min(2.2, dist * 0.45).toFixed(2)}px`;

            item.el.classList.toggle('is-active', active);
            item.el.classList.toggle('is-sung', sung);
            item.el.classList.toggle('is-far', !active && far);
            if (item.lastBlur !== blurPx) {
              item.lastBlur = blurPx;
              item.el.style.setProperty('--sl-blur', blurPx);
            }

            if (!hasTokens) continue;

            if (active) {
              for (const tok of item.tokens) {
                const dur = Math.max(0.06, tok.endSec - tok.startSec);
                const p = Math.max(0, Math.min(1, (t - tok.startSec) / dur));
                const sweeping = p > 0 && p < 1;
                const lit = p >= 1;
                tok.el.classList.toggle('is-lit', lit);
                tok.el.classList.toggle('is-sweeping', sweeping);
                if (sweeping) {
                  const pct = -22 + p * 122;
                  const bell = Math.sin(p * Math.PI);
                  const liftPx = -(bell * 1.4).toFixed(2);
                  const scale = (1 + bell * 0.035).toFixed(4);
                  tok.el.style.setProperty('--sl-p', `${pct.toFixed(1)}%`);
                  tok.el.style.transform = `translate3d(0, ${liftPx}px, 0) scale(${scale})`;
                  tok.el.style.filter = `drop-shadow(0 0 8px rgba(var(--sl-accent-rgb, 255, 85, 0), ${(bell * 0.42).toFixed(2)}))`;
                } else {
                  if (tok.el.style.transform) tok.el.style.transform = '';
                  if (tok.el.style.filter) tok.el.style.filter = '';
                }
              }
            } else {
              for (const tok of item.tokens) {
                tok.el.classList.remove('is-sweeping');
                tok.el.classList.toggle('is-lit', sung);
                if (tok.el.style.transform) tok.el.style.transform = '';
                if (tok.el.style.filter) tok.el.style.filter = '';
              }
            }
          }

          for (const inter of interludes) {
            const active = t >= inter.startSec && t < inter.endSec;
            inter.el.classList.toggle('is-active', active);
            if (active) {
              const frac = Math.max(0, Math.min(1, (t - inter.startSec) / Math.max(1, inter.endSec - inter.startSec)));
              inter.dots.forEach((dot, idx) => {
                const local = Math.max(0, Math.min(1, frac * 3 - idx));
                const s = 0.82 + 0.36 * Math.sin(local * Math.PI * 0.5);
                dot.style.transform = `scale(${s.toFixed(3)})`;
                dot.style.backgroundColor = `rgba(var(--sl-ink-rgb), ${(0.34 + 0.66 * local).toFixed(2)})`;
              });
            }
          }

          if (activeLeadIdx !== lyricsActiveIdx) {
            lyricsActiveIdx = activeLeadIdx;
            if (activeLeadIdx >= 0 && lyricsAutoScroll && Date.now() > lyricsUserScrollPauseUntil) {
              const target = timelineItems[activeLeadIdx].el;
              const focusFrac = drawer.classList.contains('arsound-lyrics-drawer--mobile-layer') ? 0.40 : 0.34;
              body.scrollTo({ top: Math.max(0, target.offsetTop - body.clientHeight * focusFrac), behavior: 'smooth' });
            }
          }
          if (lyricsPlayBarEl) syncLyricsPlayBar();
          lyricsRafId = requestAnimationFrame(renderFrame);
        };
        lyricsRafId = requestAnimationFrame(renderFrame);
      } else if (data.plain) {
        body.dataset.lyricsType = 'Static';
        const wrap = document.createElement('div');
        wrap.className = 'sl-scrollStatic';
        wrap.dataset.lyricsType = 'Static';
        const rtlRe = /[\u0591-\u07FF\uFB1D-\uFDFD\uFE70-\uFEFC]/;
        const lines = String(data.plain).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        for (const text of lines) {
          const lineEl = document.createElement('div');
          lineEl.className = `sl-line-static${rtlRe.test(text) ? ' is-rtl' : ''}`;
          lineEl.textContent = text;
          wrap.appendChild(lineEl);
        }
        appendCreditsBlock(wrap, data);
        body.innerHTML = '';
        body.appendChild(wrap);
      } else {
        body.innerHTML = '<div class="arsound-lyrics-state">Текст не найден</div>';
      }
    } catch (err) {
      if (seq !== lyricsFetchSeq) return;
      body.innerHTML = '<div class="arsound-lyrics-state"></div>';
      body.querySelector('.arsound-lyrics-state').textContent = err.message;
    }
  }

  function toggleLyricsDrawer() {
    if (lyricsDrawerEl?.classList.contains('m-visible')) {
      closeLyricsDrawer();
      return;
    }
    const info = getPlayingTrackInfo();
    if (!info) {
      showToast('Сейчас ничего не играет', true);
      return;
    }
    if (isMobileWeb() && !getOpenMobileFullPlayer()) {
      const opener = document.querySelector('[class*="MiniPlayer_MiniPlayerLink"]');
      if (opener) {
        pendingMobileLyricsOpen = true;
        opener.click();
        return;
      }
    }
    pendingMobileLyricsOpen = false;
    const drawer = ensureLyricsDrawer();
    void drawer.offsetWidth;
    drawer.classList.add('m-visible');
    mountLyricsDrawer(drawer);
    syncDrawerInkVars(drawer);
    setLyricsButtonActive(true);
    loadLyricsForCurrentTrack(info.url !== lyricsLoadedUrl);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (document.querySelector('.arsound-wave-modal')) return;
    if (lyricsDrawerEl?.classList.contains('m-visible')) closeLyricsDrawer();
  });

  // --- SoundCloud PC DOM Injectors (verified from sc-source-pc) ---
  function injectHeaderNav() {
    // 1. Left nav: nav.header__navWrapper ul.header__navMenu
    const leftNav = document.querySelector('nav.header__navWrapper ul.header__navMenu');
    if (leftNav && !leftNav.querySelector('.arsound-nav-wave-li')) {
      const li = document.createElement('li');
      li.className = 'arsound-nav-wave-li';
      const a = document.createElement('a');
      a.className = 'header__navMenuItem sc-mr-1x';
      a.href = '#arsound-wave';
      a.textContent = 'Моя волна';
      a.addEventListener('click', (e) => {
        e.preventDefault();
        openMyWave();
      });
      li.appendChild(a);
      const homeLi = leftNav.querySelector('a[data-menu-name="home"]')?.parentElement;
      if (homeLi?.nextSibling) leftNav.insertBefore(li, homeLi.nextSibling);
      else leftNav.appendChild(li);
    }

    // 2. Right header: Arsound settings button before .header__userNav
    const rightHeader = document.querySelector('.header__right');
    if (rightHeader && !rightHeader.querySelector('.arsound-header-settings-btn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'arsound-header-pill arsound-header-settings-btn';
      btn.innerHTML = `${window.__ARSOUND_LOGO_SVG__ ? window.__ARSOUND_LOGO_SVG__(15, 'var(--special-color, #4C9BFF)', 'currentColor', 34) : ''}<span>Arsound</span>`;
      btn.addEventListener('click', () => openArsoundSettings());
      const userNav = rightHeader.querySelector('.header__userNav');
      if (userNav) rightHeader.insertBefore(btn, userNav);
      else rightHeader.prepend(btn);
    }

    // 3. Native SoundCloud /settings tabs (ul.settingsMain__tabs.g-tabs)
    const settingsTabs = document.querySelector('ul.settingsMain__tabs.g-tabs');
    if (settingsTabs && !settingsTabs.querySelector('.arsound-native-settings-tab')) {
      const li = document.createElement('li');
      li.className = 'g-tabs-item arsound-native-settings-tab';
      const a = document.createElement('a');
      a.className = 'g-tabs-link';
      a.href = '#arsound-settings';
      a.textContent = 'Arsound';
      a.addEventListener('click', (e) => {
        e.preventDefault();
        openArsoundSettings();
      });
      li.appendChild(a);
      settingsTabs.appendChild(li);
    }

    // 4. SoundCloud "..." moreMenu dropdown: add Arsound right above Settings
    const moreMenu = document.querySelector('.headerMenu.moreMenu');
    if (moreMenu && !moreMenu.querySelector('.arsound-more-menu-item')) {
      const settingsLink = moreMenu.querySelector('a.outgoing-settings, a[href="/settings"]');
      const targetList = settingsLink?.closest('ul') || moreMenu.querySelector('ul:last-of-type');
      if (targetList) {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.className = 'headerMenu__link moreMenu__link arsound-more-menu-item';
        a.href = '#arsound-settings';
        a.style.cssText = 'display:flex;align-items:center;gap:6px;color:var(--special-color,var(--as-accent,#ff5500));';
        a.innerHTML = `${window.__ARSOUND_LOGO_SVG__ ? window.__ARSOUND_LOGO_SVG__(14, 'var(--special-color, #4C9BFF)', 'currentColor', 36) : ''}<span>Arsound</span>`;
        a.addEventListener('click', (e) => {
          e.preventDefault();
          openArsoundSettings();
        });
        li.appendChild(a);
      if (settingsLink?.parentElement) targetList.insertBefore(li, settingsLink.parentElement);
      else targetList.prepend(li);
      }
    }

    // 5. Mobile Web (m.soundcloud.com): clean embedding in /settings, /you/library, and bottom NavBar tail
    const mobileNavList = document.querySelector('nav[class*="NavBar_NavBarContainer"] ul[class*="NavBar_NavBarList"]');
    if (
      mobileNavList &&
      mobileNavList.querySelector('a[href$="/search"]') &&
      mobileNavList.querySelector('a[href$="/you/library"]') &&
      !mobileNavList.querySelector('.arsound-mobile-wave-li')
    ) {
      const sampleLi = mobileNavList.querySelector('a[href$="/discover"]')?.closest('li') || mobileNavList.querySelector('li');
      const sampleLink = sampleLi?.querySelector('a');
      const sampleTitle = sampleLi?.querySelector('p');
      const li = document.createElement('li');
      li.className = `${sampleLi?.className || ''} arsound-mobile-wave-li`.trim();
      const a = document.createElement('a');
      a.className = sampleLink?.className || '';
      a.href = '#arsound-wave';
      a.innerHTML = `
        <svg height="24" width="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="color:var(--secondary-color, currentColor);">
          <path fill="currentColor" d="M7 18h2V6H7v12zm4 4h2V2h-2v20zm-8-8h2v-4H3v4zm12 4h2V6h-2v12zm4-8v4h2v-4h-2z"/>
        </svg>
        <p class="${sampleTitle?.className || ''}">Волна</p>
      `;
      a.addEventListener('click', (e) => {
        e.preventDefault();
        openMyWave();
      });
      li.appendChild(a);
      // Append strictly at the end so React's Home / Feed / Search / Library indices are untouched
      mobileNavList.appendChild(li);
    }

    if (isMobileWeb() && (location.pathname === '/settings' || location.pathname === '/you/library')) {
      const menuList = document.querySelector('main ul[class*="List_VerticalList"]');
      const sampleItem = menuList?.querySelector('a[class*="NavMenu_MenuItem"]');
      if (menuList && sampleItem && !menuList.querySelector('.arsound-mobile-settings-li')) {
        const sampleContent = sampleItem.querySelector('[class*="NavMenu_MenuItemContent"]');
        const chevron = '<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path fill="currentColor" d="m9.47 6.53 5.47 5.47-5.47 5.47 1.06 1.06L17.06 12 10.53 5.47 9.47 6.53Z"/></svg>';

        if (location.pathname === '/you/library') {
          const wLi = document.createElement('li');
          wLi.style.cssText = 'margin-top: 8px; margin-left: 0px; padding-right: 0px;';
          wLi.className = 'arsound-mobile-wave-menu-li';
          wLi.innerHTML = `<a class="${sampleItem.className}" href="#arsound-wave"><div class="${sampleContent?.className || ''}" style="display:flex;align-items:center;gap:8px;">${MI_WAVE}<span>Моя волна</span></div>${chevron}</a>`;
          wLi.querySelector('a').addEventListener('click', (e) => { e.preventDefault(); openMyWave(); });
          menuList.appendChild(wLi);
        }

        const sLi = document.createElement('li');
        sLi.style.cssText = 'margin-top: 8px; margin-left: 0px; padding-right: 0px;';
        sLi.className = 'arsound-mobile-settings-li';
        const logoHtml = window.__ARSOUND_LOGO_SVG__ ? window.__ARSOUND_LOGO_SVG__(16, 'var(--special-color, #4C9BFF)', 'currentColor', 36) : '';
        const targetHref = location.pathname === '/settings' ? '#arsound' : 'https://m.soundcloud.com/settings#arsound';
        sLi.innerHTML = `<a class="${sampleItem.className}" href="${targetHref}"><div class="${sampleContent?.className || ''}" style="display:flex;align-items:center;gap:8px;color:var(--special-color,var(--as-accent,#ff5500));">${logoHtml}<span>Arsound</span></div>${chevron}</a>`;
        sLi.querySelector('a').addEventListener('click', (e) => {
          if (location.pathname === '/settings') {
            e.preventDefault();
            history.replaceState(null, '', '/settings#arsound');
            openArsoundSettings();
          }
        });
        menuList.appendChild(sLi);
      }

      if (location.pathname === '/settings' && location.hash === '#arsound' && !document.getElementById('arsound-settings-page')) {
        openArsoundSettings();
      }
    }
  }

  const MI_HEART_BROKEN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M16.5 3c-.96 0-1.9.25-2.73.69L12 9h3l-3 10 1-9h-3l1.54-5.39C10.47 3.61 9.01 3 7.5 3 4.42 3 2 5.42 2 8.5c0 4.13 4.16 7.18 10 12.5 5.47-4.94 10-8.26 10-12.5C22 5.42 19.58 3 16.5 3z"/></svg>';
  const MI_SPEED = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M20.38 8.57l-1.23 1.85a8 8 0 0 1-.22 7.58H5.07A8 8 0 0 1 15.58 6.85l1.85-1.23A10 10 0 0 0 3.35 19a2 2 0 0 0 1.72 1h13.85a2 2 0 0 0 1.74-1 10 10 0 0 0-.27-10.44zm-9.79 6.84a2 2 0 0 0 2.83 0l5.66-8.49-8.49 5.66a2 2 0 0 0 0 2.83z"/></svg>';
  const MI_LYRICS = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M14 9c0-2.04 1.24-3.79 3-4.57V4c0-1.1-.9-2-2-2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h9c1.1 0 2-.9 2-2v-2.42c-1.76-.78-3-2.53-3-4.58zm-8 5v-2h3v2H6zm0-3V9h7v2H6zm0-3V6h7v2H6zm14-1.82c-.31-.11-.65-.18-1-.18-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3V3h2V1h-4v5.18z"/></svg>';
  const MI_DOWNLOAD = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>';
  const MI_WAVE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M7 18h2V6H7v12zm4 4h2V2h-2v20zm-8-8h2v-4H3v4zm12 4h2V6h-2v12zm4-8v4h2v-4h-2z"/></svg>';

  let fxPopoverEl = null;

  function isFxActive(s = currentSettings) {
    if (!s) return false;
    return (s.versionSpeed && s.versionSpeed !== 'normal') || Number(s.reverbLevel || 0) > 0 || Number(s.bassBoostLevel || 0) > 0;
  }

  function syncFxButtonState() {
    const active = isFxActive();
    document.querySelectorAll('.arsound-player-fx').forEach((btn) => {
      btn.classList.toggle('sc-button-selected', active);
    });
  }

  async function saveFxPatch(patch) {
    const next = await rpc('ARSOUND_UPDATE_SETTINGS', patch);
    currentSettings = next;
    window.__ARSOUND_APPLY_THEME__?.(next);
    postToPage('ARSOUND_SYNC_STATE', { settings: next, dislikedIds: currentDislikedIds });
    syncFxButtonState();
    return next;
  }

  function toggleFxPopover() {
    if (fxPopoverEl && document.contains(fxPopoverEl)) {
      fxPopoverEl.remove();
      fxPopoverEl = null;
      return;
    }
    const pop = document.createElement('div');
    pop.id = 'arsound-fx-popover';
    pop.className = 'arsound-fx-popover';

    const render = () => {
      const s = currentSettings || {};
      const spd = s.versionSpeed || 'normal';
      const rev = Number(s.reverbLevel || 0);
      const bass = Number(s.bassBoostLevel || 0);
      const sup = Number(s.speedUpPercent || 125);
      const slp = Number(s.slowedPercent || 85);
      pop.innerHTML = `
        <div class="as-fx-head">
          <span>Версия трека и эффекты</span>
          <button type="button" class="arsound-icon-btn as-fx-close" style="width:24px;height:24px;font-size:12px;">✕</button>
        </div>
        <div class="as-fx-label">Скорость и тон</div>
        <div class="as-fx-row">
          <button type="button" class="as-theme-chip${spd === 'slowed' ? ' active' : ''}" data-spd="slowed">Slowed</button>
          <button type="button" class="as-theme-chip${spd === 'normal' ? ' active' : ''}" data-spd="normal">Обычная</button>
          <button type="button" class="as-theme-chip${spd === 'speed_up' ? ' active' : ''}" data-spd="speed_up">Speed up</button>
        </div>
        ${spd !== 'normal' ? `
          <div class="as-fx-row" style="margin-top:4px;">
            ${(spd === 'speed_up' ? [115, 120, 125, 130, 140] : [75, 80, 85, 90])
              .map((p) => `<button type="button" class="as-theme-chip${(spd === 'speed_up' ? sup : slp) === p ? ' active' : ''}" data-pct="${p}">${(p / 100).toFixed(2)}x</button>`)
              .join('')}
          </div>
        ` : ''}
        <div class="as-fx-label">Bass boost</div>
        <div class="as-fx-row">
          ${['Выкл', 'Слабый', 'Средний', 'Сильный'].map((t, i) => `<button type="button" class="as-theme-chip${bass === i ? ' active' : ''}" data-bass="${i}">${t}</button>`).join('')}
        </div>
        <div class="as-fx-label">Reverb</div>
        <div class="as-fx-row">
          ${['Выкл', 'Слабый', 'Средний', 'Сильный'].map((t, i) => `<button type="button" class="as-theme-chip${rev === i ? ' active' : ''}" data-rev="${i}">${t}</button>`).join('')}
        </div>
      `;
      pop.querySelector('.as-fx-close').addEventListener('click', () => {
        pop.remove();
        fxPopoverEl = null;
      });
      pop.querySelectorAll('[data-spd]').forEach((b) => b.addEventListener('click', async () => {
        await saveFxPatch({ versionSpeed: b.dataset.spd });
        render();
      }));
      pop.querySelectorAll('[data-pct]').forEach((b) => b.addEventListener('click', async () => {
        const key = (currentSettings?.versionSpeed || 'normal') === 'speed_up' ? 'speedUpPercent' : 'slowedPercent';
        await saveFxPatch({ [key]: Number(b.dataset.pct) });
        render();
      }));
      pop.querySelectorAll('[data-bass]').forEach((b) => b.addEventListener('click', async () => {
        await saveFxPatch({ bassBoostLevel: Number(b.dataset.bass) });
        render();
      }));
      pop.querySelectorAll('[data-rev]').forEach((b) => b.addEventListener('click', async () => {
        await saveFxPatch({ reverbLevel: Number(b.dataset.rev) });
        render();
      }));
    };

    render();
    const pcWrap = document.querySelector('.playControls__wrapper');
    if (pcWrap) {
      pcWrap.appendChild(pop);
    } else {
      pop.classList.add('arsound-fx-popover--mobile');
      document.body.appendChild(pop);
    }
    fxPopoverEl = pop;
  }

  document.addEventListener('pointerdown', (e) => {
    if (!fxPopoverEl) return;
    if (!e.target.closest('#arsound-fx-popover') && !e.target.closest('.arsound-player-fx')) {
      fxPopoverEl.remove();
      fxPopoverEl = null;
    }
  });

  function injectPlaybackBadgeButtons() {
    const actions = document.querySelector('.playbackSoundBadge__actions');
    if (!actions) return;

    if (currentSettings?.dislikeEnabled !== false && !actions.querySelector('.arsound-player-dislike')) {
      const dis = document.createElement('button');
      dis.type = 'button';
      dis.className = 'sc-button-secondary sc-mr-1x sc-button sc-button-small sc-button-icon sc-button-responsive arsound-player-dislike';
      dis.title = 'Не нравится — не рекомендовать';
      dis.innerHTML = `<div>${MI_HEART_BROKEN}</div>`;
      dis.addEventListener('click', handleDislikeCurrent);
      actions.appendChild(dis);
    }

    if (!actions.querySelector('.arsound-player-fx')) {
      const fx = document.createElement('button');
      fx.type = 'button';
      fx.className = `sc-button-secondary sc-mr-1x sc-button sc-button-small sc-button-icon sc-button-responsive arsound-player-fx${isFxActive() ? ' sc-button-selected' : ''}`;
      fx.title = 'Версии трека: Speed up, Slowed, Bass boost, Reverb';
      fx.innerHTML = `<div>${MI_SPEED}</div>`;
      fx.addEventListener('click', toggleFxPopover);
      actions.appendChild(fx);
    } else {
      syncFxButtonState();
    }

    if (currentSettings?.lyricsEnabled !== false && !actions.querySelector('.arsound-player-lyrics')) {
      const lyr = document.createElement('button');
      lyr.type = 'button';
      const isOpen = Boolean(lyricsDrawerEl?.classList.contains('m-visible'));
      lyr.className = `sc-button-secondary sc-button sc-button-small sc-button-icon sc-button-responsive arsound-player-lyrics${isOpen ? ' sc-button-selected' : ''}`;
      lyr.setAttribute('aria-pressed', isOpen ? 'true' : 'false');
      lyr.title = 'Текст песни (SpicyLyrics / LRCLIB / Яндекс Музыка)';
      lyr.innerHTML = `<div>${MI_LYRICS}</div>`;
      lyr.addEventListener('click', toggleLyricsDrawer);
      actions.appendChild(lyr);
    }
  }

  function injectMobilePlayerButtons() {
    if (!isMobileWeb()) return null;

    const fullPlayer = getOpenMobileFullPlayer();

    // 1. Mobile MiniPlayer tools portal on document.body (never mutating React's miniplayer-controls children)
    const miniPlayer = document.querySelector('[data-testid="miniplayer"]');
    const miniControls = document.querySelector('[data-testid="miniplayer-controls"], [class*="MiniPlayer_MiniPlayerControls"]');
    const miniRect = miniPlayer ? miniPlayer.getBoundingClientRect() : null;
    const mcRect = miniControls ? miniControls.getBoundingClientRect() : null;
    const miniVisible = !fullPlayer && miniPlayer && miniRect && miniRect.height > 10 && !miniPlayer.className.includes('MiniPlayer_MiniPlayerHidden__');

    let miniPortal = document.getElementById('arsound-mobile-mini-tools');
    if (miniVisible && mcRect && mcRect.height > 0) {
      if (!miniPortal) {
        miniPortal = document.createElement('div');
        miniPortal.id = 'arsound-mobile-mini-tools';
        miniPortal.className = 'arsound-mobile-mini-tools';

        const fx = document.createElement('button');
        fx.type = 'button';
        fx.className = 'arsound-mobile-icon-btn arsound-player-fx';
        fx.title = 'Скорость / Бас / Реверб';
        fx.innerHTML = MI_SPEED;
        fx.addEventListener('click', (e) => { e.stopPropagation(); toggleFxPopover(); });
        miniPortal.appendChild(fx);

        const lyr = document.createElement('button');
        lyr.type = 'button';
        lyr.className = 'arsound-mobile-icon-btn arsound-player-lyrics';
        lyr.title = 'Текст песни';
        lyr.innerHTML = MI_LYRICS;
        lyr.addEventListener('click', (e) => { e.stopPropagation(); toggleLyricsDrawer(); });
        miniPortal.appendChild(lyr);

        document.body.appendChild(miniPortal);
      }
      const lyrBtn = miniPortal.querySelector('.arsound-player-lyrics');
      if (lyrBtn) {
        const showLyr = currentSettings?.lyricsEnabled !== false;
        lyrBtn.style.display = showLyr ? '' : 'none';
        const isOpen = Boolean(lyricsDrawerEl?.classList.contains('m-visible'));
        lyrBtn.classList.toggle('sc-button-selected', isOpen);
        lyrBtn.setAttribute('aria-pressed', isOpen ? 'true' : 'false');
      }
      miniPortal.style.display = 'inline-flex';
      miniPortal.style.left = `${Math.max(8, Math.round(mcRect.left - 70))}px`;
      miniPortal.style.top = `${Math.round(miniRect.top + (miniRect.height - 34) / 2)}px`;
      syncFxButtonState();
    } else if (miniPortal) {
      miniPortal.style.display = 'none';
    }

    // 2. Mobile FullPlayer action bar portal on document.body (never mutating React's FullPlayerActions)
    let fullBar = document.getElementById('arsound-mobile-full-actions');
    if (fullPlayer) {
      if (!fullBar) {
        fullBar = document.createElement('div');
        fullBar.id = 'arsound-mobile-full-actions';
        fullBar.className = 'arsound-mobile-full-actions';

        const dis = document.createElement('button');
        dis.type = 'button';
        dis.className = 'arsound-player-dislike arsound-mobile-full-act';
        dis.title = 'Не нравится';
        dis.innerHTML = `${MI_HEART_BROKEN}<span class="arsound-mobile-eng-lbl">Скрыть</span>`;
        dis.addEventListener('click', (e) => { e.stopPropagation(); handleDislikeCurrent(); });
        fullBar.appendChild(dis);

        const fx = document.createElement('button');
        fx.type = 'button';
        fx.className = 'arsound-player-fx arsound-mobile-full-act';
        fx.title = 'Скорость / Бас / Реверб';
        fx.innerHTML = `${MI_SPEED}<span class="arsound-mobile-eng-lbl">FX</span>`;
        fx.addEventListener('click', (e) => { e.stopPropagation(); toggleFxPopover(); });
        fullBar.appendChild(fx);

        const lyr = document.createElement('button');
        lyr.type = 'button';
        lyr.className = 'arsound-player-lyrics arsound-mobile-full-act';
        lyr.title = 'Текст песни';
        lyr.innerHTML = `${MI_LYRICS}<span class="arsound-mobile-eng-lbl">Текст</span>`;
        lyr.addEventListener('click', (e) => { e.stopPropagation(); toggleLyricsDrawer(); });
        fullBar.appendChild(lyr);

        const dl = document.createElement('button');
        dl.type = 'button';
        dl.className = 'arsound-dl-fullplayer arsound-mobile-full-act';
        dl.title = 'Скачать трек';
        dl.innerHTML = `${MI_DOWNLOAD}<span class="arsound-mobile-eng-lbl">Скачать</span>`;
        dl.addEventListener('click', (e) => {
          e.stopPropagation();
          const info = getPlayingTrackInfo();
          if (info && !info.syntheticUrl) handleDownloadTrack(info.url, dl);
          else showToast('Откройте страницу трека для скачивания', true);
        });
        fullBar.appendChild(dl);

        document.body.appendChild(fullBar);
      }

      const disBtn = fullBar.querySelector('.arsound-player-dislike');
      if (disBtn) disBtn.style.display = currentSettings?.dislikeEnabled !== false ? '' : 'none';
      const lyrBtn = fullBar.querySelector('.arsound-player-lyrics');
      if (lyrBtn) {
        lyrBtn.style.display = currentSettings?.lyricsEnabled !== false ? '' : 'none';
        const isOpen = Boolean(lyricsDrawerEl?.classList.contains('m-visible'));
        lyrBtn.classList.toggle('sc-button-selected', isOpen);
        lyrBtn.setAttribute('aria-pressed', isOpen ? 'true' : 'false');
      }
      fullBar.style.display = 'inline-flex';
      const box = getMobileFullViewportBox(fullPlayer);
      const nativeActions = fullPlayer.querySelector('[class*="FullPlayer_FullPlayerActions__"]');
      const actRect = nativeActions ? nativeActions.getBoundingClientRect() : null;
      const actsHeight = nativeActions?.offsetHeight || actRect?.height || 44;
      // Anchor to settled bottom (16px footer margin + action row height + 14px gap) so opening transform never shifts it offscreen
      const bottomPx = Math.max(76, Math.round((window.innerHeight - box.bottom) + actsHeight + 36));
      fullBar.style.left = `${Math.round(box.left + box.width / 2)}px`;
      fullBar.style.bottom = `${bottomPx}px`;
      if (!mobilePortalResyncTimer) {
        mobilePortalResyncTimer = setTimeout(() => {
          mobilePortalResyncTimer = null;
          scheduleInject();
        }, 720);
      }
      syncFxButtonState();
      return fullBar;
    } else if (fullBar) {
      fullBar.style.display = 'none';
    }
    return null;
  }

  function injectHeroAndRowButtons() {
    // Track / Playlist hero engagement actions
    const heroGroups = document.querySelectorAll('.listenEngagement__actions .sc-button-group, .fullHero__foreground .sc-button-group');
    for (const group of heroGroups) {
      if (group.querySelector('.arsound-dl-hero')) continue;
      const isPlaylist = location.pathname.includes('/sets/') || location.pathname.includes('/likes');
      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'sc-button-secondary sc-button sc-button-medium sc-button-responsive arsound-dl-hero';
      dlBtn.innerHTML = `<div>${MI_DOWNLOAD}</div><span class="sc-button-label">${isPlaylist ? 'Скачать плейлист' : 'Скачать файл'}</span>`;
      dlBtn.addEventListener('click', () => (isPlaylist ? handleDownloadPlaylist(location.href) : handleDownloadTrack(location.href, dlBtn)));
      group.appendChild(dlBtn);

      if (!isPlaylist) {
        const wBtn = document.createElement('button');
        wBtn.type = 'button';
        wBtn.className = 'sc-button-secondary sc-button sc-button-medium sc-button-responsive';
        wBtn.innerHTML = `<div>${MI_WAVE}</div><span class="sc-button-label">Волна по треку</span>`;
        wBtn.addEventListener('click', () => openMyWave(location.href));
        group.appendChild(wBtn);
      }
    }

    // Artist profile page (.userInfoBar__buttons)
    const userBtns = document.querySelectorAll('.userInfoBar__buttons');
    for (const bar of userBtns) {
      if (bar.querySelector('.arsound-artist-wave')) continue;
      const targetGroup = bar.querySelector('.sc-button-group') || bar;
      const nameEl = document.querySelector('.profileHeaderInfo__userName');
      const artistName = nameEl?.textContent?.trim() || location.pathname.split('/').filter(Boolean)[0] || '';
      if (!artistName) continue;
      const wBtn = document.createElement('button');
      wBtn.type = 'button';
      wBtn.className = 'sc-button-secondary sc-button sc-button-medium sc-button-responsive arsound-artist-wave';
      wBtn.innerHTML = `<div>${MI_WAVE}</div><span class="sc-button-label">Волна по артисту</span>`;
      wBtn.addEventListener('click', () => openMyWave(null, { name: artistName, url: location.origin + '/' + location.pathname.split('/').filter(Boolean)[0] }));
      targetGroup.appendChild(wBtn);
    }

    // Track rows (Playlists / Your Playback / Stream / Search)
    const rowActions = document.querySelectorAll('.trackItem .trackItem__actions .sc-button-group, .sound__soundActions .sc-button-group');
    for (const group of rowActions) {
      if (group.querySelector('.arsound-dl-row')) continue;
      const row = group.closest('.trackItem, .sound, .soundList__item, .searchList__item');
      const link = row?.querySelector('a.trackItem__trackTitle, a.soundTitle__title');
      if (!link) continue;
      const url = new URL(link.href, location.origin).toString();
      const dl = document.createElement('button');
      dl.type = 'button';
      dl.className = 'sc-button-secondary sc-button sc-button-small sc-button-icon sc-button-responsive arsound-dl-row';
      dl.title = 'Скачать (Arsound)';
      dl.innerHTML = `<div>${MI_DOWNLOAD}</div>`;
      dl.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (url.includes('/sets/')) handleDownloadPlaylist(url);
        else handleDownloadTrack(url, dl);
      });
      group.appendChild(dl);
    }

    // Discover tiles (.playableTile__actions)
    const tileActions = document.querySelectorAll('.playableTile .playableTile__actions');
    for (const act of tileActions) {
      if (act.querySelector('.arsound-dl-tile')) continue;
      const tile = act.closest('.playableTile');
      const link = tile?.querySelector('a.playableTile__artworkLink, a.sc-link-primary');
      if (!link) continue;
      const url = new URL(link.href, location.origin).toString();
      const dl = document.createElement('button');
      dl.type = 'button';
      dl.className = 'playableTile__actionButton sc-button sc-button-small sc-button-icon arsound-dl-tile';
      dl.title = 'Скачать (Arsound)';
      dl.innerHTML = `<div>${MI_DOWNLOAD}</div>`;
      dl.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (url.includes('/sets/')) handleDownloadPlaylist(url);
        else handleDownloadTrack(url, dl);
      });
      act.appendChild(dl);
    }

    // Mobile Web (m.soundcloud.com) track / playlist page engagement bar
    const mobileHeaderInfo = document.querySelector('[class*="PlayableHeader_Information"]');
    if (mobileHeaderInfo) {
      const parentCol = mobileHeaderInfo.parentElement;
      if (parentCol && !parentCol.querySelector('.arsound-mobile-hero-bar')) {
        const bar = document.createElement('div');
        bar.className = 'arsound-mobile-hero-bar';
        const isPl = location.pathname.includes('/sets/') || location.pathname.includes('/likes');
        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'as-theme-chip arsound-dl-hero';
        dlBtn.innerHTML = `${MI_DOWNLOAD}<span>${isPl ? 'Скачать плейлист' : 'Скачать файл'}</span>`;
        dlBtn.addEventListener('click', () => (isPl ? handleDownloadPlaylist(location.href) : handleDownloadTrack(location.href, dlBtn)));
        bar.appendChild(dlBtn);

        if (!isPl) {
          const wBtn = document.createElement('button');
          wBtn.type = 'button';
          wBtn.className = 'as-theme-chip';
          wBtn.innerHTML = `${MI_WAVE}<span>Волна по треку</span>`;
          wBtn.addEventListener('click', () => openMyWave(location.href));
          bar.appendChild(wBtn);
        }
        mobileHeaderInfo.insertAdjacentElement('afterend', bar);
      }
    }

    // Mobile Web track list cells (likes / feed / playlists / search): inline download icon
    for (const cell of document.querySelectorAll('[data-testid="cell-entity"]')) {
      const link = cell.querySelector('a[data-testid="cell-entity-link"]');
      if (!link?.href || cell.querySelector('.arsound-mobile-cell-dl')) continue;
      const u = new URL(link.href, location.origin).toString();
      if (!u.includes('soundcloud.com/')) continue;
      const dl = document.createElement('button');
      dl.type = 'button';
      dl.className = 'arsound-mobile-cell-dl';
      dl.title = 'Скачать (Arsound)';
      dl.innerHTML = MI_DOWNLOAD;
      dl.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (u.includes('/sets/')) handleDownloadPlaylist(u);
        else handleDownloadTrack(u, dl);
      });
      cell.appendChild(dl);
    }
  }

  const ytmPreviewAudio = new Audio();
  function injectYtMusicSearchSwitch() {
    if (!location.pathname.startsWith('/search')) return;
    const host = document.querySelector('.l-main .l-content') || document.querySelector('[class*="LayoutWrapper_AppBodyMain"]');
    if (!host || host.querySelector('.arsound-search-switch')) return;

    const bar = document.createElement('div');
    bar.className = 'arsound-search-switch';
    bar.innerHTML = `
      <span style="font-size:12px;color:var(--as-muted,#999);">Источник:</span>
      <button class="as-theme-chip active" data-m="sc">SoundCloud</button>
      <button class="as-theme-chip" data-m="ytm">Arsound (YouTube Music)</button>
    `;

    const ytmBox = document.createElement('div');
    ytmBox.className = 'arsound-ytm-results';
    ytmBox.style.display = 'none';

    host.prepend(ytmBox);
    host.prepend(bar);

    const scBtn = bar.querySelector('[data-m="sc"]');
    const ytmBtn = bar.querySelector('[data-m="ytm"]');

    scBtn.addEventListener('click', () => {
      scBtn.classList.add('active');
      ytmBtn.classList.remove('active');
      ytmBox.style.display = 'none';
      const orig = host.querySelector('.searchList, .lazyLoadingList, [class*="Tabs_TabContainer"]');
      if (orig) orig.style.display = '';
    });

    ytmBtn.addEventListener('click', async () => {
      ytmBtn.classList.add('active');
      scBtn.classList.remove('active');
      const orig = host.querySelector('.searchList, .lazyLoadingList, [class*="Tabs_TabContainer"]');
      if (orig) orig.style.display = 'none';
      ytmBox.style.display = 'flex';

      const q = new URLSearchParams(location.search).get('q') || '';
      if (!q) {
        ytmBox.innerHTML = '<div style="padding:12px;color:#888;">Введите запрос в поиск</div>';
        return;
      }
      ytmBox.innerHTML = '<div style="padding:12px;color:#888;">Ищем в YouTube Music...</div>';
      try {
        const tracks = await rpc('ARSOUND_YTM_SEARCH', { query: q });
        ytmBox.innerHTML = '';
        if (!tracks.length) {
          ytmBox.innerHTML = '<div style="padding:12px;color:#888;">Ничего не найдено</div>';
          return;
        }
        for (const t of tracks) {
          const row = document.createElement('div');
          row.className = 'as-mv-track';
          row.style.cssText = 'background:var(--as-surface,#18181c);border-radius:10px;padding:8px 12px;';
          row.innerHTML = `
            <div class="as-mv-art" style="background-image:url('${t.thumbnail}')"></div>
            <div class="as-mv-meta">
              <div class="as-mv-t"></div>
              <div class="as-mv-a"></div>
            </div>
            <button class="arsound-btn arsound-btn--icon ytm-play">▶</button>
            <button class="arsound-btn arsound-btn--icon ytm-dl">↓ .m4a</button>
          `;
          row.querySelector('.as-mv-t').textContent = t.title;
          row.querySelector('.as-mv-a').textContent = `${t.artist}${t.durationText ? ' · ' + t.durationText : ''}`;
          row.querySelector('.ytm-play').addEventListener('click', async (e) => {
            const btn = e.currentTarget;
            if (!ytmPreviewAudio.paused && ytmPreviewAudio.dataset.id === t.videoId) {
              ytmPreviewAudio.pause();
              btn.textContent = '▶';
              return;
            }
            btn.textContent = '⏳';
            try {
              const stream = await rpc('ARSOUND_YTM_STREAM', { videoId: t.videoId });
              ytmPreviewAudio.src = stream.url;
              ytmPreviewAudio.dataset.id = t.videoId;
              await ytmPreviewAudio.play();
              btn.textContent = '⏸';
            } catch (err) {
              btn.textContent = '▶';
              showToast(err.message, true);
            }
          });
          row.querySelector('.ytm-dl').addEventListener('click', async (e) => {
            const btn = e.currentTarget;
            btn.disabled = true;
            btn.textContent = '⏳';
            try {
              const res = await rpc('ARSOUND_YTM_DOWNLOAD', { track: t });
              showToast(`Скачано: ${res.filename}`);
            } catch (err) {
              showToast(err.message, true);
            } finally {
              btn.disabled = false;
              btn.textContent = '↓ .m4a';
            }
          });
          ytmBox.appendChild(row);
        }
      } catch (err) {
        ytmBox.innerHTML = `<div style="padding:12px;color:#ff4757;">${err.message}</div>`;
      }
    });
  }

  let rafPending = false;
  let lastInjectMs = 0;
  function scheduleInject(mutations) {
    if (Array.isArray(mutations) && mutations.length) {
      const onlyInternal = mutations.every((m) => {
        const t = m.target;
        if (m.type === 'attributes' && t === document.documentElement) return true;
        return t?.closest?.('#arsound-lyrics-drawer, #arsound-settings-modal, #arsound-settings-page, #arsound-fx-popover, .arsound-wave-modal, #arsound-lyrics-playbar, #arsound-mobile-mini-tools, #arsound-mobile-full-actions');
      });
      if (onlyInternal) return;
    }
    if (rafPending) return;
    const now = performance.now();
    if (now - lastInjectMs < 80) {
      rafPending = true;
      setTimeout(() => {
        rafPending = false;
        scheduleInject();
      }, 80);
      return;
    }
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      lastInjectMs = performance.now();
      injectHeaderNav();
      injectPlaybackBadgeButtons();
      injectMobilePlayerButtons();
      injectHeroAndRowButtons();
      injectYtMusicSearchSwitch();
      ensureQueueDraggable();
      if (pendingMobileLyricsOpen && getOpenMobileFullPlayer()) {
        pendingMobileLyricsOpen = false;
        toggleLyricsDrawer();
      } else if (lyricsDrawerEl?.classList.contains('m-visible') || document.documentElement.hasAttribute('data-arsound-lyrics-open')) {
        mountLyricsDrawer(lyricsDrawerEl);
      }
    });
  }

  new MutationObserver((muts) => scheduleInject(muts)).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class']
  });
  window.addEventListener('resize', () => scheduleInject(), { passive: true });
  syncState().then(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('arsound') === 'settings') {
      params.delete('arsound');
      const clean = `${location.pathname}${params.toString() ? `?${params.toString()}` : ''}${location.hash}`;
      history.replaceState(null, '', clean);
      openArsoundSettings();
    }
  });
  scheduleInject();
})();
