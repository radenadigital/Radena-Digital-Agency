import express, { type Request, type Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');
app.use(express.json({ limit: '512kb' }));

// Minimal security headers without blocking iframe preview
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

function sanitizeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  // Neutralize spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${safe.replace(/"/g, '""')}"`;
}

function toSlug(input: string): string {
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

interface IncomingOrder {
  orderCode?: string;
  productTitle?: string;
  category?: string;
  quantity?: number;
  unitPrice?: number;
  totalAmount?: number;
  monthKey?: string;
  status?: string;
  customerName?: string;
}

const MONTH_LABELS_ID: Record<string, string> = {
  '01': 'Jan',
  '02': 'Feb',
  '03': 'Mar',
  '04': 'Apr',
  '05': 'Mei',
  '06': 'Jun',
  '07': 'Jul',
  '08': 'Agu',
  '09': 'Sep',
  '10': 'Okt',
  '11': 'Nov',
  '12': 'Des',
};

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    service: 'Radena Digital API',
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// Server-side CMS helper: generate SEO slug & read time estimate
app.post('/api/cms/slugify', (req: Request, res: Response) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';

  if (!title) {
    res.status(400).json({ error: 'Judul konten wajib diisi.' });
    return;
  }

  const slug = toSlug(title) || `konten-${Date.now()}`;
  const words = content ? content.split(/\s+/).filter(Boolean).length : 0;
  const readTimeMinutes = Math.max(1, Math.min(120, Math.ceil(words / 180)));

  res.json({ slug, wordCount: words, readTimeMinutes });
});

// Server-side order subtotal & validation
app.post('/api/orders/validate', (req: Request, res: Response) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  if (items.length === 0 || items.length > 50) {
    res.status(400).json({ error: 'Keranjang belanja tidak valid.' });
    return;
  }

  let totalAmount = 0;
  let totalItems = 0;
  const normalized: Array<{ productId: string; quantity: number; unitPrice: number; subtotal: number }> = [];

  for (const raw of items) {
    const productId = typeof raw?.productId === 'string' ? raw.productId.trim() : '';
    const quantity = Number(raw?.quantity);
    const unitPrice = Number(raw?.unitPrice);

    if (!productId || !Number.isFinite(quantity) || quantity < 1 || quantity > 1000) {
      res.status(400).json({ error: 'Jumlah produk tidak valid.' });
      return;
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 1_000_000_000) {
      res.status(400).json({ error: 'Harga produk tidak valid.' });
      return;
    }

    const subtotal = Math.round(unitPrice * Math.floor(quantity));
    totalAmount += subtotal;
    totalItems += Math.floor(quantity);
    normalized.push({ productId, quantity: Math.floor(quantity), unitPrice: Math.round(unitPrice), subtotal });
  }

  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  res.json({ valid: true, totalAmount, totalItems, monthKey, items: normalized });
});

