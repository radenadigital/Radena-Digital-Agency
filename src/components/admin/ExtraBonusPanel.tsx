import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  Gift,
  Lock,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { BonusAudience, BonusStatus, ExtraBonus } from '../../types/cms';
import { isSafeExternalHttpsUrl } from '../../lib/formatters';

export interface ExtraBonusFormInput {
  title: string;
  category: string;
  description: string;
  accessUrl: string;
  accessNote: string;
  audience: BonusAudience;
  status: BonusStatus;
}

interface ExtraBonusPanelProps {
  bonuses: ExtraBonus[];
  isAdmin: boolean;
  hasPaidOrder: boolean;
  onSaveBonus: (data: ExtraBonusFormInput, existingId?: string) => Promise<void>;
  onToggleStatus: (bonus: ExtraBonus) => Promise<void>;
  onDeleteBonus: (id: string) => Promise<void>;
  onSeedSampleBonuses: () => Promise<void>;
  onImportEbookBonuses: () => Promise<void>;
  onImportWebAppBonuses: () => Promise<void>;
  onOpenCatalog: () => void;
  onOpenTools: () => void;
}

const BONUS_CATEGORY_OPTIONS = [
  'Template',
  'Checklist',
  'E-Book Mini',
  'Web App',
  'Prompt Pack',
  'Akses Grup',
  'Voucher',
] as const;

const EMPTY_FORM: ExtraBonusFormInput = {
  title: '',
  category: 'Template',
  description: '',
  accessUrl: '',
  accessNote: '',
  audience: 'buyers',
  status: 'active',
};

