/**
 * SINTESA - Supabase Online Collection Sync Engine
 * Menyinkronkan seluruh koleksi operasional (pengaturan sistem, jadwal, ruang, sesi,
 * penugasan proktor, berita acara, tiket bantuan, kebijakan AI, dll.) langsung ke tabel
 * `public.app_collections` di Supabase PostgreSQL secara multi-tenant.
 */

import {
  ensureSupabaseConfigured,
  getSupabaseClient,
  isSupabaseReady,
  toDbUuid,
} from './supabaseClient';
import { safeStorage } from './safeStorage';

const SYNC_KEY_REGEX = /^(edujian|tka)_[a-zA-Z0-9_]+$/;

const EXCLUDED_SYNC_KEYS = new Set([
  'edujian_active_session',
  'edujian_supabase_custom_config',
]);

// Koleksi yang dikelola langsung oleh tabel relasional PostgreSQL di tenantStore
const RELATIONAL_COLLECTION_KEYS = new Set([
  'edujian_schools',
  'edujian_profiles',
  'edujian_classes',
  'edujian_students',
  'edujian_proctors',
  'edujian_subjects',
  'edujian_question_banks',
  'edujian_questions',
  'edujian_exams',
  'edujian_tokens',
  'edujian_sessions',
  'edujian_student_answers',
  'edujian_audit_logs',
]);

// Koleksi yang dipartisi per school_id di `app_collections` agar antar sekolah tidak saling menimpa
const SCHOOL_PARTITIONED_ARRAY_KEYS = new Set([
  'edujian_sa_teachers',
  'edujian_sa_schedules',
  'edujian_sa_session_slots',
  'edujian_sa_exam_rooms',
  'edujian_sa_proctor_assignments',
  'edujian_sa_participant_allocations',
  'edujian_sa_announcements',
  'edujian_proctor_reset_requests',
  'edujian_proctor_kelompok_states',
  'edujian_proctor_status_tes_set_flags',
  'edujian_proctor_berita_acara',
  'tka_tickets',
  'tka_blank_spot_requests',
  'tka_permission_requests',
  'tka_proctor_computers',
]);

const SCHOOL_PARTITIONED_MAP_KEYS = new Set([
  'edujian_sa_school_settings',
  'tka_ai_usage_daily',
]);

export function isSyncableLocalKey(key: string | null | undefined): key is string {
  if (!key || key.length > 120) return false;
  if (EXCLUDED_SYNC_KEYS.has(key) || key.startsWith('edujian_classes_emptied_')) return false;
  return SYNC_KEY_REGEX.test(key);
}

export function isAppCollectionKey(key: string): boolean {
  return isSyncableLocalKey(key) && !RELATIONAL_COLLECTION_KEYS.has(key);
}

const pendingSyncPromises = new Set<Promise<void>>();
let collectionWriteChain: Promise<void> = Promise.resolve();
let activePullPromise: Promise<{ ok: boolean; error?: string }> | null = null;
let legacyServerSyncAvailable: boolean | null = null;

function trackPending(promise: Promise<void>): Promise<void> {
  pendingSyncPromises.add(promise);
  promise.finally(() => {
    pendingSyncPromises.delete(promise);
  });
  return promise;
}

export async function flushServerSync(): Promise<void> {
  await collectionWriteChain;
  if (pendingSyncPromises.size === 0) return;
  await Promise.allSettled(Array.from(pendingSyncPromises));
}

function getCollectionScope(baseKey: string): string {
  if (baseKey.startsWith('edujian_sa_')) return 'school_admin';
  if (baseKey.startsWith('edujian_proctor_')) return 'proctor';
  return 'super_admin';
}

