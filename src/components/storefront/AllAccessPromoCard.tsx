import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  X,
  ZoomIn,
} from 'lucide-react';
import type { AppView } from '../../types/cms';
import { ASSET_IMAGES } from '../../lib/seedData';
import { SafeImage } from '../common/SafeImage';

interface AllAccessPromoCardProps {
  courseCount?: number;
  onNavigate: (view: AppView) => void;
}

const ALL_ACCESS_ITEMS = [
  '2.900+ Aset Digital Plus',
  '20+ Extra Bonus',
  'Pustaka 400+ Prompt AI',
  '60+ Bank Hook',
  '4.700+ Direktori AI',
  '300+ Tools Produktivitas & SEO',
  'Seluruh eCourse',
  'Update Produk',
] as const;

const PROMO_CAPTION = [
  '1× Beli Produk Apapun di Radena Digital, Buka SEMUA Akses! 🚀',
  '',
  'Sekali transaksi, kamu langsung mendapatkan:',
  '✅ 2.900+ Aset Digital Plus',
  '✅ 20+ Extra Bonus',
  '✅ Pustaka 400+ Prompt AI',
  '✅ 60+ Bank Hook',
  '✅ 4.700+ Direktori AI',
  '✅ 300+ Tools Produktivitas & SEO',
  '✅ Seluruh eCourse',
  '✅ Update Produk',
  '',
  'Cek sekarang di: https://mesindigital.web.id',
].join('\n');

const PROMO_DOWNLOAD_FILENAME = 'promo-all-access-radena-digital.jpg';

export function AllAccessPromoCard({ courseCount = 0, onNavigate }: AllAccessPromoCardProps) {
  const [zoomOpen, setZoomOpen] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<'idle' | 'done' | 'error'>('idle');

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(PROMO_CAPTION);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2200);
    } catch {
      setCopiedCaption(false);
    }
  };

  const handleDownloadPoster = async () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadStatus('idle');
    try {
      const resp = await fetch(`${ASSET_IMAGES.promoAllAccess}?v=2`, { cache: 'no-store' });
      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (!resp.ok || !contentType.startsWith('image/')) {
        throw new Error('Respons bukan file gambar yang valid.');
      }
      const blob = await resp.blob();
      if (!blob.type.startsWith('image/') || blob.size < 10_000) {
        throw new Error('File gambar tidak lengkap.');
      }
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = PROMO_DOWNLOAD_FILENAME;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      setDownloadStatus('done');
      window.setTimeout(() => setDownloadStatus('idle'), 2500);
    } catch {
      setDownloadStatus('error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div className="bg-[#0F2242] text-white border border-[#2563EB]/40 overflow-hidden">
        <div className="triad-rule w-full" aria-hidden="true" />
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
          {/* Copy Column */}
          <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-bold tracking-wider uppercase text-[#FACC15]">
                1× Beli · All-Access Pass
              </p>
              <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-white leading-snug">
                1× Beli Produk Apapun di Radena Digital, Dapat Seluruh Akses!
              </h3>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">
                Begitu satu pesanan produk Anda berstatus Dibayar atau Selesai, seluruh ekosistem aset{courseCount > 0 ? `, ${courseCount} kelas video` : ''}, dan tools premium langsung terbuka di Dashboard Anda.
              </p>
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-sm text-[#F1F5F9]">
              {ALL_ACCESS_ITEMS.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5" />
                  <span className="leading-snug">{item}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] transition-colors whitespace-nowrap cursor-pointer"
              >
                Pilih Produk Sekarang
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold border border-[#93C5FD]/60 text-white hover:bg-[#163366] transition-colors whitespace-nowrap cursor-pointer"
              >
                Daftar Gratis Dulu
              </button>
            </div>

            <div className="pt-3 border-t border-[#2563EB]/40 flex flex-wrap items-center gap-4 text-xs text-[#CBD5E1]">
              <a
                href="https://mesindigital.web.id"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#FACC15] hover:text-[#FDE047] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                mesindigital.web.id
              </a>
              <button
                type="button"
                onClick={handleCopyCaption}
                className="inline-flex items-center gap-1.5 font-medium text-[#E2E8F0] hover:text-[#FACC15] transition-colors cursor-pointer"
              >
                {copiedCaption ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                    <span className="text-[#4ADE80]">Caption Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Caption Promosi</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Visual Poster Column */}
          <div className="lg:col-span-6 p-5 sm:p-7 lg:p-8 bg-[#0A1628]/60 border-t lg:border-t-0 lg:border-l border-[#2563EB]/30 space-y-3">
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              aria-label="Perbesar poster promosi Radena Digital"
              className="group relative block w-full overflow-hidden border border-[#FACC15]/30 hover:border-[#FACC15] transition-colors cursor-zoom-in"
            >
              <SafeImage
                src={`${ASSET_IMAGES.promoAllAccess}?v=2`}
                alt="Poster Promosi Radena Digital: 1x Beli Produk Apapun dapat seluruh akses 2.900+ Aset Digital Plus, 20+ Extra Bonus, 400+ Pustaka Prompt AI, 60+ Bank Hook, 4.700+ Direktori AI, 300+ Tools Produktivitas & SEO, Seluruh eCourse, Update Produk"
                className="w-full h-auto object-cover block"
              />
              <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0A1628]/85 text-[#FACC15] text-[11px] font-semibold border border-[#FACC15]/40 opacity-90 group-hover:opacity-100 transition-opacity">
                <ZoomIn className="w-3.5 h-3.5" />
                Perbesar
              </span>
            </button>

            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-[#94A3B8]">
                {downloadStatus === 'error'
                  ? 'Gagal mengunduh. Coba klik kanan → Simpan gambar.'
                  : 'Poster promosi siap pakai (JPG 1200×896)'}
              </span>
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadPoster}
                className="inline-flex items-center gap-1.5 font-semibold text-[#FACC15] hover:text-[#FDE047] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                {downloadStatus === 'done' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                    <span className="text-[#4ADE80]">Terunduh</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>{downloading ? 'Mengunduh...' : 'Unduh Gambar'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {zoomOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pratinjau Poster Promosi Radena Digital"
            onClick={() => setZoomOpen(false)}
            className="fixed inset-0 z-[100] bg-[#0A1628]/90 backdrop-blur-sm p-4 sm:p-8 flex items-center justify-center"
          >
            <div className="relative max-w-4xl w-full space-y-3" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between text-white">
                <span className="text-xs font-semibold text-[#FACC15]">
                  Poster Promosi — Radena Digital All-Access Pass
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={downloading}
                    onClick={handleDownloadPoster}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{downloading ? 'Mengunduh...' : downloadStatus === 'done' ? 'Terunduh' : 'Unduh'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomOpen(false)}
                    aria-label="Tutup pratinjau gambar"
                    className="p-1.5 text-[#CBD5E1] hover:text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <img
                src={`${ASSET_IMAGES.promoAllAccess}?v=2`}
                alt="Poster Promosi Radena Digital All-Access Pass"
                className="w-full h-auto max-h-[82vh] object-contain border border-[#2563EB]/50 bg-[#01174D]"
              />
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
