export type AiQuestionType =
  | 'pg_tunggal'
  | 'pg_kompleks'
  | 'pg_kategori'
  | 'survei_karakter'
  | 'survei_lingkungan_belajar';
export type AiProviderId = 'auto' | 'gemini' | 'openai' | 'workers_ai';
export type ResolvedAiProvider = 'gemini' | 'openai' | 'workers_ai';

export interface AiDraftOption {
  option_key: string;
  option_text: string;
  is_correct: boolean;
}

export interface AiDraftCategoryStatement {
  text: string;
  correct_category: string;
}

export interface AiDraftQuestion {
  type: AiQuestionType;
  prompt: string;
  score_weight: number;
  explanation: string;
  options: AiDraftOption[];
  category_labels: string[];
  category_statements: AiDraftCategoryStatement[];
  complex_scoring: 'all_or_nothing' | 'partial';
}

export interface GenerateQuestionsInput {
  subjectName: string;
  gradeLevel: number;
  topic: string;
  difficulty?: 'mudah' | 'sedang' | 'sulit' | 'campuran';
  pgTunggalCount: number;
  pgKompleksCount: number;
  pgKategoriCount: number;
  surveiKarakterCount?: number;
  surveiLingkunganBelajarCount?: number;
  categoryLabels?: string[];
  extraInstructions?: string;
}

export interface ParseDocumentInput {
  fileName: string;
  subjectName?: string;
  gradeLevel?: number;
  extractedText?: string;
  defaultCategoryLabels?: string[];
  extraInstructions?: string;
}

export const AI_QUESTION_SYSTEM_INSTRUCTION = `Anda adalah pakar pembuat dan editor soal asesmen Sekolah Dasar / Madrasah Ibtidaiyah (SD/MI) standar Asesmen Nasional (ANBK / AKM / TKA) di Indonesia.
Anda selalu menghasilkan JSON murni sesuai skema yang diberikan, dalam Bahasa Indonesia yang baik, jelas, santun, dan sesuai usia peserta didik SD/MI.

Aturan format untuk 5 tipe asesmen standar ANBK:
1. "pg_tunggal" (Pilihan Ganda Tunggal):
   - Berisi tepat 4 opsi dengan option_key "A", "B", "C", "D" (boleh 5 sampai "E" jika dokumen asli memiliki 5 opsi).
   - Tepat 1 opsi memiliki is_correct = true, sisanya false.
   - category_labels: [], category_statements: [].
2. "pg_kompleks" (Pilihan Ganda Kompleks - Jawaban Lebih dari Satu):
   - Berisi 4 atau 5 opsi dengan option_key "A", "B", "C", "D" (dan opsional "E").
   - Memiliki minimal 2 opsi dengan is_correct = true (bisa 2 atau 3 jawaban benar).
   - category_labels: [], category_statements: [].
3. "pg_kategori" (Pilihan Ganda Kategori - Tabel Pernyataan):
   - options: [].
   - category_labels: array berisi 2 label kategori (misalnya ["Benar", "Salah"] atau ["Sesuai", "Tidak Sesuai"] atau ["Ya", "Tidak"]).
   - category_statements: array berisi 3 sampai 5 pernyataan, masing-masing memiliki "text" (isi pernyataan) dan "correct_category" (HARUS persis sama dengan salah satu item di category_labels).
   - prompt berisi konteks/stimulus atau instruksi seperti "Tentukan kebenaran pernyataan-perataan berikut berdasarkan teks/konsep di atas!".
4. "survei_karakter" (Survei Karakter ANBK - Profil Pelajar Pancasila):
   - Mengukur sikap, kebiasaan positif, kejujuran, gotong royong, kemandirian, toleransi/kebinekaan, atau bernalar kritis siswa SD/MI melalui studi kasus/pernyataan perilaku sehari-hari.
   - Berisi tepat 4 opsi ("A", "B", "C", "D") berupa pilihan sikap/tindakan paling sesuai atau skala sikap/frekuensi (misal: Sangat Setuju / Setuju / Tidak Setuju / Sangat Tidak Setuju, atau Selalu / Sering / Jarang / Tidak Pernah).
   - Tandai tepat 1 opsi yang paling mencerminkan karakter positif Profil Pelajar Pancasila dengan is_correct = true (atau semua false jika skala persepsi murni tanpa kunci benar-salah), sisanya false.
   - category_labels: [], category_statements: [].
5. "survei_lingkungan_belajar" (Survei Lingkungan Belajar / Sulingjar ANBK):
   - Mengukur persepsi siswa terhadap iklim keamanan sekolah, anti-perundungan, kenyamanan kelas, kualitas pembelajaran guru, iklim kebinekaan, serta dukungan belajar di sekolah/rumah.
   - Berisi tepat 4 opsi ("A", "B", "C", "D") berupa skala persepsi/frekuensi atau deskripsi kondisi kelas/sekolah (misal: Sangat Sesuai / Sesuai / Kurang Sesuai / Tidak Sesuai, atau Selalu / Sering / Kadang-kadang / Tidak Pernah).
   - Tandai 1 opsi kondisi paling ideal dengan is_correct = true (atau semua false jika survei persepsi murni), sisanya false.
   - category_labels: [], category_statements: [].`;

