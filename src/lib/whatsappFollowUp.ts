import type { Order, ProductAccess, SiteSettings } from '../types/cms';
import { formatIDR } from './formatters';
import { DEFAULT_PAYMENT_INFO_TEXT } from '../components/common/PaymentInstructionsCard';

export type FollowUpTemplateKey =
  | 'reminder'
  | 'payment'
  | 'last-call'
  | 'bonus-nudge'
  | 'delivery';

export type GreetingStyle = 'plain' | 'kak' | 'bapak-ibu';

export interface FollowUpTemplateDefinition {
  key: FollowUpTemplateKey;
  label: string;
  hint: string;
  group: 'pending' | 'delivery';
  body: string;
}

export interface FollowUpLogEntry {
  count: number;
  lastSentAt: string;
  lastTemplate: FollowUpTemplateKey;
}

export interface FollowUpRenderOptions {
  greeting?: GreetingStyle;
  deadlineText?: string;
}

export const FOLLOW_UP_PLACEHOLDERS: Array<{ token: string; desc: string }> = [
  { token: '{{nama}}', desc: 'Nama pembeli (otomatis ikut sapaan)' },
  { token: '{{kode}}', desc: 'Kode pesanan' },
  { token: '{{produk}}', desc: 'Nama produk' },
  { token: '{{jumlah}}', desc: 'Jumlah item (mis. 1x)' },
  { token: '{{total}}', desc: 'Total tagihan Rupiah' },
  { token: '{{batas_waktu}}', desc: 'Teks batas waktu pilihan' },
  { token: '{{rekening}}', desc: 'Info rekening / QRIS dari Pengaturan' },
  { token: '{{link_dashboard}}', desc: 'Link halaman Dashboard' },
  { token: '{{link_akses}}', desc: 'Tautan akses produk digital' },
  { token: '{{catatan_akses}}', desc: 'Catatan akses produk' },
];

export const DEFAULT_FOLLOW_UP_TEMPLATES: FollowUpTemplateDefinition[] = [
  {
    key: 'reminder',
    label: 'Pengingat Ramah',
    hint: 'Pesanan baru menunggu bayar',
    group: 'pending',
    body: [
      'Halo {{nama}}, salam hangat dari Radena Digital!',
      '',
      'Kami mengingatkan pesanan Anda berikut masih menunggu pembayaran:',
      '• Kode Pesanan: {{kode}}',
      '• Produk: {{produk}} ({{jumlah}})',
      '• Total Tagihan: {{total}}',
      '',
      'Jika sudah transfer, silakan balas pesan ini atau unggah bukti bayar di menu Riwayat Pesanan ({{link_dashboard}}) agar akses produk & semua bonus segera kami aktifkan.',
      '',
      'Ada pertanyaan sebelum transfer? Balas pesan ini ya, siap membantu!',
    ].join('\n'),
  },
  {
    key: 'payment',
    label: 'Rekening & QRIS',
    hint: 'Kirim ulang detail transfer',
    group: 'pending',
    body: [
      'Halo {{nama}}, berikut rincian pembayaran untuk pesanan Anda di Radena Digital:',
      '• Kode Pesanan: {{kode}}',
      '• Produk: {{produk}}',
      '• Total: {{total}}',
      '',
      '{{rekening}}',
      '',
      'Setelah transfer, mohon kirimkan bukti bayar di chat ini atau melalui Dashboard ({{link_dashboard}}) agar pesanan segera diproses. Terima kasih!',
    ].join('\n'),
  },
  {
    key: 'bonus-nudge',
    label: 'Pengingat Bonus',
    hint: 'Tonjolkan All-Access & kelas',
    group: 'pending',
    body: [
      'Halo {{nama}}, sekadar mengingatkan pesanan {{kode}} di Radena Digital masih menunggu konfirmasi pembayaran.',
      '',
      '• Produk: {{produk}}',
      '• Total: {{total}}',
      '',
      'Sekali pembayaran langsung membuka produk utama ditambah seluruh Kelas Video, Aset Digital Plus, dan Pustaka Prompt AI di akun Anda.',
      '',
      'Kalau sempat, boleh diselesaikan sebelum {{batas_waktu}} ya. Kalau butuh detail rekening/QRIS lagi, kabari kami langsung!',
    ].join('\n'),
  },
  {
    key: 'last-call',
    label: 'Follow-up Terakhir',
    hint: 'Tanyakan kendala pembayaran',
    group: 'pending',
    body: [
      'Halo {{nama}}, apa kabar?',
      '',
      'Kami ingin menanyakan kelanjutan pesanan Anda di Radena Digital:',
      '• Kode: {{kode}}',
      '• Produk: {{produk}}',
      '• Total: {{total}}',
      '',
      'Apakah ada kendala saat proses transfer atau ingin kami bantu lewat metode pembayaran lain? Jika masih berminat, kabari kami sebelum {{batas_waktu}} ya supaya kuota & bonus All-Access tetap kami amankan untuk Anda.',
    ].join('\n'),
  },
  {
    key: 'delivery',
    label: 'Kirim Akses',
    hint: 'Tautan produk setelah lunas',
    group: 'delivery',
    body: [
      'Halo {{nama}}, terima kasih atas pesanan Anda di Radena Digital!',
      '• Kode Pesanan: {{kode}}',
      '• Produk: {{produk}}',
      '',
      'Berikut tautan akses / unduh produk digital Anda:',
      '{{link_akses}}',
      '{{catatan_akses}}',
      '',
      'Semua bonus All-Access & Kelas juga bisa dibuka langsung lewat Dashboard Anda di {{link_dashboard}}. Selamat belajar & semoga bermanfaat!',
    ].join('\n'),
  },
];

