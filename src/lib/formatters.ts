import type { Timestamp } from 'firebase/firestore';
import type { OrderStatus, UserRole, UserStatus } from '../types/cms';

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatCompactIDR(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  }
  if (amount >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toFixed(1).replace('.', ',')} Jt`;
  }
  if (amount >= 1_000) {
    return `Rp ${Math.round(amount / 1_000)} Rb`;
  }
  return formatIDR(amount);
}

export function formatDateID(value?: Timestamp | string | null): string {
  if (!value) return 'Baru saja';
  let date: Date;
  if (typeof value === 'string') {
    date = new Date(value);
  } else if (typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    date = value.toDate();
  } else {
    return 'Baru saja';
  }
  if (Number.isNaN(date.getTime())) return 'Baru saja';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function slugifyClient(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 120);
}

export function sortProductsByOrder<T extends { id: string; sortOrder?: number }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const oa = typeof a.sortOrder === 'number' && Number.isFinite(a.sortOrder) ? a.sortOrder : Number.MAX_SAFE_INTEGER;
    const ob = typeof b.sortOrder === 'number' && Number.isFinite(b.sortOrder) ? b.sortOrder : Number.MAX_SAFE_INTEGER;
    if (oa !== ob) return oa - ob;
    return a.id.localeCompare(b.id);
  });
}

export function isSafeImageUrl(url?: string): boolean {
  if (!url) return false;
  return (
    url.startsWith('/src/assets/images/') ||
    url.startsWith('/assets/') ||
    url.startsWith('https://') ||
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url)
  );
}

export function isSafeExternalHttpsUrl(url?: string): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  return trimmed.startsWith('https://') && trimmed.length <= 500;
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export function extractYouTubeVideoId(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || !trimmed.startsWith('https://')) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    if (host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return YOUTUBE_ID_RE.test(seg) ? seg : null;
    }
    if (host === 'youtube.com') {
      const v = parsed.searchParams.get('v') || '';
      if (YOUTUBE_ID_RE.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (
        parts.length >= 2 &&
        (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') &&
        YOUTUBE_ID_RE.test(parts[1])
      ) {
        return parts[1];
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function buildYouTubeEmbedUrl(rawUrl?: string): string | null {
  const id = extractYouTubeVideoId(rawUrl);
  if (!id) return null;
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
}

export function getYouTubeThumbnailUrl(rawUrl?: string): string | null {
  const id = extractYouTubeVideoId(rawUrl);
  if (!id) return null;
  return `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
}

export function normalizeWhatsAppNumber(raw?: string): string {
  if (!raw) return '';
  let digits = raw.replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith('8')) {
    digits = `62${digits}`;
  }
  return digits.slice(0, 15);
}

export function buildWhatsAppUrl(phone?: string, message?: string): string | null {
  const digits = normalizeWhatsAppNumber(phone);
  if (digits.length < 8 || digits.length > 15) return null;
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${text}`;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Menunggu',
  paid: 'Dibayar',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  pending: 'text-[#A16207]',
  paid: 'text-[#B91C1C]',
  completed: 'text-[#1D4ED8]',
  cancelled: 'text-[#64748B]',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  editor: 'Editor CMS',
  customer: 'Pelanggan',
  member: 'Anggota',
};

export const CUSTOMER_SEGMENT_COLORS: Record<'Reguler' | 'VIP' | 'Korporat', string> = {
  Reguler: 'text-[#334155]',
  VIP: 'text-[#A16207]',
  Korporat: 'text-[#1D4ED8]',
};

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  active: 'Aktif',
  inactive: 'Nonaktif',
};

export function extractErrorMessage(error: unknown, fallback = 'Terjadi kendala saat memproses permintaan.'): string {
  if (!error) return fallback;
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed?.error) {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Akses ditolak. Pastikan Anda masuk sebagai Administrator atau Editor yang terverifikasi.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  if (raw.includes('popup-closed-by-user')) return 'Proses masuk dibatalkan.';
  if (raw.includes('Missing or insufficient permissions')) {
    return 'Akses ditolak. Pastikan akun Anda memiliki izin yang sesuai.';
  }
  return fallback;
}