export function buildGenerateQuestionsPrompt(input: GenerateQuestionsInput): string {
  const labels =
    input.categoryLabels && input.categoryLabels.length >= 2
      ? input.categoryLabels
      : ['Benar', 'Salah'];
  const skCount = input.surveiKarakterCount || 0;
  const slbCount = input.surveiLingkunganBelajarCount || 0;
  const total =
    (input.pgTunggalCount || 0) +
    (input.pgKompleksCount || 0) +
    (input.pgKategoriCount || 0) +
    skCount +
    slbCount;

  return `Buatlah ${total} butir soal/instrumen asesmen untuk mata pelajaran "${input.subjectName}" Kelas ${input.gradeLevel} SD/MI.
Topik / Materi Pokok: ${input.topic}
Tingkat Kesulitan: ${input.difficulty || 'campuran'}

Rincian jumlah butir yang WAJIB dibuat:
- ${input.pgTunggalCount || 0} soal tipe "pg_tunggal"
- ${input.pgKompleksCount || 0} soal tipe "pg_kompleks"
- ${input.pgKategoriCount || 0} soal tipe "pg_kategori" (gunakan label kategori: ${JSON.stringify(labels)})
- ${skCount} butir tipe "survei_karakter" (Survei Karakter ANBK Profil Pelajar Pancasila, 4 opsi A-D)
- ${slbCount} butir tipe "survei_lingkungan_belajar" (Survei Lingkungan Belajar / Sulingjar ANBK, 4 opsi A-D)

${input.extraInstructions ? `Instruksi Tambahan Guru:\n${input.extraInstructions}\n` : ''}
Pastikan:
- Seluruh soal akurat secara keilmuan, bebas ambigu, dan sesuai kurikulum SD/MI.
- Setiap butir memiliki "explanation" (pembahasan singkat kunci jawaban atau indikator karakter/lingkungan belajar) dan "score_weight" (default 1, atau 2 untuk PG Kompleks/Kategori jika sesuai).
- Urutkan output dalam array JSON.`;
}

