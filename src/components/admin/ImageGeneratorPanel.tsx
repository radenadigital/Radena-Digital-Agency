import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Save,
  Shuffle,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import type {
  Article,
  Course,
  CoursePrivate,
  Product,
  ProductAccess,
  ProductImageUpload,
} from '../../types/cms';
import type { ProductFormInput } from './ProductCmsPanel';
import type { CourseFormInput } from './CourseCmsPanel';
import type { ArticleFormInput } from './ArticleCmsPanel';
import { formatIDR, getYouTubeThumbnailUrl } from '../../lib/formatters';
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
  type ThumbnailTemplate,
} from '../../lib/thumbnailGenerator';

type GeneratorSource = 'product' | 'course' | 'article' | 'custom';

interface ImageGeneratorPanelProps {
  products: Product[];
  productAccessMap: Record<string, ProductAccess>;
  courses: Course[];
  coursePrivateMap: Record<string, CoursePrivate>;
  articles: Article[];
  canEdit: boolean;
  onSaveProduct: (data: ProductFormInput, existingId?: string) => Promise<void>;
  onSaveCourse: (data: CourseFormInput, existingId?: string) => Promise<void>;
  onSaveArticle: (data: ArticleFormInput, existingId?: string) => Promise<void>;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
}

function QuickVariationCard({
  options,
  label,
  active,
  onClick,
}: {
  options: ThumbnailRenderOptions;
  label: string;
  active: boolean;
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
      className={`text-left border p-1.5 transition-colors cursor-pointer bg-white ${
        active
          ? 'border-[#B91C1C] ring-2 ring-[#B91C1C]/30'
          : 'border-[#CBD5E1] hover:border-[#1D4ED8]'
      }`}
    >
      <canvas ref={ref} className="w-full h-auto block bg-[#0F2242]" />
      <p className="text-[11px] font-semibold text-[#334155] truncate px-1 pt-1.5">{label}</p>
    </button>
  );
}

