import { storageGet, storageSet } from './browser-compat.js';

export const DEFAULT_SETTINGS = {
  // Appearance & Theme (AppearanceScreen + CardRows + WallpaperRows)
  theme: 'scarlet', // 'soundcloud' | 'scarlet' | 'cobalt' | 'mint' | 'sakura' | 'lime' | 'winter' | 'storm' | 'vinyl' | 'monet' | 'custom'
  themeEffectEnabled: true,
  themeEffectDensity: 100, // 50 | 100 | 160
  smoothAnimations: true,
  motionBlur: false,
  motionBlurScroll: true,
  motionBlurAmount: 45, // 0..100
  motionBlurStretch: 200, // 100..400 (1.00x..4.00x)
  fontChoice: 'theme', // 'theme' | 'soundcloud' | 'golos' | 'manrope' | 'geologica' | 'nunito' | 'onest'
  textColour: 'theme', // 'theme' | custom hex
  customTheme: {
    bg: '#121212',
    accent: '#FF5500',
  },
  cardsEnabled: true,
  cardsRadiusDp: 12,
  cardsOutline: 'accent', // 'accent' | 'plain' | 'none'
  cardsOpacity: 88,
  wallpaper: {
    url: '',
    blur: 8,
    dim: 65,
  },
  homeGreeting: '',

  // Bottom bar / Navigation (BottomBarScreen)
  navbarHide: {
    home: false,
    wave: false,
    feed: false,
    library: false,
    upload: false,
    upgrade: true,
  },

  // Playback & Equalizer (PlaybackScreen + VersionRows + AudioEqualizer)
  versionSpeed: 'normal', // 'normal' | 'slowed' | 'speed_up'
  slowedPercent: 85,
  speedUpPercent: 125,
  reverbLevel: 0, // 0=off, 1=weak, 2=medium, 3=strong
  bassBoostLevel: 0, // 0..3
  loudnessNormalization: false,
  hidePlayerComments: false,
  mobileNewPlayer: true,
  lyricsEnabled: true,
  spicyLyricsApiKey: '',
  eqEnabled: false,
  eqPreset: 'p:flat',
  eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // dB -12..+12 on 31..16k
  eqPreampDb: 0, // -50..+25 dB

  // Recommendations & Feed (RecommendationsScreen + WaveScreen)
  duplicateFilter: true,
  mergeEditedVersions: false,
  hideFeedReposts: false,
  dislikeEnabled: true,
  waveSources: {
    soundcloud: true,
    lastfm: true,
    deezer: true,
  },
  lastFmApiKey: '',

  // Stats & Scrobbling (StatsScreen + ScrobbleScreen)
  statsEnabled: true,
  statsPeriodDays: 30,
  listenBrainzEnabled: false,
  listenBrainzToken: '',

  // Ads, Privacy & Downloads (AdsScreen + PrivacyScreen + StorageScreen)
  blockPlaybackAds: true,
  hideSubscriptionOffers: true,
  interceptDownloadButtons: true,
  hideImportBanner: true,
  telemetryEnabled: false,
  preferProgressive: true,
};

export const STORAGE_KEYS = {
  SETTINGS: 'arsound_settings',
  DISLIKED_TRACKS: 'arsound_disliked_tracks',
  WAVE_MEMORY: 'arsound_wave_memory',
  WAVE_LAST_LIST: 'arsound_wave_last_list',
  SC_AUTH: 'arsound_sc_auth',
  STATS: 'arsound_stats',
  LIKES_24H: 'arsound_likes_24h',
};

export async function getSettings() {
  const { [STORAGE_KEYS.SETTINGS]: saved } = await storageGet(STORAGE_KEYS.SETTINGS);
  return mergeSettings(DEFAULT_SETTINGS, saved || {});
}

export async function updateSettings(patch) {
  const current = await getSettings();
  const next = mergeSettings(current, patch || {});
  await storageSet({ [STORAGE_KEYS.SETTINGS]: next });
  return next;
}

function mergeSettings(base, patch) {
  return {
    ...base,
    ...patch,
    customTheme: { ...base.customTheme, ...(patch.customTheme || {}) },
    wallpaper: { ...base.wallpaper, ...(patch.wallpaper || {}) },
    navbarHide: { ...base.navbarHide, ...(patch.navbarHide || {}) },
    waveSources: { ...base.waveSources, ...(patch.waveSources || {}) },
  };
}

export async function exportBackup() {
  const data = await storageGet([
    STORAGE_KEYS.SETTINGS,
    STORAGE_KEYS.DISLIKED_TRACKS,
    STORAGE_KEYS.WAVE_MEMORY,
    STORAGE_KEYS.STATS,
  ]);
  return {
    app: 'arsound-extension',
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    settings: data[STORAGE_KEYS.SETTINGS] || DEFAULT_SETTINGS,
    dislikedTracks: data[STORAGE_KEYS.DISLIKED_TRACKS] || {},
    waveMemory: data[STORAGE_KEYS.WAVE_MEMORY] || { heard: [], skipped: {} },
    stats: data[STORAGE_KEYS.STATS] || null,
  };
}

export async function importBackup(json) {
  if (!json || json.app !== 'arsound-extension' || typeof json.settings !== 'object') {
    throw new Error('Неверный формат файла резервной копии Arsound');
  }
  const updates = {
    [STORAGE_KEYS.SETTINGS]: mergeSettings(DEFAULT_SETTINGS, json.settings),
  };
  if (json.dislikedTracks && typeof json.dislikedTracks === 'object') {
    updates[STORAGE_KEYS.DISLIKED_TRACKS] = json.dislikedTracks;
  }
  if (json.waveMemory && typeof json.waveMemory === 'object') {
    updates[STORAGE_KEYS.WAVE_MEMORY] = json.waveMemory;
  }
  if (json.stats && typeof json.stats === 'object') {
    updates[STORAGE_KEYS.STATS] = json.stats;
  }
  await storageSet(updates);
  return updates[STORAGE_KEYS.SETTINGS];
}