export function buildDocumentParsePrompt(input: ParseDocumentInput): string {
  const labels =
    input.defaultCategoryLabels && input.defaultCategoryLabels.length >= 2
      ? input.defaultCategoryLabels
      : ['Benar', 'Salah'];

  return `Ekstrak seluruh butir soal ujian / survei ANBK dari dokumen "${input.fileName}"${
    input.subjectName ? ` (Mata Pelajaran: ${input.subjectName}` : ''
  }${input.gradeLevel ? `, Kelas ${input.gradeLevel} SD/MI)` : input.subjectName ? ')' : ''}.

Pedoman ekstraksi:
1. Identifikasi setiap nomor soal secara utuh (jangan memotong stimulus/wacana yang diperlukan soal).
2. Klasifikasikan tipe masing-masing soal ke salah satu:
   - "pg_tunggal": jika memiliki opsi A/B/C/D (atau E) dan hanya 1 jawaban benar.
   - "pg_kompleks": jika diminta memilih lebih dari 1 jawaban benar atau kunci jawabannya lebih dari satu.
   - "pg_kategori": jika berbentuk tabel pernyataan dengan pilihan kategori seperti Benar/Salah, Sesuai/Tidak Sesuai, Setuju/Tidak Setuju, Ya/Tidak (jika label tidak disebut eksplisit, gunakan ${JSON.stringify(labels)}).
   - "survei_karakter": jika butir berupa instrumen Survei Karakter / sikap moral / Profil Pelajar Pancasila (skala Setuju-Tidak Setuju, Selalu-Tidak Pernah, atau studi kasus perilaku).
   - "survei_lingkungan_belajar": jika butir berupa instrumen Survei Lingkungan Belajar / Sulingjar (iklim kelas, keamanan sekolah, perundungan, kualitas pembelajaran, dukungan sekolah/keluarga).
3. Jika dokumen menyertakan kunci jawaban atau tanda jawaban benar (huruf kunci, centang, tebal, atau daftar kunci di bagian bawah dokumen), petakan dengan akurat ke "is_correct" atau "correct_category".
4. Jika dokumen TIDAK menyertakan kunci jawaban pada suatu soal, tentukan kunci jawaban yang paling tepat berdasarkan isi soal (atau biarkan indikator positif pada survei) dan beri catatan singkat di "explanation" untuk ditinjau guru.
${input.extraInstructions ? `\nCatatan Tambahan Guru:\n${input.extraInstructions}\n` : ''}
${input.extractedText ? `\n--- ISI DOKUMEN ---\n${input.extractedText}\n--- AKHIR DOKUMEN ---` : ''}`;
}

export function normalizeAiQuestions(raw: unknown): AiDraftQuestion[] {
  const list: unknown[] | null = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as any).questions)
    ? (raw as any).questions
    : null;
  if (!list) return [];

  return list
    .map((item: any): AiDraftQuestion | null => {
      if (!item || typeof item !== 'object') return null;
      const prompt = String(item.prompt || '').trim();
      if (!prompt) return null;

      let type: AiQuestionType = 'pg_tunggal';
      if (
        item.type === 'pg_kompleks' ||
        item.type === 'pg_kategori' ||
        item.type === 'pg_tunggal' ||
        item.type === 'survei_karakter' ||
        item.type === 'survei_lingkungan_belajar'
      ) {
        type = item.type;
      }

      const explanation = String(item.explanation || '').trim();
      const scoreWeight = Number(item.score_weight) > 0 ? Number(item.score_weight) : 1;
      const complexScoring: 'all_or_nothing' | 'partial' =
        item.complex_scoring === 'all_or_nothing' ? 'all_or_nothing' : 'partial';

      if (type === 'pg_kategori') {
        const rawLabels: string[] = Array.isArray(item.category_labels)
          ? item.category_labels.map((l: unknown) => String(l).trim()).filter(Boolean)
          : [];
        const categoryLabels: string[] =
          rawLabels.length >= 2 ? rawLabels.slice(0, 4) : ['Benar', 'Salah'];
        const rawStatements = Array.isArray(item.category_statements) ? item.category_statements : [];
        const categoryStatements: AiDraftCategoryStatement[] = rawStatements
          .map((st: any) => {
            const text = String(st?.text || '').trim();
            if (!text) return null;
            const rawCorrect = String(st?.correct_category || '').trim();
            const matchedLabel =
              categoryLabels.find((l: string) => l.toLowerCase() === rawCorrect.toLowerCase()) ||
              categoryLabels[0];
            return { text, correct_category: matchedLabel };
          })
          .filter((x: AiDraftCategoryStatement | null): x is AiDraftCategoryStatement => x !== null);

        if (categoryStatements.length === 0) {
          categoryStatements.push({ text: 'Pernyataan 1', correct_category: categoryLabels[0] });
        }

        return {
          type,
          prompt,
          score_weight: scoreWeight,
          explanation,
          options: [],
          category_labels: categoryLabels,
          category_statements: categoryStatements,
          complex_scoring: complexScoring,
        };
      }

      const defaultKeys = ['A', 'B', 'C', 'D', 'E'];
      const rawOptions = Array.isArray(item.options) ? item.options : [];
      const options: AiDraftOption[] = rawOptions
        .slice(0, 5)
        .map((opt: any, idx: number) => ({
          option_key: String(opt?.option_key || defaultKeys[idx] || String.fromCharCode(65 + idx))
            .trim()
            .toUpperCase()
            .slice(0, 4),
          option_text: String(opt?.option_text || '').trim(),
          is_correct: Boolean(opt?.is_correct),
        }))
        .filter((o: AiDraftOption) => o.option_text.length > 0);

      while (options.length < 4) {
        const key = defaultKeys[options.length] || String.fromCharCode(65 + options.length);
        options.push({
          option_key: key,
          option_text: `Opsi ${key}`,
          is_correct: false,
        });
      }

      if (type === 'pg_tunggal') {
        const firstCorrectIdx = options.findIndex((o) => o.is_correct);
        const targetIdx = firstCorrectIdx >= 0 ? firstCorrectIdx : 0;
        options.forEach((o, i) => {
          o.is_correct = i === targetIdx;
        });
      } else if (type === 'pg_kompleks') {
        if (!options.some((o) => o.is_correct)) {
          options[0].is_correct = true;
          if (options[1]) options[1].is_correct = true;
        }
      } else if (type === 'survei_karakter' || type === 'survei_lingkungan_belajar') {
        const firstCorrectIdx = options.findIndex((o) => o.is_correct);
        if (firstCorrectIdx >= 0) {
          options.forEach((o, i) => {
            o.is_correct = i === firstCorrectIdx;
          });
        }
      }

      return {
        type,
        prompt,
        score_weight: scoreWeight,
        explanation,
        options,
        category_labels: [],
        category_statements: [],
        complex_scoring: complexScoring,
      };
    })
    .filter((q: AiDraftQuestion | null): q is AiDraftQuestion => q !== null);
}

