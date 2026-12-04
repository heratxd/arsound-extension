(() => {
  const TAU = Math.PI * 2;
  const WAVE_BASE = [
    { k: TAU / 360, s: 1, o: 0, a: 1, op: 0.95, w: 1.3 },
    { k: TAU / 360, s: 0.7, o: Math.PI, a: 0.75, op: 0.5, w: 1.1 },
    { k: TAU / 180, s: 1.5, o: 1, a: 0.45, op: 0.3, w: 1 },
  ];

  const SVG_DOWNLOAD =
    '<svg width="24" height="24" viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round"><circle cx="12" cy="12" r="9.5"/><path d="M12 7.5v8.5M8.5 12.5 12 16l3.5-3.5"/></svg>';
  const SVG_DOTS =
    '<svg width="22" height="22" viewBox="0 0 24 24" style="fill:currentColor"><circle cx="12" cy="5.5" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="12" cy="18.5" r="1.9"/></svg>';
  const SVG_GEAR =
    '<svg width="24" height="24" viewBox="0 0 24 24" style="fill:none;stroke:currentColor"><circle cx="12" cy="12" r="8.6" style="stroke-width:2.4;stroke-dasharray:3 3.75"/><circle cx="12" cy="12" r="6.3" style="stroke-width:1.8"/><circle cx="12" cy="12" r="2.5" style="stroke-width:1.8"/></svg>';
  const SVG_PLAY =
    '<svg width="22" height="22" viewBox="0 0 24 24" style="fill:#fff"><path d="M8.5 5v14l11-7z"/></svg>';
  const SVG_PAUSE =
    '<svg width="22" height="22" viewBox="0 0 24 24" style="fill:#fff"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>';
  const SVG_HEART_BROKEN =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.5 3c-.96 0-1.9.25-2.73.69L12 9h3l-3 10 1-9h-3l1.54-5.39C10.47 3.61 9.01 3 7.5 3 4.42 3 2 5.42 2 8.5c0 4.13 4.16 7.18 10 12.5 5.47-4.94 10-8.26 10-12.5C22 5.42 19.58 3 16.5 3z"/></svg>';

  const audio = new Audio();
  let waveTracks = [];
  let waveIndex = -1;
  let heardSentForCurrent = false;
  let statSentForCurrent = false;
  let modalEl = null;
  let waveRaf = null;
  let playSeq = 0;
  let currentBlobUrl = null;
  let activeSeedArtist = null;
  let nativeWaveActive = false;

  audio.addEventListener('play', () => {
    window.__ARSOUND_WAVE_PLAYING__ = true;
    updatePlayBtn();
  });
  audio.addEventListener('pause', () => {
    if (!nativeWaveActive) window.__ARSOUND_WAVE_PLAYING__ = false;
    updatePlayBtn();
  });

  function isWaveActuallyPlaying() {
    if (nativeWaveActive) {
      return Boolean(document.querySelector('.playControl.playing, [data-testid="miniplayer-pause"], [data-testid="fullplayer-pause"], [class*="ControlButton_ControlButton"][aria-label="Pause"]'));
    }
    return !audio.paused;
  }

  function updatePlayBtn() {
    if (!modalEl) return;
    const btn = modalEl.querySelector('#as-mv-play');
    const playing = isWaveActuallyPlaying();
    window.__ARSOUND_WAVE_PLAYING__ = playing;
    if (btn) btn.innerHTML = playing ? SVG_PAUSE : SVG_PLAY;
  }

  window.__ARSOUND_PAUSE_WAVE__ = () => audio.pause();

  window.__ARSOUND_OPEN_WAVE__ = async function (ctx, seedTrackUrl = null, seedArtist = null) {
    const { rpc, showToast, updateProgressPill, getSettings, setSettings, openSettings, playNativeWave } = ctx;
    if (modalEl) modalEl.remove();

    const modal = document.createElement('div');
    modal.id = 'arsound-wave-modal';
    modal.className = 'arsound-wave-modal';
    modal.innerHTML = `
      <div class="as-mv-card">
        <div class="as-mv-glow"></div>
        <div class="as-mv-scroll">
          <div class="as-mv-header">
            <h1>Моя волна</h1>
            <button id="as-mv-gear" class="as-mv-icon-btn" title="Настройки Моей волны">${SVG_GEAR}</button>
            <button id="as-mv-close" class="as-mv-icon-btn" title="Закрыть">✕</button>
          </div>

          <div class="as-mv-hero">
            <canvas id="as-mv-canvas" width="520" height="150"></canvas>
            <div class="as-mv-hero-center">
              <button id="as-mv-play" class="as-mv-round-play" aria-label="Слушать волну">${SVG_PLAY}</button>
            </div>
          </div>

          <div class="as-mv-title-row">
            <div style="flex:1;min-width:0;">
              <div style="font-size:20px;font-weight:600;letter-spacing:-0.01em;" id="as-mv-heading">Слушать волну</div>
              <div style="font-size:13.5px;color:var(--as-muted,#cfb8bc);margin-top:4px;" id="as-mv-sub">Музыка по вашему вкусу без конца</div>
            </div>
            <button id="as-mv-dl-all" class="as-mv-icon-btn" title="Скачать весь список">${SVG_DOWNLOAD}</button>
            <div style="position:relative;">
              <button id="as-mv-more" class="as-mv-icon-btn" title="Действия с волной">${SVG_DOTS}</button>
              <div id="as-mv-menu" class="as-popover-menu" style="display:none;">
                <button data-act="playlist">Добавить все треки в плейлист</button>
                <button data-act="likeall">Лайкнуть все в списке</button>
                <button data-act="refresh">Собрать волну заново</button>
              </div>
            </div>
          </div>

          <div class="as-mv-sources-wrap">
            <div class="as-mv-sources-title">Откуда брать треки</div>
            <div class="as-mv-sources-grid" id="as-mv-sources">
              <button class="as-mv-src-btn" data-src="soundcloud"><span class="as-mv-dot"></span>SoundCloud</button>
              <button class="as-mv-src-btn" data-src="lastfm"><span class="as-mv-dot"></span>Last.fm</button>
              <button class="as-mv-src-btn" data-src="deezer"><span class="as-mv-dot"></span>Deezer</button>
            </div>
            <div class="as-mv-artist-row">
              <input id="as-mv-artist-inp" type="text" class="as-input" placeholder="Волна по исполнителю (напр. wifiskeleton)...">
              <button id="as-mv-artist-go" class="arsound-btn" type="button">Запустить</button>
              <button id="as-mv-artist-clear" class="arsound-icon-btn" type="button" title="Сбросить на общую волну" style="display:none;width:30px;height:30px;font-size:13px;">✕</button>
            </div>
          </div>

          <div class="as-mv-list-title" id="as-mv-list-title">В прошлый раз</div>
          <div id="as-mv-list" class="as-mv-list"></div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    modalEl = modal;
    document.querySelector('.arsound-nav-wave-li a')?.classList.add('selected');

    const close = () => {
      if (waveRaf) {
        cancelAnimationFrame(waveRaf);
        waveRaf = null;
      }
      document.querySelector('.arsound-nav-wave-li a')?.classList.remove('selected');
      modal.remove();
      modalEl = null;
    };
    modal.addEventListener('click', (e) => {
      if (e.target === modal) close();
      const menu = modal.querySelector('#as-mv-menu');
      if (menu && !e.target.closest('#as-mv-more') && !e.target.closest('#as-mv-menu')) {
        menu.style.display = 'none';
      }
    });
    modal.querySelector('#as-mv-close').addEventListener('click', close);
    modal.querySelector('#as-mv-gear').addEventListener('click', () => {
      close();
      openSettings('wave');
    });

    // Draw waves using exact support.js algorithm
    const canvas = modal.querySelector('#as-mv-canvas');
    const cctx = canvas.getContext('2d');
    let phase = 0;
    let level = 0;
    let lastTs = performance.now();

    function drawFrame(now) {
      if (!document.body.contains(modal)) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const t = now / 1000;
      const playing = isWaveActuallyPlaying();
      const target = playing ? 0.6 * (0.72 + 0.18 * Math.sin(t * 1.7) + 0.1 * Math.sin(t * 0.6 + 1)) : 0;
      level += (target - level) * (1 - Math.exp(-dt * (target > level ? 3.5 : 2)));

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = canvas.clientWidth || 520;
      const H = 150;
      if (canvas.width !== Math.floor(W * dpr)) {
        canvas.width = Math.floor(W * dpr);
        canvas.height = Math.floor(H * dpr);
      }
      const cx = W / 2;
      const cy = H / 2;

      const accent = getComputedStyle(document.documentElement).getPropertyValue('--as-accent').trim() || '#dc2430';
      const hex = accent.replace('#', '');
      const rgb = [0, 2, 4].map((i) => Math.round((parseInt(hex.slice(i, i + 2), 16) || 220) * 0.72 + 255 * 0.28));
      const col = (a) => `rgba(${rgb.join(',')},${a})`;

      const A = 6 + 30 * level;
      const v = 0.4 + 2.6 * level;
      const km = 1 + 0.8 * level;
      const wm = 0.8 + 1.2 * level;
      phase += dt * v;

      cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cctx.clearRect(0, 0, W, H);

      for (const ln of WAVE_BASE) {
        cctx.beginPath();
        for (let x = 0; x <= W; x += 3) {
          const y = cy + A * ln.a * Math.sin(ln.k * km * (x - cx) + phase * ln.s + ln.o);
          if (x) cctx.lineTo(x, y);
          else cctx.moveTo(x, y);
        }
        const g = cctx.createLinearGradient(0, 0, W, 0);
        g.addColorStop(0, col(0));
        g.addColorStop(0.16, col(ln.op));
        g.addColorStop(0.84, col(ln.op));
        g.addColorStop(1, col(0));
        cctx.strokeStyle = g;
        cctx.lineWidth = ln.w * wm;
        cctx.stroke();
      }

      cctx.globalCompositeOperation = 'destination-out';
      const hg = cctx.createRadialGradient(cx, cy, 30, cx, cy, 42);
      hg.addColorStop(0, 'rgba(0,0,0,1)');
      hg.addColorStop(1, 'rgba(0,0,0,0)');
      cctx.fillStyle = hg;
      cctx.beginPath();
      cctx.arc(cx, cy, 42, 0, TAU);
      cctx.fill();
      cctx.globalCompositeOperation = 'source-over';

      waveRaf = requestAnimationFrame(drawFrame);
    }
    waveRaf = requestAnimationFrame(drawFrame);

    // Sources toggles
    function syncSourceButtons() {
      const s = getSettings();
      modal.querySelectorAll('.as-mv-src-btn').forEach((btn) => {
        const key = btn.dataset.src;
        btn.classList.toggle('on', !!s.waveSources?.[key]);
      });
    }
    syncSourceButtons();

    modal.querySelectorAll('.as-mv-src-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const s = getSettings();
        const key = btn.dataset.src;
        const onCount = ['soundcloud', 'lastfm', 'deezer'].filter((k) => s.waveSources?.[k]).length;
        if (s.waveSources?.[key] && onCount <= 1) {
          showToast('Хотя бы один источник остаётся включённым', true);
          return;
        }
        const next = await rpc('ARSOUND_UPDATE_SETTINGS', { waveSources: { [key]: !s.waveSources?.[key] } });
        setSettings(next);
        syncSourceButtons();
      });
    });

    async function playIdx(idx) {
      if (idx < 0 || idx >= waveTracks.length) return;
      const mySeq = ++playSeq;
      if (waveIndex >= 0 && waveTracks[waveIndex]?.id && audio.currentTime > 0 && audio.currentTime < 15) {
        rpc('ARSOUND_RECORD_SKIPPED', { trackId: waveTracks[waveIndex].id }).catch(() => {});
      }
      waveIndex = idx;
      heardSentForCurrent = false;
      statSentForCurrent = false;
      const tr = waveTracks[idx];
      renderList();

      // Prefetch more when <= 6 remain
      if (waveTracks.length - 1 - idx <= 6) {
        loadBatch(null, false);
      }

      const heading = modalEl?.querySelector('#as-mv-heading');
      const sub = modalEl?.querySelector('#as-mv-sub');
      if (heading) heading.textContent = tr.title;
      if (sub) sub.textContent = `${tr.artist} · загружаем поток...`;

      try {
        if (typeof playNativeWave === 'function') {
          const nativeOk = await playNativeWave(waveTracks, idx);
          if (mySeq !== playSeq) return;
          if (nativeOk) {
            nativeWaveActive = true;
            audio.pause();
            if (heading) heading.textContent = tr.title;
            if (sub) sub.textContent = `${tr.artist} · играет в SoundCloud`;
            updatePlayBtn();
            return;
          }
        }
        nativeWaveActive = false;
        // Fallback: pause native SoundCloud player and play in wave audio
        document.querySelector('.playControl.playing, [data-testid="miniplayer-pause"], [data-testid="fullplayer-pause"]')?.click();
        const stream = await rpc('ARSOUND_RESOLVE_STREAM', { track: tr });
        if (mySeq !== playSeq) return;

        if (currentBlobUrl) {
          URL.revokeObjectURL(currentBlobUrl);
          currentBlobUrl = null;
        }
        if (stream.dataUrl) {
          const blob = await (await fetch(stream.dataUrl)).blob();
          if (mySeq !== playSeq) return;
          currentBlobUrl = URL.createObjectURL(blob);
          audio.src = currentBlobUrl;
        } else {
          audio.src = stream.url;
        }
        await audio.play();
        if (heading) heading.textContent = tr.title;
        if (sub) sub.textContent = `${tr.artist} · треков: ${waveTracks.length}`;
      } catch (err) {
        if (mySeq === playSeq && sub) sub.textContent = `${tr.artist} · ошибка`;
        showToast(`Ошибка воспроизведения: ${err.message}`, true);
      }
    }

    audio.ontimeupdate = () => {
      const tr = waveTracks[waveIndex];
      if (!tr?.id) return;
      if (!statSentForCurrent && (audio.currentTime >= 30 || (audio.duration > 0 && audio.duration < 60 && audio.currentTime >= audio.duration * 0.5))) {
        statSentForCurrent = true;
        rpc('ARSOUND_RECORD_LISTEN', {
          url: tr.permalink_url || '',
          title: tr.title,
          artist: tr.artist,
          durationMs: tr.duration || Math.round((audio.duration || 180) * 1000),
        }).catch(() => {});
      }
      if (!heardSentForCurrent && (audio.currentTime >= 45 || (audio.duration > 0 && audio.duration < 60 && audio.currentTime >= audio.duration * 0.5))) {
        heardSentForCurrent = true;
        rpc('ARSOUND_RECORD_HEARD', { trackId: tr.id }).catch(() => {});
      }
    };
    audio.onended = () => {
      if (waveIndex + 1 < waveTracks.length) playIdx(waveIndex + 1);
      else loadBatch(null, true);
    };

    function renderList() {
      if (!modalEl) return;
      const list = modalEl.querySelector('#as-mv-list');
      const sub = modalEl.querySelector('#as-mv-sub');
      if (sub && waveTracks.length) sub.textContent = `треков: ${waveTracks.length}`;
      list.innerHTML = '';

      waveTracks.forEach((t, i) => {
        const row = document.createElement('div');
        row.className = `as-mv-track${i === waveIndex ? ' active' : ''}`;

        const art = document.createElement('div');
        art.className = 'as-mv-art';
        if (t.artwork_url) {
          art.style.backgroundImage = `url("${t.artwork_url.replace('-large', '-t200x200')}")`;
        }

        const meta = document.createElement('div');
        meta.className = 'as-mv-meta';
        const tEl = document.createElement('div');
        tEl.className = 'as-mv-t';
        tEl.textContent = t.title;
        const aEl = document.createElement('div');
        aEl.className = 'as-mv-a';
        aEl.textContent = t.artist;
        meta.append(tEl, aEl);

        const dl = document.createElement('button');
        dl.className = 'as-mv-icon-btn';
        dl.innerHTML = SVG_DOWNLOAD;
        dl.title = 'Скачать файл';
        dl.addEventListener('click', async (e) => {
          e.stopPropagation();
          try {
            const res = await rpc('ARSOUND_DOWNLOAD_TRACK', { trackUrl: t.permalink_url });
            showToast(`Скачано: ${res.filename}`);
          } catch (err) {
            showToast(err.message, true);
          }
        });

        const dislike = document.createElement('button');
        dislike.className = 'as-mv-icon-btn';
        dislike.innerHTML = SVG_HEART_BROKEN;
        dislike.title = 'Не нравится — не рекомендовать';
        dislike.addEventListener('click', async (e) => {
          e.stopPropagation();
          await rpc('ARSOUND_ADD_DISLIKE', { track: t });
          waveTracks.splice(i, 1);
          if (i === waveIndex) {
            if (waveIndex < waveTracks.length) playIdx(waveIndex);
            else audio.pause();
          } else if (i < waveIndex) {
            waveIndex--;
          }
          renderList();
        });

        row.append(art, meta, dl, dislike);
        row.addEventListener('click', () => playIdx(i));
        list.appendChild(row);
      });
    }

    async function loadBatch(seedUrl = null, autoPlay = false) {
      const sub = modalEl?.querySelector('#as-mv-sub');
      const lt = modalEl?.querySelector('#as-mv-list-title');
      if (sub) sub.textContent = 'Подбираем треки...';
      try {
        const curLink = document.querySelector('.playbackSoundBadge__titleLink')?.href || null;
        const batch = await rpc('ARSOUND_BUILD_WAVE', {
          seedTrackUrl: seedUrl,
          currentTrackUrl: curLink,
          seedArtist: activeSeedArtist,
          count: 15,
          alreadyQueuedIds: waveTracks.map((t) => t.id),
        });
        waveTracks = [...waveTracks, ...batch];
        if (lt) {
          const aLabel = activeSeedArtist?.name || (typeof activeSeedArtist === 'string' ? activeSeedArtist : '');
          lt.textContent = aLabel ? `Волна по артисту: ${aLabel}` : 'Очередь волны';
        }
        renderList();
        if (autoPlay && waveTracks.length && (waveIndex === -1 || audio.paused)) {
          playIdx(waveIndex === -1 ? 0 : waveIndex);
        }
      } catch (err) {
        if (sub) sub.textContent = err.message;
      }
    }

    const artistInp = modal.querySelector('#as-mv-artist-inp');
    const artistGo = modal.querySelector('#as-mv-artist-go');
    const artistClear = modal.querySelector('#as-mv-artist-clear');

    const syncArtistUi = () => {
      const label = activeSeedArtist?.name || (typeof activeSeedArtist === 'string' ? activeSeedArtist : '');
      if (label) {
        artistInp.value = label;
        artistClear.style.display = 'inline-flex';
      } else {
        artistInp.value = '';
        artistClear.style.display = 'none';
      }
    };

    const startArtistWave = async (artistSeed) => {
      activeSeedArtist = artistSeed;
      syncArtistUi();
      waveTracks = [];
      waveIndex = -1;
      audio.pause();
      renderList();
      await loadBatch(null, true);
    };

    artistGo.addEventListener('click', () => {
      const val = artistInp.value.trim();
      if (val) startArtistWave({ name: val });
    });
    artistInp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const val = artistInp.value.trim();
        if (val) startArtistWave({ name: val });
      }
    });
    artistClear.addEventListener('click', () => startArtistWave(null));

    modal.querySelector('#as-mv-play').addEventListener('click', () => {
      if (!waveTracks.length) {
        loadBatch(seedTrackUrl, true);
      } else if (nativeWaveActive) {
        document.querySelector('.playControl, [data-testid="miniplayer-pause"], [data-testid="miniplayer-play"], [data-testid="fullplayer-pause"], [data-testid="fullplayer-play"]')?.click();
        setTimeout(updatePlayBtn, 80);
      } else if (audio.paused) {
        if (waveIndex === -1) playIdx(0);
        else audio.play().catch(() => {});
      } else {
        audio.pause();
      }
    });

    modal.querySelector('#as-mv-dl-all').addEventListener('click', async () => {
      const snapshot = [...waveTracks];
      if (!snapshot.length) return;
      for (let i = 0; i < snapshot.length; i++) {
        updateProgressPill(`Волна: ${i + 1} из ${snapshot.length}`);
        try {
          await rpc('ARSOUND_DOWNLOAD_TRACK', { trackUrl: snapshot[i].permalink_url });
        } catch {}
      }
      updateProgressPill(null);
      showToast(`Скачано из волны: ${snapshot.length} треков`);
    });

    const moreBtn = modal.querySelector('#as-mv-more');
    const menuEl = modal.querySelector('#as-mv-menu');
    moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      menuEl.style.display = menuEl.style.display === 'none' ? 'flex' : 'none';
    });

    menuEl.querySelectorAll('button').forEach((b) => {
      b.addEventListener('click', async () => {
        menuEl.style.display = 'none';
        const act = b.dataset.act;
        if (act === 'refresh') {
          waveTracks = [];
          waveIndex = -1;
          audio.pause();
          loadBatch(seedTrackUrl, true);
        } else if (act === 'playlist') {
          const ids = waveTracks.map((t) => t.id);
          if (!ids.length) return;
          try {
            const pl = await rpc('ARSOUND_WAVE_SAVE_PLAYLIST', { trackIds: ids });
            showToast(`Сохранено в плейлист (${ids.length} треков)`);
            if (pl?.permalink_url) window.open(pl.permalink_url, '_blank');
          } catch (err) {
            showToast(err.message, true);
          }
        } else if (act === 'likeall') {
          const ids = waveTracks.map((t) => t.id);
          if (!ids.length) return;
          showToast(`Ставим лайки (${ids.length})...`);
          const res = await rpc('ARSOUND_WAVE_LIKE_ALL', { trackIds: ids });
          showToast(`В лайках: ${res.liked} из ${res.total}`);
        }
      });
    });

    if (seedArtist) {
      await startArtistWave(seedArtist);
    } else if (seedTrackUrl) {
      activeSeedArtist = null;
      syncArtistUi();
      waveTracks = [];
      waveIndex = -1;
      await loadBatch(seedTrackUrl, true);
    } else if (waveTracks.length) {
      syncArtistUi();
      const aLabel = activeSeedArtist?.name || (typeof activeSeedArtist === 'string' ? activeSeedArtist : '');
      modal.querySelector('#as-mv-list-title').textContent = aLabel ? `Волна по артисту: ${aLabel}` : 'Очередь волны';
      renderList();
      updatePlayBtn();
    } else {
      syncArtistUi();
      // Load "В прошлый раз" if stored
      const st = await rpc('ARSOUND_GET_STATE');
      if (st.lastWave?.length) {
        waveTracks = st.lastWave;
        renderList();
      } else {
        await loadBatch(null, false);
      }
    }
  };
})();
