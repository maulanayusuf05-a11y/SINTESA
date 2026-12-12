import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  AI_QUESTION_SYSTEM_INSTRUCTION,
  AI_QUESTIONS_OBJECT_JSON_SCHEMA,
  type AiProviderId,
  type ResolvedAiProvider,
  buildGenerateQuestionsPrompt,
  buildDocumentParsePrompt,
  normalizeAiQuestions,
} from './shared/aiQuestionPrompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const GEMINI_MODEL = 'gemini-4-hydrogen';
const DEFAULT_OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-6.2-sol';
const DEFAULT_WORKERS_AI_MODEL =
  process.env.CLOUDFLARE_AI_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

const GEMINI_RESPONSE_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      type: {
        type: Type.STRING,
        description:
          'Harus salah satu dari: pg_tunggal, pg_kompleks, pg_kategori, survei_karakter, survei_lingkungan_belajar',
      },
      prompt: {
        type: Type.STRING,
        description: 'Teks lengkap pertanyaan atau stimulus soal',
      },
      score_weight: {
        type: Type.NUMBER,
        description: 'Bobot nilai soal',
      },
      explanation: {
        type: Type.STRING,
        description: 'Pembahasan singkat kunci jawaban',
      },
      options: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            option_key: { type: Type.STRING },
            option_text: { type: Type.STRING },
            is_correct: { type: Type.BOOLEAN },
          },
          required: ['option_key', 'option_text', 'is_correct'],
        },
      },
      category_labels: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      category_statements: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            text: { type: Type.STRING },
            correct_category: { type: Type.STRING },
          },
          required: ['text', 'correct_category'],
        },
      },
    },
    required: [
      'type',
      'prompt',
      'score_weight',
      'explanation',
      'options',
      'category_labels',
      'category_statements',
    ],
  },
};

function parseJsonSafe(raw: unknown): unknown {
  if (raw && typeof raw === 'object') return raw;
  const text = String(raw || '').trim();
  const cleaned = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  return JSON.parse(cleaned || '[]');
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY belum diatur pada environment server / Settings > Secrets.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callOpenAiServer(promptText: string) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    const err = new Error('OPENAI_API_KEY belum diatur pada environment server.') as Error & {
      statusCode?: number;
    };
    err.statusCode = 503;
    throw err;
  }

  const resp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: DEFAULT_OPENAI_MODEL,
      messages: [
        { role: 'system', content: AI_QUESTION_SYSTEM_INSTRUCTION },
        { role: 'user', content: promptText },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'exam_questions',
          strict: true,
          schema: AI_QUESTIONS_OBJECT_JSON_SCHEMA,
        },
      },
    }),
  });

  const payload: any = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(payload?.error?.message || `OpenAI API error (${resp.status})`) as Error & {
      statusCode?: number;
    };
    err.statusCode = resp.status;
    throw err;
  }

  const content = payload?.choices?.[0]?.message?.content ?? '{"questions":[]}';
  return parseJsonSafe(content);
}

