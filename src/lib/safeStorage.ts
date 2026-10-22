// A small, non-throwing boundary around Web Storage. Browsers can expose
// storage but reject access in private mode; SSR has no storage at all, and
// Capacitor can lose its WebView backing store between launches.
type StorageKind = "localStorage" | "sessionStorage";

function storageFor(kind: StorageKind): Storage | null {
  try {
    return typeof globalThis === "undefined" ? null : globalThis[kind] || null;
  } catch {
    return null;
  }
}

function createStorage(kind: StorageKind) {
  return {
    get<T = null>(
      key: string,
      fallback: T = null as unknown as T,
    ): string | T | null {
      try {
        return storageFor(kind)?.getItem(key) ?? fallback;
      } catch {
        return fallback;
      }
    },
    set(key: string, value: unknown): boolean {
      try {
        const storage = storageFor(kind);
        if (!storage) return false;
        storage.setItem(key, String(value));
        return true;
      } catch {
        return false;
      }
    },
    remove(key: string): boolean {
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