export function ExtraBonusPanel({
  bonuses,
  isAdmin,
  hasPaidOrder,
  onSaveBonus,
  onToggleStatus,
  onDeleteBonus,
  onSeedSampleBonuses,
  onImportEbookBonuses,
  onImportWebAppBonuses,
  onOpenCatalog,
  onOpenTools,
}: ExtraBonusPanelProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BonusStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState<ExtraBonusFormInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importingWebApps, setImportingWebApps] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const active = bonuses.filter((b) => b.status === 'active').length;
    const buyersOnly = bonuses.filter((b) => b.audience === 'buyers').length;
    return { total: bonuses.length, active, buyersOnly };
  }, [bonuses]);

  const filteredAdmin = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bonuses.filter((b) => {
      const matchStatus = statusFilter === 'all' || b.status === statusFilter;
      const matchQ =
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [bonuses, search, statusFilter]);

  const openCreate = () => {
    setEditingId(undefined);
    setForm(EMPTY_FORM);
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEdit = (b: ExtraBonus) => {
    setEditingId(b.id);
    setForm({
      title: b.title,
      category: b.category,
      description: b.description,
      accessUrl: b.accessUrl,
      accessNote: b.accessNote || '',
      audience: b.audience,
      status: b.status,
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (form.title.trim().length < 2) {
      setErrorMsg('Judul bonus minimal 2 karakter.');
      return;
    }
    if (form.description.trim().length < 4) {
      setErrorMsg('Deskripsi bonus minimal 4 karakter.');
      return;
    }
    const cleanUrl = form.accessUrl.trim();
    if (!cleanUrl || !cleanUrl.startsWith('https://') || !isSafeExternalHttpsUrl(cleanUrl)) {
      setErrorMsg('Masukkan tautan akses yang valid (diawali dengan https://).');
      return;
    }

    setSaving(true);
    try {
      await onSaveBonus(
        {
          title: form.title.trim(),
          category: form.category.trim() || 'Template',
          description: form.description.trim(),
          accessUrl: cleanUrl,
          accessNote: form.accessNote.trim(),
          audience: form.audience,
          status: form.status,
        },
        editingId
      );
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan extra bonus.');
    } finally {
      setSaving(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedSampleBonuses();
    } finally {
      setSeeding(false);
    }
  };

  const handleCopy = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2500);
    } catch {
      // Clipboard optional
    }
  };

  // --- ADMIN MANAGEMENT VIEW ---
  if (isAdmin) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
              Kelola Extra Bonus
            </h2>
            <p className="text-sm text-[#64748B] mt-1">
              Atur template, checklist, mini e-book, web app, atau akses grup yang tampil di menu Extra Bonus Dashboard pelanggan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {bonuses.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeed()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {seeding ? 'Memuat...' : 'Muat 3 Contoh Bonus'}
              </button>
            )}
            <button
              type="button"
              disabled={importing}
              onClick={async () => {
                setImporting(true);
                try {
                  await onImportEbookBonuses();
                } finally {
                  setImporting(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border border-[#0F2242] text-[#0F2242] bg-white hover:bg-[#0F2242] hover:text-[#FACC15] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              {importing ? 'Mengimpor...' : 'Impor 11 eBook Bonus'}
            </button>
            <button
              type="button"
              disabled={importingWebApps}
              onClick={async () => {
                setImportingWebApps(true);
                try {
                  await onImportWebAppBonuses();
                } finally {
                  setImportingWebApps(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              {importingWebApps ? 'Mengimpor...' : 'Impor 10 Web App Bonus'}
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Bonus
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
            <p className="text-[11px] sm:text-xs text-[#64748B]">Total Bonus</p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-[#0F2242] mt-1">{stats.total}</p>
          </div>
          <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
            <p className="text-[11px] sm:text-xs text-[#64748B]">Bonus Aktif</p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-[#15803D] mt-1">{stats.active}</p>
          </div>
          <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
            <p className="text-[11px] sm:text-xs text-[#64748B]">Khusus Pembeli</p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-[#1D4ED8] mt-1">{stats.buyersOnly}</p>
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
              placeholder="Cari bonus atau kategori..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>

        {/* Table */}
        <div className="bg-white border border-[#D9E1EC] overflow-x-auto">
          {filteredAdmin.length === 0 ? (
            <div className="py-16 text-center space-y-2 px-6">
              <Gift className="w-7 h-7 text-[#94A3B8] mx-auto" />
              <p className="font-serif text-xl text-[#0F2242]">Belum ada extra bonus</p>
              <p className="text-sm text-[#64748B]">
                Klik Tambah Bonus atau Muat 3 Contoh Bonus untuk menyiapkan hadiah tambahan bagi pelanggan Anda.
              </p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#D9E1EC] text-left text-xs font-medium text-[#64748B] bg-[#F6F8FB]">
                  <th className="py-3 px-4">Bonus</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Penerima</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7]">
                {filteredAdmin.map((b) => (
                  <tr key={b.id} className="hover:bg-[#F6F8FB]">
                    <td className="py-3 px-4 max-w-[300px]">
                      <p className="font-medium text-[#0F172A] truncate">{b.title}</p>
                      <a
                        href={b.accessUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-mono text-[#1D4ED8] hover:underline truncate block max-w-[260px]"
                      >
                        {b.accessUrl}
                      </a>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#334155] whitespace-nowrap">{b.category}</td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          b.audience === 'buyers' ? 'text-[#A16207]' : 'text-[#1D4ED8]'
                        }`}
                      >
                        {b.audience === 'buyers' ? 'Khusus Pembeli' : 'Semua Anggota'}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void onToggleStatus(b)}
                        className={`text-xs font-semibold underline-offset-4 hover:underline cursor-pointer ${
                          b.status === 'active' ? 'text-[#15803D]' : 'text-[#64748B]'
                        }`}
                      >
                        {b.status === 'active' ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(b)}
                          aria-label={`Edit bonus ${b.title}`}
                          className="p-1.5 text-[#334155] hover:text-[#1D4ED8] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {confirmDeleteId === b.id ? (
                          <div className="inline-flex items-center gap-1 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                void onDeleteBonus(b.id);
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
                            onClick={() => setConfirmDeleteId(b.id)}
                            aria-label={`Hapus bonus ${b.title}`}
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
                  {editingId ? 'Edit Extra Bonus' : 'Tambah Extra Bonus Baru'}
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
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#334155] mb-1">Judul Bonus</label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={form.title}
                      onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                      placeholder="Contoh: Template Pelacak Keuangan Bulanan"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Kategori</label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                    >
                      {BONUS_CATEGORY_OPTIONS.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Akses Penerima</label>
                    <select
                      value={form.audience}
                      onChange={(e) => setForm((f) => ({ ...f, audience: e.target.value as BonusAudience }))}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                    >
                      <option value="buyers">Khusus Pembeli (Dibayar/Selesai)</option>
                      <option value="all">Semua Anggota Terdaftar</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#334155] mb-1">Deskripsi Singkat</label>
                    <textarea
                      required
                      rows={2}
                      maxLength={500}
                      value={form.description}
                      onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                      placeholder="Jelaskan manfaat singkat bonus ini bagi pelanggan..."
                      className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Tautan Bonus / Unduh (https://)
                    </label>
                    <input
                      type="url"
                      required
                      maxLength={500}
                      value={form.accessUrl}
                      onChange={(e) => setForm((f) => ({ ...f, accessUrl: e.target.value }))}
                      placeholder="https://drive.google.com/... atau https://mesindigital.web.id/..."
                      className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      Catatan Akses (Opsional)
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={form.accessNote}
                      onChange={(e) => setForm((f) => ({ ...f, accessNote: e.target.value }))}
                      placeholder="Contoh: Klik Buat Salinan (Make a copy) sebelum mengedit"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#334155] mb-1">Status</label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as BonusStatus }))}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                    >
                      <option value="active">Aktif (tampil di Dashboard)</option>
                      <option value="inactive">Nonaktif (disembunyikan)</option>
                    </select>
                  </div>
                </div>

                {errorMsg && (
                  <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-2.5">{errorMsg}</p>
                )}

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
                    {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Terbitkan Bonus'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- CUSTOMER / MEMBER VIEW ---
  const visibleBonuses = bonuses.filter((b) => b.status === 'active');
  const unlockedCount = visibleBonuses.filter((b) => b.audience === 'all' || hasPaidOrder).length;
  const lockedCount = visibleBonuses.length - unlockedCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">Extra Bonus</h2>
          <p className="text-sm text-[#64748B] mt-1">
            Hadiah tambahan, template siap pakai, dan materi eksklusif untuk pelanggan serta anggota Radena Digital.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenTools}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Buka Pustaka Prompt AI
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Total Bonus</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#0F2242] mt-1">
            {visibleBonuses.length}
          </p>
        </div>
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Bisa Diklaim</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#15803D] mt-1">{unlockedCount}</p>
        </div>
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Khusus Pembeli</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#A16207] mt-1">{lockedCount}</p>
        </div>
      </div>

      {visibleBonuses.length === 0 ? (
        <div className="bg-white border border-[#D9E1EC] py-16 px-6 text-center space-y-3">
          <Gift className="w-8 h-8 text-[#94A3B8] mx-auto" />
          <p className="font-serif text-xl text-[#0F2242]">Extra bonus sedang disiapkan</p>
          <p className="text-sm text-[#64748B] max-w-md mx-auto leading-relaxed">
            Tim Radena Digital akan menambahkan template dan materi bonus baru di sini. Sementara itu, Anda dapat memanfaatkan kalkulator dan prompt gratis di halaman Tools.
          </p>
          <button
            type="button"
            onClick={onOpenTools}
            className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] transition-colors cursor-pointer"
          >
            Buka Tools Gratis
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {visibleBonuses.map((b) => {
            const unlocked = b.audience === 'all' || hasPaidOrder;
            return (
              <article
                key={b.id}
                className="bg-white border border-[#D9E1EC] flex flex-col justify-between overflow-hidden"
              >
                <div className="p-5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#1D4ED8]">{b.category}</span>
                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                        <Unlock className="w-3 h-3" />
                        Terbuka
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#A16207]">
                        <Lock className="w-3 h-3" />
                        Khusus Pembeli
                      </span>
                    )}
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-[#0F172A] leading-snug">{b.title}</h3>
                  <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">{b.description}</p>
                  {unlocked && b.accessNote && (
                    <p className="text-[11px] text-[#64748B] bg-[#F6F8FB] border border-[#EEF2F7] p-2.5 leading-relaxed">
                      Catatan: {b.accessNote}
                    </p>
                  )}
                </div>

                <div className="px-5 py-4 bg-[#F6F8FB] border-t border-[#EEF2F7]">
                  {unlocked ? (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <a
                        href={b.accessUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Klaim / Buka Bonus
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopy(b.id, b.accessUrl)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#0F2242] hover:bg-[#EEF2F7] transition-colors cursor-pointer"
                      >
                        {copiedId === b.id ? (
                          <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedId === b.id ? 'Tersalin' : 'Salin Link'}
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <span className="text-[11px] text-[#713F12]">
                        Terbuka otomatis setelah 1 pesanan Dibayar / Selesai.
                      </span>
                      <button
                        type="button"
                        onClick={onOpenCatalog}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold border border-[#A16207] text-[#A16207] bg-[#FEFCE8] hover:bg-[#FEF08A] transition-colors whitespace-nowrap cursor-pointer self-start sm:self-auto"
                      >
                        Lihat Katalog
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
