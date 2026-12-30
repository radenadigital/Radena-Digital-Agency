import type { ProductImageUpload } from '../types/cms';
import { compressProductImage } from './productImage';

export type ThumbnailTargetKind = 'product' | 'course' | 'article';
export type ThumbnailRatio = '16:9' | '4:3' | '1:1';
export type ThumbnailTemplate =
  | 'editorial'
  | 'modern-gradient'
  | 'studio-light'
  | 'mockup-3d'
  | 'youtube-ctr'
  | 'photo-overlay';

export type ThumbnailPaletteId =
  | 'radena-navy'
  | 'royal-blue'
  | 'crimson-bold'
  | 'emerald-pro'
  | 'violet-ai'
  | 'slate-clean';

export type ThumbnailMotifId =
  | 'ai'
  | 'marketing'
  | 'finance'
  | 'web'
  | 'ebook'
  | 'video'
  | 'whatsapp'
  | 'design'
  | 'shop'
  | 'data'
  | 'productivity'
  | 'general';

export interface ThumbnailRenderOptions {
  kind: ThumbnailTargetKind;
  ratio: ThumbnailRatio;
  template: ThumbnailTemplate;
  palette: ThumbnailPaletteId;
  motif: ThumbnailMotifId;
  badge: string;
  title: string;
  subtitle: string;
  metaText: string;
  tagText: string;
  priceText?: string;
  comparePriceText?: string;
  showLogo: boolean;
  showPattern: boolean;
  backgroundImageUrl?: string;
}

export interface ThumbnailPresetPalette {
  id: ThumbnailPaletteId;
  label: string;
  swatch: string;
  bg1: string;
  bg2: string;
  surface: string;
  border: string;
  primary: string;
  accent: string;
  accentSoft: string;
  titleColor: string;
  bodyColor: string;
  badgeBg: string;
  badgeText: string;
  isLight: boolean;
}

export const THUMBNAIL_RATIOS: Array<{
  id: ThumbnailRatio;
  label: string;
  desc: string;
  w: number;
  h: number;
}> = [
  { id: '16:9', label: '16:9 Wide', desc: '1280 × 720', w: 1280, h: 720 },
  { id: '4:3', label: '4:3 Produk', desc: '1200 × 900', w: 1200, h: 900 },
  { id: '1:1', label: '1:1 Square', desc: '1080 × 1080', w: 1080, h: 1080 },
];

export const THUMBNAIL_TEMPLATES: Array<{
  id: ThumbnailTemplate;
  label: string;
  desc: string;
}> = [
  { id: 'editorial', label: 'Editorial Navy', desc: 'Khas Radena, rapi & tepercaya' },
  { id: 'modern-gradient', label: 'Modern Tech', desc: 'Glow & kartu kaca modern' },
  { id: 'studio-light', label: 'Studio Terang', desc: 'Bersih, terang & minimalis' },
  { id: 'mockup-3d', label: 'Mockup 3D', desc: 'Sampul buku / paket digital' },
  { id: 'youtube-ctr', label: 'Thumbnail Kelas', desc: 'Judul tegas & tombol play' },
  { id: 'photo-overlay', label: 'Lapis Foto', desc: 'Tumpuk teks di atas foto' },
];

export const THUMBNAIL_PALETTES: ThumbnailPresetPalette[] = [
  {
    id: 'radena-navy',
    label: 'Navy Emas',
    swatch: '#0F2242',
    bg1: '#071224',
    bg2: '#132D56',
    surface: 'rgba(15, 34, 66, 0.85)',
    border: 'rgba(250, 204, 21, 0.45)',
    primary: '#B91C1C',
    accent: '#FACC15',
    accentSoft: '#2563EB',
    titleColor: '#FFFFFF',
    bodyColor: '#CBD5E1',
    badgeBg: '#FACC15',
    badgeText: '#0A1628',
    isLight: false,
  },
  {
    id: 'royal-blue',
    label: 'Royal Blue',
    swatch: '#1D4ED8',
    bg1: '#0B1D47',
    bg2: '#1D4ED8',
    surface: 'rgba(255, 255, 255, 0.11)',
    border: 'rgba(147, 197, 253, 0.45)',
    primary: '#38BDF8',
    accent: '#FACC15',
    accentSoft: '#60A5FA',
    titleColor: '#FFFFFF',
    bodyColor: '#DBEAFE',
    badgeBg: '#38BDF8',
    badgeText: '#082F49',
    isLight: false,
  },
  {
    id: 'crimson-bold',
    label: 'Crimson Bold',
    swatch: '#B91C1C',
    bg1: '#450A0A',
    bg2: '#B91C1C',
    surface: 'rgba(15, 23, 42, 0.42)',
    border: 'rgba(253, 224, 71, 0.45)',
    primary: '#0F2242',
    accent: '#FDE047',
    accentSoft: '#FB7185',
    titleColor: '#FFFFFF',
    bodyColor: '#FEE2E2',
    badgeBg: '#FDE047',
    badgeText: '#450A0A',
    isLight: false,
  },
  {
    id: 'emerald-pro',
    label: 'Emerald Bisnis',
    swatch: '#047857',
    bg1: '#022C22',
    bg2: '#047857',
    surface: 'rgba(255, 255, 255, 0.1)',
    border: 'rgba(110, 231, 183, 0.42)',
    primary: '#10B981',
    accent: '#FDE68A',
    accentSoft: '#34D399',
    titleColor: '#FFFFFF',
    bodyColor: '#D1FAE5',
    badgeBg: '#FDE68A',
    badgeText: '#022C22',
    isLight: false,
  },
  {
    id: 'violet-ai',
    label: 'Violet AI',
    swatch: '#6D28D9',
    bg1: '#1E1B4B',
    bg2: '#6D28D9',
    surface: 'rgba(255, 255, 255, 0.1)',
    border: 'rgba(216, 180, 254, 0.45)',
    primary: '#A855F7',
    accent: '#FDE047',
    accentSoft: '#38BDF8',
    titleColor: '#FFFFFF',
    bodyColor: '#EDE9FE',
    badgeBg: '#FDE047',
    badgeText: '#1E1B4B',
    isLight: false,
  },
  {
    id: 'slate-clean',
    label: 'Clean Editorial',
    swatch: '#E2E8F0',
    bg1: '#FFFFFF',
    bg2: '#EEF2F7',
    surface: '#FFFFFF',
    border: '#CBD5E1',
    primary: '#B91C1C',
    accent: '#1D4ED8',
    accentSoft: '#FACC15',
    titleColor: '#0F172A',
    bodyColor: '#334155',
    badgeBg: '#0F2242',
    badgeText: '#FACC15',
    isLight: true,
  },
];