export const FOLLOW_UP_TEMPLATE_LABELS = DEFAULT_FOLLOW_UP_TEMPLATES.map(
  ({ key, label, hint, group }) => ({ key, label, hint, group })
);

const TEMPLATES_STORAGE_KEY = 'radena_wa_followup_templates_v1';
const LOG_STORAGE_KEY = 'radena_wa_followup_log_v1';

export function loadCustomFollowUpTemplates(): Record<FollowUpTemplateKey, string> {
  const defaults = DEFAULT_FOLLOW_UP_TEMPLATES.reduce(
    (acc, tpl) => {
      acc[tpl.key] = tpl.body;
      return acc;
    },
    {} as Record<FollowUpTemplateKey, string>
  );

  try {
    const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<FollowUpTemplateKey, unknown>>;
    (Object.keys(defaults) as FollowUpTemplateKey[]).forEach((key) => {
      if (typeof parsed[key] === 'string' && parsed[key].trim().length > 0) {
        defaults[key] = parsed[key] as string;
      }
    });
    return defaults;
  } catch {
    return defaults;
  }
}

export function saveCustomFollowUpTemplates(
  templates: Record<FollowUpTemplateKey, string>
): void {
  try {
    localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
  } catch {
    // Storage optional
  }
}

export function resetCustomFollowUpTemplates(): Record<FollowUpTemplateKey, string> {
  try {
    localStorage.removeItem(TEMPLATES_STORAGE_KEY);
  } catch {
    // Storage optional
  }
  return DEFAULT_FOLLOW_UP_TEMPLATES.reduce(
    (acc, tpl) => {
      acc[tpl.key] = tpl.body;
      return acc;
    },
    {} as Record<FollowUpTemplateKey, string>
  );
}

