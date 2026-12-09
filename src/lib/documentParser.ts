import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export interface ParsedDocumentSelection {
  fileName: string;
  fileType: 'pdf' | 'docx';
  base64Data: string;
  extractedText: string;
}

export async function extractTextFromPdf(arrayBuffer: ArrayBuffer): Promise<string> {
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdfDoc = await loadingTask.promise;
  const maxPages = Math.min(pdfDoc.numPages, 40);
  const chunks: string[] = [];
  for (let i = 1; i <= maxPages; i++) {
    const page = await pdfDoc.getPage(i);
    const content = await page.getTextContent();
    const pageText = (content.items as any[])
      .map((item) => (typeof item?.str === 'string' ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (pageText) {
      chunks.push(`--- Halaman ${i} ---\n${pageText}`);
    }
  }
  return chunks.join('\n\n').trim();
}

export async function readExamDocumentFile(file: File): Promise<ParsedDocumentSelection> {
  const ext = file.name.split('.').pop()?.toLowerCase();

  if (ext === 'pdf') {
    if (file.size > 15 * 1024 * 1024) {
      throw new Error('Ukuran file PDF maksimal 15 MB.');
    }
    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const base64Data = btoa(binary);

    let extractedText = '';
    try {
      extractedText = await extractTextFromPdf(arrayBuffer.slice(0));
    } catch {
      extractedText = '';
    }

    return {
      fileName: file.name,
      fileType: 'pdf',
      base64Data,
      extractedText,
    };
  }

  if (ext === 'docx') {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    const text = (result.value || '').trim();
    if (!text) {
      throw new Error('File Word (.docx) kosong atau tidak memiliki teks yang dapat dibaca.');
    }
    return {
      fileName: file.name,
      fileType: 'docx',
      base64Data: '',
      extractedText: text,
    };
  }

  throw new Error('Format didukung: PDF (.pdf) atau Microsoft Word (.docx).');
}
