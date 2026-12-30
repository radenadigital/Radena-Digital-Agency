import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Shuffle, Sparkles, Upload, Wand2, X } from 'lucide-react';
import type { ProductImageUpload } from '../../types/cms';
import {
  THUMBNAIL_MOTIFS,
  THUMBNAIL_PALETTES,
  THUMBNAIL_RATIOS,
  THUMBNAIL_TEMPLATES,
  analyzeContentForThumbnail,
  buildVariationOptions,
  canvasToCompressedUpload,
  downloadCanvasAsPng,
  renderThumbnailToCanvas,
  type ThumbnailMotifId,
  type ThumbnailPaletteId,
  type ThumbnailRatio,
  type ThumbnailRenderOptions,
  type ThumbnailTargetKind,
  type ThumbnailTemplate,
} from '../../lib/thumbnailGenerator';

export interface ThumbnailGeneratorContext {
  kind: ThumbnailTargetKind;
  title: string;
  category?: string;
  description?: string;
  metaText?: string;
  priceText?: string;
  comparePriceText?: string;
  defaultRatio?: ThumbnailRatio;
  backgroundImageUrl?: string;
}

interface ThumbnailGeneratorModalProps {
  open: boolean;
  context: ThumbnailGeneratorContext;
  onClose: () => void;
  onApply: (upload: ProductImageUpload) => void;
}