export const THUMBNAIL_MOTIFS: Array<{ id: ThumbnailMotifId; label: string }> = [
  { id: 'ai', label: 'AI & Prompt' },
  { id: 'marketing', label: 'Marketing & Iklan' },
  { id: 'finance', label: 'Keuangan & HPP' },
  { id: 'web', label: 'Website & App' },
  { id: 'ebook', label: 'E-Book & Modul' },
  { id: 'video', label: 'Kelas & Video' },
  { id: 'whatsapp', label: 'WhatsApp & CS' },
  { id: 'design', label: 'Desain & Canva' },
  { id: 'shop', label: 'UMKM & Toko' },
  { id: 'data', label: 'Data & Analitik' },
  { id: 'productivity', label: 'SOP & Produktivitas' },
  { id: 'general', label: 'Digital Umum' },
];

const MOTIF_KEYWORDS: Array<{ id: ThumbnailMotifId; words: string[]; palette: ThumbnailPaletteId }> = [
  {
    id: 'ai',
    words: ['ai', 'prompt', 'chatgpt', 'gemini', 'claude', 'gpt', 'otomatis', 'bot', 'midjourney'],
    palette: 'violet-ai',
  },
  {
    id: 'whatsapp',
    words: ['whatsapp', 'wa', 'closing', 'cs', 'follow up', 'broadcast', 'chat'],
    palette: 'emerald-pro',
  },
  {
    id: 'finance',
    words: ['keuangan', 'hpp', 'laba', 'rugi', 'kasir', 'akuntansi', 'omzet', 'modal', 'margin', 'invoice', 'pajak', 'budget', 'excel'],
    palette: 'emerald-pro',
  },
  {
    id: 'marketing',
    words: ['marketing', 'iklan', 'meta ads', 'fb ads', 'ads', 'tiktok', 'reels', 'konten', 'hook', 'copywriting', 'promosi', 'funnel', 'seo', 'social media'],
    palette: 'crimson-bold',
  },
  {
    id: 'web',
    words: ['website', 'web', 'landing page', 'wordpress', 'saas', 'coding', 'aplikasi', 'app', 'html', 'react', 'domain', 'hosting', 'ui kit'],
    palette: 'royal-blue',
  },
  {
    id: 'video',
    words: ['video', 'youtube', 'capcut', 'editing', 'ecourse', 'e-course', 'kursus', 'webinar', 'kelas', 'rekam', 'kamera'],
    palette: 'crimson-bold',
  },
  {
    id: 'design',
    words: ['desain', 'design', 'canva', 'branding', 'logo', 'poster', 'feed', 'carousel', 'visual', 'template desain', 'figma', 'presentasi', 'slide'],
    palette: 'royal-blue',
  },
  {
    id: 'data',
    words: ['data', 'dashboard', 'analytics', 'analitik', 'kpi', 'spreadsheet', 'sheet', 'riset', 'tracker', 'laporan'],
    palette: 'royal-blue',
  },
  {
    id: 'ebook',
    words: ['e-book', 'ebook', 'buku', 'panduan', 'playbook', 'modul', 'pdf', 'checklist', 'kitab', 'kamus'],
    palette: 'radena-navy',
  },
  {
    id: 'shop',
    words: ['umkm', 'toko', 'jualan', 'shopee', 'tokopedia', 'marketplace', 'retail', 'katalog', 'usaha', 'kuliner', 'warung', 'reseller'],
    palette: 'radena-navy',
  },
  {
    id: 'productivity',
    words: ['produktivitas', 'notion', 'sop', 'manajemen', 'workflow', 'karir', 'cv', 'kerja', 'planner', 'jadwal', 'tim'],
    palette: 'slate-clean',
  },
];