async function callCloudflareWorkersAiRest(promptText: string) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) {
    const err = new Error(
      'Cloudflare Workers AI aktif otomatis saat di-deploy ke Cloudflare Worker (atau atur CLOUDFLARE_ACCOUNT_ID & CLOUDFLARE_API_TOKEN untuk mode Node).'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  const strictJsonPrompt = `${promptText}

FORMAT OUTPUT WAJIB:
Kembalikan HANYA objek JSON murni berbentuk:
{"questions":[{"type":"pg_tunggal|pg_kompleks|pg_kategori|survei_karakter|survei_lingkungan_belajar","prompt":"...","score_weight":1,"explanation":"...","options":[{"option_key":"A","option_text":"...","is_correct":true}],"category_labels":[],"category_statements":[]}]}`;

  const resp = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${DEFAULT_WORKERS_AI_MODEL}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiToken}`,
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: AI_QUESTION_SYSTEM_INSTRUCTION },
          { role: 'user', content: strictJsonPrompt },
        ],
        response_format: { type: 'json_object' },
        max_tokens: 4096,
      }),
    }
  );

  const payload: any = await resp.json().catch(() => ({}));
  if (!resp.ok || payload?.success === false) {
    const errMsg =
      payload?.errors?.[0]?.message || `Cloudflare Workers AI error (${resp.status})`;
    const err = new Error(errMsg) as Error & { statusCode?: number };
    err.statusCode = resp.status;
    throw err;
  }

  return parseJsonSafe(payload?.result?.response ?? payload?.result);
}

function getConfiguredServerProviders(): ResolvedAiProvider[] {
  const list: ResolvedAiProvider[] = [];
  if (process.env.GEMINI_API_KEY) list.push('gemini');
  if (process.env.OPENAI_API_KEY) list.push('openai');
  if (process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN) {
    list.push('workers_ai');
  }
  return list;
}

function resolveProviderOrder(
  requested: AiProviderId | undefined,
  autoFallback: boolean,
  configured: ResolvedAiProvider[]
): ResolvedAiProvider[] {
  if (configured.length === 0) return [];
  const defaultOrder: ResolvedAiProvider[] = ['gemini', 'openai', 'workers_ai'].filter((p) =>
    configured.includes(p as ResolvedAiProvider)
  ) as ResolvedAiProvider[];

  if (!requested || requested === 'auto') {
    return defaultOrder;
  }

  const ordered: ResolvedAiProvider[] = [];
  if (configured.includes(requested)) {
    ordered.push(requested);
  }
  if (autoFallback || ordered.length === 0) {
    for (const p of defaultOrder) {
      if (!ordered.includes(p)) ordered.push(p);
    }
  }
  return ordered;
}

function handleApiError(res: express.Response, err: any) {
  console.error('[AI API Error]', err);
  const status =
    typeof err?.statusCode === 'number'
      ? err.statusCode
      : typeof err?.status === 'number'
      ? err.status
      : 500;
  const rawMessage = err?.message || 'Gagal memproses permintaan AI.';
  if (status === 403 || rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED')) {
    return res.status(403).json({
      error: 'Kunci API tidak valid atau belum memiliki izin. Periksa pengaturan Secrets.',
    });
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return res.status(429).json({
      error: 'Kuota permintaan AI sedang penuh. Silakan coba beberapa saat lagi.',
    });
  }
  return res.status(status >= 400 && status < 600 ? status : 500).json({ error: rawMessage });
}

// ============================================================================
// CROSS-DEVICE PERSISTENT STORE (Disk-backed JSON untuk sinkronisasi multi-browser)
// ============================================================================
const DATA_DIR = path.resolve(__dirname, '.data');
const STORE_FILE = path.join(DATA_DIR, 'sintesa-store.json');
const SYNC_KEY_REGEX = /^(edujian|tka)_[a-zA-Z0-9_]+$/;
const SYNC_EXCLUDED_KEYS = new Set([
  'edujian_active_session',
  'edujian_supabase_custom_config',
]);

function isValidSyncKey(key: unknown): key is string {
  if (typeof key !== 'string' || key.length === 0 || key.length > 120) return false;
  if (SYNC_EXCLUDED_KEYS.has(key) || key.startsWith('edujian_classes_emptied_')) return false;
  return SYNC_KEY_REGEX.test(key);
}

interface ServerStoreState {
  collections: Record<string, unknown>;
  updatedAt: string;
}

function loadStoreFromDisk(): ServerStoreState {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.collections === 'object' && parsed.collections !== null) {
        const cleanCollections: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(parsed.collections)) {
          if (isValidSyncKey(k)) {
            cleanCollections[k] = v;
          }
        }
        return {
          collections: cleanCollections,
          updatedAt:
            typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
        };
      }
    }
  } catch (err) {
    console.warn('[Sync Store] Gagal memuat store dari disk, memulai baru:', err);
  }
  return { collections: {}, updatedAt: new Date().toISOString() };
}

const serverStore: ServerStoreState = loadStoreFromDisk();
let storeWriteChain: Promise<void> = Promise.resolve();

function persistStoreToDisk(): Promise<void> {
  const snapshot = JSON.stringify(serverStore);
  storeWriteChain = storeWriteChain
    .then(async () => {
      await fs.promises.mkdir(DATA_DIR, { recursive: true });
      const tmpFile = `${STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
      await fs.promises.writeFile(tmpFile, snapshot, 'utf8');
      await fs.promises.rename(tmpFile, STORE_FILE);
    })
    .catch((err) => {
      console.error('[Sync Store] Gagal menulis store ke disk:', err);
    });
  return storeWriteChain;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    const geminiOk = Boolean(process.env.GEMINI_API_KEY);
    const openaiOk = Boolean(process.env.OPENAI_API_KEY);
    const workersAiOk = Boolean(
      process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN
    );
    const supabaseUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
    const supabaseAnonKey = (
      process.env.VITE_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      ''
    ).trim();
    res.json({
      ok: true,
      runtime: 'node',
      supabaseConfigured: Boolean(supabaseUrl.startsWith('https://') && supabaseAnonKey),
      aiConfigured: geminiOk || openaiOk || workersAiOk,
      providers: {
        gemini: { configured: geminiOk, model: GEMINI_MODEL },
        openai: { configured: openaiOk, model: DEFAULT_OPENAI_MODEL },
        workers_ai: { configured: workersAiOk, model: DEFAULT_WORKERS_AI_MODEL },
      },
    });
  });

  app.get('/api/config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      supabaseUrl: (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim(),
      supabaseAnonKey: (
        process.env.VITE_SUPABASE_ANON_KEY ||
        process.env.SUPABASE_ANON_KEY ||
        process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
        process.env.SUPABASE_PUBLISHABLE_KEY ||
        ''
      ).trim(),
    });
  });

  app.get('/api/sync/snapshot', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      collections: serverStore.collections,
      updatedAt: serverStore.updatedAt,
    });
  });

  app.post('/api/sync/set', async (req, res) => {
    try {
      const { key, value } = req.body || {};
      if (!isValidSyncKey(key)) {
        return res.status(400).json({ ok: false, error: 'Kunci sinkronisasi tidak valid.' });
      }
      if (value === undefined) {
        return res.status(400).json({ ok: false, error: 'Nilai data wajib dikirim.' });
      }
      serverStore.collections[key] = value;
      serverStore.updatedAt = new Date().toISOString();
      await persistStoreToDisk();
      return res.json({ ok: true, key, updatedAt: serverStore.updatedAt });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || 'Gagal menyimpan data.' });
    }
  });

  app.post('/api/sync/batch', async (req, res) => {
    try {
      const { entries, onlyIfMissing = false } = req.body || {};
      if (!entries || typeof entries !== 'object' || Array.isArray(entries)) {
        return res.status(400).json({ ok: false, error: 'Format entries tidak valid.' });
      }

      const updatedKeys: string[] = [];
      for (const [k, v] of Object.entries(entries)) {
        if (!isValidSyncKey(k) || v === undefined) continue;
        if (onlyIfMissing) {
          const existing = serverStore.collections[k];
          const existingEmpty =
            existing === undefined ||
            (Array.isArray(existing) && existing.length === 0) ||
            (typeof existing === 'object' &&
              existing !== null &&
              !Array.isArray(existing) &&
              Object.keys(existing).length === 0);
          const incomingNonEmpty =
            (Array.isArray(v) && v.length > 0) ||
            (typeof v === 'object' &&
              v !== null &&
              !Array.isArray(v) &&
              Object.keys(v).length > 0);
          if (!existingEmpty || !incomingNonEmpty) continue;
        }
        serverStore.collections[k] = v;
        updatedKeys.push(k);
      }

      if (updatedKeys.length > 0) {
        serverStore.updatedAt = new Date().toISOString();
        await persistStoreToDisk();
      }

      return res.json({
        ok: true,
        updatedKeys,
        collections: serverStore.collections,
        updatedAt: serverStore.updatedAt,
      });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || 'Gagal sinkronisasi batch.' });
    }
  });

  app.post('/api/ai/generate-questions', async (req, res) => {
    try {
      const configured = getConfiguredServerProviders();
      if (configured.length === 0) {
        return res.status(503).json({
          error:
            'Belum ada layanan AI yang terkonfigurasi di server (GEMINI_API_KEY, OPENAI_API_KEY, atau Cloudflare Workers AI).',
        });
      }

      const {
        subjectName,
        gradeLevel,
        topic,
        difficulty,
        pgTunggalCount = 3,
        pgKompleksCount = 1,
        pgKategoriCount = 1,
        surveiKarakterCount = 0,
        surveiLingkunganBelajarCount = 0,
        categoryLabels,
        extraInstructions,
        provider,
        autoFallback = true,
      } = req.body || {};

      if (!subjectName || !topic) {
        return res.status(400).json({ error: 'Mata pelajaran dan topik materi wajib diisi.' });
      }

      const total =
        Number(pgTunggalCount) +
        Number(pgKompleksCount) +
        Number(pgKategoriCount) +
        Number(surveiKarakterCount) +
        Number(surveiLingkunganBelajarCount);
      if (total <= 0 || total > 30) {
        return res
          .status(400)
          .json({ error: 'Jumlah total soal per proses harus antara 1 hingga 30 butir.' });
      }

      const promptText = buildGenerateQuestionsPrompt({
        subjectName: String(subjectName),
        gradeLevel: Number(gradeLevel) || 6,
        topic: String(topic),
        difficulty,
        pgTunggalCount: Number(pgTunggalCount) || 0,
        pgKompleksCount: Number(pgKompleksCount) || 0,
        pgKategoriCount: Number(pgKategoriCount) || 0,
        surveiKarakterCount: Number(surveiKarakterCount) || 0,
        surveiLingkunganBelajarCount: Number(surveiLingkunganBelajarCount) || 0,
        categoryLabels: Array.isArray(categoryLabels) ? categoryLabels : undefined,
        extraInstructions: extraInstructions ? String(extraInstructions) : undefined,
      });

      const order = resolveProviderOrder(provider, Boolean(autoFallback), configured);
      if (order.length === 0) {
        return res.status(503).json({
          error: `Provider AI "${provider}" belum dikonfigurasi pada server saat ini.`,
        });
      }

      let lastError: any = null;
      for (const p of order) {
        try {
          let parsed: unknown;
          let modelUsed = GEMINI_MODEL;
          if (p === 'gemini') {
            const ai = getGeminiClient();
            const response = await ai.models.generateContent({
              model: GEMINI_MODEL,
              contents: promptText,
              config: {
                systemInstruction: AI_QUESTION_SYSTEM_INSTRUCTION,
                responseMimeType: 'application/json',
                responseSchema: GEMINI_RESPONSE_SCHEMA,
              },
            });
            parsed = parseJsonSafe(response.text ?? '[]');
            modelUsed = GEMINI_MODEL;
          } else if (p === 'openai') {
            parsed = await callOpenAiServer(promptText);
            modelUsed = DEFAULT_OPENAI_MODEL;
          } else {
            parsed = await callCloudflareWorkersAiRest(promptText);
            modelUsed = DEFAULT_WORKERS_AI_MODEL;
          }

          const questions = normalizeAiQuestions(parsed);
          if (questions.length > 0) {
            return res.json({ questions, providerUsed: p, modelUsed });
          }
          lastError = new Error(`Provider ${p} mengembalikan daftar soal kosong.`);
        } catch (err) {
          lastError = err;
        }
      }

      return handleApiError(res, lastError);
    } catch (err: any) {
      return handleApiError(res, err);
    }
  });

  app.post('/api/ai/parse-document', async (req, res) => {
    try {
      const configured = getConfiguredServerProviders();
      if (configured.length === 0) {
        return res.status(503).json({
          error:
            'Belum ada layanan AI yang terkonfigurasi di server (GEMINI_API_KEY, OPENAI_API_KEY, atau Cloudflare Workers AI).',
        });
      }

      const {
        fileName,
        mimeType,
        base64Data,
        extractedText,
        subjectName,
        gradeLevel,
        defaultCategoryLabels,
        extraInstructions,
        provider,
        autoFallback = true,
      } = req.body || {};

      if (!base64Data && !extractedText) {
        return res.status(400).json({ error: 'Konten dokumen PDF atau teks Word wajib dikirim.' });
      }

      const cleanExtractedText = extractedText ? String(extractedText).trim() : '';
      const promptText = buildDocumentParsePrompt({
        fileName: String(fileName || 'dokumen-soal'),
        subjectName: subjectName ? String(subjectName) : undefined,
        gradeLevel: gradeLevel ? Number(gradeLevel) : undefined,
        extractedText: cleanExtractedText || undefined,
        defaultCategoryLabels: Array.isArray(defaultCategoryLabels)
          ? defaultCategoryLabels
          : undefined,
        extraInstructions: extraInstructions ? String(extraInstructions) : undefined,
      });

      const order = resolveProviderOrder(provider, Boolean(autoFallback), configured);
      if (order.length === 0) {
        return res.status(503).json({
          error: `Provider AI "${provider}" belum dikonfigurasi pada server saat ini.`,
        });
      }

      let lastError: any = null;
      for (const p of order) {
        try {
          let parsed: unknown;
          let modelUsed = GEMINI_MODEL;
          if (p === 'gemini') {
            const ai = getGeminiClient();
            const contents = base64Data
              ? {
                  parts: [
                    {
                      inlineData: {
                        mimeType: String(mimeType || 'application/pdf'),
                        data: String(base64Data),
                      },
                    },
                    { text: promptText },
                  ],
                }
              : promptText;
            const response = await ai.models.generateContent({
              model: GEMINI_MODEL,
              contents,
              config: {
                systemInstruction: AI_QUESTION_SYSTEM_INSTRUCTION,
                responseMimeType: 'application/json',
                responseSchema: GEMINI_RESPONSE_SCHEMA,
              },
            });
            parsed = parseJsonSafe(response.text ?? '[]');
            modelUsed = GEMINI_MODEL;
          } else if (p === 'openai') {
            if (!cleanExtractedText) {
              lastError = new Error(
                'File PDF scan/gambar tanpa lapisan teks memerlukan Gemini atau tempel teks soal secara manual.'
              );
              continue;
            }
            parsed = await callOpenAiServer(promptText);
            modelUsed = DEFAULT_OPENAI_MODEL;
          } else {
            if (!cleanExtractedText) {
              lastError = new Error(
                'File PDF scan/gambar tanpa lapisan teks belum didukung oleh Cloudflare Workers AI.'
              );
              continue;
            }
            parsed = await callCloudflareWorkersAiRest(promptText);
            modelUsed = DEFAULT_WORKERS_AI_MODEL;
          }

          const questions = normalizeAiQuestions(parsed);
          if (questions.length > 0) {
            return res.json({ questions, providerUsed: p, modelUsed });
          }
          lastError = new Error(`Provider ${p} tidak menemukan butir soal pada dokumen.`);
        } catch (err) {
          lastError = err;
        }
      }

      return handleApiError(res, lastError);
    } catch (err: any) {
      return handleApiError(res, err);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SINTESA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
