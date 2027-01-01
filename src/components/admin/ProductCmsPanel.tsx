import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  LayoutGrid,
  Link2,
  List,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Product, ProductAccess, ProductImageUpload, PublishStatus } from '../../types/cms';
import { ASSET_IMAGES, IMAGE_PRESET_OPTIONS, PRODUCT_CATEGORY_SUGGESTIONS } from '../../lib/seedData';
import { formatIDR, isSafeExternalHttpsUrl, isSafeImageUrl, slugifyClient } from '../../lib/formatters';
import { isProductImageRef } from '../../lib/productImage';
import { SafeImage } from '../common/SafeImage';
import { VisualImageInput, type ImageInputMode } from './VisualImageInput';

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
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>(() => {
    try {
      const saved = window.localStorage.getItem('radena_cms_product_view_mode');
      return saved === 'grid' ? 'grid' : 'table';
    } catch {
      return 'table';
    }
  });
  const [copiedProductId, setCopiedProductId] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem('radena_cms_product_view_mode', viewMode);
    } catch {
      // Ignore storage errors
    }
  }, [viewMode]);

  const handleCopyAccessLink = async (productId: string, url: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(url);
      } else {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedProductId(productId);
      window.setTimeout(() => {
        setCopiedProductId((prev) => (prev === productId ? null : prev));
      }, 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopiedProductId(productId);
        window.setTimeout(() => {
          setCopiedProductId((prev) => (prev === productId ? null : prev));
        }, 2000);
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  const getProductAccessMeta = (productId: string) => {
    const access = productAccessMap[productId];
    const url = access?.accessUrl?.trim() || '';
    const isValid = Boolean(url) && isSafeExternalHttpsUrl(url);
    let display = url;
    if (isValid) {
      try {
        const parsed = new URL(url);
        const shortPath = parsed.pathname === '/' ? '' : parsed.pathname;
        display = `${parsed.hostname}${shortPath}`;
      } catch {
        display = url;
      }
    }
    return {
      url: isValid ? url : '',
      display,
      note: access?.accessNote?.trim() || '',
      hasValidUrl: isValid,
    };
  };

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

  const statusCounts = useMemo(() => {
    let published = 0;
    let draft = 0;
    for (const p of products) {
      if (p.status === 'published') published += 1;
      else draft += 1;
    }
    return { all: products.length, published, draft };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchStatus = statusFilter === 'all' || p.status === statusFilter;
      const matchQ = !q || p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [products, search, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, pageSize]);

  const effectivePageSize = pageSize === 0 ? Math.max(1, filtered.length) : pageSize;
  const totalPages = Math.max(1, Math.ceil(filtered.length / effectivePageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * effectivePageSize;
  const paginatedProducts = useMemo(
    () => filtered.slice(startIndex, startIndex + effectivePageSize),
    [filtered, startIndex, effectivePageSize]
  );

  const visiblePageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: Array<number | 'ellipsis'> = [1];
    const windowStart = Math.max(2, safePage - 1);
    const windowEnd = Math.min(totalPages - 1, safePage + 1);
    if (windowStart > 2) pages.push('ellipsis');
    for (let i = windowStart; i <= windowEnd; i += 1) {
      pages.push(i);
    }
    if (windowEnd < totalPages - 1) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  }, [totalPages, safePage]);

  const openCreate = () => {
    setEditingId(undefined);
    setForm(EMPTY_FORM);
    setImageMode('upload');
    setImageUpload(null);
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
              {label} <span className="font-mono tabular-nums opacity-75">({statusCounts[key]})</span>
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
          <div className="relative w-full sm:w-64 lg:w-72">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari produk atau kategori..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div
            className="inline-flex items-center p-1 bg-[#EEF2F7] border border-[#D9E1EC] self-start sm:self-auto shrink-0"
            role="group"
            aria-label="Pilihan tampilan katalog produk"
          >
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              title="Tampilan Tabel / List"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[#0F2242] text-[#FACC15]'
                  : 'text-[#334155] hover:text-[#0F172A]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Tabel</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              title="Tampilan Grid / Kartu"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#0F2242] text-[#FACC15]'
                  : 'text-[#334155] hover:text-[#0F172A]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
          </div>
        </div>
      </div>

      {/* Hint when filtering */}
      {canEdit && isFiltering && filtered.length > 0 && (
        <p className="text-xs text-[#64748B]">
          Menampilkan hasil filter/pencarian. Kembali ke tab <span className="font-semibold text-[#0F172A]">Semua</span> dan kosongkan pencarian untuk mengatur urutan produk.
        </p>
      )}

      {/* Product Catalog List / Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#D9E1EC] py-16 text-center space-y-3 px-6">
          <p className="font-serif text-xl text-[#0F2242]">Belum ada produk</p>
          <p className="text-sm text-[#64748B]">Tambahkan produk digital pertama Anda untuk ditampilkan di situs publik.</p>
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white border border-[#D9E1EC] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#D9E1EC] text-left text-xs font-medium text-[#64748B] bg-[#F6F8FB]">
                {canEdit && <th className="py-3 px-3 text-center w-20">Urutan</th>}
                <th className="py-3 px-4">Produk</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4 text-right">Harga</th>
                <th className="py-3 px-4 text-right">Stok</th>
                {canEdit && <th className="py-3 px-4">Link Akses Admin</th>}
                <th className="py-3 px-4">Status</th>
                {canEdit && <th className="py-3 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {paginatedProducts.map((p, idx) => {
                const globalIdx = startIndex + idx;
                const disableUp = globalIdx === 0 || isFiltering || reorderingId !== null;
                const disableDown = globalIdx === filtered.length - 1 || isFiltering || reorderingId !== null;
                const accessMeta = getProductAccessMeta(p.id);
                const isCopied = copiedProductId === p.id;
                return (
                <tr key={p.id} className={`hover:bg-[#F6F8FB] ${reorderingId === p.id ? 'bg-[#EFF6FF]/60' : ''}`}>
                  {canEdit && (
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <span className="font-mono text-[11px] tabular-nums text-[#64748B] w-6 text-right">
                          {globalIdx + 1}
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
                      <div className="w-12 h-9 shrink-0 overflow-hidden bg-[#0F2242] relative">
                        <SafeImage src={p.imageUrl} alt={p.title} fallbackTitle={p.title} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-[#0F172A] truncate flex items-center gap-1.5">
                          <span className="truncate">{p.title}</span>
                          {p.featured && (
                            <Star className="w-3 h-3 text-[#EAB308] fill-[#EAB308] shrink-0" aria-label="Produk unggulan" />
                          )}
                        </p>
                        <p className="text-xs text-[#64748B] truncate flex items-center gap-1.5">
                          <span className="font-mono">/{p.slug}</span>
                          {!canEdit && p.hasAccessLink && (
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
                  <td className="py-3 px-4 font-mono text-xs tabular-nums text-right whitespace-nowrap">
                    <span className={p.price === 0 ? 'text-[#15803D] font-bold' : 'text-[#B91C1C] font-medium'}>
                      {p.price === 0 ? 'Gratis (Rp 0)' : formatIDR(p.price)}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums text-right text-[#0F172A] whitespace-nowrap">
                    {p.stock}
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 whitespace-nowrap">
                      {accessMeta.hasValidUrl ? (
                        <div className="flex items-center gap-1.5">
                          <a
                            href={accessMeta.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={accessMeta.note ? `${accessMeta.url}\nCatatan: ${accessMeta.note}` : accessMeta.url}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            <span>Buka Link</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => void handleCopyAccessLink(p.id, accessMeta.url)}
                            title="Salin link akses produk"
                            aria-label={`Salin link akses ${p.title}`}
                            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                              isCopied
                                ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#166534]'
                                : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#EEF2F7] hover:text-[#0F172A]'
                            }`}
                          >
                            {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            <span>{isCopied ? 'Tersalin' : 'Salin'}</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#94A3B8] hover:text-[#1D4ED8] cursor-pointer"
                        >
                          <Link2 className="w-3 h-3" />
                          <span>Atur link</span>
                        </button>
                      )}
                    </td>
                  )}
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
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {paginatedProducts.map((p, idx) => {
            const globalIdx = startIndex + idx;
            const disableUp = globalIdx === 0 || isFiltering || reorderingId !== null;
            const disableDown = globalIdx === filtered.length - 1 || isFiltering || reorderingId !== null;
            const accessMeta = getProductAccessMeta(p.id);
            const isCopied = copiedProductId === p.id;
            return (
              <article
                key={p.id}
                className={`bg-white border flex flex-col overflow-hidden transition-colors ${
                  reorderingId === p.id ? 'border-[#2563EB] bg-[#EFF6FF]/30' : 'border-[#D9E1EC] hover:border-[#94A3B8]'
                }`}
              >
                {/* Media header */}
                <div className="relative aspect-[4/3] bg-[#0F2242] overflow-hidden border-b border-[#D9E1EC]">
                  <SafeImage src={p.imageUrl} alt={p.title} fallbackTitle={p.title} />

                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-[#0F2242]/90 text-[#FACC15] border border-[#FACC15]/40">
                      #{globalIdx + 1}
                    </span>
                    {p.featured && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-[#FACC15] text-[#0A1628]">
                        <Star className="w-2.5 h-2.5 fill-[#0A1628]" />
                        Unggulan
                      </span>
                    )}
                  </div>

                  <div className="absolute top-2.5 right-2.5">
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => void onToggleStatus(p)}
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide cursor-pointer transition-colors ${
                          p.status === 'published'
                            ? 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                            : 'bg-[#FEF08A] text-[#713F12] hover:bg-[#FDE047]'
                        }`}
                      >
                        {p.status === 'published' ? 'Terbit' : 'Draf'}
                      </button>
                    ) : (
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          p.status === 'published'
                            ? 'bg-[#1D4ED8] text-white'
                            : 'bg-[#FEF08A] text-[#713F12]'
                        }`}
                      >
                        {p.status === 'published' ? 'Terbit' : 'Draf'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Body */}
                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#1D4ED8] truncate">{p.category}</span>
                      <span className="text-[11px] font-mono tabular-nums text-[#64748B] shrink-0">
                        Stok: <strong className="text-[#0F172A]">{p.stock}</strong>
                      </span>
                    </div>
                    <h3 className="font-serif text-base font-semibold text-[#0F172A] leading-snug line-clamp-2">
                      {p.title}
                    </h3>
                    <p className="text-[11px] font-mono text-[#64748B] truncate">/{p.slug}</p>
                  </div>

                  {/* Price row */}
                  <div className="flex items-baseline gap-2 pt-1">
                    <span
                      className={`font-mono text-sm tabular-nums font-bold ${
                        p.price === 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {p.price === 0 ? 'Gratis (Rp 0)' : formatIDR(p.price)}
                    </span>
                    {p.comparePrice && p.comparePrice > p.price && (
                      <span className="font-mono text-[11px] tabular-nums text-[#94A3B8] line-through">
                        {formatIDR(p.comparePrice)}
                      </span>
                    )}
                  </div>

                  {/* Admin Access Link Box */}
                  {canEdit && (
                    <div className="mt-auto bg-[#EFF6FF] border border-[#BFDBFE] p-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#1E3A8A]">
                          <Link2 className="w-3 h-3" />
                          Link Akses Admin
                        </span>
                        {!accessMeta.hasValidUrl && (
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="text-[11px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                          >
                            + Atur
                          </button>
                        )}
                      </div>

                      {accessMeta.hasValidUrl ? (
                        <>
                          <p
                            className="text-[11px] font-mono text-[#1E3A8A] truncate"
                            title={accessMeta.url}
                          >
                            {accessMeta.display}
                          </p>
                          <div className="flex items-center gap-1.5">
                            <a
                              href={accessMeta.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={accessMeta.note ? `${accessMeta.url}\nCatatan: ${accessMeta.note}` : accessMeta.url}
                              className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              Buka Link
                            </a>
                            <button
                              type="button"
                              onClick={() => void handleCopyAccessLink(p.id, accessMeta.url)}
                              title="Salin link akses produk"
                              aria-label={`Salin link akses ${p.title}`}
                              className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold border transition-colors cursor-pointer ${
                                isCopied
                                  ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#166534]'
                                  : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#EEF2F7] hover:text-[#0F172A]'
                              }`}
                            >
                              {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                              <span>{isCopied ? 'Tersalin' : 'Salin'}</span>
                            </button>
                          </div>
                        </>
                      ) : (
                        <p className="text-[11px] text-[#64748B]">Link akses belum diatur.</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Footer */}
                {canEdit && (
                  <div className="px-4 py-2.5 bg-[#F6F8FB] border-t border-[#D9E1EC] flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={disableUp}
                        onClick={() => void handleMove(p.id, 'up')}
                        aria-label={`Geser ${p.title} ke atas`}
                        title={isFiltering ? 'Kosongkan filter untuk mengatur urutan' : 'Geser ke urutan sebelumnya'}
                        className="p-1.5 border border-[#CBD5E1] bg-white text-[#334155] hover:text-[#1D4ED8] hover:border-[#93C5FD] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={disableDown}
                        onClick={() => void handleMove(p.id, 'down')}
                        aria-label={`Geser ${p.title} ke bawah`}
                        title={isFiltering ? 'Kosongkan filter untuk mengatur urutan' : 'Geser ke urutan berikutnya'}
                        className="p-1.5 border border-[#CBD5E1] bg-white text-[#334155] hover:text-[#1D4ED8] hover:border-[#93C5FD] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:text-[#1D4ED8] hover:border-[#93C5FD] cursor-pointer transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      {confirmDeleteId === p.id ? (
                        <div className="inline-flex items-center gap-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              void onDelete(p.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1.5 bg-[#B91C1C] text-white font-semibold cursor-pointer"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 border border-[#CBD5E1] bg-white text-[#334155] cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          aria-label={`Hapus ${p.title}`}
                          className="p-1.5 border border-[#CBD5E1] bg-white text-[#64748B] hover:text-[#B91C1C] hover:border-[#FCA5A5] cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination Bar */}
      {filtered.length > 0 && (
        <div className="bg-white border border-[#D9E1EC] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569]">
            <span className="tabular-nums">
              Menampilkan{' '}
              <strong className="font-mono text-[#0F172A]">{startIndex + 1}</strong>
              –
              <strong className="font-mono text-[#0F172A]">
                {Math.min(startIndex + effectivePageSize, filtered.length)}
              </strong>{' '}
              dari <strong className="font-mono text-[#0F172A]">{filtered.length}</strong> produk
            </span>
            <label className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
              <span>Per halaman:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                aria-label="Jumlah produk per halaman"
                className="px-2 py-1 text-xs font-mono bg-[#F6F8FB] border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={0}>Semua</option>
              </select>
            </label>
          </div>

          {totalPages > 1 && (
            <nav className="inline-flex items-center gap-1 self-start sm:self-auto" aria-label="Navigasi halaman produk">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                aria-label="Halaman sebelumnya"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF2F7] hover:text-[#0F172A] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sebelumnya</span>
              </button>

              {visiblePageNumbers.map((item, i) =>
                item === 'ellipsis' ? (
                  <span key={`ellipsis-${i}`} className="px-2 text-xs text-[#94A3B8] select-none">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCurrentPage(item)}
                    aria-current={item === safePage ? 'page' : undefined}
                    className={`min-w-[32px] h-[30px] px-2 text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                      item === safePage
                        ? 'bg-[#0F2242] border-[#0F2242] text-[#FACC15]'
                        : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#EEF2F7] hover:text-[#0F172A]'
                    }`}
                  >
                    {item}
                  </button>
                )
              )}

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                aria-label="Halaman berikutnya"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF2F7] hover:text-[#0F172A] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <span className="hidden sm:inline">Berikutnya</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </nav>
          )}
        </div>
      )}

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

                <VisualImageInput
                  label="Visual Produk"
                  imageUrl={form.imageUrl}
                  imageUpload={imageUpload}
                  fallbackUrl={ASSET_IMAGES.uiSystem}
                  previewTitle={form.title || 'Pratinjau gambar produk'}
                  previewAspectClass="aspect-[4/3]"
                  previewLabel="Pratinjau (4:3)"
                  urlPlaceholder="https://contoh.com/gambar-produk.jpg"
                  mode={imageMode}
                  onModeChange={setImageMode}
                  onImageUrlChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))}
                  onImageUploadChange={setImageUpload}
                  generatorContext={{
                    kind: 'product',
                    title: form.title,
                    category: form.category,
                    description: form.shortDesc || form.description,
                    metaText: 'Akses Instan · Radena Digital',
                    priceText: form.price > 0 ? formatIDR(form.price) : undefined,
                    comparePriceText:
                      form.comparePrice && form.comparePrice > form.price
                        ? formatIDR(form.comparePrice)
                        : undefined,
                    defaultRatio: '4:3',
                    backgroundImageUrl: !isProductImageRef(form.imageUrl) ? form.imageUrl : undefined,
                  }}
                />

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
