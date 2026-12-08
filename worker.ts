import {
  AI_QUESTION_SYSTEM_INSTRUCTION,
  AI_QUESTIONS_RAW_JSON_SCHEMA,
  buildGenerateQuestionsPrompt,
  buildDocumentParsePrompt,
  normalizeAiQuestions,
} from './shared/aiQuestionPrompts';

interface WorkerEnv {
  GEMINI_API_KEY?: string;
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
}

const MODEL_NAME = 'gemini-4-hydrogen';

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function callGeminiRest(
  apiKey: string,
  parts: Array<{ text: string } | { inline_data: { mime_type: string; data: string } }>
) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent`;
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
  return JSON.parse(String(text).trim());
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return jsonResponse({ ok: true, aiConfigured: Boolean(env.GEMINI_API_KEY) });
    }

    if (url.pathname === '/api/ai/generate-questions' && request.method === 'POST') {
      try {
        if (!env.GEMINI_API_KEY) {
          return jsonResponse(
            { error: 'GEMINI_API_KEY belum ditambahkan di Cloudflare Worker Variables/Secrets.' },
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
          categoryLabels,
          extraInstructions,
        } = body;

        if (!subjectName || !topic) {
          return jsonResponse({ error: 'Mata pelajaran dan topik materi wajib diisi.' }, 400);
        }

        const total = Number(pgTunggalCount) + Number(pgKompleksCount) + Number(pgKategoriCount);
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
          categoryLabels: Array.isArray(categoryLabels) ? categoryLabels : undefined,
          extraInstructions: extraInstructions ? String(extraInstructions) : undefined,
        });

        const parsed = await callGeminiRest(env.GEMINI_API_KEY, [{ text: promptText }]);
        return jsonResponse({ questions: normalizeAiQuestions(parsed) });
      } catch (err: any) {
        const status = typeof err?.statusCode === 'number' ? err.statusCode : 500;
        return jsonResponse({ error: err?.message || 'Gagal membuat soal dengan AI.' }, status);
      }
    }

    if (url.pathname === '/api/ai/parse-document' && request.method === 'POST') {
      try {
        if (!env.GEMINI_API_KEY) {
          return jsonResponse(
            { error: 'GEMINI_API_KEY belum ditambahkan di Cloudflare Worker Variables/Secrets.' },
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
        } = body;

        if (!base64Data && !extractedText) {
          return jsonResponse({ error: 'Konten dokumen PDF atau teks Word wajib dikirim.' }, 400);
        }

        const promptText = buildDocumentParsePrompt({
          fileName: String(fileName || 'dokumen-soal'),
          subjectName: subjectName ? String(subjectName) : undefined,
          gradeLevel: gradeLevel ? Number(gradeLevel) : undefined,
          extractedText: extractedText ? String(extractedText) : undefined,
          defaultCategoryLabels: Array.isArray(defaultCategoryLabels)
            ? defaultCategoryLabels
            : undefined,
          extraInstructions: extraInstructions ? String(extraInstructions) : undefined,
        });

        const parts: Array<{ text: string } | { inline_data: { mime_type: string; data: string } }> = [];
        if (base64Data) {
          parts.push({
            inline_data: {
              mime_type: String(mimeType || 'application/pdf'),
              data: String(base64Data),
            },
          });
        }
        parts.push({ text: promptText });

        const parsed = await callGeminiRest(env.GEMINI_API_KEY, parts);
        return jsonResponse({ questions: normalizeAiQuestions(parsed) });
      } catch (err: any) {
        const status = typeof err?.statusCode === 'number' ? err.statusCode : 500;
        return jsonResponse({ error: err?.message || 'Gagal membaca dokumen dengan AI.' }, status);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
