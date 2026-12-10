import { ext } from './browser-compat.js';
import { getSettings } from './settings.js';

const get = (id) => document.getElementById(id);
const rpc = async (type, payload) => {
  const r = await ext.runtime.sendMessage({ type, payload });
  if (!r?.ok) throw new Error('Extension request failed');
  return r.data;
};

const failures = {
  invalid: 'Ключ должен начинаться с ar1_.',
  revoked: 'Ключ недействителен или отозван. Создай новый в Yukino Stats.',
  'rate-limit': 'Погоди немного и попробуй ещё раз.',
  network: 'Нет связи с Yukino Stats.',
  unavailable: 'Yukino Stats пока не принял данные.',
};

function status(text) {
  get('status').textContent = text;
}

async function applyThemeNow() {
  try {
    const settings = await getSettings();
    window.__ARSOUND_APPLY_THEME__?.(settings);
  } catch {}
}

async function refresh() {
  const r = await rpc('ARSOUND_YUKINO_STATE');
  get('pair').hidden = !!r?.linked;
  get('linked').hidden = !r?.linked;
  if (r?.error) status(failures[r.error] || 'Не удалось синхронизировать.');
  else if (r?.savedAt) status('Последняя синхронизация: ' + new Date(r.savedAt * 1000).toLocaleString('ru'));
}

async function act(type, body) {
  const controls = [...document.querySelectorAll('button')];
  controls.forEach((x) => { x.disabled = true; });
  status('Секунду…');
  try {
    const r = await rpc(type, body);
    if (r?.ok) {
      get('token').value = '';
      status(type === 'ARSOUND_YUKINO_STOP' ? 'Синхронизация остановлена.' : 'Синхронизировано.');
      await refresh();
    } else {
      await refresh();
      status(failures[r?.error] || 'Не удалось синхронизировать.');
    }
  } catch {
    status('Не удалось связаться с расширением.');
  } finally {
    controls.forEach((x) => { x.disabled = false; });
  }
}

get('pair').addEventListener('submit', (e) => {
  e.preventDefault();
  act('ARSOUND_YUKINO_PAIR', { token: get('token').value });
});
get('refresh').addEventListener('click', () => act('ARSOUND_YUKINO_SYNC'));
get('stop').addEventListener('click', () => act('ARSOUND_YUKINO_STOP'));

applyThemeNow();
refresh().catch(() => status('Не удалось прочитать настройки расширения.'));
