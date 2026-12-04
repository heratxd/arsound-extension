(() => {
  if (window.__ARSOUND_INTERCEPTOR_INSTALLED__) return;
  window.__ARSOUND_INTERCEPTOR_INSTALLED__ = true;

  const state = {
    settings: {
      blockPlaybackAds: true,
      hideSubscriptionOffers: true,
      telemetryEnabled: false,
      hideFeedReposts: false,
      duplicateFilter: true,
      mergeEditedVersions: false,
      dislikeEnabled: true,
      versionSpeed: 'normal',
      slowedPercent: 85,
      speedUpPercent: 125,
      reverbLevel: 0,
      bassBoostLevel: 0,
      loudnessNormalization: false,
      eqEnabled: false,
      eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 10].fill(0),
      eqPreampDb: 0,
    },
    dislikedIds: new Set(),
    clientId: null,
    oauthToken: null,
  };

  function postToBridge(type, payload) {
    window.postMessage({ source: 'arsound-page', type, payload }, '*');
  }

  // --- Audio DSP (Preamp + 2-stage Bass Boost + 10-band EQ + Damped Hall Reverb + Limiter + Vinyl Speed/Pitch) ---
  const EQ_FREQS = [31.25, 62.5, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
  let ac = null;
  let preampNode = null;
  let subBassNode = null;
  let bassNode = null;
  let eqFilters = [];
  let dryGain = null;
  let wetGain = null;
  let reverbTone = null;
  let convolver = null;
  let compressor = null;
  const attachedMedia = new WeakSet();
  const knownMediaElements = new Set();
  const rateGuardedMedia = new WeakSet();
  let currentTargetRate = 1.0;
  let applyingRate = false;

  function getAllMedia() {
    document.querySelectorAll('audio, video').forEach((el) => knownMediaElements.add(el));
    return [...knownMediaElements];
  }

  function resumeAudioContext() {
    if (ac && ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }
  }

  ['pointerdown', 'keydown', 'click'].forEach((evt) => {
    window.addEventListener(evt, resumeAudioContext, { capture: true, passive: true });
  });

  function buildImpulseResponse(ctx, seconds = 2.6, decay = 2.2) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, length, rate);
    const preDelay = Math.floor(rate * 0.018);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = preDelay; i < length; i++) {
        const env = Math.pow(1 - (i - preDelay) / (length - preDelay), decay);
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    return impulse;
  }

  function ensureAudioChain() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ac = new AC();
    preampNode = ac.createGain();

    subBassNode = ac.createBiquadFilter();
    subBassNode.type = 'peaking';
    subBassNode.frequency.value = 55;
    subBassNode.Q.value = 0.85;
    subBassNode.gain.value = 0;

    bassNode = ac.createBiquadFilter();
    bassNode.type = 'lowshelf';
    bassNode.frequency.value = 110;
    bassNode.gain.value = 0;

    eqFilters = EQ_FREQS.map((freq, idx) => {
      const f = ac.createBiquadFilter();
      f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQS.length - 1 ? 'highshelf' : 'peaking';
      f.frequency.value = freq;
      f.Q.value = 1.4;
      f.gain.value = 0;
      return f;
    });

    dryGain = ac.createGain();
    wetGain = ac.createGain();
    reverbTone = ac.createBiquadFilter();
    reverbTone.type = 'lowpass';
    reverbTone.frequency.value = 5200;
    reverbTone.Q.value = 0.7;

    convolver = ac.createConvolver();
    convolver.buffer = buildImpulseResponse(ac);

    compressor = ac.createDynamicsCompressor();
    compressor.threshold.value = -4;
    compressor.knee.value = 12;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.18;

    preampNode.connect(subBassNode);
    subBassNode.connect(bassNode);
    bassNode.connect(eqFilters[0]);
    for (let i = 0; i < eqFilters.length - 1; i++) {
      eqFilters[i].connect(eqFilters[i + 1]);
    }
    const lastEq = eqFilters[eqFilters.length - 1];
    lastEq.connect(dryGain);
    lastEq.connect(convolver);
    convolver.connect(reverbTone);
    reverbTone.connect(wetGain);
    dryGain.connect(compressor);
    wetGain.connect(compressor);
    compressor.connect(ac.destination);
    return true;
  }

  function applyMediaRate(el, rate) {
    if (!el) return;
    applyingRate = true;
    try {
      const pitchKeep = rate === 1.0;
      if ('preservesPitch' in el && el.preservesPitch !== pitchKeep) el.preservesPitch = pitchKeep;
      if ('mozPreservesPitch' in el && el.mozPreservesPitch !== pitchKeep) el.mozPreservesPitch = pitchKeep;
      if ('webkitPreservesPitch' in el && el.webkitPreservesPitch !== pitchKeep) el.webkitPreservesPitch = pitchKeep;
      if (Math.abs((el.playbackRate || 1) - rate) > 0.001) {
        el.playbackRate = rate;
      }
      if ('defaultPlaybackRate' in el && Math.abs((el.defaultPlaybackRate || 1) - rate) > 0.001) {
        el.defaultPlaybackRate = rate;
      }
    } finally {
      applyingRate = false;
    }
  }

  function guardMediaRate(el) {
    if (!el || rateGuardedMedia.has(el)) return;
    rateGuardedMedia.add(el);
    const enforce = () => {
      if (!applyingRate) applyMediaRate(el, currentTargetRate);
    };
    el.addEventListener('ratechange', enforce);
    el.addEventListener('loadedmetadata', enforce);
    el.addEventListener('canplay', enforce);
    el.addEventListener('playing', enforce);
  }

  function needsDsp(s) {
    return (
      s.eqEnabled ||
      Number(s.eqPreampDb || 0) !== 0 ||
      Number(s.reverbLevel || 0) > 0 ||
      Number(s.bassBoostLevel || 0) > 0 ||
      s.loudnessNormalization
    );
  }

  function smoothParam(param, val) {
    if (!param || !ac) return;
    try {
      param.setTargetAtTime(val, ac.currentTime, 0.02);
    } catch {
      param.value = val;
    }
  }

  function applyAudioParams() {
    const s = state.settings;
    // Speed & Pitch
    let rate = 1.0;
    if (s.versionSpeed === 'slowed') rate = Math.max(0.5, Math.min(1.0, (s.slowedPercent || 85) / 100));
    else if (s.versionSpeed === 'speed_up') rate = Math.max(1.0, Math.min(2.0, (s.speedUpPercent || 125) / 100));

    // Skip changing tracks that are already slowed/sped up/nightcore in title
    const curTitle = document.querySelector('.playbackSoundBadge__titleLink')?.textContent?.toLowerCase() || '';
    if (rate !== 1.0 && /\b(slowed|sped\s*up|speed\s*up|nightcore)\b/i.test(curTitle)) {
      rate = 1.0;
    }

    currentTargetRate = rate;
    getAllMedia().forEach((el) => {
      guardMediaRate(el);
      applyMediaRate(el, rate);
    });

    if (!needsDsp(s) && !ac) return;
    if (!ensureAudioChain()) return;
    resumeAudioContext();

    const bassIdx = Math.max(0, Math.min(3, Number(s.bassBoostLevel || 0)));
    const subBassLevels = [0, 4.0, 7.5, 11.0];
    const shelfBassLevels = [0, 5.0, 9.0, 13.0];
    const bassHeadroom = [0, -1.5, -3.0, -4.5][bassIdx];

    const preampDb = Number(s.eqPreampDb || 0) + (s.loudnessNormalization ? 2.5 : 0) + bassHeadroom;
    smoothParam(preampNode.gain, Math.pow(10, preampDb / 20));
    smoothParam(subBassNode.gain, subBassLevels[bassIdx]);
    smoothParam(bassNode.gain, shelfBassLevels[bassIdx]);

    const bands = Array.isArray(s.eqBands) ? s.eqBands : [];
    eqFilters.forEach((f, i) => {
      smoothParam(f.gain, s.eqEnabled ? Number(bands[i] || 0) : 0);
    });

    const revIdx = Math.max(0, Math.min(3, Number(s.reverbLevel || 0)));
    const wetLevels = [0, 0.34, 0.62, 0.92];
    const dryLevels = [1, 0.92, 0.82, 0.72];
    smoothParam(dryGain.gain, dryLevels[revIdx]);
    smoothParam(wetGain.gain, wetLevels[revIdx]);
  }

  function attachDsp(el) {
    if (!needsDsp(state.settings) || attachedMedia.has(el)) return;
    try {
      if (!ensureAudioChain()) return;
      resumeAudioContext();
      const srcUrl = el.currentSrc || el.src || '';
      if (srcUrl && !srcUrl.startsWith('blob:') && !srcUrl.startsWith('data:') && !el.crossOrigin) {
        el.crossOrigin = 'anonymous';
      }
      const src = ac.createMediaElementSource(el);
      src.connect(preampNode);
      attachedMedia.add(el);
      applyAudioParams();
    } catch {
      // Cross-origin or already-captured stream fallback
    }
  }

  const trackedTimeElements = new WeakSet();
  let lastPostedTimeAt = 0;

  function emitMediaTime(el) {
    const now = performance.now();
    if (now - lastPostedTimeAt < 120) return;
    lastPostedTimeAt = now;
    if (!Number.isFinite(el?.currentTime)) return;
    postToBridge('ARSOUND_MEDIA_TIME', {
      timeSec: el.currentTime,
      durationSec: Number.isFinite(el.duration) ? el.duration : 0,
      paused: Boolean(el.paused),
      rate: el.playbackRate || 1,
    });
  }

  function hookMediaClock(el) {
    if (!el || trackedTimeElements.has(el)) return;
    trackedTimeElements.add(el);
    el.addEventListener('timeupdate', () => {
      if (!el.paused) emitMediaTime(el);
    });
    el.addEventListener('seeked', () => {
      lastPostedTimeAt = 0;
      emitMediaTime(el);
    });
    el.addEventListener('pause', () => {
      lastPostedTimeAt = 0;
      emitMediaTime(el);
    });
    el.addEventListener('play', () => {
      lastPostedTimeAt = 0;
      emitMediaTime(el);
    });
  }

  const OrigAudio = window.Audio;
  if (typeof OrigAudio === 'function') {
    window.Audio = function (...args) {
      const el = new OrigAudio(...args);
      knownMediaElements.add(el);
      guardMediaRate(el);
      hookMediaClock(el);
      if (!el.crossOrigin && (!args[0] || !String(args[0]).startsWith('blob:'))) {
        el.crossOrigin = 'anonymous';
      }
      return el;
    };
    window.Audio.prototype = OrigAudio.prototype;
  }

  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    knownMediaElements.add(this);
    guardMediaRate(this);
    hookMediaClock(this);
    applyAudioParams();
    if (needsDsp(state.settings)) attachDsp(this);
    return origPlay.apply(this, arguments);
  };

  let cachedSoundCloudPlayer = null;

  function findSoundCloudPlayer() {
    if (cachedSoundCloudPlayer) return cachedSoundCloudPlayer;

    const scanRequire = (req) => {
      const cache = req?.c;
      if (!cache) return null;
      let webiManager = null;
      let v2Manager = null;
      let SoundModel = null;

      for (const mod of Object.values(cache)) {
        const exp = mod?.exports;
        if (!exp) continue;
        const cands = [exp, exp.default, exp.f, exp.a];
        if (typeof exp === 'object') {
          try {
            for (const v of Object.values(exp)) cands.push(v);
          } catch {}
        }
        for (const cand of cands) {
          if (!cand) continue;
          if (
            !webiManager &&
            typeof cand.playTracks === 'function' &&
            (typeof cand.pause === 'function' || typeof cand.play === 'function')
          ) {
            webiManager = cand;
          }
          if (
            !v2Manager &&
            typeof cand.playSource === 'function' &&
            typeof cand.replaceQueue === 'function' &&
            typeof cand.createExplicitQueueItem === 'function' &&
            typeof cand.playCurrent === 'function'
          ) {
            v2Manager = cand;
          }
          if (
            !SoundModel &&
            typeof cand === 'function' &&
            typeof cand.getInstance === 'function' &&
            cand.prototype &&
            typeof cand.prototype.getQueueMetadataAt === 'function' &&
            typeof cand.prototype.getUrn === 'function'
          ) {
            SoundModel = cand;
          }
        }
      }

      if (v2Manager && SoundModel) return { mode: 'v2', playManager: v2Manager, SoundModel };
      if (webiManager) return { mode: 'webi', playManager: webiManager };
      return null;
    };

    for (const key of Object.keys(window)) {
      if (!/^webpack(Jsonp|Chunk)/i.test(key)) continue;
      const arr = window[key];
      if (!Array.isArray(arr)) continue;
      const mid = `__arsound_probe_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      let found = null;
      try {
        arr.push([[mid], { [mid]: (m, e, req) => { found = scanRequire(req); } }, (req) => { try { req(mid); } catch {} }]);
      } catch {}
      if (!found) {
        try {
          const mid4 = `${mid}_w4`;
          arr.push([[mid4], { [mid4]: (m, e, req) => { found = scanRequire(req); } }, [[mid4]]]);
        } catch {}
      }
      if (found) {
        cachedSoundCloudPlayer = found;
        return found;
      }
    }
    return null;
  }

  function findMobilePlayQueue() {
    const roots = [
      document.querySelector('[data-testid="miniplayer"]'),
      document.querySelector('[class*="FullPlayer_FullPlayer"]'),
      document.getElementById('__next')?.firstElementChild,
      document.getElementById('__next')
    ].filter(Boolean);

    for (const el of roots) {
      const fKey = Object.keys(el).find((k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
      if (!fKey) continue;
      // Walk up return pointers (for elements deep inside MiniPlayer/FullPlayer)
      let cur = el[fKey];
      let steps = 0;
      while (cur && steps++ < 120) {
        const v = cur.memoizedProps?.value;
        if (v && typeof v.playSource === 'function' && typeof v.playCurrent === 'function' && typeof v.pause === 'function' && v.state && Array.isArray(v.state.items)) {
          return v;
        }
        cur = cur.return;
      }
      // Walk down child BFS (from #__next root)
      const q = [el[fKey]];
      const seen = new Set();
      while (q.length && seen.size < 350) {
        const node = q.shift();
        if (!node || seen.has(node)) continue;
        seen.add(node);
        const v = node.memoizedProps?.value;
        if (v && typeof v.playSource === 'function' && typeof v.playCurrent === 'function' && typeof v.pause === 'function' && v.state && Array.isArray(v.state.items)) {
          return v;
        }
        if (node.child) q.push(node.child);
        if (node.sibling) q.push(node.sibling);
      }
    }
    return null;
  }

  window.addEventListener('message', async (event) => {
    if (event.source !== window || event.data?.source !== 'arsound-bridge') return;
    const { type, payload } = event.data;
    if (type === 'ARSOUND_SYNC_STATE') {
      if (payload.settings) {
        state.settings = { ...state.settings, ...payload.settings };
        applyAudioParams();
        if (needsDsp(state.settings)) {
          getAllMedia().forEach(attachDsp);
        }
      }
      if (Array.isArray(payload.dislikedIds)) {
        state.dislikedIds = new Set(payload.dislikedIds.map(String));
      }
    } else if (type === 'ARSOUND_QUERY_MEDIA_TIME') {
      const list = getAllMedia();
      const active = list.find((el) => !el.paused) || list.find((el) => el.currentTime > 0) || list[0];
      if (active) {
        hookMediaClock(active);
        lastPostedTimeAt = 0;
        emitMediaTime(active);
      }
    } else if (type === 'ARSOUND_SKIP_NEXT') {
      (document.querySelector('.skipControl__next') ||
        document.querySelector('[class*="FullPlayer_FullPlayerNext"]'))?.click();
    } else if (type === 'ARSOUND_PAUSE_PLAYBACK') {
      (document.querySelector('.playControl.playing') ||
        document.querySelector('[data-testid="miniplayer-pause"], [data-testid="fullplayer-pause"]'))?.click();
    } else if (type === 'ARSOUND_SEEK_TO') {
      const targetSec = Number(payload?.timeSec);
      if (Number.isFinite(targetSec) && targetSec >= 0) {
        const list = getAllMedia();
        const active = list.find((el) => !el.paused) || list.find((el) => el.duration > 0) || list[0];
        if (active) {
          try { active.currentTime = targetSec; } catch {}
          emitMediaTime(active);
        }
      }
    } else if (type === 'ARSOUND_WAVE_PLAY_NATIVE') {
      let ok = false;
      try {
        const player = findSoundCloudPlayer();
        if (player && Array.isArray(payload?.tracks) && payload.tracks.length) {
          if (player.mode === 'webi') {
            await player.playManager.playTracks(payload.tracks, payload.startUrn);
            ok = true;
          } else if (player.mode === 'v2') {
            const { playManager, SoundModel } = player;
            const queueItems = [];
            let startIdx = 0;
            payload.tracks.forEach((rawTrack, i) => {
              const idNum = Number(rawTrack?.id);
              if (!Number.isFinite(idNum)) return;
              const sound = new SoundModel({ ...rawTrack, id: idNum });
              const meta = typeof sound.getQueueMetadataAt === 'function' ? sound.getQueueMetadataAt(0) : null;
              const item = playManager.createExplicitQueueItem(sound, sound, {
                restoreUrl: undefined,
                sourceInfo: (meta && meta.sourceInfo) || { type: 'arsound-wave' },
                layoutInfo: {}
              });
              if (item) {
                if (rawTrack.urn === payload.startUrn) startIdx = queueItems.length;
                queueItems.push(item);
              }
            });
            if (queueItems.length) {
              try { playManager.pauseCurrent({ seek: 0 }); } catch {}
              playManager.replaceQueue(queueItems, startIdx);
              if (typeof playManager.isPlaying !== 'function' || !playManager.isPlaying()) {
                try { playManager.playCurrent(); } catch {}
              }
              ok = true;
            }
          }
        } else if (Array.isArray(payload?.tracks) && payload.tracks.length) {
          const pq = findMobilePlayQueue();
          if (pq && !pq.state?.useExternalPlayer) {
            const startUrn = payload.startUrn || payload.tracks[0].urn;
            const sources = [{ entity: 'tracks', urn: startUrn }];
            const items = payload.tracks.map((t, i) => ({
              urn: t.urn,
              sources,
              playContext: undefined,
              playQueueSourceId: `arsound_wave_${Date.now()}_${i}`
            }));
            pq.playSource(sources, undefined, items, 'UI', startUrn);
            ok = true;
          }
        }
      } catch {}
      postToBridge('ARSOUND_WAVE_NATIVE_RESULT', { reqId: payload?.reqId, ok });
    }
  });

  function captureAuth(url, headers) {
    let changed = false;
    try {
      const u = new URL(url, location.origin);
      const cid = u.searchParams.get('client_id');
      if (cid && cid.length >= 20 && cid !== state.clientId) {
        state.clientId = cid;
        changed = true;
      }
    } catch {}

    if (headers) {
      let auth = null;
      if (headers instanceof Headers) auth = headers.get('Authorization') || headers.get('authorization');
      else if (Array.isArray(headers)) auth = headers.find(([k]) => String(k).toLowerCase() === 'authorization')?.[1];
      else if (typeof headers === 'object') auth = headers.Authorization || headers.authorization;
      if (auth && auth.startsWith('OAuth ') && auth !== state.oauthToken) {
        state.oauthToken = auth;
        changed = true;
      }
    }

    if (changed) {
      postToBridge('ARSOUND_AUTH_CAPTURED', { clientId: state.clientId, oauthToken: state.oauthToken });
    }
  }

  function isBlockedUrl(url) {
    if (state.settings.blockPlaybackAds) {
      if (
        url.includes('api-v2.soundcloud.com/audio-ads') ||
        url.includes('api-v2.soundcloud.com/ads') ||
        url.includes('api-v2.soundcloud.com/promoted') ||
        url.includes('api.soundcloud.com/ads') ||
        url.includes('promoted.soundcloud.com') ||
        url.includes('doubleclick.net') ||
        url.includes('/audio-ad') ||
        url.includes('/vast')
      ) {
        return true;
      }
    }
    if (!state.settings.telemetryEnabled) {
      if (
        (url.includes('eventlogger.soundcloud.com') && !url.includes('playback_session')) ||
        url.includes('api-v2.soundcloud.com/tpub/publish') ||
        url.includes('prodregistryv2.org') ||
        url.includes('beyondwickedmapping.org') ||
        url.includes('sentry.io')
      ) {
        return true;
      }
    }
    return false;
  }

  function normalizeTitle(title, stripVariants) {
    let s = String(title || '').toLowerCase();
    s = s.replace(/\s*[\[(](official|audio|video|lyrics|hq|hd|explicit|clean)[^\])]*[\])]/gi, '');
    if (stripVariants) {
      s = s.replace(/\s*[\[(](slowed|reverb|sped\s*up|speed\s*up|nightcore|remix|edit|bootleg|vip|flip|\d+(\.\d+)?x)[^\])]*[\])]/gi, '');
      s = s.replace(/\b(slowed|reverb|sped\s*up|nightcore|remix|\d+(\.\d+)?x\s*speed)\b/gi, '');
    }
    return s.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }

  function fingerprintTrack(track) {
    if (!track) return null;
    const title = normalizeTitle(track.title, state.settings.mergeEditedVersions);
    if (!title) return null;
    const durBucket = state.settings.mergeEditedVersions ? 'any' : Math.round((track.duration || 0) / 2000);
    return `${title}::${durBucket}`;
  }

  function filterCollectionItems(items, url, seenFingerprints) {
    if (!Array.isArray(items)) return items;
    const isFeed = url.includes('/stream');
    const isRecOrSearch =
      url.includes('/mixed-selections') ||
      url.includes('/related') ||
      url.includes('/search') ||
      url.includes('/stream');

    return items.filter((item) => {
      if (!item || typeof item !== 'object') return false;
      if (state.settings.blockPlaybackAds && (item.type === 'promoted' || item.promoted_track || item.ad || item.kind === 'ad')) {
        return false;
      }
      if (state.settings.hideSubscriptionOffers && item.type === 'upsell') {
        return false;
      }
      if (isFeed && state.settings.hideFeedReposts && (item.type === 'track-repost' || item.type === 'playlist-repost')) {
        return false;
      }

      const track = item.track || (item.kind === 'track' ? item : null);
      if (track && track.id != null) {
        const idStr = String(track.id);
        if (state.settings.dislikeEnabled && (state.dislikedIds.has(idStr) || (track.permalink_url && state.dislikedIds.has(track.permalink_url)))) {
          return false;
        }
        if (isRecOrSearch && state.settings.duplicateFilter && seenFingerprints) {
          const fp = fingerprintTrack(track);
          if (fp) {
            if (seenFingerprints.has(fp)) return false;
            seenFingerprints.add(fp);
          }
        }
      }
      return true;
    });
  }

  function filterApiJson(data, url) {
    if (!data || typeof data !== 'object') return data;
    const seen = new Set();
    if (Array.isArray(data.collection)) data.collection = filterCollectionItems(data.collection, url, seen);
    if (Array.isArray(data.tracks)) data.tracks = filterCollectionItems(data.tracks, url, seen);
    if (url.includes('/mixed-selections') && Array.isArray(data.collection)) {
      for (const shelf of data.collection) {
        if (shelf?.items?.collection) {
          shelf.items.collection = filterCollectionItems(shelf.items.collection, url, new Set());
        }
      }
    }
    return data;
  }

  const origFetch = window.fetch;
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : input?.url || '';
    const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const headers = init?.headers || (input instanceof Request ? input.headers : null);
    captureAuth(url, headers);

    if (method === 'PUT' && url.includes('/track_likes/')) {
      postToBridge('ARSOUND_LIKE_SENT', { url });
    }

    if (isBlockedUrl(url)) {
      return new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }

    const res = await origFetch.apply(this, arguments);
    if (
      url.includes('api-v2.soundcloud.com/') &&
      res.ok &&
      (url.includes('/stream') || url.includes('/mixed-selections') || url.includes('/related') || url.includes('/search'))
    ) {
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        try {
          const json = await res.clone().json();
          return new Response(JSON.stringify(filterApiJson(json, url)), {
            status: res.status,
            statusText: res.statusText,
            headers: res.headers,
          });
        } catch {
          return res;
        }
      }
    }
    return res;
  };

  const origOpen = XMLHttpRequest.prototype.open;
  const origSetHeader = XMLHttpRequest.prototype.setRequestHeader;
  const origSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url) {
    this.__arsoundUrl = String(url || '');
    this.__arsoundHeaders = {};
    captureAuth(this.__arsoundUrl, null);
    return origOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.setRequestHeader = function (name, value) {
    if (this.__arsoundHeaders) {
      this.__arsoundHeaders[name] = value;
      captureAuth(this.__arsoundUrl, this.__arsoundHeaders);
    }
    return origSetHeader.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function () {
    if (this.__arsoundUrl && isBlockedUrl(this.__arsoundUrl)) {
      Object.defineProperty(this, 'status', { value: 200 });
      Object.defineProperty(this, 'readyState', { value: 4 });
      Object.defineProperty(this, 'responseText', { value: '{}' });
      Object.defineProperty(this, 'response', { value: '{}' });
      setTimeout(() => {
        this.dispatchEvent(new Event('readystatechange'));
        this.dispatchEvent(new Event('load'));
      }, 0);
      return;
    }
    return origSend.apply(this, arguments);
  };
})();
