/**
 * SINTESA - Client <-> Express Server Cross-Device Synchronization Helper
 * Menyinkronkan koleksi data multi-tenant antara localStorage dan penyimpanan persisten server
 * agar akun pengguna, sekolah, bank soal, ujian, token, dan progres dapat diakses lintas perangkat/browser.
 */

const SYNC_KEY_REGEX = /^(edujian|tka)_[a-zA-Z0-9_]+$/;

const EXCLUDED_SYNC_KEYS = new Set([
  'edujian_active_session',
  'edujian_supabase_custom_config',
]);

const SUPER_ADMIN_FALLBACK = {
  id: '20000000-0000-4000-8000-000000000001',
  school_id: null,
  full_name: 'Administrator Pusat SINTESA',
  email: 'admin@kemdikbud.edujian.id',
  phone: '',
  role: 'super_admin',
  password: 'password123',
  created_at: '2025-01-01T00:00:00Z',
  updated_at: '2025-01-01T00:00:00Z',
};

export function isSyncableLocalKey(key: string | null | undefined): key is string {
  if (!key || key.length > 120) return false;
  if (EXCLUDED_SYNC_KEYS.has(key) || key.startsWith('edujian_classes_emptied_')) return false;
  return SYNC_KEY_REGEX.test(key);
}

function isNonEmptyCollectionValue(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  if (value && typeof value === 'object') return Object.keys(value).length > 0;
  return false;
}

const pendingSyncPromises = new Set<Promise<void>>();
let activePullPromise: Promise<{ ok: boolean; error?: string }> | null = null;
let serverSyncAvailable: boolean | null = null;

function trackPending(promise: Promise<void>): Promise<void> {
  pendingSyncPromises.add(promise);
  promise.finally(() => {
    pendingSyncPromises.delete(promise);
  });
  return promise;
}

export async function flushServerSync(): Promise<void> {
  if (pendingSyncPromises.size === 0) return;
  await Promise.allSettled(Array.from(pendingSyncPromises));
}

export function pushKeyToServer(key: string, value: unknown): Promise<void> {
  if (typeof window === 'undefined' || !isSyncableLocalKey(key) || serverSyncAvailable === false) {
    return Promise.resolve();
  }

  const task = fetch('/api/sync/set', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, value }),
    keepalive: true,
  })
    .then(() => undefined)
    .catch((err) => {
      console.warn(`[ServerSync] Gagal mengirim key "${key}":`, err);
    });

  return trackPending(task);
}

export async function pushBatchToServer(
  entries: Record<string, unknown>,
  onlyIfMissing = false
): Promise<{ ok: boolean; collections?: Record<string, unknown> }> {
  if (typeof window === 'undefined') return { ok: false };

  const cleanEntries: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(entries)) {
    if (isSyncableLocalKey(k) && v !== undefined) {
      cleanEntries[k] = v;
    }
  }
  if (Object.keys(cleanEntries).length === 0) return { ok: true };

  try {
    const resp = await fetch('/api/sync/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entries: cleanEntries, onlyIfMissing }),
      keepalive: true,
    });
    if (!resp.ok) return { ok: false };
    const data = await resp.json();
    return {
      ok: Boolean(data?.ok),
      collections: data?.collections,
    };
  } catch (err) {
    console.warn('[ServerSync] Gagal mengirim batch:', err);
    return { ok: false };
  }
}

function hydrateLocalCollections(collections: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(collections)) {
    if (!isSyncableLocalKey(key) || value === undefined) continue;

    let finalValue = value;
    if (key === 'edujian_profiles' && Array.isArray(value)) {
      const hasSuperAdmin = value.some((p: any) => p && p.role === 'super_admin');
      if (!hasSuperAdmin) {
        finalValue = [SUPER_ADMIN_FALLBACK, ...value];
      }
    }

    try {
      localStorage.setItem(key, JSON.stringify(finalValue));
    } catch (err) {
      console.warn(`[ServerSync] Gagal menulis localStorage "${key}":`, err);
    }
  }
}

export async function syncStoreWithServer(): Promise<{ ok: boolean; error?: string }> {
  if (typeof window === 'undefined') {
    return { ok: false, error: 'Browser tidak tersedia' };
  }

  if (activePullPromise) {
    return activePullPromise;
  }

  activePullPromise = (async () => {
    try {
      await flushServerSync();

      const resp = await fetch('/api/sync/snapshot', {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });

      const contentType = resp.headers.get('content-type') || '';
      if (!resp.ok || !contentType.includes('application/json')) {
        serverSyncAvailable = false;
        return {
          ok: false,
          error: resp.ok
            ? 'Endpoint sinkronisasi server tidak tersedia pada hosting statis/Worker.'
            : `HTTP ${resp.status}`,
        };
      }

      serverSyncAvailable = true;
      const data = await resp.json();
      if (!data?.ok || !data.collections || typeof data.collections !== 'object') {
        return { ok: false, error: 'Respons sinkronisasi server tidak valid' };
      }

      const serverCollections = data.collections as Record<string, unknown>;

      // Jika perangkat ini memiliki data lokal sebelum sinkronisasi server aktif,
      // unggah data yang belum ada di server (onlyIfMissing) agar tidak hilang.
      const seedEntries: Record<string, unknown> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!isSyncableLocalKey(key)) continue;

        const existingOnServer = serverCollections[key];
        const serverHasData =
          existingOnServer !== undefined &&
          !(Array.isArray(existingOnServer) && existingOnServer.length === 0);

        if (!serverHasData) {
          try {
            const raw = localStorage.getItem(key);
            if (!raw) continue;
            const parsed = JSON.parse(raw);
            if (isNonEmptyCollectionValue(parsed)) {
              seedEntries[key] = parsed;
            }
          } catch {
            // abaikan data JSON korup
          }
        }
      }

      if (Object.keys(seedEntries).length > 0) {
        const batchRes = await pushBatchToServer(seedEntries, true);
        if (batchRes.ok && batchRes.collections) {
          hydrateLocalCollections(batchRes.collections);
          return { ok: true };
        }
      }

      hydrateLocalCollections(serverCollections);
      return { ok: true };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.message || 'Tidak dapat terhubung ke server sinkronisasi.',
      };
    } finally {
      activePullPromise = null;
    }
  })();

  return activePullPromise;
}