function upsertCollectionRowsToSupabase(
  rows: Array<{
    collection_key: string;
    school_id: string | null;
    scope: string;
    data: unknown;
    updated_at: string;
  }>
): Promise<void> {
  const client = getSupabaseClient();
  if (!isSupabaseReady() || !client || rows.length === 0) {
    return Promise.resolve();
  }

  const task = (collectionWriteChain = collectionWriteChain
    .then(async () => {
      const { error } = await client
        .from('app_collections')
        .upsert(rows, { onConflict: 'collection_key' });
      if (error) {
        console.warn('[Supabase Collection Sync]', error.message);
      }
    })
    .catch((err) => {
      console.warn('[Supabase Collection Sync]', err);
    }));

  return trackPending(task);
}

function buildRowsForKey(
  baseKey: string,
  value: unknown,
  explicitSchoolId?: string
): Array<{
  collection_key: string;
  school_id: string | null;
  scope: string;
  data: unknown;
  updated_at: string;
}> {
  const now = new Date().toISOString();
  const scope = getCollectionScope(baseKey);

  if (SCHOOL_PARTITIONED_ARRAY_KEYS.has(baseKey) && Array.isArray(value)) {
    if (explicitSchoolId) {
      const schoolUuid = toDbUuid(explicitSchoolId);
      const slice = value.filter((item: any) => item && item.school_id === explicitSchoolId);
      return [
        {
          collection_key: `${baseKey}::${schoolUuid}`,
          school_id: schoolUuid,
          scope,
          data: slice,
          updated_at: now,
        },
      ];
    }

    // Kelompokkan per school_id
    const bySchool = new Map<string, any[]>();
    const ungrouped: any[] = [];
    for (const item of value) {
      if (item && typeof item === 'object' && typeof (item as any).school_id === 'string' && (item as any).school_id) {
        const sid = (item as any).school_id as string;
        const arr = bySchool.get(sid) || [];
        arr.push(item);
        bySchool.set(sid, arr);
      } else {
        ungrouped.push(item);
      }
    }

    const rows: Array<{
      collection_key: string;
      school_id: string | null;
      scope: string;
      data: unknown;
      updated_at: string;
    }> = [];

    bySchool.forEach((items, sid) => {
      const schoolUuid = toDbUuid(sid);
      rows.push({
        collection_key: `${baseKey}::${schoolUuid}`,
        school_id: schoolUuid,
        scope,
        data: items,
        updated_at: now,
      });
    });

    if (ungrouped.length > 0 || rows.length === 0) {
      rows.push({
        collection_key: baseKey,
        school_id: null,
        scope,
        data: ungrouped,
        updated_at: now,
      });
    }

    return rows;
  }

  if (SCHOOL_PARTITIONED_MAP_KEYS.has(baseKey) && value && typeof value === 'object' && !Array.isArray(value)) {
    const mapObj = value as Record<string, unknown>;
    if (explicitSchoolId) {
      const schoolUuid = toDbUuid(explicitSchoolId);
      const slice = explicitSchoolId in mapObj ? { [explicitSchoolId]: mapObj[explicitSchoolId] } : {};
      return [
        {
          collection_key: `${baseKey}::${schoolUuid}`,
          school_id: schoolUuid,
          scope,
          data: slice,
          updated_at: now,
        },
      ];
    }

    const rows: Array<{
      collection_key: string;
      school_id: string | null;
      scope: string;
      data: unknown;
      updated_at: string;
    }> = [];

    for (const [sid, entry] of Object.entries(mapObj)) {
      if (!sid) continue;
      const schoolUuid = toDbUuid(sid);
      rows.push({
        collection_key: `${baseKey}::${schoolUuid}`,
        school_id: schoolUuid,
        scope,
        data: { [sid]: entry },
        updated_at: now,
      });
    }
    return rows;
  }

  return [
    {
      collection_key: baseKey,
      school_id: null,
      scope,
      data: value,
      updated_at: now,
    },
  ];
}