function VariationMiniPreview({
  options,
  active,
  label,
  onClick,
}: {
  options: ThumbnailRenderOptions;
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    void renderThumbnailToCanvas(ref.current, options);
  }, [options]);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left border p-1 transition-colors cursor-pointer bg-white ${
        active ? 'border-[#B91C1C] ring-2 ring-[#B91C1C]/30' : 'border-[#CBD5E1] hover:border-[#1D4ED8]'
      }`}
    >
      <canvas ref={ref} className="w-full h-auto block bg-[#0F2242]" />
      <p className="text-[10px] font-semibold text-[#334155] truncate px-1 pt-1 pb-0.5">{label}</p>
    </button>
  );
}

export function ThumbnailGeneratorModal({
  open,
  context,
  onClose,
  onApply,
}: ThumbnailGeneratorModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);
  const [options, setOptions] = useState<ThumbnailRenderOptions>(() => ({
    ...analyzeContentForThumbnail(context),
    ratio: context.defaultRatio || (context.kind === 'product' ? '4:3' : '16:9'),
  }));
  const [variationSeed, setVariationSeed] = useState(0);
  const [applying, setApplying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Re-initialize from latest form context whenever modal opens
  useEffect(() => {
    if (!open) return;
    const base = analyzeContentForThumbnail(context);
    setOptions({
      ...base,
      ratio: context.defaultRatio || base.ratio,
    });
    setVariationSeed(0);
    setErrorMsg('');
  }, [
    open,
    context.kind,
    context.title,
    context.category,
    context.description,
    context.metaText,
    context.priceText,
    context.comparePriceText,
    context.defaultRatio,
    context.backgroundImageUrl,
  ]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    void renderThumbnailToCanvas(canvasRef.current, options);
  }, [open, options]);

  const quickVariations = useMemo(() => {
    return [0, 1, 2, 3].map((i) => {
      const opt = buildVariationOptions(options, variationSeed + i);
      const tplLabel = THUMBNAIL_TEMPLATES.find((t) => t.id === opt.template)?.label || opt.template;
      return { opt, label: tplLabel };
    });
  }, [
    options.title,
    options.subtitle,
    options.badge,
    options.motif,
    options.ratio,
    options.metaText,
    options.tagText,
    options.priceText,
    options.comparePriceText,
    options.showLogo,
    options.showPattern,
    variationSeed,
  ]);

  if (!open) return null;

  const handleAutoDetect = () => {
    const fresh = analyzeContentForThumbnail(context);
    setOptions({ ...fresh, ratio: options.ratio });
  };

  const handleShuffle = () => {
    const nextSeed = variationSeed + 1;
    setVariationSeed(nextSeed);
    setOptions(buildVariationOptions(options, nextSeed));
  };

  const handleBgUpload = (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Pilih file gambar JPG, PNG, atau WebP.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setOptions((prev) => ({
          ...prev,
          template: 'photo-overlay',
          backgroundImageUrl: reader.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
    if (bgInputRef.current) bgInputRef.current.value = '';
  };

  const handleApply = async () => {
    if (!canvasRef.current) return;
    setErrorMsg('');
    setApplying(true);
    try {
      await renderThumbnailToCanvas(canvasRef.current, options);
      const upload = await canvasToCompressedUpload(
        canvasRef.current,
        `${options.kind}-${options.title}`
      );
      onApply(upload);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat gambar.');
    } finally {
      setApplying(false);
    }
  };

  const handleDownload = async () => {
    if (!canvasRef.current) return;
    await renderThumbnailToCanvas(canvasRef.current, options);
    downloadCanvasAsPng(canvasRef.current, `${options.kind}-${options.title}-${options.ratio}`);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-[#0A1628]/80 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Generator Thumbnail Otomatis"
    >
      <div className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="triad-rule w-full shrink-0" aria-hidden="true" />
        <div className="px-5 py-3.5 bg-[#0F2242] text-white flex items-center justify-between gap-3 border-b border-[#2563EB]/30 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Wand2 className="w-5 h-5 text-[#FACC15] shrink-0" />
            <div className="min-w-0">
              <h3 className="font-serif text-lg sm:text-xl font-semibold truncate">
                Generator Gambar Otomatis (Gratis)
              </h3>
              <p className="text-[11px] text-[#CBD5E1] truncate">
                Menyesuaikan judul, kategori &amp; isi konten · Tanpa API key berbayar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup generator gambar"
            className="p-1 text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Controls */}
            <div className="lg:col-span-5 space-y-4 bg-white border border-[#D9E1EC] p-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoDetect}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Auto-Sesuaikan Konten
                </button>
                <button
                  type="button"
                  onClick={handleShuffle}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[#CBD5E1] text-[#334155] hover:border-[#0F2242] hover:text-[#0F2242] transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Acak Gaya
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {THUMBNAIL_RATIOS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setOptions((prev) => ({ ...prev, ratio: r.id as ThumbnailRatio }))}
                    className={`py-1.5 px-2 text-center border text-[11px] font-semibold cursor-pointer ${
                      options.ratio === r.id
                        ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                        : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-[#0F2242]">Template Desain</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {THUMBNAIL_TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setOptions((prev) => ({
                          ...prev,
                          template: t.id as ThumbnailTemplate,
                          palette: t.id === 'studio-light' ? 'slate-clean' : prev.palette === 'slate-clean' ? 'radena-navy' : prev.palette,
                        }))
                      }
                      className={`p-2 text-left border cursor-pointer ${
                        options.template === t.id
                          ? 'bg-[#0F2242] text-white border-[#0F2242]'
                          : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                      }`}
                    >
                      <p className={`text-[11px] font-bold ${options.template === t.id ? 'text-[#FACC15]' : 'text-[#0F172A]'}`}>
                        {t.label}
                      </p>
                      <p className={`text-[10px] truncate ${options.template === t.id ? 'text-[#CBD5E1]' : 'text-[#64748B]'}`}>
                        {t.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {options.template !== 'studio-light' && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-[#0F2242]">Palet Warna</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {THUMBNAIL_PALETTES.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          setOptions((prev) => ({ ...prev, palette: p.id as ThumbnailPaletteId }))
                        }
                        className={`px-2 py-1.5 text-[11px] font-semibold border flex items-center gap-1.5 cursor-pointer ${
                          options.palette === p.id
                            ? 'border-[#0F2242] bg-[#EEF2F7] text-[#0F2242]'
                            : 'border-[#CBD5E1] bg-white text-[#334155]'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                          style={{ backgroundColor: p.swatch }}
                        />
                        <span className="truncate">{p.label.split(' ')[0]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#0F2242]">Ilustrasi Topik</label>
                  <select
                    value={options.motif}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, motif: e.target.value as ThumbnailMotifId }))
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  >
                    {THUMBNAIL_MOTIFS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#0F2242]">Badge Atas</label>
                  <input
                    type="text"
                    maxLength={28}
                    value={options.badge}
                    onChange={(e) => setOptions((prev) => ({ ...prev, badge: e.target.value }))}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#0F2242]">Judul di Gambar</label>
                <input
                  type="text"
                  maxLength={90}
                  value={options.title}
                  onChange={(e) => setOptions((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#0F2242]">Subjudul Ringkas</label>
                <textarea
                  rows={2}
                  maxLength={140}
                  value={options.subtitle}
                  onChange={(e) => setOptions((prev) => ({ ...prev, subtitle: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              {options.template === 'photo-overlay' && (
                <div className="space-y-1.5 bg-[#EFF6FF] border border-[#BFDBFE] p-2.5">
                  <p className="text-[11px] font-semibold text-[#1E3A8A]">Foto Latar (Opsional)</p>
                  <input
                    ref={bgInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleBgUpload(e.target.files?.[0])}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => bgInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-[#0F2242] text-[#FACC15] cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    Pilih Foto Latar
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#334155]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={options.showLogo}
                    onChange={(e) => setOptions((prev) => ({ ...prev, showLogo: e.target.checked }))}
                  />
                  Logo Radena
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={options.showPattern}
                    onChange={(e) => setOptions((prev) => ({ ...prev, showPattern: e.target.checked }))}
                  />
                  Pola Grid Halus
                </label>
              </div>
            </div>

            {/* Live Canvas Preview */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white border border-[#D9E1EC] p-4 space-y-3">
                <div className="flex items-center justify-between text-xs text-[#64748B]">
                  <span className="font-semibold text-[#0F2242]">Pratinjau Hasil</span>
                  <span className="font-mono">
                    {THUMBNAIL_RATIOS.find((r) => r.id === options.ratio)?.desc} px
                  </span>
                </div>
                <div className="bg-[#EEF2F7] border border-[#CBD5E1] p-2.5 flex items-center justify-center">
                  <canvas ref={canvasRef} className="w-full h-auto max-h-[420px] object-contain shadow-md bg-[#0F2242]" />
                </div>
                {errorMsg && (
                  <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2">
                    {errorMsg}
                  </p>
                )}
              </div>

              {/* 4 quick variations */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#0F2242]">Pilih Cepat Variasi Lain</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {quickVariations.map((v, idx) => (
                    <VariationMiniPreview
                      key={`${v.opt.template}-${v.opt.palette}-${idx}`}
                      options={v.opt}
                      label={v.label}
                      active={options.template === v.opt.template && options.palette === v.opt.palette}
                      onClick={() => setOptions(v.opt)}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-white border-t border-[#D9E1EC] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => void handleDownload()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh PNG
          </button>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium border border-[#CBD5E1] text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={applying}
              onClick={() => void handleApply()}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {applying ? 'Menerapkan...' : 'Pakai Gambar Ini'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
