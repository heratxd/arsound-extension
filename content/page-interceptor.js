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

  // --- Audio DSP (Preamp + Bass Boost + 10-band EQ + Reverb + Limiter + Vinyl Speed/Pitch) ---
  const EQ_FREQS = [31.25, 62.5, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
  let ac = null;
  let preampNode = null;
  let bassNode = null;
  let eqFilters = [];
  let dryGain = null;
  let wetGain = null;
  let convolver = null;
  let compressor = null;
  const attachedMedia = new WeakSet();
  const knownMediaElements = new Set();

  function getAllMedia() {
    document.querySelectorAll('audio, video').forEach((el) => knownMediaElements.add(el));
    return [...knownMediaElements];
  }

  function buildImpulseResponse(ctx, seconds = 2.2, decay = 2.6) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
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
    convolver = ac.createConvolver();
    convolver.buffer = buildImpulseResponse(ac);

    compressor = ac.createDynamicsCompressor();
    compressor.threshold.value = -1.5;
    compressor.knee.value = 6;
    compressor.ratio.value = 12;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.15;

    preampNode.connect(bassNode);
    bassNode.connect(eqFilters[0]);
    for (let i = 0; i < eqFilters.length - 1; i++) {
      eqFilters[i].connect(eqFilters[i + 1]);
    }
    const lastEq = eqFilters[eqFilters.length - 1];
    lastEq.connect(dryGain);
    lastEq.connect(convolver);
    convolver.connect(wetGain);
    dryGain.connect(compressor);
    wetGain.connect(compressor);
    compressor.connect(ac.destination);
    return true;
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

    getAllMedia().forEach((el) => {
      el.playbackRate = rate;
      if ('preservesPitch' in el) el.preservesPitch = rate === 1.0;
      if ('mozPreservesPitch' in el) el.mozPreservesPitch = rate === 1.0;
      if ('webkitPreservesPitch' in el) el.webkitPreservesPitch = rate === 1.0;
    });

    if (!needsDsp(s) && !ac) return;
    if (!ensureAudioChain()) return;

    const preampDb = Number(s.eqPreampDb || 0) + (s.loudnessNormalization ? 2.5 : 0);
    preampNode.gain.value = Math.pow(10, preampDb / 20);

    const bassLevels = [0, 3.5, 6.5, 9.5];
    bassNode.gain.value = bassLevels[Number(s.bassBoostLevel || 0)] || 0;

    const bands = Array.isArray(s.eqBands) ? s.eqBands : [];
    eqFilters.forEach((f, i) => {
      f.gain.value = s.eqEnabled ? Number(bands[i] || 0) : 0;
    });

    const wetLevels = [0, 0.16, 0.34, 0.56];
    const wet = wetLevels[Number(s.reverbLevel || 0)] || 0;
    dryGain.gain.value = 1 - wet * 0.35;
    wetGain.gain.value = wet;
  }

  function attachDsp(el) {
    if (!needsDsp(state.settings) || attachedMedia.has(el)) return;
    try {
      if (!ensureAudioChain()) return;
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      if (!el.crossOrigin) el.crossOrigin = 'anonymous';
      const src = ac.createMediaElementSource(el);
      src.connect(preampNode);
      attachedMedia.add(el);
      applyAudioParams();
    } catch {
      // Cross-origin stream fallback: leave native playback untouched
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

  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    knownMediaElements.add(this);
    hookMediaClock(this);
    applyAudioParams();
    if (needsDsp(state.settings)) attachDsp(this);
    return origPlay.apply(this, arguments);
  };

  window.addEventListener('message', (event) => {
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
      document.querySelector('.skipControl__next')?.click();
    } else if (type === 'ARSOUND_PAUSE_PLAYBACK') {
      document.querySelector('.playControl.playing')?.click();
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
