(() => {
  const ICONS = {
    appearance: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="16" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/></svg>',
    home: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    playback: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    eq: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><line x1="6" x2="6" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="18" x2="18" y1="20" y2="14"/></svg>',
    music: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    recs: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z"/></svg>',
    stats: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>',
    storage: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>',
    ads: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><line x1="5.6" y1="5.6" x2="18.4" y2="18.4"/></svg>',
    privacy: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    update: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
    lyrics: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    import: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/></svg>',
    dislike: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/></svg>',
    duplicates: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    reverb: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/></svg>',
  };

  // Exact 21 built-in presets from AudioEqualizer.java
  const EQ_PRESETS = [
    { id: 'flat', name: 'Ровно', note: 'Звук как записан, без правок', db: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { id: 'bass', name: 'Больше баса', note: 'Мягкий подъём низа', db: [6, 5.5, 4.5, 3, 1, 0, 0, 0, 0, 0] },
    { id: 'subbass', name: 'Глубокий бас', note: 'Саб-бас для хип-хопа и электроники', db: [8, 7, 4, 1, -1, -1.5, 0, 0, 0, 0] },
    { id: 'bass_cut', name: 'Меньше баса', note: 'Для гулких колонок и машины', db: [-6, -5, -4, -2.5, -1, 0, 0, 0, 0, 0] },
    { id: 'treble', name: 'Больше высоких', note: 'Воздух и детали', db: [0, 0, 0, 0, 0, 1, 2.5, 4, 5, 6] },
    { id: 'treble_cut', name: 'Меньше высоких', note: 'Убирает резкость и шипение', db: [0, 0, 0, 0, 0, -1, -2.5, -4, -5, -6] },
    { id: 'smile', name: 'Смайл', note: 'Сочный низ и яркий верх, середина тише', db: [6, 4.5, 2.5, 0, -2, -2, 0, 2.5, 4.5, 6] },
    { id: 'loudness', name: 'Тихое прослушивание', note: 'Добавляет края звука на малой громкости', db: [5, 4, 2, 0.5, 0, 0, 0.5, 2, 3.5, 4.5] },
    { id: 'vocal', name: 'Голос', note: 'Вокал и подкасты вперёд', db: [-2, -3, -3, 1, 3.5, 4, 3.5, 2, 0, -1] },
    { id: 'rock', name: 'Рок', note: 'Плотный низ и звонкие гитары', db: [5, 4, 3, 1, -1, -1, 1, 3, 4, 5] },
    { id: 'metal', name: 'Метал', note: 'Бочка, рык гитар и тарелки', db: [5, 4, 1, -2, -1, 1, 3.5, 4.5, 4, 3] },
    { id: 'pop', name: 'Поп', note: 'Голос и середина ярче', db: [-1.5, -1, 0, 2, 4, 4, 2, 0, -1, -1.5] },
    { id: 'hiphop', name: 'Хип-хоп', note: 'Тяжёлый низ и чёткий голос', db: [5, 4.5, 2, 3, -1, -1, 1, -0.5, 1, 3] },
    { id: 'electronic', name: 'Электроника', note: 'Бас и искрящийся верх', db: [4.5, 4, 1, 0, -2, 2, 1, 1, 4, 5] },
    { id: 'dance', name: 'Танцевальная', note: 'Для клуба: бочка и хай-хэт', db: [4, 6, 4.5, 0, 1, 2.5, 4.5, 4, 3, 0] },
    { id: 'rnb', name: 'R&B', note: 'Тёплый бас и гладкий верх', db: [2.5, 7, 5.5, 1.5, -2.5, -1.5, 2, 2.5, 3, 3.5] },
    { id: 'jazz', name: 'Джаз', note: 'Тёплые духовые и контрабас', db: [4, 3, 1.5, 2, -1.5, -1.5, 0, 1.5, 3, 4] },
    { id: 'classical', name: 'Классика', note: 'Широкий зал, оркестр', db: [4.5, 3.5, 3, 2.5, -1.5, -1.5, 0, 2, 3, 4] },
    { id: 'acoustic', name: 'Акустика', note: 'Живые инструменты и гитара', db: [4.5, 4.5, 3.5, 1, 2, 1.5, 3, 3.5, 3, 2] },
    { id: 'lofi', name: 'Lo-fi', note: 'Мягко и тепло, верх приглушён', db: [3, 2.5, 2, 1.5, 1, 0, -1, -2.5, -4, -5] },
    { id: 'lounge', name: 'Лаунж', note: 'Спокойный фон', db: [-3, -1.5, -0.5, 1.5, 4, 2.5, 0, -1.5, 2, 1] },
  ];

  const EQ_LABELS = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];

  const SEARCH_INDEX = [
    { sec: 'appearance', id: 'row-theme', title: 'Тема оформления', kw: 'тема цвет алый кобальт мята сакура лайм зима гроза винил своя' },
    { sec: 'appearance', id: 'row-effect', title: 'Анимация темы', kw: 'снег иней дождь молния винил пластинка искры звёзды светлячки лепестки частицы' },
    { sec: 'appearance', id: 'row-font', title: 'Шрифт', kw: 'шрифт golos manrope geologica nunito onest sohne' },
    { sec: 'appearance', id: 'row-wallpaper', title: 'Обои и Wallhaven', kw: 'обои фон размытие затемнение картинка wallhaven' },
    { sec: 'appearance', id: 'row-cards', title: 'Карточки и рамки', kw: 'карточки рамки обводка скругление плотность' },
    { sec: 'appearance', id: 'row-greeting', title: 'Приветствие на Главной', kw: 'привет приветствие надпись главная' },
    { sec: 'bottombar', id: 'row-nav', title: 'Панель навигации (вкладки)', kw: 'вкладки панель меню главная лента библиотека волна загрузить скрыть' },
    { sec: 'playback', id: 'row-versions', title: 'Версии трека: скорость, тон, Reverb, Bass boost', kw: 'скорость тон slowed speed up nightcore reverb эхо bass boost' },
    { sec: 'playback', id: 'row-loudness', title: 'Усреднённая громкость', kw: 'громкость выравнивание нормализация' },
    { sec: 'playback', id: 'row-comments', title: 'Скрыть всплывающие комментарии', kw: 'комментарии комменты волна' },
    { sec: 'playback', id: 'row-mobile-player', title: 'Новый плеер (m.soundcloud.com)', kw: 'новый плеер мобильный кнопки обложка' },
    { sec: 'playback', id: 'row-lyrics', title: 'Тексты песен (LRCLIB и SpicyLyrics)', kw: 'текст слова караоке lrclib spicylyrics ключ api' },
    { sec: 'equalizer', id: 'row-eq', title: 'Эквалайзер и преамп', kw: 'эквалайзер преамп частоты пресеты рок хипхоп бас' },
    { sec: 'music', id: 'row-transfer', title: 'Перенос из Яндекс Музыки, VK и YouTube Music', kw: 'перенос импорт яндекс вк vk youtube плейлист' },
    { sec: 'recommendations', id: 'row-dedupe', title: 'Скрывать дубликаты', kw: 'дубликаты перезаливы slowed sped up ремиксы' },
    { sec: 'recommendations', id: 'row-feed', title: 'Скрывать репосты в ленте', kw: 'репосты лента' },
    { sec: 'recommendations', id: 'row-dislike', title: '«Не нравится» у треков', kw: 'не нравится дизлайк скрыть рекомендации' },
    { sec: 'wave', id: 'row-wave', title: 'Моя волна: источники и память', kw: 'моя волна soundcloud lastfm deezer память забыть' },
    { sec: 'stats', id: 'row-stats', title: 'Статистика прослушиваний и Итоги года', kw: 'статистика прослушивания итоги года карточка' },
    { sec: 'scrobble', id: 'row-scrobble', title: 'Скробблинг (ListenBrainz и Yukino Stats)', kw: 'скробблинг listenbrainz yukino stats юкино токен ключ' },
    { sec: 'storage', id: 'row-dl', title: 'Скачивание треков и HLS', kw: 'скачать загрузки прогрессив hls m4a mp3' },
    { sec: 'ads', id: 'row-ads', title: 'Реклама и подписка Go / Go+', kw: 'реклама go go+ pro подписка баннеры' },
    { sec: 'privacy', id: 'row-telemetry', title: 'Телеметрия', kw: 'телеметрия приватность' },
    { sec: 'updates', id: 'row-backup', title: 'Резервная копия настроек (JSON)', kw: 'экспорт импорт резервная копия бэкап' },
  ];

  function formatDurationRu(ms) {
    const mins = Math.floor(ms / 60000);
    const hrs = Math.floor(mins / 60);
    const remM = mins % 60;
    return hrs > 0 ? `${hrs} ч ${remM} мин` : `${mins} мин`;
  }

  function renderReviewCardCanvas(summary, title, accent) {
    const W = 1080;
    const PAD = 56;
    const GAP = 24;
    const INNER = 36;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = 1650;
    const ctx = canvas.getContext('2d');

    const drawCard = (measureOnly) => {
      if (!measureOnly) {
        ctx.fillStyle = '#111118';
        ctx.fillRect(0, 0, W, canvas.height);
      }
      let y = PAD;
      const line = (txt, x, top, size, color, bold) => {
        if (!measureOnly) {
          ctx.fillStyle = color;
          ctx.font = `${bold ? 700 : 400} ${size}px Onest, system-ui, sans-serif`;
          ctx.textBaseline = 'top';
          ctx.fillText(String(txt || ''), x, top, W - PAD - x);
        }
        return top + Math.round(size * 1.25);
      };
      const tile = (label, value, vSize, note, big) => {
        const h = INNER + 38 + 8 + Math.round(vSize * 1.25) + (note ? 8 + 42 : 0) + INNER;
        if (!measureOnly) {
          ctx.fillStyle = big ? 'rgba(255,85,0,0.16)' : '#1D1D27';
          ctx.beginPath();
          ctx.roundRect(PAD, y, W - 2 * PAD, h, 36);
          ctx.fill();
        }
        let ty = y + INNER;
        ty = line(label, PAD + INNER, ty, 30, '#9A9AAA', false);
        ty = line(value, PAD + INNER, ty + 8, vSize, big ? '#F2F2F7' : accent, true);
        if (note) line(note, PAD + INNER, ty + 8, 34, '#9A9AAA', false);
        y += h + GAP;
      };

      y = line('ВАШЕ ПРОСЛУШИВАНИЕ', PAD, y, 30, accent, true);
      y = line(title, PAD, y + 8, 96, '#F2F2F7', true);
      y += GAP + 8;

      if (!summary.plays) {
        y = line('За это время ничего не слушали.', PAD, y, 38, '#9A9AAA', false) + GAP;
      } else {
        tile('Время прослушивания', formatDurationRu(summary.totalMs), 120, `Прослушиваний: ${summary.plays} · разных треков: ${summary.tracks}`, true);
        if (summary.topArtists?.[0]) {
          tile('Исполнитель периода', summary.topArtists[0].name, 60, formatDurationRu(summary.topArtists[0].playedMs), false);
        }
        if (summary.busiestDay) {
          tile('Самый музыкальный день', summary.busiestDay.date, 52, formatDurationRu(summary.busiestDay.playedMs), false);
        }
        tile('Дней подряд', String(summary.longestStreak || 0), 52, `${summary.longestStreak || 0} дн.`, false);
        tile('Новые исполнители', String(summary.newArtistsCount || 0), 52, (summary.newArtistNames || []).join(', '), false);

        if (summary.topTracks?.length) {
          const list = summary.topTracks.slice(0, 5);
          const h = INNER + 46 + list.length * 98 + INNER;
          if (!measureOnly) {
            ctx.fillStyle = '#1D1D27';
            ctx.beginPath();
            ctx.roundRect(PAD, y, W - 2 * PAD, h, 36);
            ctx.fill();
          }
          let ty = line('Чаще всего', PAD + INNER, y + INNER, 30, '#9A9AAA', false) + 10;
          list.forEach((tr, i) => {
            line(String(i + 1), PAD + INNER, ty, 38, accent, true);
            ty = line(tr.title, PAD + INNER + 60, ty, 36, '#F2F2F7', false);
            ty = line(tr.artist, PAD + INNER + 60, ty, 28, '#9A9AAA', false) + 16;
          });
          y += h + GAP;
        }
      }
      y = line('Arsound', PAD, y + 8, 30, '#9A9AAA', true) + PAD;
      return y;
    };

    const finalH = drawCard(true);
    canvas.height = finalH;
    drawCard(false);
    return canvas;
  }

  window.__ARSOUND_LOGO_SVG__ = (size = 18, accent = 'var(--special-color, #4C9BFF)', letter = 'currentColor', strokeWidth = 36) =>
    `<svg viewBox="0 0 512 512" width="${size}" height="${size}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M30.2 17.8 L430 17.8 L439.7 18.5 L451.7 21.1 L462.6 25.6 L469.8 30.3 L474.9 34.9 L480.9 42.5 L485.2 51.2 L487.5 60.5 L488 69.5 L486.7 79.7 L483.9 88.8 L479.4 98.3 L468.1 113.9 L344.4 247.1 M252.9 138.9 L252.8 168.5 L251.1 197 L247.9 223.2 L244.4 243 L238.4 267.6 L228.7 296.6 L219.2 318.9 L207.4 341.5 L198.1 356.8 L183.4 377.5 L167.4 397.1 L149.4 416.4 L123.7 440.1 L100.6 458.8 L75.7 476.8 L49.1 494.2" stroke="${letter}" stroke-width="${strokeWidth}"/><path d="M30.2 65.2 L428.2 65.2 L434.9 65.7 L440.6 67.4 L438.5 74.4 L432.8 82.3 L309.7 214.8 M205.5 139.9 L205.6 160.3 L204 191.7 L201.3 214.9 L197.1 237.7 L190 264.2 L182.5 284.7 L173.5 304.5 L163 323.6 L150.9 341.8 L137.5 359.2 L125.9 372.5 L109.5 389.1 L86.9 409.2 L65.5 425.9 L48.9 437.8 L24 454" stroke="${accent}" stroke-width="${strokeWidth}"/></svg>`;

  window.__ARSOUND_OPEN_SETTINGS__ = async function (ctx, initialSection = null, options = {}) {
    const { rpc, showToast, getSettings, setSettings, getDislikedTracks } = ctx;
    const themes = (await window.__ARSOUND_GET_THEMES__?.()) || [];
    document.getElementById('arsound-settings-modal')?.remove();
    document.getElementById('arsound-settings-page')?.remove();

    const inlineHost = options?.inlineHost || null;
    const inlineOrigChildren = inlineHost ? [...inlineHost.children].filter((el) => el.id !== 'arsound-settings-page') : [];
    const closeSettingsView = () => {
      rootEl.remove();
      if (inlineHost) {
        inlineOrigChildren.forEach((el) => {
          el.style.display = el.dataset.asPrevDisplay ?? '';
          delete el.dataset.asPrevDisplay;
        });
        if (location.hash === '#arsound') {
          history.replaceState(null, '', location.pathname + location.search);
        }
      }
    };

    const rootEl = document.createElement('div');
    if (inlineHost) {
      rootEl.id = 'arsound-settings-page';
      rootEl.className = 'arsound-settings-page';
      inlineOrigChildren.forEach((el) => {
        el.dataset.asPrevDisplay = el.style.display || '';
        el.style.display = 'none';
      });
      inlineHost.appendChild(rootEl);
    } else {
      rootEl.id = 'arsound-settings-modal';
      rootEl.className = 'arsound-wave-modal';
      document.body.appendChild(rootEl);
      rootEl.addEventListener('click', (e) => { if (e.target === rootEl) closeSettingsView(); });
    }

    rootEl.innerHTML = `
      <div class="${inlineHost ? 'arsound-settings-shell arsound-settings-shell--inline' : 'arsound-settings-shell'}">
        <div class="as-top-glow"></div>
        <div class="arsound-settings-top">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <button id="as-back" class="arsound-icon-btn" style="display:${inlineHost ? 'inline-flex' : 'none'};" title="Назад">←</button>
            <span id="as-brand-badge" class="as-brand-badge">${window.__ARSOUND_LOGO_SVG__(18, 'rgba(255,255,255,0.68)', '#ffffff', 38)}</span>
            <div id="as-title" style="font-size:20px;font-weight:800;letter-spacing:-0.02em;font-family:var(--as-heading-font,inherit);">Arsound</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex:1;justify-content:flex-end;">
            <input id="as-search-input" type="text" placeholder="Поиск по настройкам..." style="display:none;max-width:240px;width:100%;" class="as-input">
            <button id="as-search-btn" class="arsound-icon-btn" title="Поиск по настройкам">${ICONS.search}</button>
            <button id="as-close" class="arsound-icon-btn" style="display:${inlineHost ? 'none' : 'inline-flex'};" title="Закрыть">✕</button>
          </div>
        </div>
        <div id="as-search-results" class="arsound-settings-body" style="display:none;"></div>
        <div id="as-body" class="arsound-settings-body"></div>
      </div>
    `;

    const modal = rootEl;
    modal.querySelector('#as-close').addEventListener('click', closeSettingsView);

    const backBtn = modal.querySelector('#as-back');
    const badgeEl = modal.querySelector('#as-brand-badge');
    const titleEl = modal.querySelector('#as-title');
    const bodyEl = modal.querySelector('#as-body');
    const searchBtn = modal.querySelector('#as-search-btn');
    const searchInput = modal.querySelector('#as-search-input');
    const searchResults = modal.querySelector('#as-search-results');

    async function save(patch) {
      const next = await rpc('ARSOUND_UPDATE_SETTINGS', patch);
      setSettings(next);
      return next;
    }

    function card(headingText, items) {
      const wrap = document.createElement('div');
      if (headingText) {
        const h = document.createElement('div');
        h.className = 'as-group-title';
        h.textContent = headingText;
        wrap.appendChild(h);
      }
      const c = document.createElement('div');
      c.className = 'as-card';
      items.forEach((el) => el && c.appendChild(el));
      wrap.appendChild(c);
      return wrap;
    }

    function sectionHeader(iconKey, title, summary) {
      const hdr = document.createElement('div');
      hdr.className = 'as-sec-header';
      hdr.innerHTML = `
        <div class="as-sec-tile">${ICONS[iconKey] || ICONS.appearance}</div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:20px;font-weight:800;font-family:var(--as-heading-font,inherit);">${title}</div>
          <div style="font-size:12.5px;color:var(--as-muted,#999);margin-top:2px;">${summary}</div>
        </div>
      `;
      return hdr;
    }

    function toggleRow({ id, icon, label, brief, details, checked, onChange, children }) {
      const wrap = document.createElement('div');
      wrap.className = 'as-row-wrap';
      if (id) wrap.id = id;

      const row = document.createElement('div');
      row.className = 'as-row';

      const tile = icon ? `<span class="as-icon-tile${checked ? ' lit' : ''}">${ICONS[icon] || ''}</span>` : '';
      const helpBtn = details ? `<button class="as-help-btn" type="button">?</button>` : '';
      row.innerHTML = `
        <div class="as-row-left">
          ${tile}
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;font-weight:500;font-size:13.5px;"><span>${label}</span>${helpBtn}</div>
            ${brief ? `<div style="font-size:12px;color:var(--as-muted,#999);margin-top:2px;">${brief}</div>` : ''}
          </div>
        </div>
        <label class="as-switch"><input type="checkbox" ${checked ? 'checked' : ''}><span class="as-switch-slider"></span></label>
      `;
      wrap.appendChild(row);

      let helpBox = null;
      if (details) {
        helpBox = document.createElement('div');
        helpBox.className = 'as-help-box as-sub-block';
        helpBox.style.display = 'none';
        helpBox.textContent = details;
        wrap.appendChild(helpBox);
        row.querySelector('.as-help-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          helpBox.style.display = helpBox.style.display === 'none' ? 'block' : 'none';
        });
      }

      let sub = null;
      if (children) {
        sub = document.createElement('div');
        sub.className = 'as-indent as-sub-block';
        sub.style.display = checked ? 'flex' : 'none';
        children(sub);
        wrap.appendChild(sub);
      }

      const cb = row.querySelector('input[type="checkbox"]');
      const tileEl = row.querySelector('.as-icon-tile');
      cb.addEventListener('change', async () => {
        if (tileEl) tileEl.classList.toggle('lit', cb.checked);
        if (sub) sub.style.display = cb.checked ? 'flex' : 'none';
        await onChange(cb.checked);
      });

      return wrap;
    }

    function actionRow({ id, icon, label, sub, value, danger, onClick }) {
      const row = document.createElement('div');
      row.className = 'as-nav-row';
      if (id) row.id = id;
      row.innerHTML = `
        ${icon ? `<span class="as-icon-tile${danger ? ' danger' : ' lit'}">${ICONS[icon] || ''}</span>` : ''}
        <div style="flex:1;min-width:0;">
          <div style="font-weight:500;font-size:13.5px;${danger ? 'color:#ff6b6b;' : ''}">${label}</div>
          ${sub ? `<div style="font-size:12px;color:var(--as-muted,#999);margin-top:2px;">${sub}</div>` : ''}
        </div>
        ${value ? `<span style="font-size:12.5px;color:var(--as-accent,#ff5500);font-weight:600;">${value}</span>` : ''}
        ${onClick ? '<span style="color:#777;font-size:16px;">›</span>' : ''}
      `;
      if (onClick) row.addEventListener('click', onClick);
      return row;
    }

    function choiceRow({ id, icon, label, sub, value, options, onChange }) {
      const row = document.createElement('div');
      row.className = 'as-row';
      if (id) row.id = id;
      const selHtml = options
        .map((o) => `<option value="${o.val}" ${String(o.val) === String(value) ? 'selected' : ''}>${o.label}</option>`)
        .join('');
      row.innerHTML = `
        <div class="as-row-left">
          ${icon ? `<span class="as-icon-tile lit">${ICONS[icon] || ''}</span>` : ''}
          <div>
            <div style="font-weight:500;font-size:13.5px;">${label}</div>
            ${sub ? `<div style="font-size:12px;color:var(--as-muted,#999);margin-top:2px;">${sub}</div>` : ''}
          </div>
        </div>
        <select class="as-select">${selHtml}</select>
      `;
      row.querySelector('select').addEventListener('change', (e) => onChange(e.target.value));
      return row;
    }

    let inSubSection = false;
    async function renderHome() {
      inSubSection = false;
      backBtn.style.display = inlineHost ? 'inline-flex' : 'none';
      badgeEl.style.display = 'inline-grid';
      titleEl.textContent = 'Arsound';
      bodyEl.innerHTML = '';

      const st = await rpc('ARSOUND_GET_STATE');
      const s = st.settings;
      setSettings(s);
      const tObj = themes.find((t) => t.id === s.theme);
      const themeName = s.theme === 'soundcloud' ? 'SoundCloud' : s.theme === 'custom' ? 'Своя тема' : (tObj?.name?.ru || s.theme);

      const groups = [
        {
          heading: 'Главное',
          rows: [
            { sec: 'appearance', icon: 'appearance', title: 'Оформление', sub: `Тема ${themeName} · обои ${s.wallpaper?.url ? 'вкл' : 'выкл'}` },
            { sec: 'bottombar', icon: 'home', title: 'Нижняя панель', sub: 'Какие вкладки показывать наверху и что скрыть' },
            { sec: 'playback', icon: 'playback', title: 'Воспроизведение', sub: `Версия: ${s.versionSpeed} · текст: ${s.lyricsEnabled ? 'вкл' : 'выкл'}` },
            { sec: 'equalizer', icon: 'eq', title: 'Эквалайзер', sub: s.eqEnabled ? 'Включён (10 полос)' : 'Выключен' },
          ],
        },
        {
          heading: 'Музыка',
          rows: [
            { sec: 'music', icon: 'music', title: 'Своя музыка', sub: 'Перенос из Яндекс Музыки, VK и YouTube Music' },
            { sec: 'recommendations', icon: 'recs', title: 'Рекомендации', sub: `Скрывать дубликаты: ${s.duplicateFilter ? 'да' : 'нет'}` },
            { sec: 'wave', icon: 'recs', title: 'Моя волна', sub: ['soundcloud', 'lastfm', 'deezer'].filter((k) => s.waveSources?.[k]).join(', ') || 'выкл' },
            { sec: 'stats', icon: 'stats', title: 'Статистика прослушиваний', sub: s.statsEnabled ? 'Сбор включён, данные локально' : 'Выключена' },
            { sec: 'scrobble', icon: 'stats', title: 'Скробблинг', sub: s.listenBrainzEnabled ? 'ListenBrainz' : 'Выключен' },
          ],
        },
        {
          heading: 'Данные',
          rows: [
            { sec: 'storage', icon: 'storage', title: 'Память и загрузки', sub: s.preferProgressive ? 'MP3/M4A + сборка HLS' : 'Приоритет HLS' },
          ],
        },
        {
          heading: 'Приложение',
          rows: [
            { sec: 'ads', icon: 'ads', title: 'Реклама и подписка', sub: `Блок рекламы: ${s.blockPlaybackAds ? 'вкл' : 'выкл'}` },
            { sec: 'privacy', icon: 'privacy', title: 'Батарея и конфиденциальность', sub: `Телеметрия: ${s.telemetryEnabled ? 'вкл' : 'выкл'}` },
            { sec: 'updates', icon: 'update', title: 'Обновления и данные', sub: `Версия ${(globalThis.browser ?? globalThis.chrome)?.runtime?.getManifest?.()?.version || '1.0.1'} · резервная копия JSON` },
          ],
        },
      ];

      for (const g of groups) {
        const items = g.rows.map((r) =>
          actionRow({
            icon: r.icon,
            label: r.title,
            sub: r.sub,
            onClick: () => openSection(r.sec),
          })
        );
        bodyEl.appendChild(card(g.heading, items));
      }
    }

    async function openSection(secId, highlightId = null) {
      inSubSection = true;
      backBtn.style.display = 'inline-flex';
      badgeEl.style.display = 'none';
      bodyEl.innerHTML = '';
      const st = await rpc('ARSOUND_GET_STATE');
      const s = st.settings;

      if (secId === 'appearance') {
        titleEl.textContent = 'Оформление';
        bodyEl.appendChild(sectionHeader('appearance', 'Оформление', 'Тема, обои, анимация, карточки, шрифт'));

        const themeGrid = document.createElement('div');
        themeGrid.id = 'row-theme';
        themeGrid.className = 'as-theme-grid';
        const allChoices = [
          { id: 'soundcloud', name: { ru: 'SoundCloud' }, tokens: { accent: '#ff5500' } },
          ...themes.map((t) =>
            t.id === 'monet'
              ? { ...t, name: { ru: 'Monet (Браузер / Обложка)' } }
              : t
          ),
        ];
        for (const t of allChoices) {
          const btn = document.createElement('button');
          btn.className = `as-theme-chip${s.theme === t.id ? ' active' : ''}`;
          const dotCol = t.tokens?.accent || t.dark?.special || '#ff5500';
          btn.innerHTML = `<span class="as-dot" style="background:${dotCol}"></span><span>${t.name?.ru || t.id}</span>`;
          btn.addEventListener('click', async () => {
            themeGrid.querySelectorAll('.as-theme-chip').forEach((x) => x.classList.remove('active'));
            btn.classList.add('active');
            await save({ theme: t.id });
            customRow.style.display = t.id === 'custom' ? 'flex' : 'none';
          });
          themeGrid.appendChild(btn);
        }

        const customRow = document.createElement('div');
        customRow.className = 'as-indent';
        customRow.style.display = s.theme === 'custom' ? 'flex' : 'none';
        customRow.innerHTML = `
          <div style="display:flex;gap:14px;padding:6px 0;">
            <label>Фон <input type="color" id="as-ct-bg" value="${s.customTheme?.bg || '#121212'}"></label>
            <label>Акцент <input type="color" id="as-ct-ac" value="${s.customTheme?.accent || '#FF5500'}"></label>
          </div>
        `;
        customRow.querySelector('#as-ct-bg').addEventListener('change', (e) => save({ customTheme: { bg: e.target.value } }));
        customRow.querySelector('#as-ct-ac').addEventListener('change', (e) => save({ customTheme: { accent: e.target.value } }));

        const wpBox = document.createElement('div');
        wpBox.id = 'row-wallpaper';
        wpBox.style.cssText = 'display:flex;flex-direction:column;gap:8px;padding:8px 0;';
        wpBox.innerHTML = `
          <div style="display:flex;gap:6px;">
            <input id="as-wp-url" type="text" class="as-input" placeholder="URL обоев (оставьте пустым для отключения)" value="${s.wallpaper?.url || ''}">
            <button id="as-wp-file-btn" class="arsound-btn">Файл</button>
            <input id="as-wp-file" type="file" accept="image/*" style="display:none;">
          </div>
          <div style="display:flex;gap:6px;">
            <input id="as-wh-q" type="text" class="as-input" placeholder="Поиск на Wallhaven...">
            <button id="as-wh-go" class="arsound-btn">Wallhaven</button>
          </div>
          <div id="as-wh-grid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;"></div>
          <label style="font-size:12px;color:#ccc;">Размытие: <span id="as-b-v">${s.wallpaper?.blur ?? 8}</span> px <input id="as-wp-b" type="range" min="0" max="24" value="${s.wallpaper?.blur ?? 8}" style="width:100%;"></label>
          <label style="font-size:12px;color:#ccc;">Затемнение: <span id="as-d-v">${s.wallpaper?.dim ?? 65}</span> % <input id="as-wp-d" type="range" min="0" max="90" value="${s.wallpaper?.dim ?? 65}" style="width:100%;"></label>
        `;
        const wpUrl = wpBox.querySelector('#as-wp-url');
        wpUrl.addEventListener('change', () => save({ wallpaper: { url: wpUrl.value.trim() } }));
        wpBox.querySelector('#as-wp-file-btn').addEventListener('click', () => wpBox.querySelector('#as-wp-file').click());
        wpBox.querySelector('#as-wp-file').addEventListener('change', (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => {
            wpUrl.value = String(r.result || '');
            save({ wallpaper: { url: wpUrl.value } });
          };
          r.readAsDataURL(f);
        });
        wpBox.querySelector('#as-wh-go').addEventListener('click', async () => {
          const grid = wpBox.querySelector('#as-wh-grid');
          grid.textContent = 'Ищем...';
          try {
            const items = await rpc('ARSOUND_SEARCH_WALLHAVEN', { query: wpBox.querySelector('#as-wh-q').value.trim() || 'abstract dark' });
            grid.innerHTML = '';
            for (const w of items) {
              const img = document.createElement('img');
              img.src = w.thumb;
              img.style.cssText = 'width:100%;height:56px;object-fit:cover;border-radius:6px;cursor:pointer;';
              img.addEventListener('click', () => {
                wpUrl.value = w.url;
                save({ wallpaper: { url: w.url } });
              });
              grid.appendChild(img);
            }
          } catch (err) {
            grid.textContent = err.message;
          }
        });
        wpBox.querySelector('#as-wp-b').addEventListener('input', (e) => {
          wpBox.querySelector('#as-b-v').textContent = e.target.value;
          save({ wallpaper: { blur: Number(e.target.value) } });
        });
        wpBox.querySelector('#as-wp-d').addEventListener('input', (e) => {
          wpBox.querySelector('#as-d-v').textContent = e.target.value;
          save({ wallpaper: { dim: Number(e.target.value) } });
        });

        const greetInp = document.createElement('div');
        greetInp.id = 'row-greeting';
        greetInp.style.padding = '8px 0';
        greetInp.innerHTML = `<input type="text" class="as-input" placeholder="Приветствие на Главной (например: Привет!)" value="${s.homeGreeting || ''}">`;
        greetInp.querySelector('input').addEventListener('change', (e) => save({ homeGreeting: e.target.value.trim() }));

        bodyEl.append(
          card('Тема', [
            themeGrid,
            customRow,
            toggleRow({
              id: 'row-effect',
              icon: 'recs',
              label: 'Анимация темы',
              brief: 'Лёгкий живой фон: искры, звёзды, снег, гроза, винил.',
              checked: s.themeEffectEnabled !== false,
              onChange: (v) => save({ themeEffectEnabled: v }),
              children: (sub) => sub.appendChild(choiceRow({
                label: 'Количество частиц',
                value: s.themeEffectDensity || 100,
                options: [
                  { val: 50, label: 'Меньше' },
                  { val: 100, label: 'Как в макете' },
                  { val: 160, label: 'Больше' },
                ],
                onChange: (v) => save({ themeEffectDensity: Number(v) }),
              })),
            }),
            toggleRow({
              id: 'row-smooth-ui',
              icon: 'appearance',
              label: 'Плавные анимации интерфейса',
              brief: 'Мягкое появление меню, окон, карточек, обложек и нажатий кнопок в SoundCloud.',
              checked: s.smoothAnimations !== false,
              onChange: (v) => save({ smoothAnimations: v }),
            }),
            choiceRow({
              id: 'row-font',
              icon: 'appearance',
              label: 'Шрифт',
              value: s.fontChoice || 'theme',
              options: [
                { val: 'theme', label: 'Как в теме' },
                { val: 'soundcloud', label: 'SoundCloud (Söhne)' },
                { val: 'golos', label: 'Golos' },
                { val: 'manrope', label: 'Manrope' },
                { val: 'geologica', label: 'Geologica' },
                { val: 'nunito', label: 'Nunito' },
                { val: 'onest', label: 'Onest' },
              ],
              onChange: (v) => save({ fontChoice: v }),
            }),
            toggleRow({
              id: 'row-mb',
              icon: 'recs',
              label: 'Размытие в движении (Motion blur)',
              brief: 'При быстрой прокрутке список размывается вдоль движения через SVG feGaussianBlur.',
              checked: !!s.motionBlur,
              onChange: (v) => save({ motionBlur: v }),
              children: (sub) => {
                const amt = document.createElement('div');
                amt.innerHTML = `<label style="font-size:12px;color:#ccc;">Сила размытия: <span id="as-mb-a">${s.motionBlurAmount ?? 45}</span> <input type="range" min="10" max="100" value="${s.motionBlurAmount ?? 45}" style="width:100%;accent-color:var(--as-accent,#ff5500);"></label>`;
                amt.querySelector('input').addEventListener('input', (e) => {
                  amt.querySelector('#as-mb-a').textContent = e.target.value;
                  save({ motionBlurAmount: Number(e.target.value) });
                });
                const str = document.createElement('div');
                str.innerHTML = `<label style="font-size:12px;color:#ccc;">Вытягивание: <span id="as-mb-s">${((s.motionBlurStretch ?? 200) / 100).toFixed(2)}x</span> <input type="range" min="100" max="400" step="10" value="${s.motionBlurStretch ?? 200}" style="width:100%;accent-color:var(--as-accent,#ff5500);"></label>`;
                str.querySelector('input').addEventListener('input', (e) => {
                  str.querySelector('#as-mb-s').textContent = `${(Number(e.target.value) / 100).toFixed(2)}x`;
                  save({ motionBlurStretch: Number(e.target.value) });
                });
                sub.append(amt, str);
              },
            }),
          ]),
          card('Обои и карточки', [
            wpBox,
            toggleRow({
              id: 'row-cards',
              icon: 'appearance',
              label: 'Карточки в списках и настройках',
              brief: 'Списки, плитки и панели лежат на скруглённых подложках в цветах темы.',
              checked: s.cardsEnabled,
              onChange: (v) => save({ cardsEnabled: v }),
              children: (sub) => {
                sub.append(
                  choiceRow({
                    label: 'Скругление углов',
                    value: s.cardsRadiusDp ?? 12,
                    options: [
                      { val: 4, label: 'Почти прямые' },
                      { val: 8, label: 'Небольшое' },
                      { val: 12, label: 'Как в настройках' },
                      { val: 18, label: 'Сильное' },
                    ],
                    onChange: (v) => save({ cardsRadiusDp: Number(v) }),
                  }),
                  choiceRow({
                    label: 'Рамка',
                    value: s.cardsOutline || 'accent',
                    options: [
                      { val: 'accent', label: 'В цвет темы' },
                      { val: 'plain', label: 'Нейтральная' },
                      { val: 'none', label: 'Без рамки' },
                    ],
                    onChange: (v) => save({ cardsOutline: v }),
                  })
                );
              },
            }),
            greetInp,
          ])
        );
      } else if (secId === 'bottombar') {
        titleEl.textContent = 'Навигация';
        bodyEl.appendChild(sectionHeader('home', 'Навигация', 'Какие вкладки показывать в верхней панели SoundCloud'));
        const wrap = document.createElement('div');
        wrap.id = 'row-nav';
        wrap.append(
          toggleRow({ icon: 'home', label: 'Скрыть вкладку «Главная»', checked: s.navbarHide?.home, onChange: (v) => save({ navbarHide: { home: v } }) }),
          toggleRow({ icon: 'recs', label: 'Скрыть вкладку «Моя волна»', checked: s.navbarHide?.wave, onChange: (v) => save({ navbarHide: { wave: v } }) }),
          toggleRow({ icon: 'music', label: 'Скрыть вкладку «Лента»', checked: s.navbarHide?.feed, onChange: (v) => save({ navbarHide: { feed: v } }) }),
          toggleRow({ icon: 'storage', label: 'Скрыть вкладку «Библиотека»', checked: s.navbarHide?.library, onChange: (v) => save({ navbarHide: { library: v } }) }),
          toggleRow({ icon: 'update', label: 'Скрыть кнопку «Upload»', checked: s.navbarHide?.upload, onChange: (v) => save({ navbarHide: { upload: v } }) })
        );
        bodyEl.appendChild(card('Вкладки', [wrap]));
      } else if (secId === 'playback') {
        titleEl.textContent = 'Воспроизведение';
        bodyEl.appendChild(sectionHeader('playback', 'Воспроизведение', 'Версии трека, нормализация, комментарии, тексты'));

        const timerState = await rpc('ARSOUND_GET_SLEEP_TIMER').catch(() => null);
        const remMin = timerState?.active && timerState.scheduledTime > Date.now()
          ? Math.max(1, Math.round((timerState.scheduledTime - Date.now()) / 60000))
          : 0;
        const stopAtStr = remMin
          ? new Date(timerState.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : '';
        const sleepRow = choiceRow({
          icon: 'playback',
          label: 'Таймер сна',
          sub: remMin ? `Остановится в ${stopAtStr} (~${remMin} мин)` : undefined,
          value: 0,
          options: [
            { val: 0, label: 'Выключен' },
            { val: 15, label: '15 мин' },
            { val: 30, label: '30 мин' },
            { val: 45, label: '45 мин' },
            { val: 60, label: '60 мин' },
          ],
          onChange: async (v) => {
            const res = await rpc('ARSOUND_SET_SLEEP_TIMER', { minutes: Number(v) });
            const subEl = sleepRow.querySelector('.as-row-left > div > div:nth-child(2)');
            if (v === '0' || !res?.active) {
              if (subEl) subEl.remove();
              showToast('Таймер сна выключен');
            } else {
              const tStr = new Date(res.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              if (subEl) subEl.textContent = `Остановится в ${tStr} (~${v} мин)`;
              else sleepRow.querySelector('.as-row-left > div')?.insertAdjacentHTML('beforeend', `<div style="font-size:12px;color:var(--as-muted,#999);margin-top:2px;">Остановится в ${tStr} (~${v} мин)</div>`);
              showToast(`Таймер сна: ${v} мин`);
            }
          },
        });

        const spicyRow = document.createElement('div');
        spicyRow.style.padding = '6px 0';
        spicyRow.innerHTML = `<input type="text" class="as-input" placeholder="SpicyLyrics API Key (sl_pk_... / sl_sk_...)" value="${s.spicyLyricsApiKey || ''}">`;
        spicyRow.querySelector('input').addEventListener('change', (e) => save({ spicyLyricsApiKey: e.target.value.trim() }));

        bodyEl.append(
          card('Версии трека', [
            choiceRow({
              id: 'row-versions',
              icon: 'playback',
              label: 'Скорость и тон',
              sub: 'Тон идёт за скоростью, как у пластинки.',
              value: s.versionSpeed || 'normal',
              options: [
                { val: 'normal', label: 'Обычная' },
                { val: 'slowed', label: 'Slowed' },
                { val: 'speed_up', label: 'Speed up' },
              ],
              onChange: (v) => save({ versionSpeed: v }),
            }),
            choiceRow({
              label: 'Насколько замедлять',
              value: s.slowedPercent || 85,
              options: [90, 85, 80, 75, 70, 65].map((p) => ({ val: p, label: p === 85 ? '85 % (обычный slowed)' : `${p} %` })),
              onChange: (v) => save({ slowedPercent: Number(v) }),
            }),
            choiceRow({
              label: 'Насколько ускорять',
              value: s.speedUpPercent || 125,
              options: [110, 115, 120, 125, 130, 140].map((p) => ({ val: p, label: p === 125 ? '125 % (обычный speed up)' : `${p} %` })),
              onChange: (v) => save({ speedUpPercent: Number(v) }),
            }),
            choiceRow({
              icon: 'reverb',
              label: 'Reverb',
              sub: 'Эхо большого зала.',
              value: s.reverbLevel || 0,
              options: [
                { val: 0, label: 'Выключен' },
                { val: 1, label: 'Слабый' },
                { val: 2, label: 'Средний' },
                { val: 3, label: 'Сильный' },
              ],
              onChange: (v) => save({ reverbLevel: Number(v) }),
            }),
            choiceRow({
              icon: 'eq',
              label: 'Bass boost',
              sub: 'Усиливает низкие частоты.',
              value: s.bassBoostLevel || 0,
              options: [
                { val: 0, label: 'Выключен' },
                { val: 1, label: 'Слабый' },
                { val: 2, label: 'Средний' },
                { val: 3, label: 'Сильный' },
              ],
              onChange: (v) => save({ bassBoostLevel: Number(v) }),
            }),
          ]),
          card('Громкость, плеер и тексты', [
            toggleRow({
              id: 'row-loudness',
              icon: 'eq',
              label: 'Усреднённая громкость',
              brief: 'Выравнивает громкость разных треков.',
              checked: s.loudnessNormalization,
              onChange: (v) => save({ loudnessNormalization: v }),
            }),
            toggleRow({
              id: 'row-comments',
              icon: 'lyrics',
              label: 'Скрыть комментарии в плеере',
              brief: 'Скрывает всплывающие комментарии на волне и под треком.',
              checked: s.hidePlayerComments,
              onChange: (v) => save({ hidePlayerComments: v }),
            }),
            toggleRow({
              id: 'row-mobile-player',
              icon: 'playback',
              label: 'Новый плеер (m.soundcloud.com)',
              brief: 'Стеклянные кнопки и обновлённый экран трека (если выключено — стандартный плеер, текст всё равно работает внутри).',
              checked: s.mobileNewPlayer !== false,
              onChange: (v) => save({ mobileNewPlayer: v }),
            }),
            sleepRow,
            toggleRow({
              id: 'row-lyrics',
              icon: 'lyrics',
              label: 'Кнопка текста в плеере',
              brief: 'LRCLIB + послоговое караоке через SpicyLyrics API.',
              checked: s.lyricsEnabled,
              onChange: (v) => save({ lyricsEnabled: v }),
              children: (sub) => sub.appendChild(spicyRow),
            }),
          ])
        );
      } else if (secId === 'equalizer') {
        titleEl.textContent = 'Эквалайзер';
        bodyEl.appendChild(sectionHeader('eq', 'Эквалайзер', 'Преамп и громкость низких, средних и высоких частот'));

        let bands = [...(s.eqBands || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0])];
        const preampRow = document.createElement('div');
        preampRow.className = 'as-row';
        preampRow.innerHTML = `
          <div><div style="font-weight:500;">Преамп (<span id="as-pre-v">${s.eqPreampDb || 0}</span> дБ)</div><div style="font-size:12px;color:#999;">От −50 до +25 дБ</div></div>
          <input id="as-pre-r" type="range" min="-50" max="25" step="0.5" value="${s.eqPreampDb || 0}" style="width:180px;accent-color:var(--as-accent,#ff5500);">
        `;
        preampRow.querySelector('#as-pre-r').addEventListener('input', (e) => {
          preampRow.querySelector('#as-pre-v').textContent = e.target.value;
          save({ eqPreampDb: Number(e.target.value) });
        });

        bodyEl.append(
          card('Эквалайзер', [
            toggleRow({
              id: 'row-eq',
              icon: 'eq',
              label: 'Включить эквалайзер',
              brief: '10 октавных полос в Web Audio API с лимитером.',
              checked: s.eqEnabled,
              onChange: (v) => save({ eqEnabled: v }),
              children: (sub) => {
                const sel = document.createElement('select');
                sel.className = 'as-select';
                sel.innerHTML = `<option value="custom">Свой</option>` + EQ_PRESETS.map((p) => `<option value="p:${p.id}" ${s.eqPreset === 'p:' + p.id ? 'selected' : ''}>${p.name} — ${p.note}</option>`).join('');
                const grid = document.createElement('div');
                grid.style.cssText = 'display:grid;grid-template-columns:repeat(10,1fr);gap:4px;padding:10px 0;text-align:center;font-size:10px;color:#999;';
                const renderSliders = () => {
                  grid.innerHTML = '';
                  EQ_LABELS.forEach((lbl, idx) => {
                    const col = document.createElement('div');
                    const v = document.createElement('div');
                    v.textContent = `${bands[idx] > 0 ? '+' : ''}${bands[idx]}`;
                    const rng = document.createElement('input');
                    rng.type = 'range'; rng.min = '-12'; rng.max = '12'; rng.step = '0.5'; rng.value = String(bands[idx]);
                    rng.style.cssText = 'writing-mode:vertical-lr;direction:rtl;height:78px;width:18px;accent-color:var(--as-accent,#ff5500);';
                    rng.addEventListener('input', () => {
                      bands[idx] = Number(rng.value);
                      v.textContent = `${bands[idx] > 0 ? '+' : ''}${bands[idx]}`;
                    });
                    rng.addEventListener('change', () => {
                      sel.value = 'custom';
                      save({ eqPreset: 'custom', eqBands: bands });
                    });
                    const l = document.createElement('div');
                    l.textContent = lbl;
                    col.append(v, rng, l);
                    grid.appendChild(col);
                  });
                };
                renderSliders();
                sel.addEventListener('change', () => {
                  const found = EQ_PRESETS.find((p) => `p:${p.id}` === sel.value);
                  if (found) {
                    bands = [...found.db];
                    renderSliders();
                    save({ eqPreset: sel.value, eqBands: bands });
                  }
                });
                sub.append(sel, grid);
              },
            }),
          ]),
          card('Громкость', [preampRow])
        );
      } else if (secId === 'music') {
        titleEl.textContent = 'Своя музыка';
        bodyEl.appendChild(sectionHeader('music', 'Своя музыка', 'Перенос плейлистов, альбомов и лайков в SoundCloud'));
        const box = document.createElement('div');
        box.id = 'row-transfer';
        box.style.cssText = 'display:flex;flex-direction:column;gap:10px;padding:8px 0;';
        box.innerHTML = `
          <div style="font-size:12.5px;color:var(--as-muted,#999);">Поддерживаются ссылки <b>Яндекс Музыки</b>, <b>VK</b> (по активной сессии в браузере) и <b>YouTube Music</b>:</div>
          <input id="as-tr-url" type="url" class="as-input" placeholder="https://music.yandex.ru/users/.../playlists/...">
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;"><input id="as-tr-like" type="checkbox"> Лайкнуть все найденные треки (до 50, по 1 в секунду)</label>
          <button id="as-tr-go" class="arsound-btn" style="align-self:flex-start;">Перенести в приватный плейлист</button>
          <div id="as-tr-st" style="font-size:12.5px;color:#ccc;"></div>
        `;
        box.querySelector('#as-tr-go').addEventListener('click', async (e) => {
          const btn = e.currentTarget;
          const url = box.querySelector('#as-tr-url').value.trim();
          const likeFound = box.querySelector('#as-tr-like').checked;
          if (!url) return;
          btn.disabled = true;
          box.querySelector('#as-tr-st').textContent = 'Ищем треки на SoundCloud...';
          try {
            const res = await rpc('ARSOUND_TRANSFER_PLAYLIST', { url, likeFound });
            box.querySelector('#as-tr-st').innerHTML = `Готово! Найдено ${res.matched} из ${res.totalSource}. ${res.playlistUrl ? `<a href="${res.playlistUrl}" target="_blank" style="color:var(--as-accent,#ff5500);">Открыть плейлист ↗</a>` : ''}`;
          } catch (err) {
            box.querySelector('#as-tr-st').textContent = `Ошибка: ${err.message}`;
          } finally {
            btn.disabled = false;
          }
        });

        // Browser-session accounts (Yandex, VK, YT Music)
        const accBox = document.createElement('div');
        accBox.style.cssText = 'display:flex;flex-direction:column;gap:8px;padding:6px 0;';
        accBox.innerHTML = `
          <div style="font-size:12px;color:var(--as-muted,#999);">Используется активная сессия сайта в вашем браузере — достаточно войти на сайт:</div>
          <div id="as-sess-rows" style="display:flex;flex-direction:column;gap:6px;">Проверяем сессии...</div>
          <div id="as-sess-lists" style="display:flex;flex-direction:column;gap:4px;max-height:180px;overflow-y:auto;"></div>
        `;
        const renderSessions = async () => {
          const rowsEl = accBox.querySelector('#as-sess-rows');
          const listsEl = accBox.querySelector('#as-sess-lists');
          try {
            const sess = await rpc('ARSOUND_CHECK_SESSIONS');
            rowsEl.innerHTML = '';
            const defs = [
              ['yandex', 'Яндекс Музыка', sess.yandex],
              ['vk', 'VK Музыка', sess.vk],
              ['ytmusic', 'YouTube Music', sess.ytmusic],
            ];
            for (const [svc, label, info] of defs) {
              const r = document.createElement('div');
              r.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;background:rgba(255,255,255,0.04);border-radius:8px;';
              const stText = info?.connected ? (info.login || info.userId ? `Вошли (${info.login || info.userId})` : 'Сессия активна') : 'Не вошли';
              r.innerHTML = `
                <div><div style="font-weight:600;font-size:13px;">${label}</div><div style="font-size:11.5px;color:${info?.connected ? 'var(--as-accent,#4ade80)' : '#999'};">${stText}</div></div>
                <div style="display:flex;gap:6px;">
                  ${info?.connected ? '<button class="arsound-btn arsound-btn--icon s-lists">Мои списки</button>' : ''}
                  <button class="arsound-btn arsound-btn--icon arsound-btn--dislike s-login">${info?.connected ? 'Открыть сайт' : 'Войти на сайт'}</button>
                </div>
              `;
              r.querySelector('.s-login').addEventListener('click', () => {
                rpc('ARSOUND_OPEN_LOGIN_TAB', { service: svc });
                showToast(`Откройте вкладку ${label}, войдите и нажмите ↻ в настройках`);
              });
              const listsBtn = r.querySelector('.s-lists');
              if (listsBtn) {
                listsBtn.addEventListener('click', async () => {
                  listsEl.textContent = `Загружаем списки ${label}...`;
                  try {
                    const items = await rpc('ARSOUND_LIST_COLLECTIONS', { service: svc });
                    listsEl.innerHTML = '';
                    if (!items.length) { listsEl.textContent = 'Списки не найдены.'; return; }
                    for (const it of items) {
                      const row = document.createElement('div');
                      row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:5px 8px;background:rgba(255,255,255,0.03);border-radius:6px;font-size:12.5px;';
                      row.innerHTML = `<span></span><button class="arsound-btn arsound-btn--icon">Выбрать</button>`;
                      row.querySelector('span').textContent = it.title;
                      row.querySelector('button').addEventListener('click', () => {
                        box.querySelector('#as-tr-url').value = it.url;
                        showToast(`Выбрано: ${it.title}`);
                      });
                      listsEl.appendChild(row);
                    }
                  } catch (err) {
                    listsEl.textContent = err.message;
                  }
                });
              }
              rowsEl.appendChild(r);
            }
          } catch (err) {
            rowsEl.textContent = err.message;
          }
        };
        renderSessions();

        bodyEl.append(
          card('Ваши аккаунты (через сессию браузера)', [accBox]),
          card('Импорт по ссылке', [box])
        );
      } else if (secId === 'recommendations') {
        titleEl.textContent = 'Рекомендации';
        bodyEl.appendChild(sectionHeader('recs', 'Рекомендации', 'Моя волна, дубликаты, репосты в ленте, «Не нравится»'));
        const dMap = await getDislikedTracks();
        const entries = Object.values(dMap || {});
        const dList = document.createElement('div');
        dList.style.cssText = 'display:flex;flex-direction:column;gap:4px;max-height:200px;overflow-y:auto;';
        if (!entries.length) dList.innerHTML = '<div style="font-size:12px;color:#888;">Пока пусто.</div>';
        else {
          for (const t of entries) {
            const r = document.createElement('div');
            r.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:4px 0;font-size:12.5px;';
            r.innerHTML = `<span></span><button class="arsound-btn arsound-btn--icon">Вернуть</button>`;
            r.querySelector('span').textContent = `${t.artist || 'Unknown'} — ${t.title || t.id}`;
            r.querySelector('button').addEventListener('click', async () => {
              await rpc('ARSOUND_REMOVE_DISLIKE', { trackId: t.id });
              r.remove();
            });
            dList.appendChild(r);
          }
        }
        bodyEl.append(
          card('Дубликаты и Лента', [
            toggleRow({
              id: 'row-dedupe',
              icon: 'duplicates',
              label: 'Скрывать дубликаты',
              brief: 'Перезалитый трек показывается один раз.',
              details: 'Одинаковыми считаются треки с тем же названием и длительностью (до 2 с) на главной, в поиске и рекомендациях.',
              checked: s.duplicateFilter,
              onChange: (v) => save({ duplicateFilter: v }),
              children: (sub) => sub.appendChild(toggleRow({
                label: 'Считать slowed, sped up и ремиксы тем же треком',
                checked: s.mergeEditedVersions,
                onChange: (v) => save({ mergeEditedVersions: v }),
              })),
            }),
            toggleRow({
              id: 'row-feed',
              icon: 'recs',
              label: 'Скрывать репосты в ленте',
              brief: 'В ленте остаются только собственные записи авторов.',
              checked: s.hideFeedReposts,
              onChange: (v) => save({ hideFeedReposts: v }),
            }),
          ]),
          card('Не нравится', [
            toggleRow({
              id: 'row-dislike',
              icon: 'dislike',
              label: '«Не нравится» у треков',
              brief: 'Кнопка 💔 в плеере скрывает трек из рекомендаций и Моей волны.',
              checked: s.dislikeEnabled,
              onChange: (v) => save({ dislikeEnabled: v }),
              children: (sub) => sub.appendChild(dList),
            }),
          ])
        );
      } else if (secId === 'wave') {
        titleEl.textContent = 'Моя волна';
        bodyEl.appendChild(sectionHeader('recs', 'Моя волна', 'Откуда брать треки и память волны'));
        const lfmInp = document.createElement('div');
        lfmInp.innerHTML = `<input type="text" class="as-input" placeholder="Last.fm API Key" value="${s.lastFmApiKey || ''}">`;
        lfmInp.querySelector('input').addEventListener('change', (e) => save({ lastFmApiKey: e.target.value.trim() }));
        const memInfo = st.waveMemoryStats || { heardCount: 0, skippedCount: 0 };
        bodyEl.append(
          card('Откуда брать треки', [
            toggleRow({ id: 'row-wave', icon: 'recs', label: 'SoundCloud (похожие треки)', checked: s.waveSources?.soundcloud, onChange: (v) => save({ waveSources: { soundcloud: v } }) }),
            toggleRow({ icon: 'music', label: 'Deezer (радио исполнителя)', checked: s.waveSources?.deezer, onChange: (v) => save({ waveSources: { deezer: v } }) }),
            toggleRow({
              icon: 'stats',
              label: 'Last.fm (нужен API-ключ)',
              checked: s.waveSources?.lastfm,
              onChange: (v) => save({ waveSources: { lastfm: v } }),
              children: (sub) => sub.appendChild(lfmInp),
            }),
          ]),
          card('Память волны', [
            actionRow({
              icon: 'trash',
              label: 'Забыть пропущенные и дослушанные',
              sub: `Запомнено: пропущенных ${memInfo.skippedCount}, дослушанных ${memInfo.heardCount}.`,
              onClick: async () => {
                await rpc('ARSOUND_FORGET_WAVE');
                showToast('Волна начнёт с чистого листа');
                openSection('wave');
              },
            }),
          ])
        );
      } else if (secId === 'stats') {
        titleEl.textContent = 'Статистика прослушиваний';
        bodyEl.appendChild(sectionHeader('stats', 'Статистика прослушиваний', 'Сколько и что вы слушали — локально в браузере'));
        const esc = (str) => String(str || '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const summary = await rpc('ARSOUND_GET_STATS', { periodDays: s.statsPeriodDays ?? 30 });
        const summaryBox = document.createElement('div');
        summaryBox.style.cssText = 'padding:10px 4px;line-height:1.6;';
        const buckets = summary.buckets || [];
        const maxBucketMs = Math.max(1, ...buckets.map((b) => b.playedMs || 0));
        const chartHtml = buckets.length
          ? `<div style="display:flex;align-items:flex-end;gap:4px;height:56px;margin:10px 0 14px;padding:6px 4px;background:rgba(255,255,255,0.03);border-radius:10px;">
              ${buckets.map((b) => {
                const hPct = Math.max(8, Math.round(((b.playedMs || 0) / maxBucketMs) * 100));
                const mins = Math.round((b.playedMs || 0) / 60000);
                return `<div title="${esc(b.date)}: ${mins} мин (${b.count}×)" style="flex:1;height:${hPct}%;min-width:6px;border-radius:4px 4px 2px 2px;background:var(--as-accent,#ff5500);opacity:0.86;"></div>`;
              }).join('')}
            </div>`
          : '';
        const extraLine = [
          summary.busiestDay ? `Пик: ${esc(summary.busiestDay.date)} (${formatDurationRu(summary.busiestDay.playedMs)})` : '',
          summary.newArtistsCount ? `Новых исполнителей: ${summary.newArtistsCount}` : '',
        ].filter(Boolean).join(' · ');
        const topT = (summary.topTracks || []).slice(0, 5).map((t, i) => `<div>${i + 1}. <b>${esc(t.title)}</b> — ${esc(t.artist)} (${t.count}×)</div>`).join('') || '<div>Пока пусто.</div>';
        const topA = (summary.topArtists || []).slice(0, 5).map((a, i) => `<div>${i + 1}. <b>${esc(a.name)}</b> — ${formatDurationRu(a.playedMs)} (${a.count}×)</div>`).join('') || '<div>Пока пусто.</div>';
        const topAcc = (summary.topAccounts || []).slice(0, 5).map((acc, i) => `<div>${i + 1}. <a href="${esc(acc.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--as-text,#f4f4f6);font-weight:700;text-decoration:none;">@${esc(acc.handle)}</a> — ${formatDurationRu(acc.playedMs)} (${acc.count}×)</div>`).join('') || '<div>Пока пусто.</div>';
        summaryBox.innerHTML = `
          <div style="font-size:26px;font-weight:800;font-family:var(--as-heading-font,inherit);">${formatDurationRu(summary.totalMs || 0)}</div>
          <div style="font-size:12.5px;color:var(--as-muted,#999);margin-bottom:4px;">Прослушиваний: ${summary.plays} · разных треков: ${summary.tracks} · дней подряд: ${summary.longestStreak}</div>
          ${extraLine ? `<div style="font-size:12px;color:var(--as-muted,#999);margin-bottom:8px;">${extraLine}</div>` : ''}
          ${chartHtml}
          <div style="font-size:12px;font-weight:700;color:var(--as-accent,#ff5500);margin-bottom:4px;">ТРЕКИ</div>
          ${topT}
          <div style="font-size:12px;font-weight:700;color:var(--as-accent,#ff5500);margin:10px 0 4px;">ИСПОЛНИТЕЛИ</div>
          ${topA}
          <div style="font-size:12px;font-weight:700;color:var(--as-accent,#ff5500);margin:10px 0 4px;">АККАУНТЫ SOUNDCLOUD</div>
          ${topAcc}
        `;
        bodyEl.append(
          card('Сбор и период', [
            toggleRow({ id: 'row-stats', icon: 'stats', label: 'Собирать статистику', brief: 'Прослушиванием считается от 30 секунд.', checked: s.statsEnabled, onChange: (v) => save({ statsEnabled: v }) }),
            choiceRow({
              label: 'Период',
              value: s.statsPeriodDays ?? 30,
              options: [
                { val: 7, label: '7 дней' },
                { val: 30, label: '30 дней' },
                { val: 365, label: 'Год' },
                { val: 0, label: 'Всё время' },
              ],
              onChange: async (v) => {
                await save({ statsPeriodDays: Number(v) });
                openSection('stats');
              },
            }),
            actionRow({
              icon: 'stats',
              label: 'Итоги периода (Карточка-картинка)',
              sub: 'Сгенерировать карточку статистики Arsound и скачать PNG.',
              onClick: () => {
                const accent = getComputedStyle(document.documentElement).getPropertyValue('--as-accent').trim() || '#ff5500';
                const pTitle = s.statsPeriodDays === 0 ? 'Всё время' : s.statsPeriodDays === 365 ? String(new Date().getFullYear()) : `${s.statsPeriodDays} дней`;
                const canvas = renderReviewCardCanvas(summary, pTitle, accent);
                const a = document.createElement('a');
                a.href = canvas.toDataURL('image/png');
                a.download = `arsound-review-${pTitle}.png`;
                a.click();
                showToast('Карточка итогов сохранена в PNG');
              },
            }),
          ]),
          card('Результаты', [summaryBox]),
          card('Удаление', [
            actionRow({
              icon: 'trash',
              label: 'Очистить статистику',
              danger: true,
              onClick: async () => {
                await rpc('ARSOUND_CLEAR_STATS');
                openSection('stats');
              },
            }),
          ])
        );
      } else if (secId === 'scrobble') {
        titleEl.textContent = 'Скробблинг';
        bodyEl.appendChild(sectionHeader('stats', 'Скробблинг', 'Отправка прослушанного в ListenBrainz и синхронизация с Yukino Stats'));
        const tokInp = document.createElement('div');
        tokInp.id = 'row-scrobble';
        tokInp.innerHTML = `<input type="text" class="as-input" placeholder="Токен из listenbrainz.org/settings" value="${s.listenBrainzToken || ''}">`;
        tokInp.querySelector('input').addEventListener('change', (e) => save({ listenBrainzToken: e.target.value.trim() }));
        bodyEl.appendChild(card('ListenBrainz', [
          toggleRow({
            icon: 'stats',
            label: 'Скробблинг в ListenBrainz',
            checked: s.listenBrainzEnabled,
            onChange: (v) => save({ listenBrainzEnabled: v }),
            children: (sub) => sub.appendChild(tokInp),
          }),
        ]));

        const yukinoWrap = document.createElement('div');
        yukinoWrap.style.cssText = 'display:flex;flex-direction:column;gap:10px;width:100%;';
        yukinoWrap.innerHTML = `
          <a href="https://stats.yukino.my/#account" target="_blank" rel="noopener noreferrer"
             style="font-size:12.5px;font-weight:600;color:var(--as-accent,#ff5500);text-decoration:none;align-self:flex-start;">
            Открыть Yukino Stats и получить ключ ↗
          </a>
          <div data-yk-pair style="display:flex;flex-direction:column;gap:8px;">
            <input type="password" class="as-input" data-yk-token autocomplete="off" spellcheck="false" maxlength="50" placeholder="Ключ из Yukino Stats (ar1_…)">
            <button type="button" class="as-btn as-btn-primary" data-yk-connect>Разрешить синхронизацию</button>
          </div>
          <div data-yk-linked style="display:none;flex-direction:column;gap:8px;">
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="as-btn as-btn-primary" data-yk-sync style="flex:1;">Обновить сейчас</button>
              <button type="button" class="as-btn" data-yk-stop style="flex:1;">Остановить на этом браузере</button>
            </div>
            <div style="font-size:12px;color:var(--as-muted,#9a9da8);">
              Чтобы удалить копию с сервера и отозвать ключ, отключи Arsound в аккаунте Yukino Stats.
            </div>
          </div>
          <div data-yk-status style="font-size:12.5px;color:var(--as-muted,#9a9da8);min-height:16px;"></div>
        `;
        let yukinoLinked = false;
        const ykFailures = {
          invalid: 'Ключ должен начинаться с ar1_.',
          revoked: 'Ключ недействителен или отозван. Создай новый в Yukino Stats.',
          'rate-limit': 'Погоди немного и попробуй ещё раз.',
          network: 'Нет связи с Yukino Stats.',
          unavailable: 'Yukino Stats пока не принял данные.',
        };
        const ykPairEl = yukinoWrap.querySelector('[data-yk-pair]');
        const ykLinkedEl = yukinoWrap.querySelector('[data-yk-linked]');
        const ykTokEl = yukinoWrap.querySelector('[data-yk-token]');
        const ykStatusEl = yukinoWrap.querySelector('[data-yk-status]');
        const setYkStatus = (txt) => { ykStatusEl.textContent = txt || ''; };

        let ykRowWrap = null;
        const refreshYukino = async () => {
          try {
            const r = await rpc('ARSOUND_YUKINO_STATE');
            yukinoLinked = Boolean(r?.linked);
            ykPairEl.style.display = yukinoLinked ? 'none' : 'flex';
            ykLinkedEl.style.display = yukinoLinked ? 'flex' : 'none';
            if (yukinoLinked && ykRowWrap) {
              const cb = ykRowWrap.querySelector('input[type="checkbox"]');
              const tile = ykRowWrap.querySelector('.as-icon-tile');
              const indent = ykRowWrap.querySelector('.as-indent');
              if (cb) cb.checked = true;
              if (tile) tile.classList.add('lit');
              if (indent) indent.style.display = 'flex';
            }
            if (r?.error) setYkStatus(ykFailures[r.error] || 'Не удалось синхронизировать.');
            else if (r?.savedAt) setYkStatus('Последняя синхронизация: ' + new Date(r.savedAt * 1000).toLocaleString('ru'));
            else setYkStatus('');
          } catch {
            setYkStatus('Не удалось прочитать статус Yukino Stats.');
          }
        };
        const runYukinoAct = async (type, payload) => {
          const btns = [...yukinoWrap.querySelectorAll('button')];
          btns.forEach((b) => { b.disabled = true; });
          setYkStatus('Секунду…');
          try {
            const r = await rpc(type, payload);
            if (r?.ok) {
              ykTokEl.value = '';
              showToast(type === 'ARSOUND_YUKINO_STOP' ? 'Синхронизация Yukino Stats остановлена' : 'Yukino Stats синхронизирован');
              await refreshYukino();
            } else {
              await refreshYukino();
              setYkStatus(ykFailures[r?.error] || 'Не удалось синхронизировать.');
            }
          } catch {
            setYkStatus('Не удалось связаться с расширением.');
          } finally {
            btns.forEach((b) => { b.disabled = false; });
          }
        };
        yukinoWrap.querySelector('[data-yk-connect]').addEventListener('click', () => {
          runYukinoAct('ARSOUND_YUKINO_PAIR', { token: ykTokEl.value.trim() });
        });
        ykTokEl.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            runYukinoAct('ARSOUND_YUKINO_PAIR', { token: ykTokEl.value.trim() });
          }
        });
        yukinoWrap.querySelector('[data-yk-sync]').addEventListener('click', () => runYukinoAct('ARSOUND_YUKINO_SYNC'));
        yukinoWrap.querySelector('[data-yk-stop]').addEventListener('click', () => runYukinoAct('ARSOUND_YUKINO_STOP'));

        ykRowWrap = toggleRow({
          icon: 'stats',
          label: 'Синхронизация с Yukino Stats',
          brief: 'Сводка за 30 дней и до 15 недавних записей только в твоём аккаунте.',
          checked: false,
          onChange: async (v) => {
            if (!v && yukinoLinked) {
              await runYukinoAct('ARSOUND_YUKINO_STOP');
            }
          },
          children: (sub) => sub.appendChild(yukinoWrap),
        });
        bodyEl.appendChild(card('Yukino Stats', [ykRowWrap]));
        refreshYukino();
      } else if (secId === 'storage') {
        titleEl.textContent = 'Память и загрузки';
        bodyEl.appendChild(sectionHeader('storage', 'Память и загрузки', 'Настройки скачивания треков и плейлистов'));
        bodyEl.appendChild(card('Скачивание', [
          toggleRow({
            id: 'row-dl',
            icon: 'storage',
            label: 'Предпочитать прямой поток (MP3/M4A)',
            brief: 'Когда прямого файла нет, Arsound скачивает и расшифровывает HLS-сегменты.',
            checked: s.preferProgressive,
            onChange: (v) => save({ preferProgressive: v }),
          }),
        ]));
      } else if (secId === 'ads') {
        titleEl.textContent = 'Реклама и подписка';
        bodyEl.appendChild(sectionHeader('ads', 'Реклама и подписка', 'Реклама, предложения Go и Go+, кнопки скачивания'));
        bodyEl.appendChild(card('Реклама и Go+', [
          toggleRow({ id: 'row-ads', icon: 'ads', label: 'Блокировать рекламу', brief: 'Убирает аудиорекламу и рекламные карточки.', checked: s.blockPlaybackAds, onChange: (v) => save({ blockPlaybackAds: v }) }),
          toggleRow({ icon: 'ads', label: 'Скрывать предложения подписки', brief: 'Убирает баннеры Go, Go+, Pro и Upgrade.', checked: s.hideSubscriptionOffers, onChange: (v) => save({ hideSubscriptionOffers: v }) }),
          toggleRow({ icon: 'storage', label: 'Кнопки скачивания SoundCloud — через Arsound', checked: s.interceptDownloadButtons, onChange: (v) => save({ interceptDownloadButtons: v }) }),
        ]));
      } else if (secId === 'privacy') {
        titleEl.textContent = 'Батарея и конфиденциальность';
        bodyEl.appendChild(sectionHeader('privacy', 'Конфиденциальность', 'Телеметрия SoundCloud'));
        bodyEl.appendChild(card('Приватность', [
          toggleRow({
            id: 'row-telemetry',
            icon: 'privacy',
            label: 'Телеметрия',
            brief: 'События 30с истории прослушиваний сохраняются всегда.',
            checked: s.telemetryEnabled,
            onChange: (v) => save({ telemetryEnabled: v }),
          }),
        ]));
      } else if (secId === 'updates') {
        titleEl.textContent = 'Обновления и данные';
        bodyEl.appendChild(sectionHeader('update', 'Обновления и данные', 'Резервная копия настроек и ссылки'));
        const row = document.createElement('div');
        row.id = 'row-backup';
        row.style.cssText = 'display:flex;gap:10px;padding:10px 0;';
        row.innerHTML = `<button id="as-exp" class="arsound-btn">Экспорт настроек в файл</button><button id="as-imp" class="arsound-btn arsound-btn--dislike">Импорт настроек</button><input id="as-imp-f" type="file" accept="application/json" style="display:none;">`;
        row.querySelector('#as-exp').addEventListener('click', async () => {
          const b = await rpc('ARSOUND_EXPORT_BACKUP');
          const url = URL.createObjectURL(new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' }));
          const a = document.createElement('a');
          a.href = url;
          a.download = `arsound-settings-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
        });
        row.querySelector('#as-imp').addEventListener('click', () => row.querySelector('#as-imp-f').click());
        row.querySelector('#as-imp-f').addEventListener('change', async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            const next = await rpc('ARSOUND_IMPORT_BACKUP', { backup: JSON.parse(await f.text()) });
            setSettings(next);
            showToast('Настройки Arsound восстановлены');
            openSection('updates');
          } catch (err) {
            showToast(err.message, true);
          }
        });
        bodyEl.append(
          card('Версия', [actionRow({ icon: 'update', label: 'Arsound (Browser Edition)', sub: 'v1.0.0 · по исходникам Allvoid/arsound' })]),
          card('Резервная копия', [row])
        );
      }

      if (highlightId) {
        requestAnimationFrame(() => {
          const el = document.getElementById(highlightId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.add('as-highlight');
            setTimeout(() => el.classList.remove('as-highlight'), 1800);
          }
        });
      }
    }

    backBtn.addEventListener('click', () => {
      if (inSubSection) renderHome();
      else if (inlineHost) closeSettingsView();
    });
    searchBtn.addEventListener('click', () => {
      const open = searchInput.style.display === 'none';
      searchInput.style.display = open ? 'block' : 'none';
      if (open) searchInput.focus();
      else {
        searchInput.value = '';
        searchResults.style.display = 'none';
        bodyEl.style.display = 'block';
      }
    });
    searchInput.addEventListener('input', () => {
      const q = searchInput.value.trim().toLowerCase();
      if (!q) {
        searchResults.style.display = 'none';
        bodyEl.style.display = 'block';
        return;
      }
      const hits = SEARCH_INDEX.filter((x) => x.title.toLowerCase().includes(q) || x.kw.includes(q));
      searchResults.innerHTML = '';
      searchResults.style.display = 'block';
      bodyEl.style.display = 'none';
      if (!hits.length) {
        searchResults.innerHTML = '<div style="padding:12px;color:#888;">Ничего не найдено</div>';
        return;
      }
      hits.forEach((h) => {
        const item = actionRow({
          icon: 'search',
          label: h.title,
          onClick: () => {
            searchInput.style.display = 'none';
            searchInput.value = '';
            searchResults.style.display = 'none';
            bodyEl.style.display = 'block';
            openSection(h.sec, h.id);
          },
        });
        searchResults.appendChild(item);
      });
    });

    if (initialSection) await openSection(initialSection);
    else await renderHome();
  };
})();
