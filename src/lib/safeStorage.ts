/**
 * SINTESA - Cross-Browser Safe Storage
 * Menjamin pembacaan & penulisan cache lokal tetap stabil di semua browser
 * (Safari ITP, Private/Incognito mode, iframe terbatas, maupun saat kuota penuh).
 */

const memoryFallback = new Map<string, string>();

export const safeStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const val = window.localStorage.getItem(key);
        if (val !== null) {
          memoryFallback.set(key, val);
          return val;
        }
      }
    } catch {
      // Fallback ke memory cache jika localStorage diblokir browser
    }
    return memoryFallback.get(key) ?? null;
  },

  setItem(key: string, value: string): void {
    memoryFallback.set(key, value);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch {
      // Tetap aman di memoryFallback bila kuota penuh atau mode incognito memblokir storage
    }
  },

  removeItem(key: string): void {
    memoryFallback.delete(key);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage restrictions
    }
  },

  keys(): string[] {
    const keySet = new Set<string>(memoryFallback.keys());
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k) keySet.add(k);
        }
      }
    } catch {
      // Ignore
    }
    return Array.from(keySet);
  },
};
