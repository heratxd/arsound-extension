export const ext = globalThis.browser ?? globalThis.chrome;

export async function storageGet(keys) {
  return await ext.storage.local.get(keys);
}

export async function storageSet(items) {
  return await ext.storage.local.set(items);
}

export async function sendMessage(message) {
  return await ext.runtime.sendMessage(message);
}

export function onMessage(handler) {
  ext.runtime.onMessage.addListener((message, sender, sendResponse) => {
    (async () => {
      try {
        const result = await handler(message, sender);
        sendResponse({ ok: true, data: result });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || String(err) });
      }
    })();
    return true;
  });
}