export function loadFollowUpLog(): Record<string, FollowUpLogEntry> {
  try {
    const raw = localStorage.getItem(LOG_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, FollowUpLogEntry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function recordFollowUpSent(
  orderId: string,
  templateKey: FollowUpTemplateKey
): Record<string, FollowUpLogEntry> {
  const current = loadFollowUpLog();
  const prev = current[orderId];
  const next: Record<string, FollowUpLogEntry> = {
    ...current,
    [orderId]: {
      count: (prev?.count || 0) + 1,
      lastSentAt: new Date().toISOString(),
      lastTemplate: templateKey,
    },
  };
  try {
    localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage optional
  }
  return next;
}

export function clearFollowUpLogEntry(orderId: string): Record<string, FollowUpLogEntry> {
  const current = loadFollowUpLog();
  const next = { ...current };
  delete next[orderId];
  try {
    localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage optional
  }
  return next;
}

export function getOrderTimestampMs(order: Order): number | null {
  const raw = order.createdAt;
  if (!raw) return null;
  if (typeof raw === 'string') {
    const ms = new Date(raw).getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  if (typeof raw === 'object' && 'toDate' in raw && typeof raw.toDate === 'function') {
    const ms = raw.toDate().getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}

export function getOrderAgeHours(order: Order): number | null {
  const ms = getOrderTimestampMs(order);
  if (ms === null) return null;
  return Math.max(0, (Date.now() - ms) / (1000 * 60 * 60));
}

export function getOrderAgeLabel(order: Order): string {
  const hours = getOrderAgeHours(order);
  if (hours === null) return 'Waktu tidak tercatat';
  if (hours < 1) {
    const mins = Math.max(1, Math.round(hours * 60));
    return `${mins} mnt lalu`;
  }
  if (hours < 24) {
    return `${Math.floor(hours)} jam lalu`;
  }
  const days = Math.floor(hours / 24);
  return `${days} hari lalu`;
}

export function getRecommendedTemplateForOrder(
  order: Order,
  logEntry?: FollowUpLogEntry
): FollowUpTemplateKey {
  if (order.status === 'paid' || order.status === 'completed') {
    return 'delivery';
  }
  const ageHours = getOrderAgeHours(order);
  if ((logEntry && logEntry.count >= 2) || (ageHours !== null && ageHours >= 24)) {
    return 'last-call';
  }
  if (logEntry && logEntry.count === 1) {
    return logEntry.lastTemplate === 'payment' ? 'bonus-nudge' : 'payment';
  }
  return 'reminder';
}

export function formatGreetingName(customerName: string, greeting: GreetingStyle): string {
  const clean = customerName.trim() || 'Pelanggan';
  if (greeting === 'kak') {
    return /^kak\b/i.test(clean) ? clean : `Kak ${clean}`;
  }
  if (greeting === 'bapak-ibu') {
    return /^(bapak|ibu|pak|bu)\b/i.test(clean) ? clean : `Bapak/Ibu ${clean}`;
  }
  return clean;
}

export function formatPaymentInfoText(settings: SiteSettings): string {
  return settings.paymentInfo &&
    !settings.paymentInfo.startsWith('Instruksi transfer bank / QRIS akan dikirimkan')
    ? settings.paymentInfo.trim()
    : DEFAULT_PAYMENT_INFO_TEXT;
}

export function renderFollowUpTemplate(
  templateBody: string,
  order: Order,
  access: ProductAccess | undefined,
  settings: SiteSettings,
  options: FollowUpRenderOptions = {}
): string {
  const greeting = options.greeting || 'plain';
  const deadlineText = (options.deadlineText || '').trim() || 'hari ini pukul 21.00 WIB';
  const siteUrl = 'https://mesindigital.web.id';
  const dashboardUrl = `${siteUrl}/dashboard`;
  const paymentText = formatPaymentInfoText(settings);

  const linkAkses = access?.accessUrl
    ? access.accessUrl
    : `Akses produk & bonus sudah aktif di Dashboard akun Anda (${dashboardUrl})`;
  const catatanAkses = access?.accessNote ? `Catatan: ${access.accessNote}` : '';

  const rendered = templateBody
    .replaceAll('{{nama}}', formatGreetingName(order.customerName, greeting))
    .replaceAll('{{kode}}', order.orderCode)
    .replaceAll('{{produk}}', order.productTitle)
    .replaceAll('{{jumlah}}', `${order.quantity}x`)
    .replaceAll('{{total}}', formatIDR(order.totalAmount))
    .replaceAll('{{batas_waktu}}', deadlineText)
    .replaceAll('{{rekening}}', paymentText)
    .replaceAll('{{link_dashboard}}', dashboardUrl)
    .replaceAll('{{link_akses}}', linkAkses)
    .replaceAll('{{catatan_akses}}', catatanAkses);

  // Collapse 3+ consecutive newlines caused by empty optional placeholders
  return rendered.replace(/\n{3,}/g, '\n\n').trim();
}

export function buildFollowUpMessage(
  order: Order,
  template: FollowUpTemplateKey,
  access: ProductAccess | undefined,
  settings: SiteSettings,
  options: FollowUpRenderOptions = {}
): string {
  const templates = loadCustomFollowUpTemplates();
  return renderFollowUpTemplate(templates[template], order, access, settings, options);
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidFollowUpEmail(raw?: string): boolean {
  if (!raw) return false;
  return SIMPLE_EMAIL_RE.test(raw.trim());
}

export function buildFollowUpEmailSubject(
  templateKey: FollowUpTemplateKey,
  order: Order
): string {
  switch (templateKey) {
    case 'payment':
      return `Detail Pembayaran & QRIS Pesanan ${order.orderCode} — Radena Digital`;
    case 'bonus-nudge':
      return `Bonus All-Access Menanti — Selesaikan Pesanan ${order.orderCode}`;
    case 'last-call':
      return `Konfirmasi Terakhir Pesanan ${order.orderCode} — Radena Digital`;
    case 'delivery':
      return `Akses Produk Digital (${order.orderCode}) — ${order.productTitle}`;
    case 'reminder':
    default:
      return `Pengingat Pembayaran Pesanan ${order.orderCode} — ${order.productTitle}`;
  }
}

export function buildMailtoUrl(
  email?: string,
  subject?: string,
  body?: string
): string | null {
  const cleanEmail = (email || '').trim();
  if (!isValidFollowUpEmail(cleanEmail)) return null;
  const params = new URLSearchParams();
  if (subject?.trim()) params.set('subject', subject.trim());
  if (body?.trim()) params.set('body', body.trim());
  const qs = params.toString().replace(/\+/g, '%20');
  return `mailto:${encodeURIComponent(cleanEmail)}${qs ? `?${qs}` : ''}`;
}

export function buildGmailComposeUrl(
  email?: string,
  subject?: string,
  body?: string
): string | null {
  const cleanEmail = (email || '').trim();
  if (!isValidFollowUpEmail(cleanEmail)) return null;
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: cleanEmail,
  });
  if (subject?.trim()) params.set('su', subject.trim());
  if (body?.trim()) params.set('body', body.trim());
  return `https://mail.google.com/mail/?${params.toString()}`;
}

