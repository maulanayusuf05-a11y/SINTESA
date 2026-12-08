import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  AI_QUESTION_SYSTEM_INSTRUCTION,
  buildGenerateQuestionsPrompt,
  buildDocumentParsePrompt,
  normalizeAiQuestions,
} from './shared/aiQuestionPrompts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';

const GEMINI_RESPONSE_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      type: {
        type: Type.STRING,
        description: 'Harus salah satu dari: pg_tunggal, pg_kompleks, pg_kategori',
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
      error: 'Kunci API Gemini tidak valid atau belum memiliki izin. Periksa pengaturan Secrets.',
    });
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return res.status(429).json({
      error: 'Kuota permintaan Gemini sedang penuh. Silakan coba beberapa saat lagi.',
    });
  }
  return res.status(status >= 400 && status < 600 ? status : 500).json({ error: rawMessage });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/ai/generate-questions', async (req, res) => {
    try {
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
      } = req.body || {};

      if (!subjectName || !topic) {
        return res.status(400).json({ error: 'Mata pelajaran dan topik materi wajib diisi.' });
      }

      const total = Number(pgTunggalCount) + Number(pgKompleksCount) + Number(pgKategoriCount);
      if (total <= 0 || total > 30) {
        return res
          .status(400)
          .json({ error: 'Jumlah total soal per proses harus antara 1 hingga 30 butir.' });
      }

      const ai = getGeminiClient();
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

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: promptText,
        config: {
          systemInstruction: AI_QUESTION_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: GEMINI_RESPONSE_SCHEMA,
        },
      });

      const parsed = JSON.parse((response.text ?? '[]').trim());
      const questions = normalizeAiQuestions(parsed);
      return res.json({ questions });
    } catch (err) {
      return handleApiError(res, err);
    }
  });

  app.post('/api/ai/parse-document', async (req, res) => {
    try {
      const {
        fileName,
        mimeType,
        base64Data,
        extractedText,
        subjectName,
        gradeLevel,
        defaultCategoryLabels,
        extraInstructions,
      } = req.body || {};

      if (!base64Data && !extractedText) {
        return res.status(400).json({ error: 'Konten dokumen PDF atau teks Word wajib dikirim.' });
      }

      const ai = getGeminiClient();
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
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction: AI_QUESTION_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: GEMINI_RESPONSE_SCHEMA,
        },
      });

      const parsed = JSON.parse((response.text ?? '[]').trim());
      const questions = normalizeAiQuestions(parsed);
      return res.json({ questions });
    } catch (err) {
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
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SINTESA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
