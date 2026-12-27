import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ImagePlus,
  RefreshCw,
} from 'lucide-react';
import { ASSET_IMAGES } from '../../lib/seedData';
import { formatIDR, getYouTubeThumbnailUrl } from '../../lib/formatters';
import type { Article, Course, Product, SiteSettings } from '../../types/cms';

type SourceKind = 'product' | 'course' | 'article' | 'brand';
type RatioKey = '1:1' | '4:5' | '9:16' | '16:9';
type ThemeKey = 'navy' | 'crimson' | 'clean';
type CaptionPlatform = 'instagram' | 'whatsapp' | 'tiktok' | 'facebook';

interface PromoStudioPanelProps {
  products: Product[];
  courses: Course[];
  articles: Article[];
  settings: SiteSettings;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
}

const RATIO_OPTIONS: Array<{ key: RatioKey; label: string; desc: string; w: number; h: number }> = [
  { key: '1:1', label: '1:1 Feed', desc: '1080 × 1080', w: 1080, h: 1080 },
  { key: '4:5', label: '4:5 Portrait', desc: '1080 × 1350', w: 1080, h: 1350 },
  { key: '9:16', label: '9:16 Story', desc: '1080 × 1920', w: 1080, h: 1920 },
  { key: '16:9', label: '16:9 Banner', desc: '1280 × 720', w: 1280, h: 720 },
];

const THEME_OPTIONS: Array<{ key: ThemeKey; label: string; swatch: string }> = [
  { key: 'navy', label: 'Navy Editorial', swatch: '#0F2242' },
  { key: 'crimson', label: 'Crimson Bold', swatch: '#B91C1C' },
  { key: 'clean', label: 'Cobalt Clean', swatch: '#1D4ED8' },
];

const PLATFORM_OPTIONS: Array<{ key: CaptionPlatform; label: string }> = [
  { key: 'instagram', label: 'Instagram' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'tiktok', label: 'TikTok / Reels' },
  { key: 'facebook', label: 'Facebook' },
];

const LOGO_URL = '/assets/aistudio/radena-digital-logo-transparent.png';