// Server-side category-scoped coupon calculator & validator
app.post('/api/coupons/apply', (req: Request, res: Response) => {
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  const coupon = req.body?.coupon;

  if (rawItems.length === 0 || rawItems.length > 50 || !coupon || typeof coupon !== 'object') {
    res.status(400).json({ error: 'Data keranjang atau kupon tidak valid.' });
    return;
  }

  const code = typeof coupon.code === 'string' ? coupon.code.trim().toUpperCase() : '';
  const status = String(coupon.status || 'inactive');
  const discountType = coupon.discountType === 'fixed' ? 'fixed' : 'percent';
  const discountValue = Number(coupon.discountValue) || 0;
  const targetCategory = typeof coupon.targetCategory === 'string' ? coupon.targetCategory.trim() : 'Semua';
  const minPurchase = Math.max(0, Number(coupon.minPurchase) || 0);
  const maxUses = Math.max(0, Number(coupon.maxUses) || 0);
  const usedCount = Math.max(0, Number(coupon.usedCount) || 0);

  if (!code || status !== 'active') {
    res.status(400).json({ error: 'Kode kupon tidak aktif atau sudah berakhir.' });
    return;
  }
  if (maxUses > 0 && usedCount >= maxUses) {
    res.status(400).json({ error: 'Kuota penggunaan kode kupon sudah habis.' });
    return;
  }

  const items = rawItems.map((raw: { productId?: unknown; category?: unknown; quantity?: unknown; unitPrice?: unknown }) => {
    const quantity = Math.max(1, Math.min(1000, Math.floor(Number(raw?.quantity) || 1)));
    const unitPrice = Math.max(0, Math.round(Number(raw?.unitPrice) || 0));
    const category = typeof raw?.category === 'string' ? raw.category.trim() : '';
    const lineTotal = unitPrice * quantity;
    return { productId: String(raw?.productId || ''), category, quantity, unitPrice, lineTotal };
  });

  const cartSubtotal = items.reduce((s: number, i: { lineTotal: number }) => s + i.lineTotal, 0);
  const targetLower = targetCategory.toLowerCase();
  const isAllCategories = targetLower === 'semua' || targetLower === 'all';

  const eligibleItems = items.filter((i: { category: string }) =>
    isAllCategories ? true : i.category.toLowerCase() === targetLower
  );

  if (eligibleItems.length === 0) {
    res.status(400).json({ error: `Kupon ${code} hanya berlaku untuk kategori ${targetCategory}.` });
    return;
  }

  const eligibleSubtotal = eligibleItems.reduce((s: number, i: { lineTotal: number }) => s + i.lineTotal, 0);
  if (eligibleSubtotal < minPurchase) {
    res.status(400).json({
      error: `Minimal belanja kategori ${targetCategory} sebesar Rp ${minPurchase.toLocaleString('id-ID')} untuk memakai kupon ${code}.`,
    });
    return;
  }

  const rawDiscount =
    discountType === 'percent'
      ? Math.round((eligibleSubtotal * Math.min(100, Math.max(1, discountValue))) / 100)
      : Math.round(Math.max(0, discountValue));

  const totalDiscount = Math.min(eligibleSubtotal, rawDiscount);

  // Distribute discount proportionally across eligible line items (exact integer sum)
  const itemDiscounts: Record<string, number> = {};
  let remaining = totalDiscount;
  eligibleItems.forEach((item: { productId: string; lineTotal: number }, idx: number) => {
    if (idx === eligibleItems.length - 1) {
      itemDiscounts[item.productId] = Math.min(item.lineTotal, Math.max(0, remaining));
    } else {
      const share = eligibleSubtotal > 0 ? Math.floor((totalDiscount * item.lineTotal) / eligibleSubtotal) : 0;
      const clamped = Math.min(item.lineTotal, Math.max(0, share));
      itemDiscounts[item.productId] = clamped;
      remaining -= clamped;
    }
  });

  const finalDiscount = Object.values(itemDiscounts).reduce((s, v) => s + v, 0);
  res.json({
    valid: true,
    code,
    targetCategory,
    discountType,
    discountValue,
    eligibleSubtotal,
    discountAmount: finalDiscount,
    finalTotal: Math.max(0, cartSubtotal - finalDiscount),
    itemDiscounts,
  });
});

