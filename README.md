# Arsound for SoundCloud (Browser Edition)

Порт Android-мода [Allvoid/arsound](https://github.com/Allvoid/arsound) в браузерное расширение (Chrome / Chromium MV3 и Firefox MV3), адаптированный под десктопную вёрстку SoundCloud.

## Что перенесено из Arsound
- **Темы и живые эффекты из `themes.json` + шрифты (`Golos`, `Manrope`, `Geologica`, `Nunito`, `Onest`, `Unbounded`, `Comfortaa`):**
  - Алый (искры), Кобальт (звёзды и метеоры), Мята (светлячки), Сакура (лепестки), Лайм (сканер и квадраты), Зима (снег с кристаллами, отблесками гирлянды и инеем), Гроза (косой дождь, круги на воде и молнии), Винил (вращающаяся пластинка и тонарм, реагирующие на паузу) + Своя тема.
  - Карточки и рамки (`radii.card`, обводка, плотность подложки), обои с размытием/затемнением, Wallhaven, приветствие на Главной.
- **«Моя волна» (`Moya Volna.dc.html` + `WaveBuilder`):**
  - Интерфейс с 3 волнами на Canvas, круглой кнопкой Play/Pause, 3 источниками (**SoundCloud**, **Last.fm**, **Deezer**), кнопками скачивания всего списка, добавления в плейлист и лайка всех треков.
- **Настройки Arsound прямо внутри SoundCloud:**
  - Вкладка **Arsound** в `/settings` и кнопка **⚙ Arsound** в шапке с группами **Главное / Музыка / Данные / Приложение**, поиском по настройкам, `?`-подсказками и отступающими параметрами.
- **Звук и плеер:**
  - 10-полосный Web Audio эквалайзер с 21 пресетом из `AudioEqualizer.PRESETS` и преампом (`-50..+25 дБ`), Slowed / Speed up (с изменением тона как у пластинки), Reverb, Bass boost, таймер сна, тексты песен **LRCLIB + SpicyLyrics** (послоговое караоке по API-ключу).
- **Скачивание, фильтры, перенос и статистика:**
  - Прямые потоки и сборка/расшифровка HLS (AES-128) в `.m4a` / `.mp3`, проверка плейлистов, удаление рекламы/Go+/телеметрии, фильтр дубликатов и репостов, **💔 Не нравится**, перенос из **Яндекс Музыки**, **VK** и **YouTube Music**, поиск YouTube Music, локальная статистика + генерация PNG-карточки **Итоги периода** (`ReviewCard`).

## Сборка и установка
```bash
node scripts/build.mjs
```
- **Chrome / Яндекс / Edge / Brave:** `chrome://extensions` → Режим разработчика → Загрузить распакованное → `dist/chrome`
- **Firefox:** `about:debugging#/runtime/this-firefox` → Загрузить временное дополнение → `dist/firefox/manifest.json`

## Лицензия и благодарности
- Распространяется под лицензией **GNU General Public License v3.0** (см. `LICENSE`).
- Основано на [Allvoid/arsound](https://github.com/Allvoid/arsound) (GPLv3).
- Визуальный стиль и режимы подсветки текстов песен (`Syllable` / `Line` / `Static`) вдохновлены [Spikerko/spicy-lyrics](https://github.com/Spikerko/spicy-lyrics).
