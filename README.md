# Arsound for SoundCloud (Browser Edition)

> **[English](#english) · [Русский](#русский)**
>
> **Note / Примечание:** This extension is **100% vibe-coded** — built entirely via AI-assisted vibe coding. / Это расширение **полностью вайбкоженное** (`full vibe-coded`).

---

## English

Browser extension port of the Android mod [Allvoid/arsound](https://github.com/Allvoid/arsound) for Chrome / Chromium MV3 and Firefox MV3, adapted natively to SoundCloud Desktop (`soundcloud.com`) and Mobile Web (`m.soundcloud.com`). See [CHANGELOG.md](CHANGELOG.md) for release notes.

### Features
- **Themes, Live Backgrounds & Fonts (`Golos`, `Manrope`, `Geologica`, `Nunito`, `Onest`, `Unbounded`, `Comfortaa`):**
  - Scarlet (embers), Cobalt (stars & meteors), Mint (fireflies), Sakura (petals), Lime (scanner & tiles), Winter (snowflakes, garland sparkles & frost), Storm (rain, ripples & lightning), Vinyl (spinning record & tonearm), Monet (adaptive accent), Custom theme.
  - Cards & outlines, blurred/dimmed wallpapers (local file, URL, or Wallhaven), home greeting, smooth GPU UI animations, plus theming for SoundCloud Artist Studio (`/n/artists` iframe) and dropdown menus.
- **My Wave (Моя волна):**
  - Canvas wave player supporting SoundCloud (including HLS assembly), Last.fm, and Deezer sources, plus **Artist Wave** (launch from any artist profile or by artist name inside My Wave) with strict artist & genre filtering.
- **Native In-SoundCloud Settings & Controls:**
  - Embedded right inside SoundCloud (header `Arsound` button, `/settings` tab, `...` menu, and clicking the browser extension icon) — no separate popup window.
- **Audio & Lyrics:**
  - 10-band Web Audio Equalizer with 21 presets and preamp (`-50..+25 dB`), **Speed up / Slowed** (vinyl pitch/rate), **Bass boost**, **Reverb**, sleep timer, draggable **Next up** & **Lyrics** drawers.
  - Multi-provider lyrics waterfall with **Yukino Lyrics (`lyrics.yukino.my`)** as primary source (including syllable-level `segments` & track annotations popup), **SpicyLyrics** (`Syllable` / `Line` / `Static`), **LRCLIB**, **Yandex Music**, **Kugou**, **Genius**, and **lyrics.ovh**, plus an in-drawer provider switcher filtered to available sources.
- **Downloads, Filters, Transfer & Stats:**
  - MP3/M4A & AES-128 HLS track/playlist downloading, ad & Go+ upsell removal, telemetry blocker, duplicate & repost filters, **Dislike**, playlist transfer from **Yandex Music**, **VK**, and **YouTube Music**, YouTube Music search inside SoundCloud `/search`, local listening stats + PNG Review Card export.

### Yukino Stats
In **Arsound → Statistics → Connect Yukino Stats**, enter the Arsound key from **Account** on [stats.yukino.my](https://stats.yukino.my/#account). Sync is off until you pair. It sends a private 30-day summary and up to 15 recent titles, without audio, track URLs, or SoundCloud credentials. Stop local sync from the extension; revoke the key and delete the server copy from Yukino Stats.

### Build & Install
```bash
node scripts/build.mjs
```
- **Chrome / Yandex / Edge / Brave:** `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome`
- **Firefox:** `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `dist/firefox/manifest.json`

---

## Русский

Порт Android-мода [Allvoid/arsound](https://github.com/Allvoid/arsound) в браузерное расширение (Chrome / Chromium MV3 и Firefox MV3) для десктопного (`soundcloud.com`) и мобильного (`m.soundcloud.com`) веба SoundCloud. История изменений — в [CHANGELOG.md](CHANGELOG.md).

### Что перенесено и добавлено
- **Темы, живые эффекты и шрифты (`Golos`, `Manrope`, `Geologica`, `Nunito`, `Onest`, `Unbounded`, `Comfortaa`):**
  - Алый (искры), Кобальт (звёзды и метеоры), Мята (светлячки), Сакура (лепестки), Лайм (сканер и квадраты), Зима (снег, огоньки и иней), Гроза (дождь и молнии), Винил (вращающаяся пластинка), Monet, Своя тема.
  - Карточки и рамки, обои с размытием/затемнением и Wallhaven, приветствие на Главной, плавные GPU-анимации интерфейса, поддержка тем для Artist Studio (`/n/artists` iframe) и выпадающих меню.
- **«Моя волна»:**
  - Плеер волны на Canvas (включая воспроизведение HLS-треков SoundCloud) с источниками **SoundCloud**, **Last.fm**, **Deezer**, а также **Волна по исполнителю** (из профиля артиста или по имени прямо в окне волны) с проверкой артиста и жанра.
- **Всё внутри SoundCloud:**
  - Настройки Arsound открываются прямо на сайте (кнопка **Arsound** в шапке, вкладка в `/settings`, пункт в `...` и по клику на иконку расширения).
- **Звук и тексты песен:**
  - 10-полосный Web Audio эквалайзер с 21 пресетом и преампом (`-50..+25 дБ`), меню эффектов в плеере (**Speed up / Slowed**, **Bass boost**, **Reverb**), таймер сна, перетаскиваемые окна **Next up** и текста.
  - Поиск текстов: **Yukino Lyrics (`lyrics.yukino.my`, основной источник)** с послоговой синхронизацией (`segments`) и окном пояснений (аннотаций), **SpicyLyrics** (`Syllable` / `Line` / `Static`), **LRCLIB**, **Яндекс Музыка**, **Kugou**, **Genius** и **lyrics.ovh**, а также переключатель доступных источников прямо в окне текста.
- **Скачивание, фильтры, перенос и статистика:**
  - Прямые потоки и сборка/расшифровка HLS (AES-128), удаление рекламы/Go+/телеметрии, фильтр дубликатов и репостов, **Не нравится**, перенос из **Яндекс Музыки**, **VK** и **YouTube Music**, поиск YouTube Music в `/search`, локальная статистика + PNG-карточка **Итоги периода**.

### Yukino Stats
В **Arsound → Статистика → Подключить Yukino Stats** вставь ключ Arsound из раздела **Аккаунт** на [stats.yukino.my](https://stats.yukino.my/#account). До привязки ничего не отправляется. После неё синхронизируется личная сводка за 30 дней и до 15 недавних треков, без аудио, ссылок и данных входа SoundCloud. Остановить отправку можно в расширении, отозвать ключ и удалить копию — на Yukino Stats.

### Сборка и установка
```bash
node scripts/build.mjs
```
- **Chrome / Яндекс / Edge / Brave:** `chrome://extensions` → Режим разработчика → Загрузить распакованное → `dist/chrome`
- **Firefox:** `about:debugging#/runtime/this-firefox` → Загрузить временное дополнение → `dist/firefox/manifest.json`

---

## License & Credits / Лицензия и благодарности
- **GNU General Public License v3.0** (see [LICENSE](LICENSE)).
- Based on [Allvoid/arsound](https://github.com/Allvoid/arsound) (GPLv3).
- Lyrics renderer & highlighting modes (`Syllable` / `Line` / `Static`) inspired by [Spikerko/spicy-lyrics](https://github.com/Spikerko/spicy-lyrics).