// Server-side sales statistics aggregator
app.post('/api/analytics/summary', (req: Request, res: Response) => {
  const orders: IncomingOrder[] = Array.isArray(req.body?.orders) ? req.body.orders.slice(0, 1000) : [];
  const validRevenueStatuses = new Set(['paid', 'completed']);

  let totalRevenue = 0;
  let completedCount = 0;
  let pendingCount = 0;
  let paidCount = 0;
  let cancelledCount = 0;
  let paidRevenueOrdersCount = 0;

  const now = new Date();
  const fallbackMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthlyMap = new Map<string, { monthKey: string; label: string; revenue: number; orders: number; target: number }>();
  const categoryMap = new Map<string, { category: string; revenue: number; orders: number }>();

  for (const order of orders) {
    const amount = Math.max(0, Number(order?.totalAmount) || 0);
    const status = String(order?.status || 'pending');
    const monthKey = typeof order?.monthKey === 'string' && /^\d{4}-\d{2}$/.test(order.monthKey) ? order.monthKey : fallbackMonthKey;
    const category = typeof order?.category === 'string' && order.category.trim() ? order.category.trim() : 'Lainnya';

    if (status === 'completed') completedCount += 1;
    else if (status === 'paid') paidCount += 1;
    else if (status === 'cancelled') cancelledCount += 1;
    else pendingCount += 1;

    const isCountedRevenue = validRevenueStatuses.has(status);
    if (isCountedRevenue) {
      totalRevenue += amount;
      if (amount > 0) paidRevenueOrdersCount += 1;
    }

    const existingMonth = monthlyMap.get(monthKey);
    const [yy, mm] = monthKey.split('-');
    const shortYear = yy ? yy.slice(-2) : '';
    const label = `${MONTH_LABELS_ID[mm] || mm}${shortYear ? ` '${shortYear}` : ''}`;
    if (existingMonth) {
      existingMonth.orders += 1;
      if (isCountedRevenue) existingMonth.revenue += amount;
    } else {
      monthlyMap.set(monthKey, {
        monthKey,
        label,
        revenue: isCountedRevenue ? amount : 0,
        orders: 1,
        target: 0,
      });
    }

    if (status !== 'cancelled') {
      const existingCat = categoryMap.get(category);
      if (existingCat) {
        existingCat.orders += 1;
        if (isCountedRevenue) existingCat.revenue += amount;
      } else {
        categoryMap.set(category, {
          category,
          revenue: isCountedRevenue ? amount : 0,
          orders: 1,
        });
      }
    }
  }

  const rawMonths = Array.from(monthlyMap.values()).sort((a, b) => a.monthKey.localeCompare(b.monthKey));
  const avgRev = rawMonths.reduce((acc, item) => acc + item.revenue, 0) / Math.max(1, rawMonths.length);
  const monthlySeries = rawMonths.map((m, idx) => ({
    ...m,
    target:
      avgRev > 0 && avgRev < 1_000_000
        ? Math.max(100_000, Math.round((avgRev * (1 + idx * 0.04)) / 50_000) * 50_000)
        : Math.max(5_000_000, Math.round((avgRev * (1 + idx * 0.04)) / 500_000) * 500_000),
  }));

  const lastRev = monthlySeries.length >= 1 ? monthlySeries[monthlySeries.length - 1].revenue : 0;
  const prevRev = monthlySeries.length >= 2 ? monthlySeries[monthlySeries.length - 2].revenue : 0;
  const growthPercent = prevRev > 0 ? Math.round(((lastRev - prevRev) / prevRev) * 1000) / 10 : lastRev > 0 ? 100 : 0;

  const averageOrderValue = paidRevenueOrdersCount > 0 ? Math.round(totalRevenue / paidRevenueOrdersCount) : 0;

  const categoryBreakdown = Array.from(categoryMap.values()).sort((a, b) => {
    if (b.revenue !== a.revenue) return b.revenue - a.revenue;
    return b.orders - a.orders;
  });
  const statusBreakdown = [
    { name: 'Selesai', value: completedCount, color: '#1D4ED8' },
    { name: 'Dibayar', value: paidCount, color: '#EAB308' },
    { name: 'Menunggu', value: pendingCount, color: '#B91C1C' },
    { name: 'Dibatalkan', value: cancelledCount, color: '#94A3B8' },
  ].filter((item) => item.value > 0);

  res.json({
    totalRevenue,
    totalOrders: orders.length,
    completedCount,
    paidCount,
    pendingCount,
    cancelledCount,
    averageOrderValue,
    growthPercent,
    monthlySeries,
    categoryBreakdown,
    statusBreakdown,
  });
});

