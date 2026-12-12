import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { safeStorage } from './safeStorage';

// ============================================================================
// KONFIGURASI KREDENSIAL SUPABASE (ENV VITE_* / CLOUDFLARE / RUNTIME /api/config)
// ============================================================================
export const getSupabaseConfig = () => {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
  const envKey = (
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();

  if (typeof window !== 'undefined') {
    const customConfig = safeStorage.getItem('edujian_supabase_custom_config');
    if (customConfig) {
      try {
        const parsed = JSON.parse(customConfig);
        if (parsed.url && parsed.anonKey) {
          return {
            url: String(parsed.url).trim(),
            anonKey: String(parsed.anonKey).trim(),
            isCustom: true,
          };
        }
      } catch {
        // ignore json parse error
      }
    }
  }

  return { url: envUrl, anonKey: envKey, isCustom: false };
};

export const saveCustomSupabaseConfig = (url: string, anonKey: string) => {
  if (typeof window === 'undefined') return;
  if (!url || !anonKey) {
    safeStorage.removeItem('edujian_supabase_custom_config');
  } else {
    safeStorage.setItem(
      'edujian_supabase_custom_config',
      JSON.stringify({ url: url.trim(), anonKey: anonKey.trim() })
    );
  }
};

let supabaseInstance: SupabaseClient | null = null;
let supabaseConfigured = false;
let activeSupabaseUrl = '';

function initClient(url: string, anonKey: string): SupabaseClient | null {
  if (!url || !anonKey || !url.startsWith('https://')) return null;
  try {
    const client = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        storage: safeStorage,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
    supabaseInstance = client;
    supabaseConfigured = true;
    activeSupabaseUrl = url;
    return client;
  } catch (err) {
    console.warn('Gagal inisialisasi Supabase SDK:', err);
    return null;
  }
}

const initialConfig = getSupabaseConfig();
initClient(initialConfig.url, initialConfig.anonKey);

export const getSupabaseClient = (): SupabaseClient | null => supabaseInstance;
export const isSupabaseReady = (): boolean => Boolean(supabaseConfigured && supabaseInstance);
export const getActiveSupabaseUrl = (): string => activeSupabaseUrl;

let runtimeConfigChecked = false;
let runtimeConfigPromise: Promise<boolean> | null = null;

export async function ensureSupabaseConfigured(): Promise<boolean> {
  if (supabaseConfigured && supabaseInstance) return true;
  if (runtimeConfigChecked) return supabaseConfigured;
  if (runtimeConfigPromise) return runtimeConfigPromise;

  runtimeConfigPromise = (async () => {
    try {
      if (typeof window === 'undefined') return false;
      const resp = await fetch('/api/config', {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!resp.ok || !contentType.includes('application/json')) {
        return false;
      }
      const data = await resp.json();
      const url = typeof data?.supabaseUrl === 'string' ? data.supabaseUrl.trim() : '';
      const anonKey = typeof data?.supabaseAnonKey === 'string' ? data.supabaseAnonKey.trim() : '';
      if (url.startsWith('https://') && anonKey) {
        const ok = Boolean(initClient(url, anonKey));
        if (ok) runtimeConfigChecked = true;
        return ok;
      }
      return false;
    } catch {
      return false;
    } finally {
      runtimeConfigPromise = null;
    }
  })();

  return runtimeConfigPromise;
}

// ============================================================================
// UUID HELPERS (Kompatibilitas Penuh PostgreSQL UUID <-> Legacy IDs)
// ============================================================================
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value?: string | null): value is string => {
  return Boolean(value && UUID_REGEX.test(value));
};

export const generateUuid = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const SEED_ID_TO_UUID: Record<string, string> = {};
const UUID_TO_SEED_ID: Record<string, string> = {};

const hashToDeterministicUuid = (input: string): string => {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  let h3 = 0x9e3779b9;
  let h4 = 0x85ebca6b;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761) >>> 0;
    h2 = Math.imul(h2 ^ ch, 1597334677) >>> 0;
    h3 = Math.imul(h3 ^ ch, 2246822519) >>> 0;
    h4 = Math.imul(h4 ^ ch, 3266489917) >>> 0;
  }
  const hex1 = h1.toString(16).padStart(8, '0');
  const hex2 = h2.toString(16).padStart(8, '0');
  const hex3 = h3.toString(16).padStart(8, '0');
  const hex4 = h4.toString(16).padStart(8, '0');
  return `${hex1}-${hex2.slice(0, 4)}-4${hex2.slice(5, 8)}-8${hex3.slice(1, 4)}-${hex3.slice(4, 8)}${hex4}`;
};

export const toDbUuid = (id: string): string => {
  if (isUuid(id)) return id;
  if (SEED_ID_TO_UUID[id]) return SEED_ID_TO_UUID[id];
  return hashToDeterministicUuid(id);
};

export const fromDbUuid = (uuid: string): string => {
  return UUID_TO_SEED_ID[uuid] || uuid;
};
