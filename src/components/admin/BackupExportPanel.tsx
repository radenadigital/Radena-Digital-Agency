import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileCode2,
  FileJson,
  HardDriveDownload,
  Lock,
  Upload,
} from 'lucide-react';
import { collection, getDocs, limit, query, Timestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { formatIDR } from '../../lib/formatters';
import type {
  Article,
  Coupon,
  Course,
  ExtraBonus,
  Product,
  SiteSettings,
} from '../../types/cms';

interface BackupExportPanelProps {
  isAdmin: boolean;
  settings: SiteSettings;
  products: Product[];
  courses: Course[];
  articles: Article[];
  coupons: Coupon[];
  bonuses: ExtraBonus[];
  ordersCount: number;
  inquiriesCount: number;
  usersCount: number;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
}

interface BackupPreviewSummary {
  fileName: string;
  exportedAt: string;
  counts: Array<{ label: string; count: number }>;
}

const LAST_BACKUP_KEY = 'radena_last_backup_at';

function serializeValue(val: unknown): unknown {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (Array.isArray(val)) {
    return val.map(serializeValue);
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    Object.entries(val as Record<string, unknown>).forEach(([k, v]) => {
      out[k] = serializeValue(v);
    });
    return out;
  }
  return val;
}

function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function triggerDownload(content: string, fileName: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildStandaloneHtml(payload: {
  settings: SiteSettings;
  products: Array<Record<string, unknown>>;
  courses: Array<Record<string, unknown> & { lessons?: Array<Record<string, unknown>> }>;
  articles: Array<Record<string, unknown>>;
  bonuses: Array<Record<string, unknown>>;
  coupons: Array<Record<string, unknown>>;
  exportedAt: string;
}): string {
  const pubProducts = payload.products.filter((p) => p.status === 'published');
  const pubCourses = payload.courses.filter((c) => c.status === 'published');
  const pubArticles = payload.articles.filter((a) => a.status === 'published');
  const activeBonuses = payload.bonuses.filter((b) => b.status === 'active');
  const activeCoupons = payload.coupons.filter((c) => c.status === 'active');

  const productCards = pubProducts
    .map((p) => {
      const price = Number(p.price) || 0;
      const compare = Number(p.comparePrice) || 0;
      return `
      <article class="card">
        <div class="meta"><span>${escapeHtml(p.category)}</span><span>${Number(p.stock) > 0 ? 'Tersedia' : 'Habis'}</span></div>
        <h3>${escapeHtml(p.title)}</h3>
        <p>${escapeHtml(p.shortDesc)}</p>
        <div class="desc">${escapeHtml(p.description)}</div>
        <div class="card-foot">
          <div>
            <strong class="price">${escapeHtml(formatIDR(price))}</strong>
            ${compare > price ? `<span class="strike">${escapeHtml(formatIDR(compare))}</span>` : ''}
          </div>
          <span class="tag">${escapeHtml(p.slug)}</span>
        </div>
      </article>`;
    })
    .join('\n');

  const courseCards = pubCourses
    .map((c) => {
      const lessons = Array.isArray(c.lessons) ? c.lessons : [];
      const lessonListHtml =
        lessons.length > 0
          ? `<ol class="lessons">${lessons
              .map(
                (l) =>
                  `<li><strong>${escapeHtml(l.title)}</strong>${l.duration ? ` <small>(${escapeHtml(l.duration)})</small>` : ''}</li>`
              )
              .join('')}</ol>`
          : '<p class="muted">Kelas video tunggal.</p>';
      return `
      <article class="card">
        <div class="meta"><span>${escapeHtml(c.category)}</span><span>${escapeHtml(c.level)}</span></div>
        <h3>${escapeHtml(c.title)}</h3>
        <p>${escapeHtml(c.shortDesc)}</p>
        <p class="muted">Pemateri: ${escapeHtml(c.instructor)}${c.duration ? ` · ${escapeHtml(c.duration)}` : ''}</p>
        ${lessonListHtml}
      </article>`;
    })
    .join('\n');

  const articleCards = pubArticles
    .map(
      (a) => `
      <article class="article-card">
        <div class="meta"><span>${escapeHtml(a.category)}</span><span>${escapeHtml(a.authorName)} · ${escapeHtml(a.readTimeMinutes)} menit baca</span></div>
        <h3>${escapeHtml(a.title)}</h3>
        <p class="excerpt">${escapeHtml(a.excerpt)}</p>
        <div class="article-body">${escapeHtml(a.content).replace(/\n/g, '<br />')}</div>
      </article>`
    )
    .join('\n');

  const bonusRows = activeBonuses
    .map(
      (b) => `
      <div class="mini-card">
        <div class="meta"><span>${escapeHtml(b.category)}</span><span>${b.audience === 'all' ? 'Semua Member' : 'Pembeli'}</span></div>
        <h4>${escapeHtml(b.title)}</h4>
        <p>${escapeHtml(b.description)}</p>
      </div>`
    )
    .join('\n');

  const couponRows = activeCoupons
    .map((c) => {
      const val =
        c.discountType === 'percent'
          ? `${Number(c.discountValue) || 0}%`
          : formatIDR(Number(c.discountValue) || 0);
      return `<div class="coupon"><strong>${escapeHtml(c.code)}</strong> — ${escapeHtml(c.title)} (${escapeHtml(val)} · ${escapeHtml(c.targetCategory)})</div>`;
    })
    .join('\n');

  const safeDate = new Date(payload.exportedAt).toLocaleString('id-ID');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Snapshot Offline — Radena Digital</title>
  <style>
    :root { --navy:#0F2242; --navy-dark:#0A1628; --red:#B91C1C; --gold:#FACC15; --blue:#1D4ED8; --bg:#F6F8FB; --border:#D9E1EC; --text:#0F172A; --muted:#475569; }
    * { box-sizing: border-box; }
    body { margin:0; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; background:var(--bg); color:var(--text); line-height:1.6; }
    .triad { height:4px; background:linear-gradient(90deg, var(--red) 0 33.3%, var(--gold) 33.3% 66.6%, var(--blue) 66.6% 100%); }
    header { background:var(--navy); color:#fff; }
    .wrap { max-width:1120px; margin:0 auto; padding:0 20px; }
    .hero { padding:48px 0; }
    .eyebrow { color:var(--gold); font-size:12px; font-weight:700; letter-spacing:.04em; margin:0 0 10px; }
    h1 { font-family: Georgia, serif; font-size:clamp(28px, 4vw, 44px); margin:0 0 14px; line-height:1.15; }
    .hero p { color:#CBD5E1; max-width:640px; margin:0 0 20px; }
    nav { background:#fff; border-bottom:1px solid var(--border); position:sticky; top:0; z-index:10; }
    nav .wrap { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; padding-top:12px; padding-bottom:12px; }
    .nav-links { display:flex; flex-wrap:wrap; gap:16px; }
    .nav-links a { color:var(--navy); text-decoration:none; font-size:13px; font-weight:600; }
    .nav-links a:hover { color:var(--red); }
    #searchBox { padding:7px 12px; border:1px solid #CBD5E1; font-size:13px; min-width:220px; }
    section { padding:40px 0; border-bottom:1px solid var(--border); }
    h2 { font-family: Georgia, serif; font-size:28px; margin:0 0 6px; color:var(--text); }
    .sec-sub { color:var(--muted); font-size:13px; margin:0 0 24px; }
    .stats { display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:14px; margin-top:20px; }
    .stat { background:rgba(255,255,255,.08); border:1px solid rgba(255,255,255,.16); padding:14px; }
    .stat strong { display:block; font-size:24px; color:var(--gold); font-family: ui-monospace, monospace; }
    .stat span { font-size:12px; color:#CBD5E1; }
    .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(300px, 1fr)); gap:18px; }
    .card, .mini-card, .article-card { background:#fff; border:1px solid var(--border); padding:20px; display:flex; flex-direction:column; gap:10px; }
    .meta { display:flex; justify-content:space-between; gap:8px; font-size:11px; color:var(--blue); font-weight:700; }
    .card h3, .article-card h3 { font-family:Georgia, serif; font-size:20px; margin:0; line-height:1.25; }
    .card p, .mini-card p, .excerpt { margin:0; font-size:13px; color:#334155; }
    .desc { font-size:12px; color:var(--muted); border-top:1px solid #EEF2F7; padding-top:10px; white-space:pre-line; }
    .card-foot { margin-top:auto; padding-top:12px; border-top:1px solid #EEF2F7; display:flex; justify-content:space-between; align-items:center; gap:8px; }
    .price { color:var(--red); font-family:ui-monospace, monospace; font-size:15px; }
    .strike { color:#94A3B8; text-decoration:line-through; font-size:12px; margin-left:6px; font-family:ui-monospace, monospace; }
    .tag { font-size:11px; font-family:ui-monospace, monospace; color:var(--muted); }
    .muted { font-size:12px; color:var(--muted); }
    .lessons { margin:6px 0 0; padding-left:18px; font-size:12px; color:#334155; }
    .lessons li { margin-bottom:4px; }
    .article-list { display:flex; flex-direction:column; gap:18px; }
    .article-body { font-size:14px; color:#1E293B; border-top:1px solid #EEF2F7; padding-top:12px; }
    .coupons { display:flex; flex-wrap:wrap; gap:10px; margin-top:16px; }
    .coupon { background:#FEFCE8; border:1px solid #EAB308; padding:8px 12px; font-size:12px; color:#713F12; }
    footer { background:var(--navy-dark); color:#CBD5E1; padding:32px 0; font-size:13px; }
    .hidden { display:none !important; }
  </style>
</head>
<body>
  <header>
    <div class="triad"></div>
    <div class="wrap hero">
      <p class="eyebrow">${escapeHtml(payload.settings.heroEyebrow)}</p>
      <h1>${escapeHtml(payload.settings.heroTitle)}</h1>
      <p>${escapeHtml(payload.settings.heroSubtitle)}</p>
      <div class="stats">
        <div class="stat"><strong>${pubProducts.length}</strong><span>Produk Digital</span></div>
        <div class="stat"><strong>${pubCourses.length}</strong><span>Kelas &amp; eCourse</span></div>
        <div class="stat"><strong>${pubArticles.length}</strong><span>Artikel Jurnal</span></div>
        <div class="stat"><strong>${activeBonuses.length}</strong><span>Extra Bonus Aktif</span></div>
      </div>
    </div>
  </header>

  <nav>
    <div class="wrap">
      <div class="nav-links">
        <a href="#produk">Produk</a>
        <a href="#kelas">Kelas &amp; eCourse</a>
        <a href="#artikel">Artikel</a>
        <a href="#bonus">Bonus &amp; Kupon</a>
        <a href="#tentang">Tentang</a>
      </div>
      <input id="searchBox" type="search" placeholder="Cari konten di snapshot ini..." />
    </div>
  </nav>

  <main class="wrap">
    <section id="produk">
      <h2>Produk Digital</h2>
      <p class="sec-sub">${pubProducts.length} produk terbit · Snapshot ${escapeHtml(safeDate)}</p>
      <div class="grid">${productCards || '<p class="muted">Belum ada produk terbit.</p>'}</div>
    </section>

    <section id="kelas">
      <h2>Kelas &amp; eCourse Video</h2>
      <p class="sec-sub">${pubCourses.length} kelas terbit beserta daftar materi.</p>
      <div class="grid">${courseCards || '<p class="muted">Belum ada kelas terbit.</p>'}</div>
    </section>

    <section id="artikel">
      <h2>Jurnal &amp; Artikel</h2>
      <p class="sec-sub">${pubArticles.length} artikel lengkap untuk dibaca offline.</p>
      <div class="article-list">${articleCards || '<p class="muted">Belum ada artikel terbit.</p>'}</div>
    </section>

    <section id="bonus">
      <h2>Extra Bonus &amp; Kupon Aktif</h2>
      <p class="sec-sub">Daftar promo dan bonus (tautan akses berbayar tidak disertakan pada file HTML publik).</p>
      <div class="grid">${bonusRows || '<p class="muted">Belum ada bonus aktif.</p>'}</div>
      ${couponRows ? `<div class="coupons">${couponRows}</div>` : ''}
    </section>

    <section id="tentang">
      <h2>${escapeHtml(payload.settings.aboutTitle)}</h2>
      <p>${escapeHtml(payload.settings.aboutBody)}</p>
      <p class="muted">Kontak: ${escapeHtml(payload.settings.contactEmail)}${payload.settings.whatsappNumber ? ` · WhatsApp: +${escapeHtml(payload.settings.whatsappNumber)}` : ''}</p>
    </section>
  </main>

  <footer>
    <div class="wrap">
      <strong>Radena Digital</strong> — Snapshot HTML Offline · Diunduh ${escapeHtml(safeDate)}
    </div>
  </footer>

  <script>
    const box = document.getElementById('searchBox');
    if (box) {
      box.addEventListener('input', () => {
        const q = box.value.trim().toLowerCase();
        document.querySelectorAll('.card, .mini-card, .article-card').forEach((el) => {
          const match = !q || el.textContent.toLowerCase().includes(q);
          el.classList.toggle('hidden', !match);
        });
      });
    }
  </script>
</body>
</html>`;
}

export function BackupExportPanel({
  isAdmin,
  settings,
  products,
  courses,
  articles,
  coupons,
  bonuses,
  ordersCount,
  inquiriesCount,
  usersCount,
  onNotify,
}: BackupExportPanelProps) {
  const [includePrivateOps, setIncludePrivateOps] = useState(true);
  const [includeAccessLinks, setIncludeAccessLinks] = useState(true);
  const [busyJson, setBusyJson] = useState(false);
  const [busyHtml, setBusyHtml] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<string>(() => {
    try {
      return window.localStorage.getItem(LAST_BACKUP_KEY) || '';
    } catch {
      return '';
    }
  });
  const [preview, setPreview] = useState<BackupPreviewSummary | null>(null);
  const [previewError, setPreviewError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isAdmin) {
    return (
      <div className="bg-white border border-[#D9E1EC] p-10 text-center space-y-2">
        <Lock className="w-7 h-7 text-[#A16207] mx-auto" />
        <p className="font-serif text-xl text-[#0F172A]">Khusus Administrator</p>
        <p className="text-sm text-[#64748B]">
          Fitur backup penuh dan unduh snapshot HTML hanya tersedia untuk akun Admin terverifikasi.
        </p>
      </div>
    );
  }

  const collectCollection = async (name: string, maxDocs = 500): Promise<Array<Record<string, unknown>>> => {
    const snap = await getDocs(query(collection(db, name), limit(maxDocs)));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(serializeValue(d.data()) as Record<string, unknown>),
    }));
  };

  const gatherFullData = async (withPrivateOps: boolean, withAccessLinks: boolean) => {
    const [
      settingsDocs,
      productDocs,
      courseDocs,
      articleDocs,
      couponDocs,
      bonusDocs,
      adpOverrides,
    ] = await Promise.all([
      collectCollection('siteSettings', 20),
      collectCollection('products', 500),
      collectCollection('courses', 200),
      collectCollection('articles', 500),
      collectCollection('coupons', 200),
      collectCollection('bonuses', 500),
      collectCollection('asetDigitalPlus', 500),
    ]);

    const coursesWithLessons = await Promise.all(
      courseDocs.map(async (c) => {
        const courseId = String(c.id || '');
        if (!courseId) return { ...c, lessons: [] };
        try {
          const lSnap = await getDocs(query(collection(db, 'courses', courseId, 'lessons'), limit(200)));
          const lessons: Array<Record<string, unknown>> = lSnap.docs
            .map((d): Record<string, unknown> => ({
              id: d.id,
              ...(serializeValue(d.data()) as Record<string, unknown>),
            }))
            .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
          return { ...c, lessons };
        } catch {
          return { ...c, lessons: [] };
        }
      })
    );

    let productAccessDocs: Array<Record<string, unknown>> = [];
    let coursePrivateDocs: Array<Record<string, unknown>> = [];
    if (withAccessLinks) {
      [productAccessDocs, coursePrivateDocs] = await Promise.all([
        collectCollection('productAccess', 500),
        collectCollection('coursePrivate', 200),
      ]);
    }

    let ordersDocs: Array<Record<string, unknown>> = [];
    let inquiriesDocs: Array<Record<string, unknown>> = [];
    let usersDocs: Array<Record<string, unknown>> = [];
    let courseAccessDocs: Array<Record<string, unknown>> = [];
    if (withPrivateOps) {
      [ordersDocs, inquiriesDocs, usersDocs, courseAccessDocs] = await Promise.all([
        collectCollection('orders', 1000),
        collectCollection('inquiries', 500),
        collectCollection('users', 500),
        collectCollection('courseAccess', 500),
      ]);
    }

    return {
      exportedAt: new Date().toISOString(),
      source: 'Radena Digital CMS',
      version: '1.0',
      siteSettings: settingsDocs.length > 0 ? settingsDocs : [settings],
      products: productDocs,
      productAccess: productAccessDocs,
      courses: coursesWithLessons,
      coursePrivate: coursePrivateDocs,
      articles: articleDocs,
      coupons: couponDocs,
      bonuses: bonusDocs,
      asetDigitalPlusOverrides: adpOverrides,
      orders: ordersDocs,
      inquiries: inquiriesDocs,
      users: usersDocs,
      courseAccess: courseAccessDocs,
    };
  };

  const stampDate = () => new Date().toISOString().slice(0, 10);

  const handleDownloadJson = async () => {
    setBusyJson(true);
    try {
      const backup = await gatherFullData(includePrivateOps, includeAccessLinks);
      const fileName = `radena-digital-backup-${stampDate()}.json`;
      triggerDownload(JSON.stringify(backup, null, 2), fileName, 'application/json;charset=utf-8');
      const nowLabel = new Date().toLocaleString('id-ID');
      setLastBackupAt(nowLabel);
      try {
        window.localStorage.setItem(LAST_BACKUP_KEY, nowLabel);
      } catch {
        // Optional
      }
      onNotify(`Backup JSON berhasil diunduh (${fileName}).`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'backup-export');
      } catch {
        onNotify('Gagal membuat backup penuh JSON.', 'error');
      }
    } finally {
      setBusyJson(false);
    }
  };

  const handleDownloadHtml = async () => {
    setBusyHtml(true);
    try {
      const data = await gatherFullData(false, false);
      const html = buildStandaloneHtml({
        settings,
        products: data.products,
        courses: data.courses as Array<Record<string, unknown> & { lessons?: Array<Record<string, unknown>> }>,
        articles: data.articles,
        bonuses: data.bonuses,
        coupons: data.coupons,
        exportedAt: data.exportedAt,
      });
      const fileName = `radena-digital-snapshot-${stampDate()}.html`;
      triggerDownload(html, fileName, 'text/html;charset=utf-8');
      onNotify(`Snapshot HTML offline berhasil diunduh (${fileName}).`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'html-snapshot');
      } catch {
        onNotify('Gagal membuat file snapshot HTML.', 'error');
      }
    } finally {
      setBusyHtml(false);
    }
  };

  const handleReadBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setPreviewError('');
    setPreview(null);
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as Record<string, unknown>;
        const countOf = (key: string) => (Array.isArray(parsed[key]) ? parsed[key].length : 0);
        setPreview({
          fileName: file.name,
          exportedAt: String(parsed.exportedAt || 'Tidak tercatat'),
          counts: [
            { label: 'Produk', count: countOf('products') },
            { label: 'Akses Produk', count: countOf('productAccess') },
            { label: 'Kelas', count: countOf('courses') },
            { label: 'Artikel', count: countOf('articles') },
            { label: 'Kupon', count: countOf('coupons') },
            { label: 'Extra Bonus', count: countOf('bonuses') },
            { label: 'Aset Plus (Delta)', count: countOf('asetDigitalPlusOverrides') },
            { label: 'Pesanan', count: countOf('orders') },
            { label: 'Pengguna', count: countOf('users') },
            { label: 'Pesan Masuk', count: countOf('inquiries') },
          ],
        });
      } catch {
        setPreviewError('File bukan format backup JSON Radena Digital yang valid.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
            Backup &amp; Ekspor Konten
          </h2>
          <p className="text-sm text-[#64748B] mt-1 max-w-2xl">
            Unduh cadangan penuh seluruh isi website ke satu file <strong>JSON</strong> untuk arsip keamanan, atau ekspor etalase publik lengkap ke <strong>1 file HTML</strong> yang bisa dibuka offline di browser mana saja.
          </p>
        </div>
        {lastBackupAt && (
          <p className="text-xs text-[#15803D] font-medium inline-flex items-center gap-1.5 shrink-0">
            <CheckCircle2 className="w-4 h-4" />
            Backup terakhir: {lastBackupAt}
          </p>
        )}
      </div>

      {/* Live Inventory Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: 'Produk', value: products.length, color: 'text-[#B91C1C]' },
          { label: 'Kelas', value: courses.length, color: 'text-[#1D4ED8]' },
          { label: 'Artikel', value: articles.length, color: 'text-[#A16207]' },
          { label: 'Bonus', value: bonuses.length, color: 'text-[#0F2242]' },
          { label: 'Kupon', value: coupons.length, color: 'text-[#1D4ED8]' },
          { label: 'Pesanan', value: ordersCount, color: 'text-[#B91C1C]' },
          { label: 'Pengguna', value: usersCount, color: 'text-[#0F2242]' },
        ].map((item) => (
          <div key={item.label} className="bg-white border border-[#D9E1EC] p-4">
            <p className="text-[11px] text-[#64748B]">{item.label}</p>
            <p className={`font-mono text-2xl font-semibold tabular-nums mt-0.5 ${item.color}`}>
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Action Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Full JSON Backup */}
        <section className="bg-white border border-[#D9E1EC] overflow-hidden flex flex-col justify-between">
          <div>
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-[#0F2242] text-[#FACC15] flex items-center justify-center shrink-0">
                  <FileJson className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-xl font-semibold text-[#0F172A]">
                    Backup Penuh Database (JSON)
                  </h3>
                  <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                    Mencakup pengaturan situs, produk, kelas beserta daftar materinya, artikel lengkap, kupon, Extra Bonus, dan perubahan Aset Digital Plus.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-[#EEF2F7]">
                <label className="flex items-start gap-2.5 text-xs text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeAccessLinks}
                    onChange={(e) => setIncludeAccessLinks(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    Sertakan tautan rahasia produk &amp; video kelas privat (simpan file ini secara aman, jangan bagikan publik)
                  </span>
                </label>
                <label className="flex items-start gap-2.5 text-xs text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePrivateOps}
                    onChange={(e) => setIncludePrivateOps(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    Sertakan data operasional ({ordersCount} pesanan, {usersCount} pengguna, {inquiriesCount} pesan masuk, hak akses kelas)
                  </span>
                </label>
              </div>
            </div>
          </div>

          <div className="px-6 py-4 bg-[#F6F8FB] border-t border-[#EEF2F7]">
            <button
              type="button"
              disabled={busyJson}
              onClick={() => void handleDownloadJson()}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold bg-[#0F2242] text-[#FACC15] hover:bg-[#B91C1C] hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
            >
              <HardDriveDownload className="w-4 h-4" />
              {busyJson ? 'Menyiapkan Backup JSON...' : 'Download Backup Penuh (.JSON)'}
            </button>
          </div>
        </section>

        {/* Standalone 1-File HTML Export */}
        <section className="bg-white border border-[#D9E1EC] overflow-hidden flex flex-col justify-between">
          <div>
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-[#B91C1C] text-white flex items-center justify-center shrink-0">
                  <FileCode2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-xl font-semibold text-[#0F172A]">
                    Download 1 File HTML (Offline)
                  </h3>
                  <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                    Menghasilkan 1 file <code className="font-mono">.html</code> mandiri lengkap dengan gaya visual Radena Digital, daftar produk, silabus kelas, artikel penuh, bonus aktif, kupon, dan kotak pencarian offline.
                  </p>
                </div>
              </div>

              <div className="bg-[#EFF6FF] border border-[#BFDBFE] p-3.5 text-xs text-[#1E3A8A] leading-relaxed">
                Aman dibagikan sebagai katalog statis atau arsip portofolio: <strong>tautan unduh berbayar, video privat, dan data pribadi pelanggan tidak ikut dimasukkan</strong> ke file HTML ini.
              </div>
            </div>
          </div>

          <div className="px-6 py-4 bg-[#F6F8FB] border-t border-[#EEF2F7]">
            <button
              type="button"
              disabled={busyHtml}
              onClick={() => void handleDownloadHtml()}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {busyHtml ? 'Menyusun File HTML...' : 'Download 1 HTML Snapshot (.HTML)'}
            </button>
          </div>
        </section>
      </div>

      {/* Verify / Preview Existing Backup File */}
      <section className="bg-white border border-[#D9E1EC] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-[#1D4ED8] mt-0.5 shrink-0" />
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#0F172A]">
                Periksa &amp; Verifikasi File Backup (.JSON)
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Unggah file backup Anda untuk memastikan isinya lengkap dan terbaca dengan baik tanpa mengubah data live di server.
              </p>
            </div>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleReadBackupFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Pilih File JSON
            </button>
          </div>
        </div>

        {previewError && (
          <div className="bg-[#FEF2F2] border border-[#FECACA] p-3 text-xs text-[#991B1B]">
            {previewError}
          </div>
        )}

        {preview && (
          <div className="border-t border-[#EEF2F7] pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono font-semibold text-[#0F2242]">{preview.fileName}</span>
              <span className="text-[#64748B]">
                Diekspor: {preview.exportedAt}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {preview.counts.map((c) => (
                <div key={c.label} className="bg-[#F6F8FB] border border-[#E2E8F0] px-3 py-2">
                  <p className="text-[11px] text-[#64748B]">{c.label}</p>
                  <p className="font-mono text-base font-semibold text-[#0F2242] tabular-nums">
                    {c.count}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
