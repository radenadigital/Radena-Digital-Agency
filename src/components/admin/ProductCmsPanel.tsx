import { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Download, Image as ImageIcon, Link2, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import type { Product, ProductAccess, ProductImageUpload, PublishStatus } from '../../types/cms';
import { ASSET_IMAGES, IMAGE_PRESET_OPTIONS, PRODUCT_CATEGORY_SUGGESTIONS } from '../../lib/seedData';
import { formatIDR, isSafeExternalHttpsUrl, isSafeImageUrl, slugifyClient } from '../../lib/formatters';
import { formatFileSize } from '../../lib/paymentProof';
import { compressProductImage, isProductImageRef } from '../../lib/productImage';
import { SafeImage } from '../common/SafeImage';

export interface ProductFormInput {
  title: string;
  slug: string;
  category: string;
  price: number;
  comparePrice?: number;
  stock: number;
  shortDesc: string;
  description: string;
  imageUrl: string;
  imageUpload?: ProductImageUpload | null;
  featured: boolean;
  status: PublishStatus;
  accessUrl: string;
  accessNote: string;
}

type ImageInputMode = 'upload' | 'url' | 'preset';

interface ProductCmsPanelProps {
  products: Product[];
  productAccessMap: Record<string, ProductAccess>;
  canEdit: boolean;
  isAdmin: boolean;
  onSave: (data: ProductFormInput, existingId?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onToggleStatus: (product: Product) => Promise<void>;
  onMoveProduct: (productId: string, direction: 'up' | 'down') => Promise<void>;
  onImportFlagshipCatalog: () => Promise<void>;
}

const EMPTY_FORM: ProductFormInput = {
  title: '',
  slug: '',
  category: 'E-Book Interaktif',
  price: 149000,
  comparePrice: undefined,
  stock: 100,
  shortDesc: '',
  description: '',
  imageUrl: ASSET_IMAGES.uiSystem,
  featured: false,
  status: 'published',
  accessUrl: '',
  accessNote: '',
};

export function ProductCmsPanel({
  products,
  productAccessMap,
  canEdit,
  isAdmin,
  onSave,
  onDelete,
  onToggleStatus,
  onMoveProduct,
  onImportFlagshipCatalog,
}: ProductCmsPanelProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PublishStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState<ProductFormInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [imageMode, setImageMode] = useState<ImageInputMode>('preset');
  const [imageUpload, setImageUpload] = useState<ProductImageUpload | null>(null);
  const [compressingImage, setCompressingImage] = useState(false);
  const [imageError, setImageError] = useState('');
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isFiltering = statusFilter !== 'all' || search.trim().length > 0;

  const handleMove = async (productId: string, direction: 'up' | 'down') => {
    if (reorderingId || isFiltering) return;
    setReorderingId(productId);
    try {
      await onMoveProduct(productId, direction);
    } finally {
      setReorderingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchStatus = statusFilter === 'all' || p.status === statusFilter;
      const matchQ = !q || p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [products, search, statusFilter]);

  const openCreate = () => {
    setEditingId(undefined);
    setForm(EMPTY_FORM);
    setImageMode('upload');
    setImageUpload(null);
    setImageError('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    const access = productAccessMap[p.id];
    setEditingId(p.id);
    setForm({
      title: p.title,
      slug: p.slug,
      category: p.category,
      price: p.price,
      comparePrice: p.comparePrice,
      stock: p.stock,
      shortDesc: p.shortDesc,
      description: p.description,
      imageUrl: p.imageUrl,
      featured: p.featured,
      status: p.status,
      accessUrl: access?.accessUrl || '',
      accessNote: access?.accessNote || '',
    });
    setImageUpload(null);
    setImageError('');
    if (isProductImageRef(p.imageUrl)) {
      setImageMode('upload');
    } else if (IMAGE_PRESET_OPTIONS.some((o) => o.url === p.imageUrl)) {
      setImageMode('preset');
    } else {
      setImageMode('url');
    }
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleImageFile = async (file?: File | null) => {
    if (!file) return;
    setImageError('');
    setCompressingImage(true);
    try {
      const compressed = await compressProductImage(file);
      setImageUpload(compressed);
      setImageMode('upload');
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    } finally {
      setCompressingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAutoSlug = async (title: string) => {
    try {
      const resp = await fetch('/api/cms/slugify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as { slug?: string };
        if (json.slug) {
          setForm((prev) => ({ ...prev, slug: json.slug || prev.slug }));
          return;
        }
      }
    } catch {
      // Fallback client slugify
    }
    setForm((prev) => ({ ...prev, slug: slugifyClient(title) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const finalSlug = slugifyClient(form.slug || form.title);
    if (form.title.trim().length < 2) {
      setErrorMsg('Nama produk minimal 2 karakter.');
      return;
    }
    if (finalSlug.length < 2) {
      setErrorMsg('Slug URL produk tidak valid.');
      return;
    }
    if (form.shortDesc.trim().length < 4 || form.description.trim().length < 4) {
      setErrorMsg('Ringkasan dan deskripsi produk wajib diisi.');
      return;
    }
    if (!isSafeExternalHttpsUrl(form.accessUrl)) {
      setErrorMsg('Tautan akses produk wajib diawali dengan https:// (maks. 500 karakter).');
      return;
    }

    if (!imageUpload && form.imageUrl.trim() && !isProductImageRef(form.imageUrl) && !isSafeImageUrl(form.imageUrl.trim())) {
      setErrorMsg('Link gambar tidak valid. Gunakan URL yang diawali https:// atau pilih Upload Gambar.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          ...form,
          title: form.title.trim(),
          slug: finalSlug,
          imageUrl: imageUpload ? form.imageUrl : form.imageUrl.trim(),
          imageUpload,
          accessUrl: form.accessUrl.trim(),
          accessNote: form.accessNote.trim(),
        },
        editingId
      );
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan produk.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">CMS Katalog Produk</h2>
          <p className="text-sm text-[#64748B] mt-1">
            Tambah, perbarui harga, stok lisensi, serta atur status publikasi produk digital.
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {isAdmin && (
              <button
                type="button"
                disabled={importing}
                onClick={async () => {
                  setImporting(true);
                  try {
                    await onImportFlagshipCatalog();
                  } finally {
                    setImporting(false);
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {importing ? 'Mengimpor...' : 'Impor 27 Produk (Draf)'}
              </button>
            )}
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Produk
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-[#EEF2F7] border border-[#D9E1EC] self-start">
          {([
            ['all', 'Semua'],
            ['published', 'Terbit'],
            ['draft', 'Draf'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                statusFilter === key ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari produk atau kategori..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
          />
        </div>
      </div>

      {/* Hint when filtering */}
      {canEdit && isFiltering && filtered.length > 0 && (
        <p className="text-xs text-[#64748B]">
          Menampilkan hasil filter/pencarian. Kembali ke tab <span className="font-semibold text-[#0F172A]">Semua</span> dan kosongkan pencarian untuk mengatur urutan produk.
        </p>
      )}

      {/* Table */}
      <div className="bg-white border border-[#D9E1EC] overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="py-16 text-center space-y-3 px-6">
            <p className="font-serif text-xl text-[#0F2242]">Belum ada produk</p>
            <p className="text-sm text-[#64748B]">Tambahkan produk digital pertama Anda untuk ditampilkan di situs publik.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#D9E1EC] text-left text-xs font-medium text-[#64748B] bg-[#F6F8FB]">
                {canEdit && <th className="py-3 px-3 text-center w-20">Urutan</th>}
                <th className="py-3 px-4">Produk</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4 text-right">Harga</th>
                <th className="py-3 px-4 text-right">Stok</th>
                <th className="py-3 px-4">Status</th>
                {canEdit && <th className="py-3 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {filtered.map((p, idx) => {
                const disableUp = idx === 0 || isFiltering || reorderingId !== null;
                const disableDown = idx === filtered.length - 1 || isFiltering || reorderingId !== null;
                return (
                <tr key={p.id} className={`hover:bg-[#F6F8FB] ${reorderingId === p.id ? 'bg-[#EFF6FF]/60' : ''}`}>
                  {canEdit && (
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <span className="font-mono text-[11px] tabular-nums text-[#64748B] w-5 text-right">
                          {idx + 1}
                        </span>
                        <div className="flex flex-col">
                          <button
                            type="button"
                            disabled={disableUp}
                            onClick={() => void handleMove(p.id, 'up')}
                            aria-label={`Geser ${p.title} ke atas`}
                            title={isFiltering ? 'Kosongkan filter untuk mengatur urutan' : 'Geser ke atas'}
                            className="p-0.5 text-[#334155] hover:text-[#1D4ED8] hover:bg-[#E2E8F0]/70 disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-[#334155] disabled:cursor-not-allowed cursor-pointer transition-colors"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={disableDown}
                            onClick={() => void handleMove(p.id, 'down')}
                            aria-label={`Geser ${p.title} ke bawah`}
                            title={isFiltering ? 'Kosongkan filter untuk mengatur urutan' : 'Geser ke bawah'}
                            className="p-0.5 text-[#334155] hover:text-[#1D4ED8] hover:bg-[#E2E8F0]/70 disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-[#334155] disabled:cursor-not-allowed cursor-pointer transition-colors"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </td>
                  )}
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3 min-w-[220px]">
                      <div className="w-12 h-9 shrink-0 overflow-hidden bg-[#0F2242]">
                        <SafeImage src={p.imageUrl} alt={p.title} fallbackTitle={p.title} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-[#0F172A] truncate">{p.title}</p>
                        <p className="text-xs text-[#64748B] truncate flex items-center gap-1.5">
                          <span className="font-mono">/{p.slug}</span>
                          {(productAccessMap[p.id]?.accessUrl || p.hasAccessLink) && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#1D4ED8] font-medium">
                                <Link2 className="w-3 h-3" />
                                Akses digital
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#334155] whitespace-nowrap">{p.category}</td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums text-right text-[#B91C1C] font-medium whitespace-nowrap">
                    {formatIDR(p.price)}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums text-right text-[#0F172A] whitespace-nowrap">
                    {p.stock}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => void onToggleStatus(p)}
                        className={`text-xs font-semibold underline-offset-4 hover:underline cursor-pointer ${
                          p.status === 'published' ? 'text-[#1D4ED8]' : 'text-[#A16207]'
                        }`}
                      >
                        {p.status === 'published' ? 'Terbit' : 'Draf'}
                      </button>
                    ) : (
                      <span className={`text-xs font-semibold ${p.status === 'published' ? 'text-[#1D4ED8]' : 'text-[#A16207]'}`}>
                        {p.status === 'published' ? 'Terbit' : 'Draf'}
                      </span>
                    )}
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          aria-label={`Edit ${p.title}`}
                          className="p-1.5 text-[#334155] hover:text-[#1D4ED8] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {confirmDeleteId === p.id ? (
                          <div className="inline-flex items-center gap-1.5 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                void onDelete(p.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 bg-[#B91C1C] text-white cursor-pointer"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 border border-[#CBD5E1] text-[#334155] cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            aria-label={`Hapus ${p.title}`}
                            className="p-1.5 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1628]/70 backdrop-blur-[2px]" role="dialog" aria-modal="true">
          <div className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between border-b border-[#2563EB]/30">
              <h3 className="font-serif text-xl font-semibold">
                {editingId ? 'Edit Produk Digital' : 'Tambah Produk Baru'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#334155] mb-1">Nama Produk</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    onBlur={() => {
                      if (!form.slug && form.title) void handleAutoSlug(form.title);
                    }}
                    placeholder="Contoh: Royal Landing Page Kit"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Slug URL</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      maxLength={140}
                      value={form.slug}
                      onChange={(e) => setForm((f) => ({ ...f, slug: slugifyClient(e.target.value) }))}
                      placeholder="royal-landing-page-kit"
                      className="flex-1 px-3.5 py-2 text-xs font-mono bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAutoSlug(form.title)}
                      className="px-3 py-2 text-xs border border-[#CBD5E1] bg-white hover:bg-[#EEF2F7] text-[#334155] cursor-pointer whitespace-nowrap"
                    >
                      Otomatis
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Kategori</label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    list="radena-product-categories"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    placeholder="E-Book Interaktif / E-Course / Tools & Utilitas / Jasa UMKM"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                  <datalist id="radena-product-categories">
                    {PRODUCT_CATEGORY_SUGGESTIONS.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Harga Jual (IDR)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={form.price}
                    onChange={(e) => setForm((f) => ({ ...f, price: Number(e.target.value) }))}
                    className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Harga Coret (Opsional)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.comparePrice ?? ''}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, comparePrice: e.target.value ? Number(e.target.value) : undefined }))
                    }
                    className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Stok Lisensi</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={form.stock}
                    onChange={(e) => setForm((f) => ({ ...f, stock: Number(e.target.value) }))}
                    className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Status Publikasi</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as PublishStatus }))}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  >
                    <option value="published">Terbit (Tampil di Web)</option>
                    <option value="draft">Draf (Disimpan Internal)</option>
                  </select>
                </div>

                <div className="sm:col-span-2 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-xs font-medium text-[#334155]">Visual Produk</label>
                    <div className="inline-flex items-center p-0.5 bg-[#EEF2F7] border border-[#D9E1EC] text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => {
                          setImageMode('upload');
                          setImageError('');
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 cursor-pointer transition-colors ${
                          imageMode === 'upload' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
                        }`}
                      >
                        <Upload className="w-3 h-3" />
                        Upload
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setImageMode('url');
                          setImageError('');
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 cursor-pointer transition-colors ${
                          imageMode === 'url' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
                        }`}
                      >
                        <Link2 className="w-3 h-3" />
                        Link URL
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setImageMode('preset');
                          setImageError('');
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 cursor-pointer transition-colors ${
                          imageMode === 'preset' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
                        }`}
                      >
                        <ImageIcon className="w-3 h-3" />
                        Bawaan
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                    {/* Controls */}
                    <div className="sm:col-span-8 space-y-2">
                      {imageMode === 'upload' && (
                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            setIsDraggingImage(true);
                          }}
                          onDragLeave={() => setIsDraggingImage(false)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setIsDraggingImage(false);
                            const file = e.dataTransfer.files?.[0];
                            void handleImageFile(file);
                          }}
                          className={`border border-dashed p-3.5 text-center transition-colors ${
                            isDraggingImage
                              ? 'border-[#2563EB] bg-[#EFF6FF]'
                              : 'border-[#94A3B8] bg-white hover:border-[#2563EB]'
                          }`}
                        >
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => void handleImageFile(e.target.files?.[0])}
                            className="hidden"
                          />
                          <Upload className="w-5 h-5 text-[#1D4ED8] mx-auto mb-1.5" />
                          <p className="text-xs font-medium text-[#0F172A]">
                            {compressingImage
                              ? 'Mengompres gambar...'
                              : imageUpload
                                ? `${imageUpload.fileName} (${formatFileSize(imageUpload.sizeBytes)})`
                                : isProductImageRef(form.imageUrl)
                                  ? 'Gambar hasil upload aktif tersimpan'
                                  : 'Tarik gambar ke sini atau pilih dari perangkat'}
                          </p>
                          <p className="text-[11px] text-[#64748B] mt-0.5">
                            JPG, PNG, atau WebP (otomatis dikompres agar ringan)
                          </p>
                          <div className="mt-2.5 flex items-center justify-center gap-2">
                            <button
                              type="button"
                              disabled={compressingImage}
                              onClick={() => fileInputRef.current?.click()}
                              className="px-3 py-1.5 text-[11px] font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] disabled:opacity-50 cursor-pointer"
                            >
                              {imageUpload || isProductImageRef(form.imageUrl) ? 'Ganti Gambar' : 'Pilih Gambar'}
                            </button>
                            {(imageUpload || isProductImageRef(form.imageUrl)) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setImageUpload(null);
                                  if (isProductImageRef(form.imageUrl)) {
                                    setForm((f) => ({ ...f, imageUrl: ASSET_IMAGES.uiSystem }));
                                  }
                                }}
                                className="px-3 py-1.5 text-[11px] font-medium border border-[#CBD5E1] text-[#B91C1C] bg-white hover:bg-[#FEF2F2] cursor-pointer"
                              >
                                Hapus
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {imageMode === 'url' && (
                        <div className="space-y-1.5">
                          <input
                            type="text"
                            inputMode="url"
                            maxLength={500}
                            value={isProductImageRef(form.imageUrl) ? '' : form.imageUrl}
                            onChange={(e) => {
                              setImageUpload(null);
                              setForm((f) => ({ ...f, imageUrl: e.target.value }));
                            }}
                            placeholder="https://contoh.com/gambar-produk.jpg"
                            className="w-full px-3.5 py-2 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                          />
                          <p className="text-[11px] text-[#64748B]">
                            Tempel link alamat gambar langsung (awalan <span className="font-mono">https://</span>).
                          </p>
                        </div>
                      )}

                      {imageMode === 'preset' && (
                        <div className="space-y-1.5">
                          <select
                            value={IMAGE_PRESET_OPTIONS.some((o) => o.url === form.imageUrl) ? form.imageUrl : ''}
                            onChange={(e) => {
                              if (e.target.value) {
                                setImageUpload(null);
                                setForm((f) => ({ ...f, imageUrl: e.target.value }));
                              }
                            }}
                            className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                          >
                            <option value="">Pilih aset studio bawaan...</option>
                            {IMAGE_PRESET_OPTIONS.map((opt) => (
                              <option key={opt.url} value={opt.url}>{opt.label}</option>
                            ))}
                          </select>
                          <p className="text-[11px] text-[#64748B]">
                            Gunakan visual bawaan Radena Digital jika belum menyiapkan gambar sendiri.
                          </p>
                        </div>
                      )}

                      {imageError && (
                        <p className="text-[11px] text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-1.5">
                          {imageError}
                        </p>
                      )}
                    </div>

                    {/* Live Preview */}
                    <div className="sm:col-span-4 space-y-1">
                      <div className="w-full aspect-[4/3] bg-[#0F2242] border border-[#D9E1EC] overflow-hidden">
                        <SafeImage
                          src={imageUpload?.dataUrl || form.imageUrl}
                          alt={form.title || 'Pratinjau gambar produk'}
                          fallbackTitle={form.title || 'Pratinjau'}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="text-[10px] text-[#64748B] text-center">Pratinjau (4:3)</p>
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#334155] mb-1">Ringkasan Singkat</label>
                  <input
                    type="text"
                    required
                    maxLength={240}
                    value={form.shortDesc}
                    onChange={(e) => setForm((f) => ({ ...f, shortDesc: e.target.value }))}
                    placeholder="Satu kalimat ringkas tentang manfaat utama produk..."
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#334155] mb-1">Deskripsi Lengkap</label>
                  <textarea
                    required
                    rows={4}
                    maxLength={5000}
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="Rincian isi paket, lisensi, dan spesifikasi teknis..."
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 bg-[#EFF6FF] border border-[#BFDBFE] p-4 space-y-3">
                  <div className="flex items-start gap-2">
                    <Link2 className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-[#1E3A8A]">Akses Produk Digital (Terlindungi)</p>
                      <p className="text-[11px] text-[#334155] mt-0.5">
                        Tidak ditampilkan ke publik. Hanya tersimpan untuk dikirim Admin ke pembeli lewat WhatsApp setelah lunas.
                      </p>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Tautan Akses / Unduh Produk (HTTPS)
                    </label>
                    <input
                      type="url"
                      maxLength={500}
                      value={form.accessUrl}
                      onChange={(e) => setForm((f) => ({ ...f, accessUrl: e.target.value }))}
                      placeholder="https://drive.google.com/... atau https://app.radenadigital..."
                      className="w-full px-3.5 py-2 text-xs font-mono bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Catatan Akses Pembeli (Opsional)
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={form.accessNote}
                      onChange={(e) => setForm((f) => ({ ...f, accessNote: e.target.value }))}
                      placeholder="Contoh: Simpan tautan ini, bisa diakses kapan saja via HP atau laptop."
                      className="w-full px-3.5 py-2 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>

                <label className="sm:col-span-2 inline-flex items-center gap-2 text-sm text-[#1E293B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                    className="accent-[#B91C1C]"
                  />
                  Tandai sebagai produk unggulan
                </label>
              </div>

              {errorMsg && <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-2.5">{errorMsg}</p>}

              <div className="pt-4 border-t border-[#D9E1EC] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-[#CBD5E1] text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Terbitkan Produk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