export function pushKeyToServer(
  key: string,
  value: unknown,
  options?: { schoolId?: string }
): Promise<void> {
  if (typeof window === 'undefined' || !isSyncableLocalKey(key)) {
    return Promise.resolve();
  }

  // Koleksi relasional sudah disimpan langsung melalui tenantStore ke tabel PostgreSQL masing-masing
  if (RELATIONAL_COLLECTION_KEYS.has(key)) {
    if (isSupabaseReady()) {
      return Promise.resolve();
    }
    if (legacyServerSyncAvailable === false) {
      return Promise.resolve();
    }
    const fallbackTask = fetch('/api/sync/set', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, value }),
      keepalive: true,
    })
      .then((r) => {
        if (!r.ok) legacyServerSyncAvailable = false;
      })
      .catch(() => {
        legacyServerSyncAvailable = false;
      });
    return trackPending(fallbackTask);
  }

  // Koleksi aplikasi (tka_*, edujian_sa_*, edujian_proctor_*) -> simpan ke Supabase app_collections
  if (isSupabaseReady()) {
    const rows = buildRowsForKey(key, value, options?.schoolId);
    return upsertCollectionRowsToSupabase(rows);
  }

  // Fallback jika berjalan di Node lokal tanpa env Supabase
  if (legacyServerSyncAvailable === false) {
    return Promise.resolve();
  }
  const task = fetch('/api/sync/set', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, value }),
    keepalive: true,
  })
    .then((r) => {
      if (!r.ok) legacyServerSyncAvailable = false;
    })
    .catch(() => {
      legacyServerSyncAvailable = false;
    });

  return trackPending(task);
}

export async function deleteSchoolCollectionsFromSupabase(schoolId: string): Promise<void> {
  const client = getSupabaseClient();
  if (!isSupabaseReady() || !client || !schoolId) return;

  const schoolUuid = toDbUuid(schoolId);
  const task = (collectionWriteChain = collectionWriteChain
    .then(async () => {
      const { error } = await client
        .from('app_collections')
        .delete()
        .eq('school_id', schoolUuid);
      if (error) {
        console.warn('[Supabase Delete School Collections]', error.message);
      }
    })
    .catch((err) => {
      console.warn('[Supabase Delete School Collections]', err);
    }));
  await trackPending(task);
}

export async function pushBatchToServer(
  entries: Record<string, unknown>,
  onlyIfMissing = false
): Promise<{ ok: boolean; collections?: Record<string, unknown> }> {
  if (typeof window === 'undefined') return { ok: false };

  await ensureSupabaseConfigured();
  const client = getSupabaseClient();

  if (isSupabaseReady() && client) {
    const rows: Array<{
      collection_key: string;
      school_id: string | null;
      scope: string;
      data: unknown;
      updated_at: string;
    }> = [];

    for (const [k, v] of Object.entries(entries)) {
      if (isAppCollectionKey(k) && v !== undefined) {
        rows.push(...buildRowsForKey(k, v));
      }
    }

    if (rows.length > 0) {
      await upsertCollectionRowsToSupabase(rows);
    }
    return { ok: true };
  }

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
    const contentType = resp.headers.get('content-type') || '';
    if (!resp.ok || !contentType.includes('application/json')) return { ok: false };
    const data = await resp.json();
    return {
      ok: Boolean(data?.ok),
      collections: data?.collections,
    };
  } catch {
    return { ok: false };
  }
}

