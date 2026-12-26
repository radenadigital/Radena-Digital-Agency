import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Tag, Trash2, X } from 'lucide-react';
import type { Coupon, CouponDiscountType, CouponStatus, Product } from '../../types/cms';
import { PRODUCT_CATEGORY_SUGGESTIONS } from '../../lib/seedData';
import { formatIDR } from '../../lib/formatters';

export interface CouponFormInput {
  code: string;
  title: string;
  discountType: CouponDiscountType;
  discountValue: number;
  targetCategory: string;
  minPurchase: number;
  maxUses: number;
  status: CouponStatus;
}

interface CouponsPanelProps {
  coupons: Coupon[];
  products: Product[];
  isAdmin: boolean;
  onSaveCoupon: (data: CouponFormInput, existingId?: string) => Promise<void>;
  onToggleStatus: (coupon: Coupon) => Promise<void>;
  onDeleteCoupon: (id: string) => Promise<void>;
}

const EMPTY_FORM: CouponFormInput = {
  code: '',
  title: '',
  discountType: 'percent',
  discountValue: 15,
  targetCategory: 'E-Book Interaktif',
  minPurchase: 0,
  maxUses: 50,
  status: 'active',
};

export function CouponsPanel({
  coupons,
  products,
  isAdmin,
  onSaveCoupon,
  onToggleStatus,
  onDeleteCoupon,
}: CouponsPanelProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CouponStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState<CouponFormInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(['Semua', ...PRODUCT_CATEGORY_SUGGESTIONS]);
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [products]);

  const stats = useMemo(() => {
    const active = coupons.filter((c) => c.status === 'active').length;
    const totalUsed = coupons.reduce((sum, c) => sum + (c.usedCount || 0), 0);
    return { total: coupons.length, active, totalUsed };
  }, [coupons]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return coupons.filter((c) => {
      const matchStatus = statusFilter === 'all' || c.status === statusFilter;
      const matchQ =
        !q ||
        c.code.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.targetCategory.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [coupons, search, statusFilter]);

  const openCreate = () => {
    setEditingId(undefined);
    setForm(EMPTY_FORM);
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEdit = (c: Coupon) => {
    setEditingId(c.id);
    setForm({
      code: c.code,
      title: c.title,
      discountType: c.discountType,
      discountValue: c.discountValue,
      targetCategory: c.targetCategory,
      minPurchase: c.minPurchase,
      maxUses: c.maxUses,
      status: c.status,
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const normalizedCode = form.code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');

    if (normalizedCode.length < 3 || normalizedCode.length > 30) {
      setErrorMsg('Kode kupon harus 3–30 karakter (huruf kapital, angka, atau tanda hubung).');
      return;
    }
    if (form.title.trim().length < 2) {
      setErrorMsg('Masukkan nama promo minimal 2 karakter.');
      return;
    }
    if (form.discountType === 'percent' && (form.discountValue < 1 || form.discountValue > 100)) {
      setErrorMsg('Diskon persen harus antara 1% sampai 100%.');
      return;
    }
    if (form.discountType === 'fixed' && form.discountValue < 1000) {
      setErrorMsg('Diskon nominal tetap minimal Rp 1.000.');
      return;
    }

    setSaving(true);
    try {
      await onSaveCoupon(
        {
          ...form,
          code: normalizedCode,
          title: form.title.trim(),
          targetCategory: form.targetCategory.trim() || 'Semua',
          discountValue: Math.round(form.discountValue),
          minPurchase: Math.max(0, Math.round(form.minPurchase)),
          maxUses: Math.max(0, Math.floor(form.maxUses)),
        },
        editingId
      );
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan kupon promo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">Kupon &amp; Promo Kategori</h2>
          <p className="text-sm text-[#64748B] mt-1">
            Buat kode diskon persen atau nominal tetap khusus untuk kategori produk digital tertentu.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Buat Kupon
          </button>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Total Kupon</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#0F2242] mt-1">{stats.total}</p>
        </div>
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Kupon Aktif</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1D4ED8] mt-1">{stats.active}</p>
        </div>
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Total Pemakaian</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#B91C1C] mt-1">{stats.totalUsed}</p>
        </div>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-[#EEF2F7] border border-[#D9E1EC] self-start">
          {(
            [
              { key: 'all', label: 'Semua' },
              { key: 'active', label: 'Aktif' },
              { key: 'inactive', label: 'Nonaktif' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              className={`px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === item.key
                  ? 'bg-[#0F2242] text-[#FACC15]'
                  : 'text-[#334155] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode atau kategori..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#D9E1EC] overflow-x-auto">
        {!isAdmin ? (
          <div className="py-12 text-center px-6">
            <p className="text-sm text-[#64748B]">Pengelolaan kupon promo hanya tersedia untuk Administrator.</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center space-y-2 px-6">
            <Tag className="w-7 h-7 text-[#94A3B8] mx-auto" />
            <p className="font-serif text-xl text-[#0F2242]">Belum ada kupon promo</p>
            <p className="text-sm text-[#64748B]">
              Klik Buat Kupon untuk menyiapkan diskon khusus kategori seperti E-Book Interaktif atau E-Course.
            </p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#D9E1EC] text-left text-xs font-medium text-[#64748B] bg-[#F6F8FB]">
                <th className="py-3 px-4">Kode Promo</th>
                <th className="py-3 px-4">Target Kategori</th>
                <th className="py-3 px-4 text-right">Diskon</th>
                <th className="py-3 px-4 text-right">Min. Belanja</th>
                <th className="py-3 px-4 text-right">Pemakaian</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-[#F6F8FB]">
                  <td className="py-3 px-4">
                    <p className="font-mono text-xs font-semibold text-[#B91C1C]">{c.code}</p>
                    <p className="text-xs text-[#64748B] truncate max-w-[200px]">{c.title}</p>
                  </td>
                  <td className="py-3 px-4 text-xs font-medium text-[#0F2242] whitespace-nowrap">
                    {c.targetCategory === 'Semua' ? 'Semua Kategori' : c.targetCategory}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums font-semibold text-right text-[#1D4ED8] whitespace-nowrap">
                    {c.discountType === 'percent' ? `${c.discountValue}%` : formatIDR(c.discountValue)}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums text-right text-[#334155] whitespace-nowrap">
                    {c.minPurchase > 0 ? formatIDR(c.minPurchase) : 'Tanpa min.'}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums text-right text-[#0F172A] whitespace-nowrap">
                    {c.usedCount} / {c.maxUses > 0 ? c.maxUses : '∞'}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => void onToggleStatus(c)}
                      className={`text-xs font-semibold underline-offset-4 hover:underline cursor-pointer ${
                        c.status === 'active' ? 'text-[#15803D]' : 'text-[#64748B]'
                      }`}
                    >
                      {c.status === 'active' ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        aria-label={`Edit kupon ${c.code}`}
                        className="p-1.5 text-[#334155] hover:text-[#1D4ED8] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {confirmDeleteId === c.id ? (
                        <div className="inline-flex items-center gap-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteCoupon(c.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-0.5 bg-[#B91C1C] text-white cursor-pointer"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-0.5 border border-[#CBD5E1] text-[#334155] cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(c.id)}
                          aria-label={`Hapus kupon ${c.code}`}
                          className="p-1.5 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1628]/70 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-lg shadow-2xl">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between border-b border-[#2563EB]/30">
              <h3 className="font-serif text-xl font-semibold">
                {editingId ? `Edit Kupon ${editingId}` : 'Buat Kupon Promo Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Kode Kupon</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingId)}
                    maxLength={30}
                    value={form.code}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') }))
                    }
                    placeholder="Contoh: EBOOK20"
                    className="w-full px-3 py-2 text-sm font-mono uppercase bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none disabled:bg-[#EEF2F7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Target Kategori</label>
                  <select
                    value={form.targetCategory}
                    onChange={(e) => setForm((f) => ({ ...f, targetCategory: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  >
                    {categoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat === 'Semua' ? 'Semua Kategori' : cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#334155] mb-1">Nama / Deskripsi Promo</label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="Contoh: Diskon Akhir Tahun E-Book Interaktif"
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Jenis Diskon</label>
                  <select
                    value={form.discountType}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        discountType: e.target.value as CouponDiscountType,
                        discountValue: e.target.value === 'percent' ? 15 : 25000,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  >
                    <option value="percent">Persentase (%)</option>
                    <option value="fixed">Nominal Tetap (IDR)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    {form.discountType === 'percent' ? 'Besaran Diskon (%)' : 'Potongan Harga (IDR)'}
                  </label>
                  <input
                    type="number"
                    required
                    min={form.discountType === 'percent' ? 1 : 1000}
                    max={form.discountType === 'percent' ? 100 : 100000000}
                    value={form.discountValue}
                    onChange={(e) => setForm((f) => ({ ...f, discountValue: Number(e.target.value) }))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Minimal Belanja Kategori (IDR)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.minPurchase}
                    onChange={(e) => setForm((f) => ({ ...f, minPurchase: Number(e.target.value) }))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Batas Kuota (0 = Tanpa Batas)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.maxUses}
                    onChange={(e) => setForm((f) => ({ ...f, maxUses: Number(e.target.value) }))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#334155] mb-1">Status Kupon</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as CouponStatus }))}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  >
                    <option value="active">Aktif (bisa dipakai di keranjang)</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </div>
              </div>

              {errorMsg && <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-2.5">{errorMsg}</p>}

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#D9E1EC]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs border border-[#CBD5E1] text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Aktifkan Kupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