const LOGO_URL = '/assets/aistudio/radena-digital-logo-transparent.png';

const imageCache = new Map<string, HTMLImageElement | null>();

function getPalette(id: ThumbnailPaletteId): ThumbnailPresetPalette {
  return THUMBNAIL_PALETTES.find((p) => p.id === id) || THUMBNAIL_PALETTES[0];
}

export function detectMotifAndPalette(
  title: string,
  category: string,
  description: string,
  kind: ThumbnailTargetKind
): { motif: ThumbnailMotifId; palette: ThumbnailPaletteId } {
  const haystack = ` ${title} ${category} ${description} `.toLowerCase();
  let bestScore = 0;
  let bestMotif: ThumbnailMotifId =
    kind === 'course' ? 'video' : kind === 'article' ? 'ebook' : 'general';
  let bestPalette: ThumbnailPaletteId = kind === 'article' ? 'slate-clean' : 'radena-navy';

  for (const entry of MOTIF_KEYWORDS) {
    let score = 0;
    for (const kw of entry.words) {
      if (title.toLowerCase().includes(kw)) score += 4;
      else if (category.toLowerCase().includes(kw)) score += 3;
      else if (haystack.includes(kw)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestMotif = entry.id;
      bestPalette = entry.palette;
    }
  }

  return { motif: bestMotif, palette: bestPalette };
}

function cleanSnippet(raw: string, maxLen: number): string {
  const cleaned = raw
    .replace(/[#>*_`[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  if (cleaned.length <= maxLen) return cleaned;
  const cut = cleaned.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 24 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

function pickTagText(category: string, motif: ThumbnailMotifId): string {
  const cat = category.trim();
  if (cat) return cat.length > 26 ? `${cat.slice(0, 24).trim()}…` : cat;
  const found = THUMBNAIL_MOTIFS.find((m) => m.id === motif);
  return found ? found.label : 'Solusi Digital';
}

export function analyzeContentForThumbnail(input: {
  kind: ThumbnailTargetKind;
  title: string;
  category?: string;
  description?: string;
  metaText?: string;
  priceText?: string;
  comparePriceText?: string;
  backgroundImageUrl?: string;
}): ThumbnailRenderOptions {
  const title = input.title.trim() || (input.kind === 'course' ? 'Kelas Digital Praktis' : input.kind === 'article' ? 'Panduan Digital UMKM' : 'Produk Digital Siap Pakai');
  const category = (input.category || '').trim();
  const description = (input.description || '').trim();

  const { motif, palette } = detectMotifAndPalette(title, category, description, input.kind);
  const ratio: ThumbnailRatio = input.kind === 'product' ? '4:3' : '16:9';

  let template: ThumbnailTemplate = 'editorial';
  if (input.kind === 'course') {
    template = 'youtube-ctr';
  } else if (input.kind === 'article') {
    template = 'studio-light';
  } else if (motif === 'ebook') {
    template = 'mockup-3d';
  } else if (motif === 'ai' || motif === 'web' || motif === 'data') {
    template = 'modern-gradient';
  }

  const badge =
    input.kind === 'course'
      ? 'KELAS & E-COURSE'
      : input.kind === 'article'
        ? 'JURNAL RADENA'
        : category
          ? category.toUpperCase().slice(0, 24)
          : 'PRODUK DIGITAL';

  const subtitle =
    cleanSnippet(description, 110) ||
    (input.kind === 'course'
      ? 'Panduan video terstruktur siap dipraktikkan langkah demi langkah.'
      : input.kind === 'article'
        ? 'Strategi praktis untuk mempercepat pertumbuhan bisnis digital Anda.'
        : 'Template dan panduan praktis siap langsung digunakan untuk UMKM.');

  const metaText =
    input.metaText?.trim() ||
    (input.kind === 'course'
      ? 'Radena Digital · Akses Fleksibel'
      : input.kind === 'article'
        ? 'Redaksi Radena Digital'
        : 'Akses Instan · Siap Pakai');

  return {
    kind: input.kind,
    ratio,
    template: template === 'studio-light' ? 'studio-light' : template,
    palette: template === 'studio-light' ? 'slate-clean' : palette,
    motif,
    badge,
    title,
    subtitle,
    metaText,
    tagText: pickTagText(category, motif),
    priceText: input.priceText,
    comparePriceText: input.comparePriceText,
    showLogo: true,
    showPattern: true,
    backgroundImageUrl: input.backgroundImageUrl,
  };
}

export function buildVariationOptions(
  base: ThumbnailRenderOptions,
  seed: number
): ThumbnailRenderOptions {
  const templates: ThumbnailTemplate[] = [
    'editorial',
    'modern-gradient',
    'youtube-ctr',
    'mockup-3d',
    'studio-light',
  ];
  const palettes: ThumbnailPaletteId[] = [
    'radena-navy',
    'royal-blue',
    'crimson-bold',
    'emerald-pro',
    'violet-ai',
    'slate-clean',
  ];
  const tpl = templates[seed % templates.length];
  const pal =
    tpl === 'studio-light'
      ? 'slate-clean'
      : palettes[(seed * 2 + 1) % (palettes.length - 1)];

  return {
    ...base,
    template: tpl,
    palette: pal,
  };
}

function loadImageCached(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  if (imageCache.has(src)) return Promise.resolve(imageCache.get(src) || null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const finish = (val: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      imageCache.set(src, val);
      resolve(val);
    };
    const timer = window.setTimeout(() => finish(null), 4500);
    img.onload = () => {
      window.clearTimeout(timer);
      finish(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const next = `${current} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        let rest = words.slice(i).join(' ');
        while (rest.length > 3 && ctx.measureText(`${rest}…`).width > maxWidth) {
          rest = rest.slice(0, -1).trim();
        }
        lines.push(rest === words.slice(i).join(' ') ? rest : `${rest}…`);
        return lines;
      }
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawSubtlePattern(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  isLight: boolean
) {
  ctx.save();
  ctx.strokeStyle = isLight ? 'rgba(15, 34, 66, 0.055)' : 'rgba(255, 255, 255, 0.055)';
  ctx.lineWidth = 1.5;
  const step = 52;
  for (let x = step; x < W; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = step; y < H; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTriadRule(ctx: CanvasRenderingContext2D, W: number, h: number) {
  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(0, 0, W / 3, h);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(W / 3, 0, W / 3, h);
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect((W / 3) * 2, 0, W / 3 + 2, h);
}

/**
 * Draws a crisp procedural vector-style illustration matching the item's topic motif.
 */
function drawMotifIllustration(
  ctx: CanvasRenderingContext2D,
  motif: ThumbnailMotifId,
  cx: number,
  cy: number,
  size: number,
  palette: ThumbnailPresetPalette
) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size / 240; // normalized coordinate system roughly -120..120
  ctx.scale(s, s);

  const ink = palette.isLight ? '#0F2242' : '#FFFFFF';
  const soft = palette.isLight ? 'rgba(15, 34, 66, 0.08)' : 'rgba(255, 255, 255, 0.12)';
  const accent = palette.accent;
  const secondary = palette.accentSoft;

  // Ambient backing halo
  const halo = ctx.createRadialGradient(0, 0, 14, 0, 0, 130);
  halo.addColorStop(0, palette.isLight ? 'rgba(29, 78, 216, 0.12)' : 'rgba(250, 204, 21, 0.22)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 130, 0, Math.PI * 2);
  ctx.fill();

  if (motif === 'ai') {
    // Neural hub + sparkle diamond
    const nodes = [
      [-68, -48],
      [68, -42],
      [-76, 36],
      [74, 42],
      [0, -78],
      [0, 78],
    ];
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 3;
    nodes.forEach(([nx, ny]) => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(nx, ny);
      ctx.stroke();
    });
    nodes.forEach(([nx, ny], i) => {
      ctx.fillStyle = i % 2 === 0 ? accent : secondary;
      ctx.beginPath();
      ctx.arc(nx, ny, 10, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = soft;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 4-point sparkle
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, -32);
    ctx.quadraticCurveTo(6, -6, 32, 0);
    ctx.quadraticCurveTo(6, 6, 0, 32);
    ctx.quadraticCurveTo(-6, 6, -32, 0);
    ctx.quadraticCurveTo(-6, -6, 0, -32);
    ctx.closePath();
    ctx.fill();
  } else if (motif === 'marketing') {
    // Growth chart + megaphone pulse
    ctx.fillStyle = soft;
    drawRoundedRect(ctx, -95, -75, 190, 150, 18);
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    const bars = [38, 62, 54, 86, 108];
    bars.forEach((bh, i) => {
      ctx.fillStyle = i === bars.length - 1 ? accent : secondary;
      drawRoundedRect(ctx, -68 + i * 29, 52 - bh, 19, bh, 4);
      ctx.fill();
    });
    // Rising arrow line
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-64, 14);
    ctx.lineTo(-22, -14);
    ctx.lineTo(12, -2);
    ctx.lineTo(64, -50);
    ctx.stroke();
    // Arrow head
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(72, -56);
    ctx.lineTo(50, -52);
    ctx.lineTo(66, -34);
    ctx.closePath();
    ctx.fill();
  } else if (motif === 'finance') {
    // Ledger card + gold coin badge
    ctx.fillStyle = palette.isLight ? '#FFFFFF' : 'rgba(15, 34, 66, 0.9)';
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, -92, -66, 172, 132, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, -70, -44, 70, 12, 6);
    ctx.fill();
    ctx.fillStyle = secondary;
    drawRoundedRect(ctx, -70, -20, 120, 10, 5);
    ctx.fill();
    ctx.fillStyle = soft;
    drawRoundedRect(ctx, -70, 2, 100, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#10B981';
    drawRoundedRect(ctx, -70, 26, 86, 18, 6);
    ctx.fill();
    // Coin stack
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(62, 42, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0F2242';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#0F2242';
    ctx.font = 'bold 28px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Rp', 62, 44);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  } else if (motif === 'web') {
    // Browser mockup with layout blocks
    ctx.fillStyle = palette.isLight ? '#FFFFFF' : '#0A1628';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, -100, -72, 200, 144, 14);
    ctx.fill();
    ctx.stroke();
    // Header bar
    ctx.fillStyle = palette.isLight ? '#E2E8F0' : 'rgba(255,255,255,0.12)';
    drawRoundedRect(ctx, -100, -72, 200, 28, 14);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(-80, -58, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(-64, -58, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.arc(-48, -58, 5, 0, Math.PI * 2);
    ctx.fill();
    // Hero skeleton inside browser
    ctx.fillStyle = secondary;
    drawRoundedRect(ctx, -82, -26, 92, 44, 8);
    ctx.fill();
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, 22, -26, 60, 18, 5);
    ctx.fill();
    ctx.fillStyle = soft;
    drawRoundedRect(ctx, 22, 0, 60, 18, 5);
    ctx.fill();
    drawRoundedRect(ctx, -82, 30, 50, 26, 6);
    ctx.fill();
    drawRoundedRect(ctx, -24, 30, 50, 26, 6);
    ctx.fill();
    drawRoundedRect(ctx, 34, 30, 48, 26, 6);
    ctx.fill();
  } else if (motif === 'ebook') {
    // Hardcover book illustration
    ctx.save();
    ctx.rotate(-0.12);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    drawRoundedRect(ctx, -56, -78, 134, 174, 10);
    ctx.fill();
    ctx.fillStyle = palette.primary;
    drawRoundedRect(ctx, -70, -88, 134, 174, 10);
    ctx.fill();
    // Spine
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    drawRoundedRect(ctx, -70, -88, 22, 174, 6);
    ctx.fill();
    // Cover plate
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, -34, -56, 80, 14, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    drawRoundedRect(ctx, -34, -30, 62, 9, 4);
    ctx.fill();
    drawRoundedRect(ctx, -34, -14, 72, 9, 4);
    ctx.fill();
    // Gold ribbon
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(26, 86);
    ctx.lineTo(26, 36);
    ctx.lineTo(44, 36);
    ctx.lineTo(44, 86);
    ctx.lineTo(35, 72);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (motif === 'video') {
    // Video player frame + play triangle + timeline
    ctx.fillStyle = palette.isLight ? '#0F2242' : 'rgba(8, 17, 32, 0.85)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, -104, -68, 208, 136, 16);
    ctx.fill();
    ctx.stroke();
    // Play circle
    ctx.fillStyle = '#B91C1C';
    ctx.beginPath();
    ctx.arc(0, -8, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-10, -24);
    ctx.lineTo(20, -8);
    ctx.lineTo(-10, 8);
    ctx.closePath();
    ctx.fill();
    // Timeline bar
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    drawRoundedRect(ctx, -82, 42, 164, 8, 4);
    ctx.fill();
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, -82, 42, 96, 8, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(14, 46, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (motif === 'whatsapp') {
    // Layered chat bubbles
    ctx.fillStyle = '#22C55E';
    drawRoundedRect(ctx, -92, -62, 146, 74, 24);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-64, 10);
    ctx.lineTo(-86, 30);
    ctx.lineTo(-34, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, -68, -40, 96, 11, 5);
    ctx.fill();
    drawRoundedRect(ctx, -68, -18, 68, 11, 5);
    ctx.fill();
    // Reply bubble
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, -38, 12, 130, 58, 22);
    ctx.fill();
    ctx.fillStyle = '#0F2242';
    drawRoundedRect(ctx, -18, 30, 74, 10, 5);
    ctx.fill();
    drawRoundedRect(ctx, -18, 48, 46, 8, 4);
    ctx.fill();
  } else if (motif === 'design') {
    // Swatch deck & artboard frame
    ctx.save();
    ctx.rotate(-0.28);
    ctx.fillStyle = '#B91C1C';
    drawRoundedRect(ctx, -40, -76, 62, 132, 10);
    ctx.fill();
    ctx.rotate(0.28);
    ctx.fillStyle = secondary;
    drawRoundedRect(ctx, -20, -76, 62, 132, 10);
    ctx.fill();
    ctx.rotate(0.28);
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, 0, -76, 62, 132, 10);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = palette.isLight ? '#0F2242' : '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 56, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (motif === 'shop') {
    // Storefront awning + bag
    ctx.fillStyle = palette.isLight ? '#FFFFFF' : 'rgba(255,255,255,0.14)';
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, -84, -22, 168, 104, 12);
    ctx.fill();
    ctx.stroke();
    // Awning stripes
    const stripeColors = ['#B91C1C', '#FACC15', '#1D4ED8', '#B91C1C', '#FACC15'];
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = stripeColors[i];
      drawRoundedRect(ctx, -92 + i * 37, -58, 36, 44, 10);
      ctx.fill();
    }
    // Door + window
    ctx.fillStyle = secondary;
    drawRoundedRect(ctx, -60, 8, 56, 46, 6);
    ctx.fill();
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, 18, 8, 42, 74, 6);
    ctx.fill();
  } else if (motif === 'data') {
    // Donut chart + mini spark cards
    ctx.lineWidth = 26;
    ctx.strokeStyle = soft;
    ctx.beginPath();
    ctx.arc(-10, 0, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.beginPath();
    ctx.arc(-10, 0, 62, -Math.PI / 2, Math.PI * 0.45);
    ctx.stroke();
    ctx.strokeStyle = secondary;
    ctx.beginPath();
    ctx.arc(-10, 0, 62, Math.PI * 0.48, Math.PI * 1.1);
    ctx.stroke();
    ctx.strokeStyle = '#B91C1C';
    ctx.beginPath();
    ctx.arc(-10, 0, 62, Math.PI * 1.14, Math.PI * 1.45);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = 'bold 28px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+84%', -10, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  } else if (motif === 'productivity') {
    // Kanban / Checklist cards
    ctx.fillStyle = palette.isLight ? '#FFFFFF' : 'rgba(15, 34, 66, 0.9)';
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, -84, -84, 168, 168, 18);
    ctx.fill();
    ctx.stroke();
    const rows = [-44, 0, 44];
    rows.forEach((ry, idx) => {
      ctx.fillStyle = idx < 2 ? '#22C55E' : accent;
      ctx.beginPath();
      ctx.arc(-48, ry, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = idx < 2 ? '#FFFFFF' : '#0F2242';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(idx < 2 ? '✓' : '★', -48, ry + 1);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = idx === 2 ? accent : soft;
      drawRoundedRect(ctx, -22, ry - 9, 82 - idx * 8, 18, 6);
      ctx.fill();
    });
  } else {
    // General brand geometric emblem
    ctx.save();
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = soft;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, -64, -64, 128, 128, 16);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = palette.primary;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(18, 0);
    ctx.lineTo(0, 24);
    ctx.lineTo(-18, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function draw3DMockupCard(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  options: ThumbnailRenderOptions,
  palette: ThumbnailPresetPalette
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.06);

  // Soft shadow
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  drawRoundedRect(ctx, -w / 2 + 16, -h / 2 + 18, w, h, 14);
  ctx.fill();

  // Base cover
  const grad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  grad.addColorStop(0, palette.isLight ? '#0F2242' : palette.bg2);
  grad.addColorStop(1, palette.isLight ? '#1E3A8A' : palette.primary);
  ctx.fillStyle = grad;
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Spine shade
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  drawRoundedRect(ctx, -w / 2, -h / 2, 22, h, 10);
  ctx.fill();

  // Top label on book
  ctx.fillStyle = palette.accent;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText((options.tagText || 'EDITION').toUpperCase().slice(0, 18), -w / 2 + 38, -h / 2 + 44);

  // Book title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 28px Georgia, serif';
  const lines = wrapText(ctx, options.title, w - 64, 4);
  let ty = -h / 2 + 92;
  lines.forEach((line) => {
    ctx.fillText(line, -w / 2 + 38, ty);
    ty += 34;
  });

  // Mini motif at bottom of cover
  drawMotifIllustration(ctx, options.motif, 14, h / 2 - 78, 105, {
    ...palette,
    isLight: false,
  });

  ctx.restore();
}

export async function renderThumbnailToCanvas(
  canvas: HTMLCanvasElement,
  options: ThumbnailRenderOptions
): Promise<void> {
  const ratioMeta = THUMBNAIL_RATIOS.find((r) => r.id === options.ratio) || THUMBNAIL_RATIOS[0];
  const W = ratioMeta.w;
  const H = ratioMeta.h;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const palette =
    options.template === 'studio-light' ? getPalette('slate-clean') : getPalette(options.palette);

  const isWide = options.ratio === '16:9';
  const isSquare = options.ratio === '1:1';
  const padX = isWide ? 68 : 60;

  // Load assets concurrently
  const [logoImg, bgPhoto] = await Promise.all([
    options.showLogo ? loadImageCached(LOGO_URL) : Promise.resolve(null),
    options.template === 'photo-overlay' && options.backgroundImageUrl
      ? loadImageCached(options.backgroundImageUrl)
      : Promise.resolve(null),
  ]);

  // Background fill
  if (options.template === 'photo-overlay' && bgPhoto) {
    drawCoverImage(ctx, bgPhoto, 0, 0, W, H);
    const scrim = ctx.createLinearGradient(0, 0, W, H * 0.6);
    scrim.addColorStop(0, 'rgba(7, 18, 36, 0.94)');
    scrim.addColorStop(0.58, 'rgba(15, 34, 66, 0.8)');
    scrim.addColorStop(1, 'rgba(15, 34, 66, 0.42)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, W, H);
  } else {
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, palette.bg1);
    bgGrad.addColorStop(1, palette.bg2);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);
  }

  // Ambient glow blobs for Modern Tech & CTR
  if (options.template === 'modern-gradient' || options.template === 'youtube-ctr') {
    const orb1 = ctx.createRadialGradient(W * 0.82, H * 0.25, 20, W * 0.82, H * 0.25, W * 0.42);
    orb1.addColorStop(0, 'rgba(250, 204, 21, 0.26)');
    orb1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orb1;
    ctx.fillRect(0, 0, W, H);

    const orb2 = ctx.createRadialGradient(W * 0.12, H * 0.88, 10, W * 0.12, H * 0.88, W * 0.36);
    orb2.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    orb2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orb2;
    ctx.fillRect(0, 0, W, H);
  }

  if (options.showPattern && options.template !== 'photo-overlay') {
    drawSubtlePattern(ctx, W, H, palette.isLight);
  }

  // Signature Radena triad bar on top
  drawTriadRule(ctx, W, isWide ? 10 : 12);

  // Diagonal dynamic accent stripe for youtube-ctr
  if (options.template === 'youtube-ctr') {
    ctx.save();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.08)';
    ctx.beginPath();
    ctx.moveTo(W * 0.62, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, H);
    ctx.lineTo(W * 0.48, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Right / visual zone geometry
  const visualCenterX = isSquare ? W * 0.5 : W * 0.77;
  const visualCenterY = isSquare ? H * 0.28 : H * 0.5;
  const leftMaxW = isSquare ? W - padX * 2 : W * 0.56 - padX;

  // Draw visual / motif / 3D mockup
  if (options.template === 'mockup-3d') {
    const cardW = isSquare ? 280 : isWide ? 310 : 300;
    const cardH = isSquare ? 340 : isWide ? 400 : 390;
    draw3DMockupCard(
      ctx,
      isSquare ? W * 0.5 : W * 0.78,
      isSquare ? H * 0.27 : H * 0.5,
      cardW,
      cardH,
      options,
      palette
    );
  } else if (options.template === 'modern-gradient' || options.template === 'editorial' || options.template === 'studio-light') {
    const boxW = isSquare ? 320 : isWide ? 370 : 360;
    const boxH = isSquare ? 290 : isWide ? 410 : 400;
    const bx = visualCenterX - boxW / 2;
    const by = visualCenterY - boxH / 2;
    ctx.save();
    ctx.fillStyle = palette.surface;
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, bx, by, boxW, boxH, 24);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawMotifIllustration(ctx, options.motif, visualCenterX, visualCenterY - 22, isSquare ? 190 : 250, palette);

    // Tag pill inside visual card
    if (options.tagText) {
      ctx.font = '700 20px system-ui, sans-serif';
      const tw = Math.min(boxW - 44, ctx.measureText(options.tagText.toUpperCase()).width + 40);
      const tx = visualCenterX - tw / 2;
      const ty = by + boxH - 64;
      ctx.fillStyle = palette.isLight ? '#0F2242' : 'rgba(10, 22, 40, 0.72)';
      drawRoundedRect(ctx, tx, ty, tw, 40, 999);
      ctx.fill();
      ctx.fillStyle = palette.isLight ? '#FACC15' : palette.accent;
      ctx.textAlign = 'center';
      ctx.fillText(
        wrapText(ctx, options.tagText.toUpperCase(), tw - 20, 1)[0] || '',
        visualCenterX,
        ty + 27
      );
      ctx.textAlign = 'left';
    }
  } else if (options.template === 'youtube-ctr') {
    drawMotifIllustration(ctx, options.motif, visualCenterX, visualCenterY - 12, isSquare ? 220 : 290, palette);
    // Bold floating Play pill
    const py = isSquare ? visualCenterY + 92 : visualCenterY + 135;
    ctx.fillStyle = '#B91C1C';
    drawRoundedRect(ctx, visualCenterX - 110, py, 220, 52, 999);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▶  TONTON MATERI', visualCenterX, py + 33);
    ctx.textAlign = 'left';
  } else if (options.template === 'photo-overlay' && !bgPhoto) {
    // Graceful fallback graphic if user hasn't picked a photo yet
    drawMotifIllustration(ctx, options.motif, visualCenterX, visualCenterY, 240, palette);
  }

  // Logo in top corner
  let cursorY = isSquare ? 48 : 54;
  if (options.showLogo) {
    if (logoImg) {
      const lh = 42;
      const lw = (logoImg.width / logoImg.height) * lh;
      if (palette.isLight) {
        ctx.fillStyle = '#0F2242';
        drawRoundedRect(ctx, padX, cursorY - 8, lw + 24, lh + 16, 6);
        ctx.fill();
        ctx.drawImage(logoImg, padX + 12, cursorY, lw, lh);
      } else {
        ctx.drawImage(logoImg, padX, cursorY, lw, lh);
      }
      cursorY += lh + 26;
    } else {
      ctx.fillStyle = palette.accent;
      ctx.font = 'bold 26px Georgia, serif';
      ctx.fillText('Radena Digital', padX, cursorY + 26);
      cursorY += 54;
    }
  }

  // For square layout, push text below top illustration
  if (isSquare && options.template !== 'photo-overlay') {
    cursorY = Math.max(cursorY, H * 0.49);
  } else if (options.template === 'photo-overlay') {
    cursorY = Math.max(cursorY, isWide ? 140 : 180);
  } else {
    cursorY = Math.max(cursorY, isWide ? 132 : 165);
  }

  // Badge pill
  if (options.badge.trim()) {
    const label = options.badge.trim().toUpperCase();
    ctx.font = '800 18px system-ui, sans-serif';
    const bw = Math.min(leftMaxW, ctx.measureText(label).width + 32);
    ctx.fillStyle = palette.badgeBg;
    drawRoundedRect(ctx, padX, cursorY, bw, 36, 6);
    ctx.fill();
    ctx.fillStyle = palette.badgeText;
    ctx.fillText(wrapText(ctx, label, bw - 20, 1)[0] || '', padX + 16, cursorY + 24);
    cursorY += 56;
  }

  // Title headline
  const titleFontSize =
    options.template === 'youtube-ctr'
      ? isWide ? 56 : 52
      : isSquare ? 46 : isWide ? 52 : 50;
  const titleFamily =
    options.template === 'editorial' || options.template === 'studio-light'
      ? 'Georgia, serif'
      : 'system-ui, -apple-system, sans-serif';
  ctx.font = `800 ${titleFontSize}px ${titleFamily}`;
  const titleLines = wrapText(ctx, options.title || 'Judul Produk atau Kelas', leftMaxW, 3);

  titleLines.forEach((line, idx) => {
    cursorY += titleFontSize + 6;
    if (options.template === 'youtube-ctr' && idx === 0) {
      // High-contrast accent highlight behind first line
      const lw = ctx.measureText(line).width;
      ctx.fillStyle = palette.accent;
      ctx.fillRect(padX - 6, cursorY - titleFontSize + 6, lw + 18, titleFontSize + 10);
      ctx.fillStyle = '#0A1628';
      ctx.fillText(line, padX + 2, cursorY);
    } else {
      ctx.fillStyle = palette.titleColor;
      ctx.fillText(line, padX, cursorY);
    }
  });

  // Short accent rule
  cursorY += 20;
  ctx.fillStyle = options.template === 'studio-light' ? '#B91C1C' : palette.accent;
  ctx.fillRect(padX, cursorY, 96, 6);
  cursorY += 34;

  // Subtitle
  if (options.subtitle.trim()) {
    const subSize = isSquare ? 24 : 25;
    ctx.font = `400 ${subSize}px system-ui, sans-serif`;
    ctx.fillStyle = palette.bodyColor;
    const subLines = wrapText(ctx, options.subtitle, leftMaxW, isSquare ? 2 : 3);
    subLines.forEach((line) => {
      ctx.fillText(line, padX, cursorY);
      cursorY += subSize + 10;
    });
  }

  // Optional price row
  if (options.priceText) {
    cursorY += 16;
    ctx.font = '800 38px ui-monospace, monospace';
    ctx.fillStyle = palette.isLight ? '#B91C1C' : palette.accent;
    ctx.fillText(options.priceText, padX, cursorY + 12);
    if (options.comparePriceText) {
      const pw = ctx.measureText(options.priceText).width;
      ctx.font = '500 24px ui-monospace, monospace';
      ctx.fillStyle = palette.isLight ? '#64748B' : 'rgba(255,255,255,0.58)';
      const cx = padX + pw + 18;
      ctx.fillText(options.comparePriceText, cx, cursorY + 10);
      const cw = ctx.measureText(options.comparePriceText).width;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx, cursorY + 2);
      ctx.lineTo(cx + cw, cursorY + 2);
      ctx.stroke();
    }
  }

  // Clean bottom footer strip
  const footerH = isWide ? 56 : 62;
  ctx.fillStyle = palette.isLight ? '#0F2242' : 'rgba(5, 12, 24, 0.78)';
  ctx.fillRect(0, H - footerH, W, footerH);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText(options.metaText || 'Radena Digital', padX, H - footerH / 2 + 7);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FACC15';
  ctx.font = '700 20px ui-monospace, monospace';
  ctx.fillText('mesindigital.web.id', W - padX, H - footerH / 2 + 7);
  ctx.textAlign = 'left';
}

export async function canvasToCompressedUpload(
  canvas: HTMLCanvasElement,
  fileNameBase: string
): Promise<ProductImageUpload> {
  const safeName =
    fileNameBase
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'thumbnail-radena';

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Gagal membuat gambar dari pratinjau.'))),
      'image/png'
    );
  });

  const file = new File([blob], `${safeName}.png`, { type: 'image/png' });
  return compressProductImage(file);
}

export function downloadCanvasAsPng(canvas: HTMLCanvasElement, fileNameBase: string): void {
  const safeName =
    fileNameBase
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'thumbnail-radena';
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = `${safeName}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
