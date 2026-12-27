import type { PaymentProofUpload } from '../types/cms';

const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_DATA_URL_LENGTH = 340_000; // safely below 350,000 rule limit (~250 KB binary)
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function sanitizeFileName(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/[^a-zA-Z0-9._-\s]/g, '_')
    .replace(/\s+/g, ' ');
  return (cleaned || 'bukti-transfer.jpg').slice(0, 120);
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) return 0;
  const b64 = dataUrl.slice(commaIdx + 1);
  return Math.round((b64.length * 3) / 4);
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('File gambar tidak dapat dibaca. Pastikan format JPG, PNG, atau WebP valid.'));
    };
    img.src = objectUrl;
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function compressPaymentProofImage(file: File): Promise<PaymentProofUpload> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Format file harus berupa gambar JPG, PNG, atau WebP.');
  }
  if (file.size <= 0) {
    throw new Error('File gambar kosong atau rusak.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 10 MB).');
  }

  const img = await loadImageElement(file);
  const attempts: Array<{ maxDim: number; mime: 'image/webp' | 'image/jpeg'; quality: number }> = [
    { maxDim: 1100, mime: 'image/webp', quality: 0.8 },
    { maxDim: 960, mime: 'image/webp', quality: 0.68 },
    { maxDim: 820, mime: 'image/jpeg', quality: 0.7 },
    { maxDim: 720, mime: 'image/jpeg', quality: 0.56 },
    { maxDim: 600, mime: 'image/jpeg', quality: 0.45 },
  ];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung kompresi gambar. Gunakan browser modern.');
  }

  for (const step of attempts) {
    const largest = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height, 1);
    const scale = largest > step.maxDim ? step.maxDim / largest : 1;
    const width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL(step.mime, step.quality);
    if (
      dataUrl.startsWith(`data:${step.mime};base64,`) &&
      dataUrl.length <= MAX_DATA_URL_LENGTH
    ) {
      return {
        fileName: sanitizeFileName(file.name),
        mimeType: step.mime,
        dataUrl,
        sizeBytes: estimateBase64Bytes(dataUrl),
      };
    }
  }

  throw new Error('Gambar masih terlalu besar setelah dikompres. Coba unggah screenshot yang lebih ringkas.');
}
