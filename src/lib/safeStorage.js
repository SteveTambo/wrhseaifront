// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
// A small, non-throwing boundary around Web Storage. Browsers can expose
// storage but reject access in private mode; SSR has no storage at all, and
// Capacitor can lose its WebView backing store between launches.
function storageFor(kind) {
  try {
    return typeof globalThis === "undefined" ? null : globalThis[kind] || null;
  } catch {
    return null;
  }
}

function createStorage(kind) {
  return {
    get(key, fallback = null) {
      try {
        return storageFor(kind)?.getItem(key) ?? fallback;
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        const storage = storageFor(kind);
        if (!storage) return false;
        storage.setItem(key, String(value));
        return true;
      } catch {
        return false;
      }
    },
    remove(key) {
      try {
        const storage = storageFor(kind);
        if (!storage) return false;
        storage.removeItem(key);
        return true;
      } catch {
        return false;
      }
    },
  };
}

export const localStore = createStorage("localStorage");
export const sessionStore = createStorage("sessionStorage");
