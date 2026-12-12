import {
  AI_QUESTION_SYSTEM_INSTRUCTION,
  AI_QUESTIONS_RAW_JSON_SCHEMA,
  AI_QUESTIONS_OBJECT_JSON_SCHEMA,
  AiProviderId,
  ResolvedAiProvider,
  buildGenerateQuestionsPrompt,
  buildDocumentParsePrompt,
  normalizeAiQuestions,
} from './shared/aiQuestionPrompts';

interface WorkersAiBinding {
  run: (model: string, inputs: Record<string, unknown>) => Promise<any>;
}

interface WorkerEnv {
  GEMINI_API_KEY?: string;
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
  CLOUDFLARE_AI_MODEL?: string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  AI?: WorkersAiBinding;
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
}

const GEMINI_MODEL = 'gemini-4-hydrogen';
const DEFAULT_OPENAI_MODEL = 'gpt-6.2-sol';
const DEFAULT_WORKERS_AI_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}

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

async function callGeminiRest(
  apiKey: string,
  parts: Array<{ text: string } | { inline_data: { mime_type: string; data: string } }>
) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
      'User-Agent': 'aistudio-build',
    },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: AI_QUESTION_SYSTEM_INSTRUCTION }],
      },
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: AI_QUESTIONS_RAW_JSON_SCHEMA,
      },
    }),
  });

  const payload: any = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const errMsg = payload?.error?.message || `Gemini API error (${resp.status})`;
    const err = new Error(errMsg) as Error & { statusCode?: number };
    err.statusCode = resp.status;
    throw err;
  }

  const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]';
  return parseJsonSafe(text);
}

async function callOpenAiRest(apiKey: string, model: string, promptText: string) {
  const resp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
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
    const errMsg = payload?.error?.message || `OpenAI API error (${resp.status})`;
    const err = new Error(errMsg) as Error & { statusCode?: number };
    err.statusCode = resp.status;
    throw err;
  }

  const content = payload?.choices?.[0]?.message?.content ?? '{"questions":[]}';
  return parseJsonSafe(content);
}

async function callWorkersAi(aiBinding: WorkersAiBinding, model: string, promptText: string) {
  const strictJsonPrompt = `${promptText}

FORMAT OUTPUT WAJIB:
Kembalikan HANYA objek JSON murni berbentuk:
{"questions":[{"type":"pg_tunggal|pg_kompleks|pg_kategori|survei_karakter|survei_lingkungan_belajar","prompt":"...","score_weight":1,"explanation":"...","options":[{"option_key":"A","option_text":"...","is_correct":true}],"category_labels":[],"category_statements":[]}]}
Jangan tambahkan teks pengantar atau markdown apa pun.`;

  const result = await aiBinding.run(model, {
    messages: [
      { role: 'system', content: AI_QUESTION_SYSTEM_INSTRUCTION },
      { role: 'user', content: strictJsonPrompt },
    ],
    response_format: { type: 'json_object' },
    max_tokens: 4096,
  });

  const raw = result?.response ?? result;
  return parseJsonSafe(raw);
}