export const AI_QUESTIONS_RAW_JSON_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      type: {
        type: 'STRING',
        description:
          'Harus salah satu dari: pg_tunggal, pg_kompleks, pg_kategori, survei_karakter, survei_lingkungan_belajar',
      },
      prompt: {
        type: 'STRING',
        description: 'Teks lengkap pertanyaan atau stimulus soal',
      },
      score_weight: {
        type: 'NUMBER',
        description: 'Bobot nilai soal (misal 1 atau 2)',
      },
      explanation: {
        type: 'STRING',
        description: 'Pembahasan singkat mengenai kunci jawaban atau indikator survei',
      },
      options: {
        type: 'ARRAY',
        description:
          'Diisi untuk pg_tunggal, pg_kompleks, survei_karakter, dan survei_lingkungan_belajar. Kosongkan ([]) untuk pg_kategori.',
        items: {
          type: 'OBJECT',
          properties: {
            option_key: { type: 'STRING' },
            option_text: { type: 'STRING' },
            is_correct: { type: 'BOOLEAN' },
          },
          required: ['option_key', 'option_text', 'is_correct'],
        },
      },
      category_labels: {
        type: 'ARRAY',
        description:
          'Label kolom kategori untuk pg_kategori, misalnya ["Benar", "Salah"]. Kosongkan untuk tipe lainnya.',
        items: { type: 'STRING' },
      },
      category_statements: {
        type: 'ARRAY',
        description: 'Daftar pernyataan untuk pg_kategori. Kosongkan untuk tipe lainnya.',
        items: {
          type: 'OBJECT',
          properties: {
            text: { type: 'STRING' },
            correct_category: { type: 'STRING' },
          },
          required: ['text', 'correct_category'],
        },
      },
    },
    required: ['type', 'prompt', 'score_weight', 'explanation', 'options', 'category_labels', 'category_statements'],
  },
};

export const AI_QUESTIONS_OBJECT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: [
              'pg_tunggal',
              'pg_kompleks',
              'pg_kategori',
              'survei_karakter',
              'survei_lingkungan_belajar',
            ],
          },
          prompt: { type: 'string' },
          score_weight: { type: 'number' },
          explanation: { type: 'string' },
          options: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                option_key: { type: 'string' },
                option_text: { type: 'string' },
                is_correct: { type: 'boolean' },
              },
              required: ['option_key', 'option_text', 'is_correct'],
              additionalProperties: false,
            },
          },
          category_labels: {
            type: 'array',
            items: { type: 'string' },
          },
          category_statements: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                text: { type: 'string' },
                correct_category: { type: 'string' },
              },
              required: ['text', 'correct_category'],
              additionalProperties: false,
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
        additionalProperties: false,
      },
    },
  },
  required: ['questions'],
  additionalProperties: false,
};