export function hydrateAppCollectionsFromRows(
  rows: Array<{ collection_key: string; data: unknown }>,
  authoritativeFullSync = false
): void {
  if (typeof window === 'undefined' || !Array.isArray(rows)) return;

  const grouped = new Map<string, unknown[]>();
  for (const row of rows) {
    if (!row || typeof row.collection_key !== 'string') continue;
    const baseKey = row.collection_key.split('::')[0];
    if (!isAppCollectionKey(baseKey)) continue;
    const list = grouped.get(baseKey) || [];
    list.push(row.data);
    grouped.set(baseKey, list);
  }

  if (authoritativeFullSync) {
    SCHOOL_PARTITIONED_ARRAY_KEYS.forEach((baseKey) => {
      if (!grouped.has(baseKey)) {
        safeStorage.setItem(baseKey, '[]');
      }
    });
    SCHOOL_PARTITIONED_MAP_KEYS.forEach((baseKey) => {
      if (!grouped.has(baseKey)) {
        safeStorage.setItem(baseKey, '{}');
      }
    });
  }

  grouped.forEach((chunks, baseKey) => {
    try {
      if (SCHOOL_PARTITIONED_ARRAY_KEYS.has(baseKey)) {
        const merged: any[] = [];
        const seenIds = new Set<string>();
        for (const chunk of chunks) {
          if (!Array.isArray(chunk)) continue;
          for (const item of chunk) {
            if (item && typeof item === 'object' && typeof (item as any).id === 'string') {
              const id = (item as any).id as string;
              if (seenIds.has(id)) continue;
              seenIds.add(id);
            }
            merged.push(item);
          }
        }
        safeStorage.setItem(baseKey, JSON.stringify(merged));
      } else if (SCHOOL_PARTITIONED_MAP_KEYS.has(baseKey)) {
        const mergedMap: Record<string, unknown> = {};
        for (const chunk of chunks) {
          if (chunk && typeof chunk === 'object' && !Array.isArray(chunk)) {
            Object.assign(mergedMap, chunk);
          }
        }
        safeStorage.setItem(baseKey, JSON.stringify(mergedMap));
      } else {
        const latest = chunks[chunks.length - 1];
        if (latest !== undefined) {
          safeStorage.setItem(baseKey, JSON.stringify(latest));
        }
      }
    } catch (err) {
      console.warn(`[Supabase Collections] Gagal menulis cache "${baseKey}":`, err);
    }
  });
}

export async function syncAppCollectionsFromSupabase(): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!isSupabaseReady() || !client) {
    return { ok: false, error: 'Supabase belum terkonfigurasi.' };
  }

  await flushServerSync();

  const pageSize = 1000;
  const allRows: Array<{ collection_key: string; data: unknown }> = [];
  for (let page = 0; page < 20; page++) {
    const from = page * pageSize;
    const to = from + pageSize - 1;
    const { data, error } = await client
      .from('app_collections')
      .select('collection_key, data')
      .order('updated_at', { ascending: true })
      .range(from, to);

    if (error) {
      return { ok: false, error: error.message };
    }
    if (!Array.isArray(data) || data.length === 0) break;
    allRows.push(...(data as Array<{ collection_key: string; data: unknown }>));
    if (data.length < pageSize) break;
  }

  hydrateAppCollectionsFromRows(allRows, true);
  return { ok: true };
}

function hydrateLegacyCollections(collections: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(collections)) {
    if (!isSyncableLocalKey(key) || value === undefined) continue;
    try {
      safeStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.warn(`[LegacySync] Gagal menulis cache "${key}":`, err);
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
      await ensureSupabaseConfigured();

      if (isSupabaseReady()) {
        return await syncAppCollectionsFromSupabase();
      }

      if (legacyServerSyncAvailable === false) {
        return {
          ok: false,
          error: 'Supabase belum terkonfigurasi pada environment Cloudflare / Vite.',
        };
      }

      const resp = await fetch('/api/sync/snapshot', {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });

      const contentType = resp.headers.get('content-type') || '';
      if (!resp.ok || !contentType.includes('application/json')) {
        legacyServerSyncAvailable = false;
        return {
          ok: false,
          error: 'Supabase belum terkonfigurasi. Atur VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.',
        };
      }

      legacyServerSyncAvailable = true;
      const data = await resp.json();
      if (!data?.ok || !data.collections || typeof data.collections !== 'object') {
        return { ok: false, error: 'Respons sinkronisasi server tidak valid' };
      }

      hydrateLegacyCollections(data.collections as Record<string, unknown>);
      return { ok: true };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.message || 'Tidak dapat terhubung ke server Supabase.',
      };
    } finally {
      activePullPromise = null;
    }
  })();

  return activePullPromise;
}