// Safe CSV export for sales report
app.post('/api/export/sales-csv', (req: Request, res: Response) => {
  const orders: IncomingOrder[] = Array.isArray(req.body?.orders) ? req.body.orders.slice(0, 2000) : [];
  const headers = ['Kode Pesanan', 'Pelanggan', 'Produk', 'Kategori', 'Jumlah', 'Total (IDR)', 'Periode', 'Status'];
  const lines = [headers.map(sanitizeCsvCell).join(',')];

  for (const o of orders) {
    lines.push(
      [
        o.orderCode,
        o.customerName,
        o.productTitle,
        o.category,
        o.quantity,
        o.totalAmount,
        o.monthKey,
        o.status,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="laporan-penjualan-radena-digital.csv"');
  res.send('\uFEFF' + lines.join('\n'));
});

interface IncomingCustomer {
  displayName?: string;
  email?: string;
  phone?: string;
  company?: string;
  segment?: string;
  status?: string;
  orderCount?: number;
  totalSpent?: number;
  lastOrderMonth?: string;
}

// Safe CSV export for customer directory
app.post('/api/export/customers-csv', (req: Request, res: Response) => {
  const customers: IncomingCustomer[] = Array.isArray(req.body?.customers)
    ? req.body.customers.slice(0, 2000)
    : [];
  const headers = ['Nama', 'Email', 'Telepon', 'Perusahaan', 'Segmen', 'Status', 'Jumlah Pesanan', 'Total Belanja (IDR)', 'Transaksi Terakhir'];
  const lines = [headers.map(sanitizeCsvCell).join(',')];

  for (const c of customers) {
    lines.push(
      [
        c.displayName,
        c.email,
        c.phone || '-',
        c.company || '-',
        c.segment || 'Reguler',
        c.status || 'active',
        c.orderCount ?? 0,
        c.totalSpent ?? 0,
        c.lastOrderMonth || '-',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="daftar-pelanggan-radena-digital.csv"');
  res.send('\uFEFF' + lines.join('\n'));
});

interface IncomingInquiry {
  name?: string;
  whatsapp?: string;
  email?: string;
  contact?: string;
  topic?: string;
  message?: string;
  status?: string;
  adminNote?: string;
  createdAtLabel?: string;
}

// Safe CSV export for Tanya Admin lead inbox
app.post('/api/export/inquiries-csv', (req: Request, res: Response) => {
  const inquiries: IncomingInquiry[] = Array.isArray(req.body?.inquiries)
    ? req.body.inquiries.slice(0, 2000)
    : [];
  const headers = ['Tanggal', 'Nama', 'No. WhatsApp', 'Email', 'Topik', 'Pertanyaan', 'Status', 'Catatan Admin'];
  const lines = [headers.map(sanitizeCsvCell).join(',')];

  for (const item of inquiries) {
    const legacy = (item.contact || '').trim();
    const whatsapp = (item.whatsapp || '').trim() || (legacy && !legacy.includes('@') ? legacy : '');
    const email = (item.email || '').trim() || (legacy && legacy.includes('@') ? legacy : '');
    lines.push(
      [
        item.createdAtLabel || '-',
        item.name,
        whatsapp || '-',
        email || '-',
        item.topic,
        item.message,
        item.status || 'new',
        item.adminNote || '-',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="pesan-masuk-radena-digital.csv"');
  res.send('\uFEFF' + lines.join('\n'));
});

// ---- Verified Firebase Admin ID Token Check (RS256, zero IAM required) ----
const ADMIN_EMAIL = 'radena.digital@gmail.com';
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: { map: Record<string, string>; expiresAt: number } | null = null;
let cachedFirebaseCfg: { projectId: string; databaseId: string } | null = null;

function getFirebaseConfig(): { projectId: string; databaseId: string } {
  if (cachedFirebaseCfg) return cachedFirebaseCfg;
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(cfgPath, 'utf8');
  const cfg = JSON.parse(raw) as { projectId?: string; firestoreDatabaseId?: string };
  if (!cfg.projectId) throw new Error('Missing Firebase projectId in firebase-applet-config.json');
  cachedFirebaseCfg = {
    projectId: cfg.projectId,
    databaseId: cfg.firestoreDatabaseId || '(default)',
  };
  return cachedFirebaseCfg;
}

function getFirebaseProjectId(): string {
  return getFirebaseConfig().projectId;
}

async function firestoreGetWithToken(
  token: string,
  docPath: string
): Promise<{ exists: boolean; fields?: Record<string, { booleanValue?: boolean; stringValue?: string }> }> {
  const { projectId, databaseId } = getFirebaseConfig();
  const safePath = docPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/${safePath}`;
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (resp.status === 404 || resp.status === 403) {
    return { exists: false };
  }
  if (!resp.ok) {
    throw new Error(`Firestore check failed (${resp.status})`);
  }
  const body = (await resp.json()) as {
    fields?: Record<string, { booleanValue?: boolean; stringValue?: string }>;
  };
  return { exists: true, fields: body.fields };
}

async function hasPaidOrAdminAccess(
  token: string,
  decoded: { email?: string; email_verified?: boolean; sub?: string }
): Promise<boolean> {
  if (!decoded.sub) return false;
  if (decoded.email_verified && decoded.email === ADMIN_EMAIL) return true;
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(decoded.sub)) return false;

  const [adminDoc, accessDoc] = await Promise.all([
    firestoreGetWithToken(token, `admins/${decoded.sub}`),
    firestoreGetWithToken(token, `courseAccess/${decoded.sub}`),
  ]);
  if (adminDoc.exists) return true;
  if (accessDoc.exists && accessDoc.fields?.active?.booleanValue === true) return true;
  return false;
}

async function getGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.map;
  }
  const resp = await fetch(FIREBASE_CERTS_URL);
  if (!resp.ok) throw new Error('Failed to fetch Firebase public certificates.');
  const map = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/.exec(cc);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3_600_000;
  cachedCerts = { map, expiresAt: now + Math.max(60_000, ttlMs) };
  return map;
}

function base64UrlDecode(segment: string): Buffer {
  const padLen = (4 - (segment.length % 4)) % 4;
  const b64 = segment.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  return Buffer.from(b64, 'base64');
}

async function verifyFirebaseIdToken(idToken: string): Promise<{ email?: string; email_verified?: boolean; sub?: string }> {
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('Malformed token');
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(base64UrlDecode(headerB64).toString('utf8')) as { alg?: string; kid?: string };
  if (header.alg !== 'RS256' || !header.kid) throw new Error('Invalid token algorithm or key ID');

  const certs = await getGoogleSecureTokenCerts();
  const cert = certs[header.kid];
  if (!cert) throw new Error('Unknown signing key');

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const validSig = verifier.verify(cert, base64UrlDecode(sigB64));
  if (!validSig) throw new Error('Invalid token signature');

  const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    exp?: number;
    iat?: number;
    sub?: string;
    email?: string;
    email_verified?: boolean;
  };
  const projectId = getFirebaseProjectId();
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId) throw new Error('Invalid token audience');
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) throw new Error('Invalid token issuer');
  if (!payload.sub || typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Token expired or missing subject');
  }
  return payload;
}

// Admin-only endpoint to retrieve curated Priority 2 import payload (outside public/)
app.post('/api/admin/priority2-catalog', async (req: Request, res: Response) => {
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Token autentikasi Admin diperlukan.' });
    return;
  }

  let decoded: { email?: string; email_verified?: boolean; sub?: string };
  try {
    decoded = await verifyFirebaseIdToken(token);
  } catch (err) {
    res.status(401).json({ error: err instanceof Error ? err.message : 'Token tidak valid.' });
    return;
  }

  if (!decoded.email_verified || decoded.email !== ADMIN_EMAIL) {
    res.status(403).json({ error: 'Akses ditolak. Fitur impor hanya untuk Admin terverifikasi.' });
    return;
  }

  try {
    const dataPath = path.resolve(__dirname, 'data', 'priority2-catalog.json');
    if (!fs.existsSync(dataPath)) {
      res.status(404).json({ error: 'File katalog impor belum tersedia di server.' });
      return;
    }
    const raw = fs.readFileSync(dataPath, 'utf8');
    res.setHeader('Cache-Control', 'no-store');
    res.json(JSON.parse(raw));
  } catch {
    res.status(500).json({ error: 'Gagal membaca data katalog impor.' });
  }
});

// Authenticated endpoint to retrieve curated Aset Digital Plus library (outside public/)
app.post('/api/member/aset-digital-plus', async (req: Request, res: Response) => {
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Silakan masuk dengan akun Google untuk membuka Aset Digital Plus.' });
    return;
  }

  let decoded: { email?: string; email_verified?: boolean; sub?: string };
  try {
    decoded = await verifyFirebaseIdToken(token);
  } catch (err) {
    res.status(401).json({ error: err instanceof Error ? err.message : 'Sesi autentikasi tidak valid.' });
    return;
  }

  if (!decoded.sub) {
    res.status(401).json({ error: 'Identitas akun tidak ditemukan.' });
    return;
  }

  let allowed = false;
  try {
    allowed = await hasPaidOrAdminAccess(token, decoded);
  } catch {
    res.status(503).json({ error: 'Gagal memverifikasi status akses pembelian. Coba lagi sebentar.' });
    return;
  }

  if (!allowed) {
    res.status(403).json({
      error: 'Aset Digital Plus hanya terbuka bagi pembeli yang memiliki minimal 1 pesanan berstatus Dibayar atau Selesai.',
    });
    return;
  }

  try {
    const dataPath = path.resolve(__dirname, 'data', 'aset-digital-plus.json');
    if (!fs.existsSync(dataPath)) {
      res.status(404).json({ error: 'Katalog Aset Digital Plus belum tersedia di server.' });
      return;
    }
    const raw = fs.readFileSync(dataPath, 'utf8');
    res.setHeader('Cache-Control', 'no-store');
    res.json(JSON.parse(raw));
  } catch {
    res.status(500).json({ error: 'Gagal memuat data Aset Digital Plus.' });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // Vite 8 still emits wsTransport.connect() to port 24678 inside /@vite/client
    // even when hmr/ws are false in middleware mode; neutralize only that call in dev.
    app.use('/@vite/client', (req, res, next) => {
      delete req.headers['if-none-match'];
      delete req.headers['if-modified-since'];
      delete req.headers['accept-encoding'];
      const chunks: Buffer[] = [];
      const origWrite = res.write.bind(res);
      const origEnd = res.end.bind(res);
      res.write = ((chunk: unknown, ...args: unknown[]) => {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
        const cb = args.find((a) => typeof a === 'function') as ((err?: Error | null) => void) | undefined;
        if (cb) cb(null);
        return true;
      }) as typeof res.write;
      res.end = ((chunk?: unknown, ...args: unknown[]) => {
        if (chunk && typeof chunk !== 'function') {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
        }
        const raw = Buffer.concat(chunks).toString('utf8');
        const patched = raw
          .replace(
            'await wsTransport.connect(handlers);',
            '/* HMR disabled in middleware mode */ return;'
          )
          .replace(
            'await wsTransport.disconnect();',
            '/* HMR disabled in middleware mode */'
          )
          .replace(
            'wsTransport.send(data);',
            '/* HMR disabled in middleware mode */'
          );
        const buf = Buffer.from(patched, 'utf8');
        res.setHeader('Content-Length', buf.length);
        res.removeHeader('ETag');
        res.write = origWrite;
        res.end = origEnd;
        const cb = args.find((a) => typeof a === 'function') as (() => void) | undefined;
        return origEnd(buf, cb);
      }) as typeof res.end;
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Radena Digital server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