export function ImageGeneratorPanel({
  products,
  productAccessMap,
  courses,
  coursePrivateMap,
  articles,
  canEdit,
  onSaveProduct,
  onSaveCourse,
  onSaveArticle,
  onNotify,
}: ImageGeneratorPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);

  const [source, setSource] = useState<GeneratorSource>(
    courses.length > 0 ? 'course' : products.length > 0 ? 'product' : 'custom'
  );
  const [selectedId, setSelectedId] = useState<string>(courses[0]?.id || products[0]?.id || '');
  const [variationSeed, setVariationSeed] = useState(0);
  const [savingToItem, setSavingToItem] = useState(false);
  const [justSavedId, setJustSavedId] = useState<string | null>(null);

  const [options, setOptions] = useState<ThumbnailRenderOptions>(() =>
    analyzeContentForThumbnail({
      kind: 'course',
      title: courses[0]?.title || products[0]?.title || 'Strategi Digital UMKM',
      category: courses[0]?.category || products[0]?.category || 'Digital Marketing',
      description: courses[0]?.shortDesc || products[0]?.shortDesc || '',
    })
  );

  const itemList = useMemo(() => {
    if (source === 'product') return products.map((p) => ({ id: p.id, label: p.title }));
    if (source === 'course') return courses.map((c) => ({ id: c.id, label: c.title }));
    if (source === 'article') return articles.map((a) => ({ id: a.id, label: a.title }));
    return [];
  }, [articles, courses, products, source]);

  const loadSelectedItem = (kind: GeneratorSource, id: string) => {
    if (kind === 'product') {
      const p = products.find((it) => it.id === id) || products[0];
      if (!p) return;
      if (p.id !== selectedId) setSelectedId(p.id);
      setOptions(
        analyzeContentForThumbnail({
          kind: 'product',
          title: p.title,
          category: p.category,
          description: p.shortDesc || p.description,
          metaText: 'Akses Instan · Radena Digital',
          priceText: p.price > 0 ? formatIDR(p.price) : undefined,
          comparePriceText:
            p.comparePrice && p.comparePrice > p.price ? formatIDR(p.comparePrice) : undefined,
          backgroundImageUrl:
            p.imageUrl && !p.imageUrl.startsWith('fs') ? p.imageUrl : undefined,
        })
      );
      return;
    }

    if (kind === 'course') {
      const c = courses.find((it) => it.id === id) || courses[0];
      if (!c) return;
      if (c.id !== selectedId) setSelectedId(c.id);
      const ytThumb = getYouTubeThumbnailUrl(c.previewYoutubeUrl || c.youtubeUrl);
      setOptions(
        analyzeContentForThumbnail({
          kind: 'course',
          title: c.title,
          category: c.category,
          description: c.shortDesc || c.description,
          metaText: `${c.instructor || 'Radena Digital'} · Level ${c.level}`,
          backgroundImageUrl:
            ytThumb || (c.imageUrl && !c.imageUrl.startsWith('fs') ? c.imageUrl : undefined),
        })
      );
      return;
    }

    if (kind === 'article') {
      const a = articles.find((it) => it.id === id) || articles[0];
      if (!a) return;
      if (a.id !== selectedId) setSelectedId(a.id);
      setOptions(
        analyzeContentForThumbnail({
          kind: 'article',
          title: a.title,
          category: a.category,
          description: a.excerpt || a.content,
          metaText: `${a.authorName} · ${a.readTimeMinutes} mnt baca`,
          backgroundImageUrl:
            a.imageUrl && !a.imageUrl.startsWith('fs') ? a.imageUrl : undefined,
        })
      );
    }
  };

  useEffect(() => {
    if (source === 'custom') return;
    loadSelectedItem(source, selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, selectedId]);

  useEffect(() => {
    if (!canvasRef.current) return;
    void renderThumbnailToCanvas(canvasRef.current, options);
  }, [options]);

  const variations = useMemo(() => {
    return [0, 1, 2, 3].map((idx) => {
      const opt = buildVariationOptions(options, variationSeed + idx);
      const label = THUMBNAIL_TEMPLATES.find((t) => t.id === opt.template)?.label || opt.template;
      return { opt, label };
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

  const handleShuffle = () => {
    const next = variationSeed + 1;
    setVariationSeed(next);
    setOptions(buildVariationOptions(options, next));
  };

  const handleBgUpload = (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Format foto latar harus JPG, PNG, atau WebP.', 'error');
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

  const handleDownload = async () => {
    if (!canvasRef.current) return;
    await renderThumbnailToCanvas(canvasRef.current, options);
    downloadCanvasAsPng(canvasRef.current, `${options.kind}-${options.title}-${options.ratio}`);
    onNotify('Gambar thumbnail PNG berhasil diunduh.');
  };

  const handleSaveDirectly = async () => {
    if (!canEdit || !canvasRef.current || source === 'custom') return;
    setSavingToItem(true);
    try {
      await renderThumbnailToCanvas(canvasRef.current, options);
      const upload: ProductImageUpload = await canvasToCompressedUpload(
        canvasRef.current,
        `${source}-${options.title}`
      );

      if (source === 'product') {
        const p = products.find((it) => it.id === selectedId);
        if (!p) throw new Error('Produk tidak ditemukan.');
        const access = productAccessMap[p.id];
        await onSaveProduct(
          {
            title: p.title,
            slug: p.slug,
            category: p.category,
            price: p.price,
            comparePrice: p.comparePrice,
            stock: p.stock,
            shortDesc: p.shortDesc,
            description: p.description,
            imageUrl: p.imageUrl,
            imageUpload: upload,
            featured: p.featured,
            status: p.status,
            accessUrl: access?.accessUrl || '',
            accessNote: access?.accessNote || '',
          },
          p.id
        );
        setJustSavedId(p.id);
        window.setTimeout(() => setJustSavedId(null), 2600);
        return;
      }

      if (source === 'course') {
        const c = courses.find((it) => it.id === selectedId);
        if (!c) throw new Error('Kelas tidak ditemukan.');
        const priv = coursePrivateMap[c.id];
        await onSaveCourse(
          {
            title: c.title,
            slug: c.slug,
            category: c.category,
            level: c.level,
            instructor: c.instructor,
            duration: c.duration || '',
            youtubeUrl: priv?.youtubeUrl || c.youtubeUrl || '',
            allowPreview: Boolean(c.previewYoutubeUrl && (!c.lessonCount || c.lessonCount === 0)),
            shortDesc: c.shortDesc,
            description: c.description,
            imageUrl: c.imageUrl,
            imageUpload: upload,
            featured: c.featured,
            status: c.status,
          },
          c.id
        );
        setJustSavedId(c.id);
        window.setTimeout(() => setJustSavedId(null), 2600);
        return;
      }

      if (source === 'article') {
        const a = articles.find((it) => it.id === selectedId);
        if (!a) throw new Error('Artikel tidak ditemukan.');
        await onSaveArticle(
          {
            title: a.title,
            slug: a.slug,
            category: a.category,
            excerpt: a.excerpt,
            content: a.content,
            imageUrl: a.imageUrl,
            imageUpload: upload,
            authorName: a.authorName,
            readTimeMinutes: a.readTimeMinutes,
            featured: a.featured,
            status: a.status,
          },
          a.id
        );
        setJustSavedId(a.id);
        window.setTimeout(() => setJustSavedId(null), 2600);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan thumbnail.', 'error');
    } finally {
      setSavingToItem(false);
    }
  };

  const sourceLabel =
    source === 'product'
      ? 'Produk'
      : source === 'course'
        ? 'Kelas'
        : source === 'article'
          ? 'Artikel'
          : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A] flex items-center gap-2.5">
            <Wand2 className="w-6 h-6 text-[#B91C1C]" />
            Generator Gambar Produk &amp; Kelas
          </h2>
          <p className="text-sm text-[#64748B] mt-1 max-w-2xl">
            Buat thumbnail tajam otomatis menyesuaikan judul, kategori, dan isi konten — 100% gratis tanpa API key berbayar, teks Bahasa Indonesia selalu rapi, dan bisa langsung diterapkan ke produk atau kelas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void handleDownload()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Unduh PNG
          </button>
          {canEdit && source !== 'custom' && selectedId && (
            <button
              type="button"
              disabled={savingToItem}
              onClick={() => void handleSaveDirectly()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {justSavedId === selectedId ? (
                <>
                  <Check className="w-4 h-4" />
                  Tersimpan!
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  {savingToItem ? 'Menyimpan...' : `Terapkan ke ${sourceLabel}`}
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Controls Column */}
        <div className="xl:col-span-5 bg-white border border-[#D9E1EC] p-5 space-y-5">
          {/* Step 1: Pick item */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold text-[#0F2242]">1. Pilih Sumber Judul &amp; Konten</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  ['course', 'Kelas'],
                  ['product', 'Produk'],
                  ['article', 'Artikel'],
                  ['custom', 'Kustom'],
                ] as Array<[GeneratorSource, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setSource(key);
                    if (key === 'product') setSelectedId(products[0]?.id || '');
                    if (key === 'course') setSelectedId(courses[0]?.id || '');
                    if (key === 'article') setSelectedId(articles[0]?.id || '');
                  }}
                  className={`py-2 text-xs font-semibold border cursor-pointer transition-colors ${
                    source === key
                      ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {source !== 'custom' && itemList.length > 0 && (
              <select
                aria-label="Pilih item konten"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              >
                {itemList.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.label}
                  </option>
                ))}
              </select>
            )}

            <div className="flex flex-wrap gap-2 pt-0.5">
              <button
                type="button"
                onClick={() =>
                  source === 'custom'
                    ? setOptions(
                        analyzeContentForThumbnail({
                          kind: options.kind,
                          title: options.title,
                          category: options.tagText,
                          description: options.subtitle,
                          metaText: options.metaText,
                          priceText: options.priceText,
                          comparePriceText: options.comparePriceText,
                          backgroundImageUrl: options.backgroundImageUrl,
                        })
                      )
                    : loadSelectedItem(source, selectedId)
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Deteksi Ulang Tema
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
          </div>

          {/* Step 2: Ratio & Template */}
          <div className="space-y-2.5 pt-3 border-t border-[#EEF2F7]">
            <p className="text-xs font-bold text-[#0F2242]">2. Rasio &amp; Template Visual</p>
            <div className="grid grid-cols-3 gap-1.5">
              {THUMBNAIL_RATIOS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setOptions((prev) => ({ ...prev, ratio: r.id as ThumbnailRatio }))}
                  className={`py-2 px-1 text-center border cursor-pointer ${
                    options.ratio === r.id
                      ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                  }`}
                >
                  <p className="text-xs font-bold">{r.label}</p>
                  <p className="text-[10px] opacity-80 font-mono">{r.desc}</p>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {THUMBNAIL_TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() =>
                    setOptions((prev) => ({
                      ...prev,
                      template: t.id as ThumbnailTemplate,
                      palette:
                        t.id === 'studio-light'
                          ? 'slate-clean'
                          : prev.palette === 'slate-clean'
                            ? 'radena-navy'
                            : prev.palette,
                    }))
                  }
                  className={`p-2 text-left border cursor-pointer ${
                    options.template === t.id
                      ? 'bg-[#0F2242] text-white border-[#0F2242]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                  }`}
                >
                  <p className={`text-xs font-bold ${options.template === t.id ? 'text-[#FACC15]' : 'text-[#0F172A]'}`}>
                    {t.label}
                  </p>
                  <p className={`text-[10px] truncate ${options.template === t.id ? 'text-[#CBD5E1]' : 'text-[#64748B]'}`}>
                    {t.desc}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Step 3: Color & Motif */}
          <div className="space-y-2.5 pt-3 border-t border-[#EEF2F7]">
            <p className="text-xs font-bold text-[#0F2242]">3. Warna &amp; Ilustrasi Topik</p>
            {options.template !== 'studio-light' && (
              <div className="grid grid-cols-3 gap-1.5">
                {THUMBNAIL_PALETTES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setOptions((prev) => ({ ...prev, palette: p.id as ThumbnailPaletteId }))
                    }
                    className={`px-2 py-2 text-[11px] font-semibold border flex items-center gap-1.5 cursor-pointer ${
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
            )}
            <select
              aria-label="Pilih ilustrasi topik"
              value={options.motif}
              onChange={(e) =>
                setOptions((prev) => ({ ...prev, motif: e.target.value as ThumbnailMotifId }))
              }
              className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
            >
              {THUMBNAIL_MOTIFS.map((m) => (
                <option key={m.id} value={m.id}>
                  Ilustrasi: {m.label}
                </option>
              ))}
            </select>

            {options.template === 'photo-overlay' && (
              <div className="bg-[#EFF6FF] border border-[#BFDBFE] p-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-[#1E3A8A]">Foto Latar (opsional)</p>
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
                  Upload Foto
                </button>
              </div>
            )}
          </div>

          {/* Step 4: Copy */}
          <div className="space-y-2.5 pt-3 border-t border-[#EEF2F7]">
            <p className="text-xs font-bold text-[#0F2242]">4. Sesuaikan Teks</p>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#475569] mb-1">Badge Atas</label>
                <input
                  type="text"
                  maxLength={28}
                  value={options.badge}
                  onChange={(e) => setOptions((prev) => ({ ...prev, badge: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#475569] mb-1">Label Kartu</label>
                <input
                  type="text"
                  maxLength={28}
                  value={options.tagText}
                  onChange={(e) => setOptions((prev) => ({ ...prev, tagText: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#475569] mb-1">Judul Utama</label>
              <input
                type="text"
                maxLength={100}
                value={options.title}
                onChange={(e) => setOptions((prev) => ({ ...prev, title: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#475569] mb-1">Subjudul / Manfaat</label>
              <textarea
                rows={2}
                maxLength={160}
                value={options.subtitle}
                onChange={(e) => setOptions((prev) => ({ ...prev, subtitle: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#475569] mb-1">Harga (opsional)</label>
                <input
                  type="text"
                  maxLength={24}
                  value={options.priceText || ''}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, priceText: e.target.value || undefined }))
                  }
                  placeholder="Rp 99.000"
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#475569] mb-1">Footer Info</label>
                <input
                  type="text"
                  maxLength={48}
                  value={options.metaText}
                  onChange={(e) => setOptions((prev) => ({ ...prev, metaText: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#334155]">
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
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, showPattern: e.target.checked }))
                  }
                />
                Grid Halus
              </label>
            </div>
          </div>
        </div>

        {/* Preview Column */}
        <div className="xl:col-span-7 space-y-5">
          <div className="bg-white border border-[#D9E1EC] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#0F2242] inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#1D4ED8]" />
                Pratinjau Thumbnail · {THUMBNAIL_RATIOS.find((r) => r.id === options.ratio)?.label}
              </span>
              <span className="font-mono text-[#64748B]">
                {THUMBNAIL_RATIOS.find((r) => r.id === options.ratio)?.desc} px
              </span>
            </div>
            <div className="bg-[#EEF2F7] border border-[#CBD5E1] p-3 flex items-center justify-center">
              <canvas
                ref={canvasRef}
                className="w-full h-auto max-h-[480px] object-contain shadow-lg bg-[#0F2242]"
              />
            </div>
            {source !== 'custom' && canEdit && (
              <p className="text-[11px] text-[#64748B]">
                Klik <strong>Terapkan ke {sourceLabel}</strong> untuk langsung mengganti gambar {sourceLabel.toLowerCase()} ini (otomatis dikompres WebP/JPEG ringan).
              </p>
            )}
          </div>

          <div className="bg-white border border-[#D9E1EC] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#0F2242]">4 Variasi Cepat — Klik untuk Memilih</p>
              <button
                type="button"
                onClick={handleShuffle}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                <Shuffle className="w-3 h-3" />
                Variasi Lain
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {variations.map((v, idx) => (
                <QuickVariationCard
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
  );
}
