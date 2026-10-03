// A small, non-throwing boundary around Web Storage. Browsers can expose
// storage but reject access in private mode; SSR has no storage at all, and
// Capacitor can lose its WebView backing store between launches.
/** @param {"localStorage"|"sessionStorage"} kind */
function storageFor(kind) {
  try {
    return typeof globalThis === "undefined" ? null : globalThis[kind] || null;
  } catch {
    return null;
  }
}

/** @param {"localStorage"|"sessionStorage"} kind */
function createStorage(kind) {
  return {
    /** @template T @param {string} key @param {T} [fallback] @returns {string|T|null} */
    get(key, fallback = /** @type {T} */ (/** @type {unknown} */ (null))) {
      try {
        return storageFor(kind)?.getItem(key) ?? fallback;
      } catch {
        return fallback;
      }
    },
    /** @param {string} key @param {unknown} value */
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
    /** @param {string} key */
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
