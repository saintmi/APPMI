import { createHash } from 'node:crypto';

export function parseOcrManifest(source) {
  const lines = source.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  if (!lines.length || lines[0] !== 'kub\tsource_file\tsha256\tbytes\tocr_chars\tmean_confidence\tstatus') {
    throw new Error('Header manifest OCR tidak sesuai kontrak.');
  }
  return lines.slice(1).map((line, index) => {
    const parts = line.split('\t');
    if (parts.length !== 7) throw new Error(`Baris manifest OCR ${index + 2} memiliki ${parts.length} kolom.`);
    const [kub, sourceFile, sha256, bytesRaw, charsRaw, confidenceRaw, status] = parts;
    if (!/^KUB[1-4]$/.test(kub) || !sourceFile || !/^[a-f0-9]{64}$/i.test(sha256)) {
      throw new Error(`Identitas sumber manifest tidak valid pada baris ${index + 2}.`);
    }
    const bytes = Number(bytesRaw);
    const chars = Number(charsRaw);
    const confidence = Number(confidenceRaw);
    if (!Number.isSafeInteger(bytes) || bytes < 1 || !Number.isSafeInteger(chars) || chars < 0 ||
        !Number.isFinite(confidence) || confidence < 0 || confidence > 100) {
      throw new Error(`Metrik manifest tidak valid pada baris ${index + 2}.`);
    }
    if (status !== 'OCR_OK' && !status.startsWith('DUPLICATE_OF:') && status !== 'OCR_FAILED') {
      throw new Error(`Status OCR tidak dikenal pada baris ${index + 2}: ${status}`);
    }
    return { kub, sourceFile, sha256: sha256.toLowerCase(), bytes, chars, confidence, status };
  });
}

export function safeOcrOutputName(relativePath, sha256) {
  const safe = relativePath.replaceAll('/', '__').replace(/[^A-Za-z0-9._-]/g, '_');
  return `${sha256.slice(0, 12)}__${safe}`;
}

export function buildSourceDocumentId(kub, sourcePath) {
  const kubNumber = kub.replace(/[^0-9]/g, '');
  const suffix = createHash('sha256').update(sourcePath).digest('hex').slice(0, 20);
  return `doc_k${kubNumber}_${suffix}`;
}

export function classifyOcrQuality(rawText, meanConfidence) {
  return rawText.trim().length > 0 && Number(meanConfidence) >= 60 ? 'OCR_DONE' : 'LOW_QUALITY';
}

export function normalizeOcrConfidence(rawText, meanConfidence) {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) return 0;
  const value = Number(meanConfidence);
  return Number.isFinite(value) && value >= 0 && value <= 100 ? value : 0;
}