function slugifyFile(str: string): string {
  return (
    str
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'radena'
  );
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const finish = (val: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const timer = window.setTimeout(() => finish(null), 5000);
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

function wrapTextLines(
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
        const rest = words.slice(i).join(' ');
        let clipped = rest;
        while (clipped.length > 3 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -1).trim();
        }
        lines.push(clipped === rest ? rest : `${clipped}…`);
        return lines;
      }
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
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

function buildCaption(params: {
  platform: CaptionPlatform;
  kind: SourceKind;
  title: string;
  subtitle: string;
  priceText: string;
  compareText: string;
  highlight: string;
  ctaText: string;
  whatsapp: string;
  email: string;
}): string {
  const { platform, kind, title, subtitle, priceText, compareText, highlight, ctaText, whatsapp, email } = params;
  const contactLine = whatsapp ? `WA: https://wa.me/${whatsapp}` : `Email: ${email}`;
  const priceLine = priceText
    ? compareText
      ? `Harga spesial: ${priceText} (dari ${compareText})`
      : `Harga: ${priceText}`
    : '';
  const tagKind =
    kind === 'product'
      ? '#ProdukDigital #UMKMDigital #AsetDigital'
      : kind === 'course'
        ? '#KelasOnline #eCourse #BelajarDigital'
        : kind === 'article'
          ? '#EdukasiDigital #TipsUMKM #Produktif'
          : '#RadenaDigital #SolusiDigital #UMKM';

  if (platform === 'whatsapp') {
    return [
      `*${title}*`,
      subtitle,
      '',
      highlight ? `✅ ${highlight}` : '',
      priceLine ? `💰 ${priceLine}` : '',
      '',
      `👉 ${ctaText}`,
      contactLine,
    ]
      .filter((l, idx, arr) => !(l === '' && arr[idx - 1] === ''))
      .join('\n')
      .trim();
  }

  if (platform === 'tiktok') {
    return [
      `Stop scroll! ${title} ✨`,
      subtitle,
      '',
      highlight ? `🔥 ${highlight}` : '',
      priceLine ? `${priceLine}` : '',
      `Cek link di bio / komen "MAU" untuk info lengkap!`,
      '',
      `${tagKind} #RadenaDigital #FYP`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (platform === 'facebook') {
    return [
      `${title}`,
      '',
      subtitle,
      '',
      highlight ? `Keunggulan utama: ${highlight}.` : '',
      priceLine ? `${priceLine}.` : '',
      '',
      `Tertarik? ${ctaText}`,
      contactLine,
      '',
      `${tagKind} #RadenaDigital`,
    ]
      .filter((l, idx, arr) => !(l === '' && arr[idx - 1] === ''))
      .join('\n')
      .trim();
  }

  // Instagram default
  return [
    `${title} 🚀`,
    '',
    subtitle,
    '',
    highlight ? `⭐ ${highlight}` : '',
    priceLine ? `💎 ${priceLine}` : '',
    '',
    `📲 ${ctaText}`,
    contactLine,
    '',
    `#RadenaDigital #AsetDigital #BisnisOnline ${tagKind}`,
  ]
    .filter((l, idx, arr) => !(l === '' && arr[idx - 1] === ''))
    .join('\n')
    .trim();
}

export function PromoStudioPanel({
  products,
  courses,
  articles,
  settings,
  onNotify,
}: PromoStudioPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sourceKind, setSourceKind] = useState<SourceKind>(
    products.length > 0 ? 'product' : courses.length > 0 ? 'course' : 'brand'
  );
  const [selectedId, setSelectedId] = useState<string>(products[0]?.id || courses[0]?.id || '');
  const [ratio, setRatio] = useState<RatioKey>('1:1');
  const [theme, setTheme] = useState<ThemeKey>('navy');
  const [showLogo, setShowLogo] = useState(true);
  const [showImage, setShowImage] = useState(true);
  const [platform, setPlatform] = useState<CaptionPlatform>('instagram');
  const [copiedCaption, setCopiedCaption] = useState(false);

  const [eyebrow, setEyebrow] = useState('KOLEKSI PILIHAN');
  const [title, setTitle] = useState(settings.heroTitle);
  const [subtitle, setSubtitle] = useState(settings.heroSubtitle);
  const [priceText, setPriceText] = useState('');
  const [compareText, setCompareText] = useState('');
  const [highlight, setHighlight] = useState('1x Beli · Buka Semua Kelas & Bonus');
  const [ctaText, setCtaText] = useState('Pesan Sekarang di Radena Digital');
  const [imageUrl, setImageUrl] = useState<string>(ASSET_IMAGES.hero);
  const [footerText, setFooterText] = useState(
    settings.whatsappNumber ? `WA +${settings.whatsappNumber} · Radena Digital` : settings.contactEmail
  );

  const [caption, setCaption] = useState('');
  const [captionDirty, setCaptionDirty] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const sourceList = useMemo(() => {
    if (sourceKind === 'product') return products.map((p) => ({ id: p.id, label: p.title }));
    if (sourceKind === 'course') return courses.map((c) => ({ id: c.id, label: c.title }));
    if (sourceKind === 'article') return articles.map((a) => ({ id: a.id, label: a.title }));
    return [];
  }, [articles, courses, products, sourceKind]);

  // Populate fields when changing source kind or selected item
  useEffect(() => {
    if (sourceKind === 'brand') {
      setEyebrow('SOLUSI DIGITAL UMKM');
      setTitle(settings.heroTitle);
      setSubtitle(settings.heroSubtitle);
      setPriceText('');
      setCompareText('');
      setHighlight('1x Beli · Buka Semua Kelas & Extra Bonus');
      setCtaText(settings.heroCtaText || 'Jelajahi Katalog Sekarang');
      setImageUrl(ASSET_IMAGES.hero);
      setCaptionDirty(false);
      return;
    }

    if (sourceKind === 'product') {
      const p = products.find((it) => it.id === selectedId) || products[0];
      if (!p) return;
      if (p.id !== selectedId) setSelectedId(p.id);
      setEyebrow(p.category.toUpperCase());
      setTitle(p.title);
      setSubtitle(p.shortDesc);
      setPriceText(formatIDR(p.price));
      setCompareText(p.comparePrice && p.comparePrice > p.price ? formatIDR(p.comparePrice) : '');
      setHighlight('Bonus: Akses Semua Kelas & Aset Digital Plus');
      setCtaText('Pesan Sekarang di Radena Digital');
      setImageUrl(p.imageUrl || ASSET_IMAGES.brandKit);
      setCaptionDirty(false);
      return;
    }

    if (sourceKind === 'course') {
      const c = courses.find((it) => it.id === selectedId) || courses[0];
      if (!c) return;
      if (c.id !== selectedId) setSelectedId(c.id);
      setEyebrow(`KELAS · ${c.category.toUpperCase()}`);
      setTitle(c.title);
      setSubtitle(c.shortDesc);
      setPriceText('');
      setCompareText('');
      setHighlight(
        c.lessonCount && c.lessonCount > 0
          ? `${c.lessonCount} Materi Video · Gratis Preview Materi 1`
          : `Level ${c.level} · Gratis Preview Materi 1`
      );
      setCtaText('Buka Kelas di Radena Digital');
      setImageUrl(
        c.imageUrl ||
          getYouTubeThumbnailUrl(c.previewYoutubeUrl || c.youtubeUrl) ||
          ASSET_IMAGES.uiSystem
      );
      setCaptionDirty(false);
      return;
    }

    if (sourceKind === 'article') {
      const a = articles.find((it) => it.id === selectedId) || articles[0];
      if (!a) return;
      if (a.id !== selectedId) setSelectedId(a.id);
      setEyebrow(`JURNAL · ${a.category.toUpperCase()}`);
      setTitle(a.title);
      setSubtitle(a.excerpt);
      setPriceText('');
      setCompareText('');
      setHighlight(`Baca ${a.readTimeMinutes} Menit · Oleh ${a.authorName}`);
      setCtaText('Baca Selengkapnya di Radena Digital');
      setImageUrl(a.imageUrl || ASSET_IMAGES.editorialDesk);
      setCaptionDirty(false);
    }
  }, [articles, courses, products, selectedId, settings, sourceKind]);

  // Regenerate caption automatically unless manually edited
  useEffect(() => {
    if (captionDirty) return;
    setCaption(
      buildCaption({
        platform,
        kind: sourceKind,
        title,
        subtitle,
        priceText,
        compareText,
        highlight,
        ctaText,
        whatsapp: settings.whatsappNumber || '',
        email: settings.contactEmail,
      })
    );
  }, [
    captionDirty,
    compareText,
    ctaText,
    highlight,
    platform,
    priceText,
    settings.contactEmail,
    settings.whatsappNumber,
    sourceKind,
    subtitle,
    title,
  ]);

  const drawPoster = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const preset = RATIO_OPTIONS.find((r) => r.key === ratio) || RATIO_OPTIONS[0];
    canvas.width = preset.w;
    canvas.height = preset.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = preset.w;
    const H = preset.h;
    const isWide = ratio === '16:9';
    const isTall = ratio === '9:16';

    const palette =
      theme === 'crimson'
        ? {
            bg1: '#7F1D1D',
            bg2: '#B91C1C',
            accent: '#FACC15',
            eyebrow: '#FDE047',
            title: '#FFFFFF',
            body: '#FEE2E2',
            badgeBg: 'rgba(15, 34, 66, 0.85)',
            badgeText: '#FACC15',
            ctaBg: '#FACC15',
            ctaText: '#0A1628',
            footerBg: 'rgba(10, 22, 40, 0.72)',
            footerText: '#E2E8F0',
            price: '#FDE047',
            strike: '#FCA5A5',
          }
        : theme === 'clean'
          ? {
              bg1: '#FFFFFF',
              bg2: '#EEF2F7',
              accent: '#1D4ED8',
              eyebrow: '#B91C1C',
              title: '#0F172A',
              body: '#334155',
              badgeBg: '#0F2242',
              badgeText: '#FACC15',
              ctaBg: '#B91C1C',
              ctaText: '#FFFFFF',
              footerBg: '#0F2242',
              footerText: '#E2E8F0',
              price: '#B91C1C',
              strike: '#64748B',
            }
          : {
              bg1: '#0A1628',
              bg2: '#0F2242',
              accent: '#FACC15',
              eyebrow: '#FACC15',
              title: '#FFFFFF',
              body: '#CBD5E1',
              badgeBg: 'rgba(29, 78, 216, 0.35)',
              badgeText: '#FACC15',
              ctaBg: '#B91C1C',
              ctaText: '#FFFFFF',
              footerBg: '#081120',
              footerText: '#CBD5E1',
              price: '#FACC15',
              strike: '#94A3B8',
            };

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, palette.bg1);
    grad.addColorStop(1, palette.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle geometric accent lines
    ctx.save();
    ctx.globalAlpha = theme === 'clean' ? 0.08 : 0.14;
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(W * 0.92, H * 0.12, Math.min(W, H) * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Triad top bar
    const barH = isWide ? 10 : 12;
    ctx.fillStyle = '#B91C1C';
    ctx.fillRect(0, 0, W / 3, barH);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(W / 3, 0, W / 3, barH);
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect((W / 3) * 2, 0, W / 3 + 2, barH);

    // Preload images safely
    const [logoImg, itemImg] = await Promise.all([
      showLogo ? loadImageSafe(LOGO_URL) : Promise.resolve(null),
      showImage ? loadImageSafe(imageUrl) : Promise.resolve(null),
    ]);

    const padX = isWide ? 56 : 64;
    const footerH = isWide ? 64 : 84;

    // Layout geometry
    if (isWide) {
      // Split left text / right image for 16:9
      const leftW = showImage && itemImg ? W * 0.56 - padX : W - padX * 2;
      let cursorY = 48;

      if (showLogo) {
        if (logoImg) {
          const lh = 46;
          const lw = (logoImg.width / logoImg.height) * lh;
          if (theme === 'clean') {
            ctx.fillStyle = '#0F2242';
            ctx.fillRect(padX, cursorY - 6, lw + 24, lh + 12);
            ctx.drawImage(logoImg, padX + 12, cursorY, lw, lh);
          } else {
            ctx.drawImage(logoImg, padX, cursorY, lw, lh);
          }
          cursorY += lh + 34;
        } else {
          ctx.fillStyle = palette.eyebrow;
          ctx.font = 'bold 26px Georgia, serif';
          ctx.fillText('Radena Digital', padX, cursorY + 28);
          cursorY += 56;
        }
      }

      if (showImage && itemImg) {
        const imgX = W * 0.57;
        const imgY = 44;
        const imgW = W - imgX - padX;
        const imgH = H - footerH - 88;
        ctx.save();
        ctx.fillStyle = '#0F2242';
        ctx.fillRect(imgX - 6, imgY - 6, imgW + 12, imgH + 12);
        drawCoverImage(ctx, itemImg, imgX, imgY, imgW, imgH);
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 4;
        ctx.strokeRect(imgX, imgY, imgW, imgH);
        ctx.restore();
      }

      // Eyebrow
      ctx.fillStyle = palette.eyebrow;
      ctx.font = '700 20px system-ui, sans-serif';
      ctx.fillText(eyebrow.toUpperCase(), padX, cursorY);
      cursorY += 20;

      // Title
      ctx.fillStyle = palette.title;
      ctx.font = 'bold 48px Georgia, serif';
      const tLines = wrapTextLines(ctx, title, leftW, 3);
      tLines.forEach((line) => {
        cursorY += 56;
        ctx.fillText(line, padX, cursorY);
      });

      // Rule
      cursorY += 22;
      ctx.fillStyle = palette.accent;
      ctx.fillRect(padX, cursorY, 96, 5);
      cursorY += 34;

      // Subtitle
      ctx.fillStyle = palette.body;
      ctx.font = '400 24px system-ui, sans-serif';
      const sLines = wrapTextLines(ctx, subtitle, leftW, 3);
      sLines.forEach((line) => {
        ctx.fillText(line, padX, cursorY);
        cursorY += 34;
      });

      // Price
      if (priceText) {
        cursorY += 18;
        ctx.fillStyle = palette.price;
        ctx.font = 'bold 40px ui-monospace, monospace';
        ctx.fillText(priceText, padX, cursorY);
        if (compareText) {
          const pw = ctx.measureText(priceText).width;
          ctx.fillStyle = palette.strike;
          ctx.font = '500 24px ui-monospace, monospace';
          const cx = padX + pw + 18;
          ctx.fillText(compareText, cx, cursorY);
          const cw = ctx.measureText(compareText).width;
          ctx.strokeStyle = palette.strike;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(cx, cursorY - 8);
          ctx.lineTo(cx + cw, cursorY - 8);
          ctx.stroke();
        }
        cursorY += 20;
      }

      // Highlight badge
      if (highlight) {
        cursorY += 14;
        ctx.font = '600 20px system-ui, sans-serif';
        const hw = Math.min(leftW, ctx.measureText(highlight).width + 36);
        ctx.fillStyle = palette.badgeBg;
        ctx.fillRect(padX, cursorY, hw, 44);
        ctx.fillStyle = palette.badgeText;
        ctx.fillText(wrapTextLines(ctx, highlight, hw - 24, 1)[0] || '', padX + 18, cursorY + 29);
        cursorY += 62;
      }

      // CTA button
      if (ctaText) {
        const ctaY = Math.min(H - footerH - 76, Math.max(cursorY + 12, H - footerH - 86));
        ctx.font = 'bold 22px system-ui, sans-serif';
        const cw = Math.min(leftW, ctx.measureText(ctaText).width + 52);
        ctx.fillStyle = palette.ctaBg;
        ctx.fillRect(padX, ctaY, cw, 56);
        ctx.fillStyle = palette.ctaText;
        ctx.fillText(wrapTextLines(ctx, ctaText, cw - 30, 1)[0] || '', padX + 26, ctaY + 36);
      }
    } else {
      // Vertical stacked layout for 1:1, 4:5, 9:16
      const contentW = W - padX * 2;
      let cursorY = isTall ? 84 : 58;

      if (showLogo) {
        if (logoImg) {
          const lh = isTall ? 66 : 54;
          const lw = (logoImg.width / logoImg.height) * lh;
          if (theme === 'clean') {
            ctx.fillStyle = '#0F2242';
            ctx.fillRect(padX, cursorY - 8, lw + 28, lh + 16);
            ctx.drawImage(logoImg, padX + 14, cursorY, lw, lh);
          } else {
            ctx.drawImage(logoImg, padX, cursorY, lw, lh);
          }
          cursorY += lh + (isTall ? 46 : 32);
        } else {
          ctx.fillStyle = palette.eyebrow;
          ctx.font = 'bold 34px Georgia, serif';
          ctx.fillText('Radena Digital', padX, cursorY + 34);
          cursorY += 64;
        }
      }

      // Featured image frame
      if (showImage && itemImg) {
        const imgH = isTall ? 560 : ratio === '4:5' ? 460 : 340;
        ctx.save();
        ctx.fillStyle = '#081120';
        ctx.fillRect(padX - 6, cursorY - 6, contentW + 12, imgH + 12);
        drawCoverImage(ctx, itemImg, padX, cursorY, contentW, imgH);
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 4;
        ctx.strokeRect(padX, cursorY, contentW, imgH);
        ctx.restore();
        cursorY += imgH + (isTall ? 56 : 40);
      } else {
        cursorY += 20;
      }

      // Eyebrow
      ctx.fillStyle = palette.eyebrow;
      ctx.font = `700 ${isTall ? 28 : 22}px system-ui, sans-serif`;
      ctx.fillText(eyebrow.toUpperCase(), padX, cursorY);
      cursorY += isTall ? 22 : 16;

      // Title
      ctx.fillStyle = palette.title;
      const titleFont = isTall ? 68 : ratio === '4:5' ? 58 : 48;
      ctx.font = `bold ${titleFont}px Georgia, serif`;
      const tLines = wrapTextLines(ctx, title, contentW, isTall ? 4 : 3);
      tLines.forEach((line) => {
        cursorY += titleFont + 12;
        ctx.fillText(line, padX, cursorY);
      });

      // Rule
      cursorY += 26;
      ctx.fillStyle = palette.accent;
      ctx.fillRect(padX, cursorY, 128, 6);
      cursorY += isTall ? 46 : 36;

      // Subtitle
      ctx.fillStyle = palette.body;
      const subFont = isTall ? 32 : 26;
      ctx.font = `400 ${subFont}px system-ui, sans-serif`;
      const sLines = wrapTextLines(ctx, subtitle, contentW, isTall ? 4 : 3);
      sLines.forEach((line) => {
        ctx.fillText(line, padX, cursorY);
        cursorY += subFont + 12;
      });

      // Price row
      if (priceText) {
        cursorY += isTall ? 26 : 16;
        ctx.fillStyle = palette.price;
        ctx.font = `bold ${isTall ? 56 : 44}px ui-monospace, monospace`;
        ctx.fillText(priceText, padX, cursorY + 12);
        if (compareText) {
          const pw = ctx.measureText(priceText).width;
          ctx.fillStyle = palette.strike;
          ctx.font = `500 ${isTall ? 34 : 28}px ui-monospace, monospace`;
          const cx = padX + pw + 22;
          ctx.fillText(compareText, cx, cursorY + 10);
          const cw = ctx.measureText(compareText).width;
          ctx.strokeStyle = palette.strike;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(cx, cursorY);
          ctx.lineTo(cx + cw, cursorY);
          ctx.stroke();
        }
        cursorY += isTall ? 52 : 38;
      }

      // Highlight badge
      if (highlight) {
        cursorY += isTall ? 26 : 16;
        ctx.font = `600 ${isTall ? 26 : 22}px system-ui, sans-serif`;
        const bh = isTall ? 56 : 48;
        const bw = Math.min(contentW, ctx.measureText(highlight).width + 44);
        ctx.fillStyle = palette.badgeBg;
        ctx.fillRect(padX, cursorY, bw, bh);
        ctx.fillStyle = palette.badgeText;
        ctx.fillText(
          wrapTextLines(ctx, highlight, bw - 28, 1)[0] || '',
          padX + 22,
          cursorY + bh / 2 + 8
        );
      }

      // CTA anchored neatly above footer
      if (ctaText) {
        const btnH = isTall ? 82 : 68;
        const btnY = H - footerH - btnH - (isTall ? 56 : 36);
        ctx.font = `bold ${isTall ? 30 : 25}px system-ui, sans-serif`;
        const btnW = Math.min(contentW, Math.max(contentW * 0.65, ctx.measureText(ctaText).width + 72));
        ctx.fillStyle = palette.ctaBg;
        ctx.fillRect(padX, btnY, btnW, btnH);
        ctx.fillStyle = palette.ctaText;
        const clippedCta = wrapTextLines(ctx, ctaText, btnW - 40, 1)[0] || '';
        const textW = ctx.measureText(clippedCta).width;
        ctx.fillText(clippedCta, padX + (btnW - textW) / 2, btnY + btnH / 2 + 9);
      }
    }

    // Footer bar
    ctx.fillStyle = palette.footerBg;
    ctx.fillRect(0, H - footerH, W, footerH);
    ctx.fillStyle = palette.footerText;
    ctx.font = `600 ${isWide ? 20 : 24}px ui-monospace, monospace`;
    ctx.fillText(footerText || 'Radena Digital', padX, H - footerH / 2 + 8);
    ctx.textAlign = 'right';
    ctx.fillStyle = palette.accent;
    ctx.fillText('radena.digital', W - padX, H - footerH / 2 + 8);
    ctx.textAlign = 'left';
  }, [
    compareText,
    ctaText,
    eyebrow,
    footerText,
    highlight,
    imageUrl,
    priceText,
    ratio,
    showImage,
    showLogo,
    subtitle,
    theme,
    title,
  ]);

  useEffect(() => {
    void drawPoster();
  }, [drawPoster]);

  const handleDownloadPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setDownloading(true);
    try {
      await drawPoster();
      canvas.toBlob((blob) => {
        if (!blob) {
          onNotify('Gagal mengekspor gambar PNG.', 'error');
          setDownloading(false);
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `promo-radena-${slugifyFile(title)}-${ratio.replace(':', 'x')}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        onNotify(`Gambar promosi (${ratio}) berhasil diunduh.`);
        setDownloading(false);
      }, 'image/png');
    } catch {
      onNotify('Gagal membuat file gambar PNG.', 'error');
      setDownloading(false);
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2200);
    } catch {
      onNotify('Gagal menyalin caption.', 'error');
    }
  };

  const handleRegenerateCaption = () => {
    setCaptionDirty(false);
    setCaption(
      buildCaption({
        platform,
        kind: sourceKind,
        title,
        subtitle,
        priceText,
        compareText,
        highlight,
        ctaText,
        whatsapp: settings.whatsappNumber || '',
        email: settings.contactEmail,
      })
    );
  };

  const activeRatioMeta = RATIO_OPTIONS.find((r) => r.key === ratio) || RATIO_OPTIONS[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
            Studio Promosi &amp; Caption
          </h2>
          <p className="text-sm text-[#64748B] mt-1 max-w-2xl">
            Buat gambar promosi tajam siap unggah dalam berbagai rasio (Feed, Portrait, Story/Reels, Banner) langsung dari produk, kelas, atau artikel Anda — lengkap dengan caption otomatis siap salin.
          </p>
        </div>
        <button
          type="button"
          disabled={downloading}
          onClick={() => void handleDownloadPng()}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <Download className="w-4 h-4" />
          {downloading ? 'Memproses...' : `Download PNG (${ratio})`}
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Controls Column */}
        <div className="xl:col-span-5 bg-white border border-[#D9E1EC] p-5 sm:p-6 space-y-5">
          {/* Source Picker */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-[#0F2242]">1. Sumber Konten</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  { key: 'product', label: 'Produk' },
                  { key: 'course', label: 'Kelas' },
                  { key: 'article', label: 'Artikel' },
                  { key: 'brand', label: 'Umum' },
                ] as Array<{ key: SourceKind; label: string }>
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setSourceKind(opt.key);
                    if (opt.key === 'product') setSelectedId(products[0]?.id || '');
                    if (opt.key === 'course') setSelectedId(courses[0]?.id || '');
                    if (opt.key === 'article') setSelectedId(articles[0]?.id || '');
                  }}
                  className={`py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                    sourceKind === opt.key
                      ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {sourceKind !== 'brand' && sourceList.length > 0 && (
              <select
                aria-label="Pilih item konten"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              >
                {sourceList.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Ratio Picker */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-[#0F2242]">2. Rasio Ukuran Gambar</p>
            <div className="grid grid-cols-2 gap-2">
              {RATIO_OPTIONS.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setRatio(r.key)}
                  className={`p-2.5 text-left border transition-colors cursor-pointer ${
                    ratio === r.key
                      ? 'bg-[#0F2242] text-white border-[#0F2242]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                  }`}
                >
                  <p className={`text-xs font-bold ${ratio === r.key ? 'text-[#FACC15]' : 'text-[#0F172A]'}`}>
                    {r.label}
                  </p>
                  <p className={`text-[11px] font-mono ${ratio === r.key ? 'text-[#CBD5E1]' : 'text-[#64748B]'}`}>
                    {r.desc} px
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Theme Picker */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-[#0F2242]">3. Gaya Warna</p>
            <div className="grid grid-cols-3 gap-2">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTheme(t.key)}
                  className={`px-2 py-2 text-xs font-semibold border flex items-center justify-center gap-1.5 cursor-pointer ${
                    theme === t.key
                      ? 'border-[#0F2242] bg-[#EEF2F7] text-[#0F2242]'
                      : 'border-[#CBD5E1] bg-white text-[#334155]'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-black/10"
                    style={{ backgroundColor: t.swatch }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{t.label.split(' ')[0]}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#334155]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showLogo}
                  onChange={(e) => setShowLogo(e.target.checked)}
                />
                Logo Radena
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showImage}
                  onChange={(e) => setShowImage(e.target.checked)}
                />
                Foto Item
              </label>
            </div>
          </div>

          {/* Editable Text Fields */}
          <div className="space-y-3 pt-2 border-t border-[#EEF2F7]">
            <p className="text-xs font-bold text-[#0F2242]">4. Sesuaikan Teks Poster</p>
            <div className="space-y-1">
              <label htmlFor="promo-eyebrow" className="text-[11px] font-semibold text-[#475569]">
                Label Atas
              </label>
              <input
                id="promo-eyebrow"
                type="text"
                value={eyebrow}
                onChange={(e) => setEyebrow(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="promo-title" className="text-[11px] font-semibold text-[#475569]">
                Judul Utama
              </label>
              <input
                id="promo-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="promo-sub" className="text-[11px] font-semibold text-[#475569]">
                Subjudul / Manfaat
              </label>
              <textarea
                id="promo-sub"
                rows={2}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="promo-price" className="text-[11px] font-semibold text-[#475569]">
                  Harga Promo
                </label>
                <input
                  id="promo-price"
                  type="text"
                  value={priceText}
                  onChange={(e) => setPriceText(e.target.value)}
                  placeholder="Rp 99.000"
                  className="w-full px-3 py-1.5 text-sm border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="promo-compare" className="text-[11px] font-semibold text-[#475569]">
                  Harga Coret
                </label>
                <input
                  id="promo-compare"
                  type="text"
                  value={compareText}
                  onChange={(e) => setCompareText(e.target.value)}
                  placeholder="Rp 199.000"
                  className="w-full px-3 py-1.5 text-sm border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="promo-badge" className="text-[11px] font-semibold text-[#475569]">
                Sorotan / Bonus
              </label>
              <input
                id="promo-badge"
                type="text"
                value={highlight}
                onChange={(e) => setHighlight(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="promo-cta" className="text-[11px] font-semibold text-[#475569]">
                Teks Tombol CTA
              </label>
              <input
                id="promo-cta"
                type="text"
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="promo-footer" className="text-[11px] font-semibold text-[#475569]">
                Kontak Footer
              </label>
              <input
                id="promo-footer"
                type="text"
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Preview & Caption Column */}
        <div className="xl:col-span-7 space-y-6">
          {/* Canvas Preview */}
          <div className="bg-white border border-[#D9E1EC] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F2242]">
                <ImagePlus className="w-4 h-4 text-[#1D4ED8]" />
                Pratinjau Poster · {activeRatioMeta.label}
              </span>
              <span className="font-mono">{activeRatioMeta.desc} px</span>
            </div>

            <div className="bg-[#EEF2F7] border border-[#CBD5E1] p-4 flex items-center justify-center">
              <canvas
                ref={canvasRef}
                className={`max-w-full shadow-lg bg-[#0F2242] ${
                  ratio === '9:16'
                    ? 'max-h-[560px] w-auto'
                    : ratio === '4:5'
                      ? 'max-h-[520px] w-auto'
                      : ratio === '1:1'
                        ? 'max-h-[460px] w-auto'
                        : 'w-full h-auto'
                }`}
              />
            </div>
          </div>

          {/* Caption Generator */}
          <div className="bg-white border border-[#D9E1EC] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-serif text-xl font-semibold text-[#0F172A]">
                  Caption Promosi Siap Pakai
                </h3>
                <p className="text-xs text-[#64748B]">
                  Otomatis menyesuaikan konten poster dan platform tujuan.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRegenerateCaption}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#CBD5E1] text-[#334155] hover:border-[#0F2242] hover:text-[#0F2242] self-start cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Buat Ulang
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {PLATFORM_OPTIONS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => {
                    setPlatform(p.key);
                    setCaptionDirty(false);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                    platform === p.key
                      ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <textarea
              aria-label="Caption promosi"
              rows={8}
              value={caption}
              onChange={(e) => {
                setCaption(e.target.value);
                setCaptionDirty(true);
              }}
              className="w-full p-3.5 text-sm bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] leading-relaxed focus:border-[#2563EB] focus:outline-none resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] font-mono text-[#64748B]">
                {caption.length} karakter
              </span>
              <button
                type="button"
                onClick={() => void handleCopyCaption()}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold bg-[#0F2242] text-[#FACC15] hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
              >
                {copiedCaption ? (
                  <>
                    <Check className="w-4 h-4" />
                    Caption Tersalin!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Salin Caption
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
