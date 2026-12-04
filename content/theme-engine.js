(() => {
  const ext = globalThis.browser ?? globalThis.chrome;

  let themesCache = null;
  let fontsInjected = false;

  async function loadThemes() {
    if (themesCache) return themesCache;
    try {
      const url = ext.runtime.getURL('assets/theme/themes.json');
      const res = await fetch(url);
      const json = await res.json();
      themesCache = json.themes || [];
    } catch {
      themesCache = [];
    }
    return themesCache;
  }

  function injectBundledFonts() {
    if (fontsInjected) return;
    fontsInjected = true;
    const fontDefs = [
      ['ArsoundGolos', 'golostext_400.ttf', 400],
      ['ArsoundGolos', 'golostext_700.ttf', 700],
      ['ArsoundGolos', 'golostext_t04_800.ttf', 800],
      ['ArsoundManrope', 'manrope_500.ttf', 400],
      ['ArsoundManrope', 'manrope_600.ttf', 600],
      ['ArsoundManrope', 'manrope_800.ttf', 800],
      ['ArsoundGeologica', 'geologica_400.ttf', 400],
      ['ArsoundGeologica', 'geologica_600.ttf', 600],
      ['ArsoundGeologica', 'geologica_700.ttf', 700],
      ['ArsoundNunito', 'nunito_600.ttf', 400],
      ['ArsoundNunito', 'nunito_700.ttf', 700],
      ['ArsoundNunito', 'nunito_900.ttf', 900],
      ['ArsoundOnest', 'onest_400.ttf', 400],
      ['ArsoundOnest', 'onest_500.ttf', 500],
      ['ArsoundOnest', 'onest_600.ttf', 600],
      ['ArsoundComfortaa', 'comfortaa_700.ttf', 700],
      ['ArsoundUnbounded', 'unbounded_600.ttf', 600],
    ];
    const css = fontDefs
      .map(
        ([family, file, weight]) => `@font-face {
  font-family: '${family}';
  src: url('${ext.runtime.getURL(`assets/theme/fonts/${file}`)}') format('truetype');
  font-weight: ${weight};
  font-display: swap;
}`
      )
      .join('\n');
    const el = document.createElement('style');
    el.id = 'arsound-fonts-style';
    el.textContent = css;
    document.head.appendChild(el);
  }

  function hexToRgbTuple(hex) {
    const clean = String(hex || '#121212').replace('#', '').slice(0, 6);
    if (clean.length !== 6) return '18, 18, 18';
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `${r}, ${g}, ${b}`;
  }

  function hexWithAlpha(hex, alpha01) {
    const rgb = hexToRgbTuple(hex);
    return `rgba(${rgb}, ${Math.max(0, Math.min(1, alpha01))})`;
  }

  function resolveFontFamily(themeObj, choice) {
    const map = {
      soundcloud: '"Söhne"',
      golos: '"ArsoundGolos"',
      manrope: '"ArsoundManrope"',
      geologica: '"ArsoundGeologica"',
      nunito: '"ArsoundNunito"',
      onest: '"ArsoundOnest"',
    };
    if (choice && choice !== 'theme' && map[choice]) return map[choice];
    const reg = themeObj?.fonts?.regular || '';
    if (reg.startsWith('golostext')) return '"ArsoundGolos"';
    if (reg.startsWith('manrope')) return '"ArsoundManrope"';
    if (reg.startsWith('geologica')) return '"ArsoundGeologica"';
    if (reg.startsWith('nunito')) return '"ArsoundNunito"';
    if (reg.startsWith('onest')) return '"ArsoundOnest"';
    return '"ArsoundOnest", "Söhne"';
  }

  function ensureStyleEl(id, appendTail = false) {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('style');
      el.id = id;
      (document.head || document.documentElement).appendChild(el);
    } else if (appendTail && document.head && el.parentElement === document.head && document.head.lastElementChild !== el) {
      document.head.appendChild(el);
    }
    return el;
  }

  const PLAYERBAR_NORMALIZE_CSS = `
    html body .playControls .playControls__soundBadge {
      width: clamp(360px, 33vw, 460px) !important;
      max-width: 48vw !important;
    }
    html body .playControls .playbackSoundBadge__actions {
      display: flex !important;
      align-items: center !important;
      flex-shrink: 0 !important;
    }
    html body .playControls .playbackSoundBadge__actions > a.playbackSoundBadge__showQueue {
      width: 32px !important;
      height: 32px !important;
      min-width: 32px !important;
      min-height: 32px !important;
      padding: 0 !important;
      margin-right: var(--spacing-1x, 8px) !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      flex-shrink: 0 !important;
    }
    html body .playControls .playbackSoundBadge__actions > a.playbackSoundBadge__showQueue > div {
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      width: 16px !important;
      height: 16px !important;
    }
    html body .playControls .playbackSoundBadge__actions > .sc-button {
      flex-shrink: 0 !important;
      float: none !important;
    }
    html body .playControls .playControls__elements .sc-button-secondary,
    html body .playControls .playControls__elements .sc-button-secondary:hover,
    html body .playControls .playControls__elements .sc-button-secondary:active,
    html body .playControls .playControls__elements .sc-button-secondary.sc-button-selected,
    html body .playControls .playControls__elements .sc-button-secondary:disabled {
      background-color: transparent !important;
      --button-secondary-background-color: transparent !important;
      --button-secondary-selected-background-color: transparent !important;
      --button-secondary-active-background-color: transparent !important;
      --button-secondary-disabled-background-color: transparent !important;
    }
    html body .playControls .playbackSoundBadge__actions > .arsound-player-lyrics {
      margin-right: 0 !important;
    }
  `;

  function ensurePlayerBarStyle() {
    const el = ensureStyleEl('arsound-playerbar-style', true);
    if (el.textContent !== PLAYERBAR_NORMALIZE_CSS) {
      el.textContent = PLAYERBAR_NORMALIZE_CSS;
    }
  }
  ensurePlayerBarStyle();

  function ensureWallpaperLayer(wallpaper) {
    let layer = document.getElementById('arsound-wallpaper-layer');
    if (!wallpaper?.url) {
      layer?.remove();
      return;
    }
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'arsound-wallpaper-layer';
      layer.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden;';
      layer.innerHTML = '<div class="arsound-wp-img"></div><div class="arsound-wp-dim"></div>';
      document.body.prepend(layer);
    }
    const img = layer.querySelector('.arsound-wp-img');
    const dim = layer.querySelector('.arsound-wp-dim');
    const blur = Number(wallpaper.blur ?? 8);
    const dimAlpha = Math.max(0, Math.min(0.95, Number(wallpaper.dim ?? 65) / 100));
    img.style.cssText = `position:absolute;inset:-24px;background-image:url("${wallpaper.url.replace(/"/g, '\\"')}");background-size:cover;background-position:center;filter:blur(${blur}px);`;
    dim.style.cssText = `position:absolute;inset:0;background:rgba(10,10,14,${dimAlpha});`;
  }

  function applyHomeGreeting(greeting, color) {
    const existing = document.getElementById('arsound-home-greeting');
    const isHome = location.pathname === '/' || location.pathname === '/discover';
    if (!greeting || !isHome) {
      existing?.remove();
      return;
    }
    const host =
      document.querySelector('[data-test-id="home"]')?.parentElement ||
      document.querySelector('.l-main .l-content') ||
      document.querySelector('[class*="LayoutWrapper_AppBodyMain"]');
    if (!host) return;
    if (!existing) {
      const banner = document.createElement('div');
      banner.id = 'arsound-home-greeting';
      banner.style.cssText = `padding:16px 20px;margin:12px 16px 6px;border-radius:var(--as-card-radius,12px);background:var(--as-surface,rgba(255,255,255,0.06));border:1px solid var(--as-border,rgba(255,255,255,0.1));font-family:var(--as-heading-font,inherit);font-size:22px;font-weight:800;letter-spacing:-0.02em;color:${color || 'var(--as-accent,#ff5500)'};`;
      banner.textContent = greeting;
      host.prepend(banner);
    } else {
      existing.textContent = greeting;
      if (color) existing.style.color = color;
    }
  }

  window.__ARSOUND_GET_THEMES__ = loadThemes;

  let cachedArtworkAccent = null;
  let lastArtUrl = '';

  async function extractAccentFromArtwork(url) {
    if (!url || url === lastArtUrl) return cachedArtworkAccent;
    lastArtUrl = url;
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
        img.src = url;
      });
      const c = document.createElement('canvas');
      c.width = 16;
      c.height = 16;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, 16, 16);
      const data = ctx.getImageData(0, 0, 16, 16).data;
      let bestR = 208, bestG = 188, bestB = 255, bestScore = -1;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const sat = max === 0 ? 0 : (max - min) / max;
        const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
        const score = sat * 2 + (lum > 0.25 && lum < 0.85 ? 1 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestR = r; bestG = g; bestB = b;
        }
      }
      // Lift lightness so accent stays vivid on dark UI
      const lift = (v) => Math.min(255, Math.round(v * 0.78 + 255 * 0.22));
      const hex = '#' + [lift(bestR), lift(bestG), lift(bestB)].map((v) => v.toString(16).padStart(2, '0')).join('');
      cachedArtworkAccent = hex;
      return hex;
    } catch {
      return null;
    }
  }

  function mixDarkBgFromHex(hex, amount = 0.08) {
    const clean = String(hex || '#D0BCFF').replace('#', '').slice(0, 6);
    const r = Math.round(14 + parseInt(clean.slice(0, 2), 16) * amount);
    const g = Math.round(14 + parseInt(clean.slice(2, 4), 16) * amount);
    const b = Math.round(18 + parseInt(clean.slice(4, 6), 16) * amount);
    return '#' + [r, g, b].map((v) => Math.min(255, v).toString(16).padStart(2, '0')).join('');
  }

  window.__ARSOUND_APPLY_THEME__ = async function (settings) {
    if (!settings) return;
    injectBundledFonts();
    ensurePlayerBarStyle();

    const ds = document.documentElement.dataset;
    ds.arsoundSmoothUi = String(settings.smoothAnimations !== false);
    ds.arsoundHideUpsells = String(!!settings.hideSubscriptionOffers);
    ds.arsoundBlockAds = String(!!settings.blockPlaybackAds);
    ds.arsoundHideComments = String(!!settings.hidePlayerComments);
    ds.arsoundMobileNewPlayer = String(settings.mobileNewPlayer !== false);
    ds.arsoundHideNavHome = String(!!settings.navbarHide?.home);
    ds.arsoundHideNavFeed = String(!!settings.navbarHide?.feed);
    ds.arsoundHideNavLibrary = String(!!settings.navbarHide?.library);
    ds.arsoundHideNavWave = String(!!settings.navbarHide?.wave);
    ds.arsoundHideNavUpload = String(!!settings.navbarHide?.upload);

    const themes = await loadThemes();
    const themeObj = themes.find((t) => t.id === settings.theme) || null;
    const styleEl = ensureStyleEl('arsound-theme-style');

    const hasWallpaper = !!settings.wallpaper?.url;
    ensureWallpaperLayer(settings.wallpaper);

    let tokens = null;
    let decor = null;
    let radii = { card: 12 };

    if (settings.theme === 'monet') {
      let browserTheme = null;
      try {
        const resp = await ext.runtime.sendMessage({ type: 'ARSOUND_GET_BROWSER_THEME' });
        if (resp?.ok) browserTheme = resp.data;
      } catch {}

      let accent = browserTheme?.accent || null;
      if (!accent) {
        const artStyle = document.querySelector('.playbackSoundBadge__avatar span')?.style?.backgroundImage || '';
        const artUrl =
          artStyle.replace(/^url\(["']?/, '').replace(/["']?\)$/, '') ||
          document.querySelector('[class*="FullPlayer_FullPlayerArtworkImage"], [class*="MiniPlayer_MiniPlayerArtworkImage"]')?.src ||
          '';
        accent = await extractAccentFromArtwork(artUrl);
      }
      if (!accent) accent = themeObj?.tokens?.accent || '#D0BCFF';
      const bg = browserTheme?.bg || mixDarkBgFromHex(accent, 0.07);
      const surface = browserTheme?.surface || mixDarkBgFromHex(accent, 0.13);
      tokens = {
        bg,
        surface,
        surface2: mixDarkBgFromHex(accent, 0.22),
        deep: accent,
        border: hexWithAlpha(accent, 0.28),
        accent,
        pink: accent,
        muted: '#C4C0D0',
        text2: browserTheme?.text || '#FFFFFF',
        tabbar: bg,
      };
      decor = { settingsGlow: hexWithAlpha(accent, 0.26), settingsBadge: accent, settingsStrips: [accent], homeHelloColor: accent };
    } else if (settings.theme === 'custom') {
      const bg = settings.customTheme?.bg || '#121212';
      const accent = settings.customTheme?.accent || '#FF5500';
      tokens = {
        bg,
        surface: bg,
        surface2: '#282828',
        deep: accent,
        border: '#393939',
        accent,
        pink: accent,
        muted: '#B2B2B2',
        text2: '#FFFFFF',
        tabbar: bg,
      };
      decor = { settingsGlow: hexWithAlpha(accent, 0.25), settingsBadge: accent, settingsStrips: [accent], homeHelloColor: accent };
    } else if (themeObj) {
      tokens = themeObj.tokens;
      decor = themeObj.decor || {};
      radii = themeObj.radii || radii;
    }

    applyHomeGreeting(settings.homeGreeting, decor?.homeHelloColor || tokens?.accent);
    window.__ARSOUND_APPLY_EFFECT__?.(settings, tokens);
    window.__ARSOUND_APPLY_MOTION_BLUR__?.(settings);

    const fontMain = resolveFontFamily(themeObj, settings.fontChoice);
    const headingFont =
      themeObj?.fonts?.bold === 'unbounded_600'
        ? '"ArsoundUnbounded"'
        : themeObj?.fonts?.bold === 'comfortaa_700'
          ? '"ArsoundComfortaa"'
          : fontMain;

    if (!tokens && !hasWallpaper) {
      styleEl.textContent = `
        :root {
          --as-bg: #121212;
          --as-surface: #1c1c21;
          --as-surface2: #2c2c34;
          --as-accent: #ff5500;
          --as-text: #ffffff;
          --as-muted: #999999;
          --as-border: rgba(255,255,255,0.12);
          --as-card-radius: 12px;
          --as-glow: rgba(255,85,0,0.18);
          --as-badge: #ff5500;
          --as-strip: none;
          --as-heading-font: "ArsoundOnest", system-ui, sans-serif;
        }
        ${settings.fontChoice && settings.fontChoice !== 'theme' ? `:root { --font-main: ${fontMain}, system-ui, sans-serif !important; }` : ''}
      `;
      return;
    }

    const bg = hasWallpaper ? 'transparent' : tokens?.bg || '#121212';
    const rawSurface = tokens?.surface || '#18181e';
    const cardOpacity = settings.cardsEnabled ? (Number(settings.cardsOpacity ?? 88) / 100) : 1;
    const cardSurface = hasWallpaper || settings.cardsEnabled ? hexWithAlpha(rawSurface, cardOpacity) : rawSurface;
    const surface2 = tokens?.surface2 || '#2a2a32';
    const accent = tokens?.accent || '#ff5500';
    const text = settings.textColour && settings.textColour !== 'theme' ? settings.textColour : (themeObj?.dark?.primary || '#FFFFFF');
    const muted = tokens?.muted || '#999999';
    const radiusPx = settings.cardsEnabled ? Number(settings.cardsRadiusDp ?? radii.card ?? 12) : (radii.card ?? 8);
    const outlineColor =
      !settings.cardsEnabled || settings.cardsOutline === 'none'
        ? 'transparent'
        : settings.cardsOutline === 'plain'
          ? 'rgba(255,255,255,0.14)'
          : hexWithAlpha(accent, 0.25);

    const accentRgb = hexToRgbTuple(accent);
    const surfaceRgb = hexToRgbTuple(rawSurface);
    const textRgb = hexToRgbTuple(text);
    const mutedRgb = hexToRgbTuple(muted);

    styleEl.textContent = `
      :root, body.theme-dark, body.theme-light,
      [class*="ThemeRoot_"], [class*="ThemeDark_"], [class*="ThemeLight_"] {
        --as-bg: ${tokens?.bg || '#121212'};
        --as-surface: ${rawSurface};
        --as-surface-card: ${cardSurface};
        --as-surface2: ${surface2};
        --as-accent: ${accent};
        --as-pink: ${tokens?.pink || accent};
        --as-text: ${text};
        --as-muted: ${muted};
        --as-border: ${outlineColor};
        --as-card-radius: ${radiusPx}px;
        --as-glow: ${decor?.settingsGlow || hexWithAlpha(accent, 0.22)};
        --as-badge: ${decor?.settingsBadge || accent};
        --as-strip: ${decor?.settingsStrips?.[0] || accent};
        --as-heading-font: ${headingFont}, system-ui, sans-serif;

        /* SoundCloud Desktop Native CSS Custom Properties (from sc-source-pc) */
        --font-main: ${fontMain}, system-ui, -apple-system, sans-serif !important;
        --special-color: ${accent} !important;
        --special-rgb: ${accentRgb} !important;
        --font-special-color: ${accent} !important;
        --button-special-background-color: ${accent} !important;
        --checkbox-checked-background-color: ${accent} !important;
        --checkbox-checked-border-color: ${accent} !important;

        --surface-color: ${hasWallpaper ? cardSurface : (tokens?.bg || '#121212')} !important;
        --surface-rgb: ${surfaceRgb} !important;
        --background-dark-color: ${tokens?.bg || '#121212'} !important;
        --background-surface-color: ${hasWallpaper ? cardSurface : rawSurface} !important;
        --highlight-color: ${surface2} !important;
        --background-highlight-color: ${surface2} !important;

        --primary-color: ${text} !important;
        --primary-rgb: ${textRgb} !important;
        --font-primary-color: ${text} !important;
        --secondary-color: ${muted} !important;
        --secondary-rgb: ${mutedRgb} !important;
        --font-secondary-color: ${muted} !important;
        --link-color: ${tokens?.pink || accent} !important;
        --font-link-color: ${tokens?.pink || accent} !important;

        --button-secondary-background-color: ${surface2} !important;
        --button-secondary-font-color: ${text} !important;
        --button-secondary-hover-font-color: rgba(${textRgb}, 0.55) !important;
        --button-secondary-disabled-background-color: ${surface2} !important;
        --button-secondary-disabled-font-color: ${muted} !important;
        --button-secondary-selected-background-color: ${surface2} !important;
        --button-secondary-selected-font-color: ${accent} !important;
        --button-secondary-selected-hover-font-color: rgba(${accentRgb}, 0.65) !important;
        --button-secondary-selected-active-background-color: ${surface2} !important;
        --button-secondary-selected-active-font-color: ${accent} !important;
        --button-secondary-active-background-color: ${surface2} !important;
        --button-secondary-active-font-color: ${text} !important;
        --button-tertiary-background-color: ${rawSurface} !important;
        --button-tertiary-font-color: ${text} !important;

        /* SoundCloud Next-Gen MUI pages (Artist Studio /n/artists iframe, etc.) */
        --mui-palette-background-default: ${tokens?.bg || '#121212'} !important;
        --mui-palette-background-defaultChannel: ${hexToRgbTuple(tokens?.bg || '#121212').replace(/,/g, '')} !important;
        --mui-palette-background-paper: ${rawSurface} !important;
        --mui-palette-background-paperChannel: ${surfaceRgb.replace(/,/g, '')} !important;
        --mui-palette-background-dark: ${tokens?.bg || '#121212'} !important;
        --mui-palette-background-tonal: ${rawSurface} !important;
        --mui-palette-background-low: ${rawSurface} !important;
        --mui-palette-background-mid: ${surface2} !important;
        --mui-palette-background-high: ${surface2} !important;
        --mui-palette-brand-main: ${accent} !important;
        --mui-palette-brand-mainChannel: ${accentRgb.replace(/,/g, '')} !important;
        --mui-palette-text-primary: ${text} !important;
        --mui-palette-text-primaryChannel: ${textRgb.replace(/,/g, '')} !important;
        --mui-palette-text-secondary: ${muted} !important;
        --mui-palette-text-secondaryChannel: ${mutedRgb.replace(/,/g, '')} !important;
        --mui-palette-divider: ${outlineColor !== 'transparent' ? outlineColor : `rgba(${textRgb}, 0.12)`} !important;
        --mui-palette-AppBar-darkBg: ${rawSurface} !important;
        --mui-palette-AppBar-defaultBg: ${rawSurface} !important;
        --mui-palette-secondary-light: ${surface2} !important;
        --mui-palette-action-secondary: ${surface2} !important;
      }

      html.mui-theme-dark, html.mui-theme-light {
        --mui-palette-background-default: ${tokens?.bg || '#121212'} !important;
        --mui-palette-background-paper: ${rawSurface} !important;
        --mui-palette-background-dark: ${tokens?.bg || '#121212'} !important;
        --mui-palette-background-tonal: ${rawSurface} !important;
        --mui-palette-background-low: ${rawSurface} !important;
        --mui-palette-background-mid: ${surface2} !important;
        --mui-palette-background-high: ${surface2} !important;
        --mui-palette-brand-main: ${accent} !important;
        --mui-palette-text-primary: ${text} !important;
        --mui-palette-text-secondary: ${muted} !important;
      }

      body, #app, #__next, .l-container, .l-main, .l-content,
      [class*="LayoutWrapper_AppContainer"], [class*="LayoutWrapper_AppBody"] {
        background-color: ${bg} !important;
        color: ${text} !important;
        font-family: ${fontMain}, system-ui, sans-serif !important;
      }

      .webiIframe {
        background-color: ${tokens?.bg || '#121212'} !important;
      }

      .header,
      header[class*="Header_Position__"],
      [class*="Header_Container__"],
      [class*="Header_SearchHeaderContainer__"] {
        background-color: ${hexWithAlpha(tokens?.tabbar || rawSurface, hasWallpaper ? 0.84 : 0.96)} !important;
        backdrop-filter: blur(14px);
      }

      .headerMenu, .moreMenu, .profileMenu, .dropdownContent__container, .dropdownMenu, .headerSearch__results, .dialog,
      [class*="Modal_Modal__"]:not([class*="Modal_PositionFull"]),
      [class*="SearchBar_SearchBar__"] {
        background-color: ${rawSurface} !important;
        color: ${text} !important;
        border: 1px solid ${outlineColor !== 'transparent' ? outlineColor : `rgba(${textRgb}, 0.14)`} !important;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45) !important;
      }

      [class*="Modal_Modal__"][class*="Modal_PositionFull"] {
        background-color: ${tokens?.bg || rawSurface} !important;
        border: none !important;
        box-shadow: none !important;
      }

      [class*="SearchBar_SearchFieldInput__"] {
        color: ${text} !important;
      }

      .headerMenu__list, .dropdownContent__header, .dropdownContent__listItem {
        border-color: rgba(${textRgb}, 0.1) !important;
      }

      .headerMenu__link:hover, .headerMenu__link:focus,
      .profileMenu__item:hover, .profileMenu__item:focus,
      .dropdownContent__listItem:hover {
        background-color: ${surface2} !important;
      }

      .dropdownContent__header h2 {
        color: ${text} !important;
      }

      .dropdownContent__headerButton {
        color: ${accent} !important;
      }

      .playControls__bg, .playControls__inner,
      [class*="NavBar_NavBarContainer__"],
      [class*="MiniPlayer_MiniPlayer__"] {
        background-color: ${hexWithAlpha(tokens?.tabbar || rawSurface, hasWallpaper ? 0.88 : 0.98)} !important;
        backdrop-filter: blur(14px);
      }

      [class*="FullPlayer_FullPlayer__"] {
        background-color: ${tokens?.bg || rawSurface} !important;
        color: ${text} !important;
      }

      .header__navMenuItem.selected, .g-tabs-link.active, .sc-button-selected,
      [class*="NavBar_NavBarLinkTitleActive__"],
      [class*="NavBar_NavBarLink__"][aria-current="page"],
      [class*="Tabs_TabNavItemActive__"] {
        color: ${accent} !important;
        border-color: ${accent} !important;
      }

      .sc-button-cta, .sc-button-orange, .playbackTimeline__progressBar, .volume__sliderProgress,
      [class*="MiniPlayer_MiniPlayerProgressBar__"]::-webkit-progress-value {
        background-color: ${accent} !important;
        border-color: ${accent} !important;
      }
      [class*="MiniPlayer_MiniPlayerProgressBar__"]::-moz-progress-bar {
        background-color: ${accent} !important;
      }

      ${settings.cardsEnabled ? `
        .mixedSelectionModule, .sound__body, .trackItem, .l-sidebar-right, .modal__modal, .systemPlaylistHero,
        [class*="Cell_CellLink__"], [class*="PlayableHeader_Information__"], [class*="TagsList_PillButton__"] {
          background-color: ${cardSurface} !important;
          border: 1px solid ${outlineColor} !important;
          border-radius: ${radiusPx}px !important;
          padding: 10px 12px;
        }
      ` : ''}
    `;
  };

  // Auto-sync theme inside embedded SoundCloud iframes (e.g. Artist Studio /n/artists)
  if (window.self !== window.top) {
    ext.runtime.sendMessage({ type: 'ARSOUND_GET_STATE' }).then((res) => {
      if (res?.ok && res.data?.settings) window.__ARSOUND_APPLY_THEME__?.(res.data.settings);
    }).catch(() => {});
    ext.runtime.onMessage.addListener((msg) => {
      if (msg?.type === 'ARSOUND_STATE_UPDATED' && msg.payload?.settings) {
        window.__ARSOUND_APPLY_THEME__?.(msg.payload.settings);
      }
    });
  }
})();