function getConfiguredProviders(env: WorkerEnv): ResolvedAiProvider[] {
  const list: ResolvedAiProvider[] = [];
  if (env.GEMINI_API_KEY) list.push('gemini');
  if (env.OPENAI_API_KEY) list.push('openai');
  if (env.AI) list.push('workers_ai');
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

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    const openAiModel = env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL;
    const workersAiModel = env.CLOUDFLARE_AI_MODEL || DEFAULT_WORKERS_AI_MODEL;

    if (pathname.startsWith('/api/') && request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
          'Access-Control-Max-Age': '86400',
        },
      });
    }

    if (pathname === '/api/health' && request.method === 'GET') {
      const geminiOk = Boolean(env.GEMINI_API_KEY);
      const openaiOk = Boolean(env.OPENAI_API_KEY);
      const workersAiOk = Boolean(env.AI);
      const supabaseUrl = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').trim();
      const supabaseAnonKey = (
        env.VITE_SUPABASE_ANON_KEY ||
        env.SUPABASE_ANON_KEY ||
        env.VITE_SUPABASE_PUBLISHABLE_KEY ||
        env.SUPABASE_PUBLISHABLE_KEY ||
        ''
      ).trim();
      return jsonResponse({
        ok: true,
        runtime: 'cloudflare-worker',
        supabaseConfigured: Boolean(supabaseUrl.startsWith('https://') && supabaseAnonKey),
        aiConfigured: geminiOk || openaiOk || workersAiOk,
        providers: {
          gemini: { configured: geminiOk, model: GEMINI_MODEL },
          openai: { configured: openaiOk, model: openAiModel },
          workers_ai: { configured: workersAiOk, model: workersAiModel },
        },
      });
    }

    if (pathname === '/api/config' && request.method === 'GET') {
      return jsonResponse({
        supabaseUrl: (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').trim(),
        supabaseAnonKey: (
          env.VITE_SUPABASE_ANON_KEY ||
          env.SUPABASE_ANON_KEY ||
          env.VITE_SUPABASE_PUBLISHABLE_KEY ||
          env.SUPABASE_PUBLISHABLE_KEY ||
          ''
        ).trim(),
      });
    }

    if (pathname === '/api/ai/generate-questions' && request.method === 'POST') {
      try {
        const configured = getConfiguredProviders(env);
        if (configured.length === 0) {
          return jsonResponse(
            {
              error:
                'Belum ada layanan AI yang terkonfigurasi di Cloudflare Worker (GEMINI_API_KEY, OPENAI_API_KEY, atau binding AI).',
            },
            503
          );
        }

        const body: any = await request.json().catch(() => ({}));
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
        } = body;

        if (!subjectName || !topic) {
          return jsonResponse({ error: 'Mata pelajaran dan topik materi wajib diisi.' }, 400);
        }

        const total =
          Number(pgTunggalCount) +
          Number(pgKompleksCount) +
          Number(pgKategoriCount) +
          Number(surveiKarakterCount) +
          Number(surveiLingkunganBelajarCount);
        if (total <= 0 || total > 30) {
          return jsonResponse(
            { error: 'Jumlah total soal per proses harus antara 1 hingga 30 butir.' },
            400
          );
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
          return jsonResponse(
            { error: `Provider AI "${provider}" belum dikonfigurasi pada Cloudflare Worker.` },
            503
          );
        }

        let lastError: any = null;
        for (const p of order) {
          try {
            let parsed: unknown;
            let modelUsed = GEMINI_MODEL;
            if (p === 'gemini' && env.GEMINI_API_KEY) {
              parsed = await callGeminiRest(env.GEMINI_API_KEY, [{ text: promptText }]);
              modelUsed = GEMINI_MODEL;
            } else if (p === 'openai' && env.OPENAI_API_KEY) {
              parsed = await callOpenAiRest(env.OPENAI_API_KEY, openAiModel, promptText);
              modelUsed = openAiModel;
            } else if (p === 'workers_ai' && env.AI) {
              parsed = await callWorkersAi(env.AI, workersAiModel, promptText);
              modelUsed = workersAiModel;
            } else {
              continue;
            }

            const questions = normalizeAiQuestions(parsed);
            if (questions.length > 0) {
              return jsonResponse({ questions, providerUsed: p, modelUsed });
            }
            lastError = new Error(`Provider ${p} mengembalikan daftar soal kosong.`);
          } catch (err) {
            lastError = err;
          }
        }

        const status = typeof lastError?.statusCode === 'number' ? lastError.statusCode : 500;
        return jsonResponse(
          { error: lastError?.message || 'Gagal membuat soal dengan layanan AI.' },
          status
        );
      } catch (err: any) {
        const status = typeof err?.statusCode === 'number' ? err.statusCode : 500;
        return jsonResponse({ error: err?.message || 'Gagal membuat soal dengan AI.' }, status);
      }
    }

    if (pathname === '/api/ai/parse-document' && request.method === 'POST') {
      try {
        const configured = getConfiguredProviders(env);
        if (configured.length === 0) {
          return jsonResponse(
            {
              error:
                'Belum ada layanan AI yang terkonfigurasi di Cloudflare Worker (GEMINI_API_KEY, OPENAI_API_KEY, atau binding AI).',
            },
            503
          );
        }

        const body: any = await request.json().catch(() => ({}));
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
        } = body;

        if (!base64Data && !extractedText) {
          return jsonResponse({ error: 'Konten dokumen PDF atau teks Word wajib dikirim.' }, 400);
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
          return jsonResponse(
            { error: `Provider AI "${provider}" belum dikonfigurasi pada Cloudflare Worker.` },
            503
          );
        }

        let lastError: any = null;
        for (const p of order) {
          try {
            let parsed: unknown;
            let modelUsed = GEMINI_MODEL;

            if (p === 'gemini' && env.GEMINI_API_KEY) {
              const parts: Array<
                { text: string } | { inline_data: { mime_type: string; data: string } }
              > = [];
              if (base64Data) {
                parts.push({
                  inline_data: {
                    mime_type: String(mimeType || 'application/pdf'),
                    data: String(base64Data),
                  },
                });
              }
              parts.push({ text: promptText });
              parsed = await callGeminiRest(env.GEMINI_API_KEY, parts);
              modelUsed = GEMINI_MODEL;
            } else if (p === 'openai' && env.OPENAI_API_KEY) {
              if (!cleanExtractedText) {
                lastError = new Error(
                  'File PDF scan/gambar tanpa lapisan teks memerlukan Gemini atau tempel teks soal secara manual.'
                );
                continue;
              }
              parsed = await callOpenAiRest(env.OPENAI_API_KEY, openAiModel, promptText);
              modelUsed = openAiModel;
            } else if (p === 'workers_ai' && env.AI) {
              if (!cleanExtractedText) {
                lastError = new Error(
                  'File PDF scan/gambar tanpa lapisan teks belum didukung oleh Cloudflare Workers AI. Aktifkan Fallback ke Gemini atau unggah PDF berbasis teks/Word.'
                );
                continue;
              }
              parsed = await callWorkersAi(env.AI, workersAiModel, promptText);
              modelUsed = workersAiModel;
            } else {
              continue;
            }

            const questions = normalizeAiQuestions(parsed);
            if (questions.length > 0) {
              return jsonResponse({ questions, providerUsed: p, modelUsed });
            }
            lastError = new Error(`Provider ${p} tidak menemukan butir soal pada dokumen.`);
          } catch (err) {
            lastError = err;
          }
        }

        const status = typeof lastError?.statusCode === 'number' ? lastError.statusCode : 500;
        return jsonResponse(
          { error: lastError?.message || 'Gagal membaca dokumen dengan AI.' },
          status
        );
      } catch (err: any) {
        const status = typeof err?.statusCode === 'number' ? err.statusCode : 500;
        return jsonResponse({ error: err?.message || 'Gagal membaca dokumen dengan AI.' }, status);
      }
    }

    if (pathname.startsWith('/api/')) {
      return jsonResponse({ ok: false, error: 'Endpoint API tidak ditemukan.' }, 404);
    }

    return env.ASSETS.fetch(request);
  },
};
