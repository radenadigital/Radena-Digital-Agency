import { doc, getDoc } from 'firebase/firestore';
import type { ProductImageUpload } from '../types/cms';
import { db } from './firebase';

export type MediaImageKind = 'product' | 'course' | 'article';

const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_DATA_URL_LENGTH = 300_000; // safely below 350,000 Firestore rule limit
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const STORAGE_PREFIX = 'radena_pimg_';

const KIND_CONFIG: Record<MediaImageKind, { refPrefix: string; collection: string; idField: string; storagePrefix: string }> = {
  product: { refPrefix: 'fsimg:', collection: 'productImages', idField: 'productId', storagePrefix: STORAGE_PREFIX },
  course: { refPrefix: 'fscimg:', collection: 'courseImages', idField: 'courseId', storagePrefix: 'radena_cimg_' },
  article: { refPrefix: 'fsaimg:', collection: 'articleImages', idField: 'articleId', storagePrefix: 'radena_aimg_' },
};

const memoryCache = new Map<string, string>();
const inFlight = new Map<string, Promise<string | null>>();

function sanitizeFileName(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/[^a-zA-Z0-9._-\s]/g, '_')
    .replace(/\s+/g, ' ');
  return (cleaned || 'gambar-radena.webp').slice(0, 120);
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

export async function compressProductImage(file: File): Promise<ProductImageUpload> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Format gambar harus berupa JPG, PNG, atau WebP.');
  }
  if (file.size <= 0) {
    throw new Error('File gambar kosong atau rusak.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 10 MB).');
  }

  const img = await loadImageElement(file);
  const attempts: Array<{ maxDim: number; mime: 'image/webp' | 'image/jpeg'; quality: number }> = [
    { maxDim: 880, mime: 'image/webp', quality: 0.8 },
    { maxDim: 760, mime: 'image/webp', quality: 0.72 },
    { maxDim: 680, mime: 'image/webp', quality: 0.62 },
    { maxDim: 640, mime: 'image/jpeg', quality: 0.68 },
    { maxDim: 560, mime: 'image/jpeg', quality: 0.54 },
  ];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung kompresi gambar. Gunakan browser modern.');
  }

  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;

  for (const step of attempts) {
    const largest = Math.max(natW, natH, 1);
    const scale = largest > step.maxDim ? step.maxDim / largest : 1;
    const width = Math.max(1, Math.round(natW * scale));
    const height = Math.max(1, Math.round(natH * scale));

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

  throw new Error('Gambar masih terlalu besar setelah dikompres. Coba gunakan gambar dengan resolusi lebih kecil.');
}

export function isProductImageRef(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('fsimg:') || url.startsWith('fscimg:') || url.startsWith('fsaimg:');
}

export function makeProductImageRef(
  id: string,
  version: number = Date.now(),
  kind: MediaImageKind = 'product'
): string {
  return `${KIND_CONFIG[kind].refPrefix}${id}?v=${version}`;
}

export function parseProductImageRef(
  url?: string
): { kind: MediaImageKind; productId: string; version: string; collection: string; storagePrefix: string } | null {
  if (!url) return null;
  let kind: MediaImageKind | null = null;
  if (url.startsWith('fsimg:')) kind = 'product';
  else if (url.startsWith('fscimg:')) kind = 'course';
  else if (url.startsWith('fsaimg:')) kind = 'article';
  if (!kind) return null;

  const cfg = KIND_CONFIG[kind];
  const raw = url.slice(cfg.refPrefix.length);
  const qIdx = raw.indexOf('?');
  const productId = (qIdx >= 0 ? raw.slice(0, qIdx) : raw).trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(productId)) return null;
  let version = '0';
  if (qIdx >= 0) {
    const params = new URLSearchParams(raw.slice(qIdx + 1));
    version = params.get('v') || '0';
  }
  return { kind, productId, version, collection: cfg.collection, storagePrefix: cfg.storagePrefix };
}

export function cacheProductImage(
  id: string,
  version: string,
  dataUrl: string,
  kind: MediaImageKind = 'product'
): void {
  const cfg = KIND_CONFIG[kind];
  const memKey = `${kind}:${id}?v=${version}`;
  memoryCache.set(memKey, dataUrl);
  try {
    localStorage.setItem(`${cfg.storagePrefix}${id}`, JSON.stringify({ v: version, url: dataUrl }));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function removeCachedProductImage(id: string, kind: MediaImageKind = 'product'): void {
  const cfg = KIND_CONFIG[kind];
  for (const key of Array.from(memoryCache.keys())) {
    if (key.startsWith(`${kind}:${id}?`)) {
      memoryCache.delete(key);
    }
  }
  try {
    localStorage.removeItem(`${cfg.storagePrefix}${id}`);
  } catch {
    // Ignore
  }
}

export function getCachedProductImage(url?: string): string | null {
  const parsed = parseProductImageRef(url);
  if (!parsed) return null;
  const memKey = `${parsed.kind}:${parsed.productId}?v=${parsed.version}`;
  const memHit = memoryCache.get(memKey);
  if (memHit) return memHit;
  try {
    const raw = localStorage.getItem(`${parsed.storagePrefix}${parsed.productId}`);
    if (raw) {
      const saved = JSON.parse(raw) as { v?: string; url?: string };
      if (saved.v === parsed.version && typeof saved.url === 'string' && saved.url.startsWith('data:image/')) {
        memoryCache.set(memKey, saved.url);
        return saved.url;
      }
    }
  } catch {
    // Ignore
  }
  return null;
}

export async function resolveProductImage(url?: string): Promise<string | null> {
  const parsed = parseProductImageRef(url);
  if (!parsed) return null;

  const cached = getCachedProductImage(url);
  if (cached) return cached;

  const memKey = `${parsed.kind}:${parsed.productId}?v=${parsed.version}`;
  const existingPromise = inFlight.get(memKey);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    try {
      const snap = await getDoc(doc(db, parsed.collection, parsed.productId));
      if (!snap.exists()) return null;
      const data = snap.data() as { dataUrl?: unknown };
      if (typeof data.dataUrl === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(data.dataUrl)) {
        cacheProductImage(parsed.productId, parsed.version, data.dataUrl, parsed.kind);
        return data.dataUrl;
      }
      return null;
    } catch {
      return null;
    } finally {
      inFlight.delete(memKey);
    }
  })();

  inFlight.set(memKey, task);
  return task;
}
