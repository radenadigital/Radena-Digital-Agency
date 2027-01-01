import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Eye, Megaphone, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { Coupon, CustomerSegment, Order, Product, UserProfile, UserRole } from '../../types/cms';
import {
  CUSTOMER_SEGMENT_COLORS,
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  ROLE_LABELS,
  USER_STATUS_LABELS,
  formatCompactIDR,
  formatDateID,
  formatIDR,
} from '../../lib/formatters';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../lib/firebase';
import { ProspectPromoPanel } from './ProspectPromoPanel';

export interface CustomerFormInput {
  displayName: string;
  email: string;
  phone: string;
  company: string;
  segment: CustomerSegment;
  notes: string;
}

export interface CustomerSummaryRow {
  key: string;
  userId?: string;
  displayName: string;
  email: string;
  phone: string;
  company: string;
  segment: CustomerSegment;
  status: 'active' | 'inactive';
  notes: string;
  orderCount: number;
  totalSpent: number;
  lastOrderMonth: string;
  orders: Order[];
  isSavedInDirectory: boolean;
}

interface UsersPanelProps {
  users: UserProfile[];
  orders: Order[];
  products: Product[];
  coupons: Coupon[];
  currentUserId: string;
  isAdmin: boolean;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
  onUpdateRole: (userId: string, role: UserRole) => Promise<void>;
  onToggleStatus: (user: UserProfile) => Promise<void>;
  onAddUser: (displayName: string, email: string, role: UserRole) => Promise<void>;
  onDeleteUser: (userId: string) => Promise<void>;
  onSaveCustomer: (data: CustomerFormInput, existingUserId?: string) => Promise<void>;
  onExportCustomersCsv: (rows: CustomerSummaryRow[]) => Promise<void>;
}

const EMPTY_CUSTOMER_FORM: CustomerFormInput = {
  displayName: '',
  email: '',
  phone: '',
  company: '',
  segment: 'Reguler',
  notes: '',
};

function buildVisiblePages(totalPages: number, safePage: number): Array<number | 'ellipsis'> {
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
}

interface PaginationBarProps {
  totalItems: number;
  itemLabel: string;
  page: number;
  pageSize: number;
  onPageChange: (next: number) => void;
  onPageSizeChange: (next: number) => void;
}

function PaginationBar({
  totalItems,
  itemLabel,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: PaginationBarProps) {
  if (totalItems === 0) return null;
  const effectivePageSize = pageSize === 0 ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectivePageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * effectivePageSize;
  const visiblePageNumbers = buildVisiblePages(totalPages, safePage);

  return (
    <div className="bg-white border border-[#D9E1EC] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569]">
        <span className="tabular-nums">
          Menampilkan{' '}
          <strong className="font-mono text-[#0F172A]">{startIndex + 1}</strong>
          –
          <strong className="font-mono text-[#0F172A]">
            {Math.min(startIndex + effectivePageSize, totalItems)}
          </strong>{' '}
          dari <strong className="font-mono text-[#0F172A]">{totalItems}</strong> {itemLabel}
        </span>
        <label className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
          <span>Per halaman:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label={`Jumlah ${itemLabel} per halaman`}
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
        <nav
          className="inline-flex items-center gap-1 self-start sm:self-auto"
          aria-label={`Navigasi halaman ${itemLabel}`}
        >
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(Math.max(1, safePage - 1))}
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
                onClick={() => onPageChange(item)}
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
            onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
            aria-label="Halaman berikutnya"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF2F7] hover:text-[#0F172A] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <span className="hidden sm:inline">Berikutnya</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </nav>
      )}
    </div>
  );
}

export function UsersPanel({
  users,
  orders,
  products,
  coupons,
  currentUserId,
  isAdmin,
  onNotify,
  onUpdateRole,
  onToggleStatus,
  onAddUser,
  onDeleteUser,
  onSaveCustomer,
  onExportCustomersCsv,
}: UsersPanelProps) {
  const [subTab, setSubTab] = useState<'customers' | 'promo' | 'team'>('customers');
  const [promoPreselectEmail, setPromoPreselectEmail] = useState<string | null>(null);

  const openPromoForEmail = (email: string) => {
    setPromoPreselectEmail(email);
    setDetailCustomer(null);
    setSubTab('promo');
  };

  // Team filter state
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [teamEmail, setTeamEmail] = useState('');
  const [teamRole, setTeamRole] = useState<UserRole>('editor');
  const [teamSaving, setTeamSaving] = useState(false);
  const [teamError, setTeamError] = useState('');

  // Customer filter & modal state
  const [custSearch, setCustSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<'all' | CustomerSegment>('all');
  const [custModalOpen, setCustModalOpen] = useState(false);
  const [editingCustomerId, setEditingCustomerId] = useState<string | undefined>(undefined);
  const [custForm, setCustForm] = useState<CustomerFormInput>(EMPTY_CUSTOMER_FORM);
  const [custSaving, setCustSaving] = useState(false);
  const [custError, setCustError] = useState('');
  const [detailCustomer, setDetailCustomer] = useState<CustomerSummaryRow | null>(null);
  const [exportingCust, setExportingCust] = useState(false);

  // Pagination state (independent per tab)
  const [custPage, setCustPage] = useState(1);
  const [custPageSize, setCustPageSize] = useState<number>(10);
  const [teamPage, setTeamPage] = useState(1);
  const [teamPageSize, setTeamPageSize] = useState<number>(10);

  // Merge users (role: customer) with unique buyers from orders
  const allCustomers = useMemo<CustomerSummaryRow[]>(() => {
    const map = new Map<string, CustomerSummaryRow>();

    for (const u of users) {
      if (u.role === 'customer') {
        const key = u.email.trim().toLowerCase();
        map.set(key, {
          key,
          userId: u.id,
          displayName: u.displayName,
          email: u.email,
          phone: u.phone || '',
          company: u.company || '',
          segment: u.segment || 'Reguler',
          status: u.status,
          notes: u.notes || '',
          orderCount: 0,
          totalSpent: 0,
          lastOrderMonth: '',
          orders: [],
          isSavedInDirectory: true,
        });
      }
    }

    // Attach order history and surface buyers not yet saved as CRM profiles
    for (const o of orders) {
      const key = o.customerEmail.trim().toLowerCase();
      if (!key) continue;
      const existing = map.get(key);
      const isCounted = o.status === 'paid' || o.status === 'completed';

      if (existing) {
        existing.orders.push(o);
        existing.orderCount += 1;
        if (isCounted) existing.totalSpent += o.totalAmount;
        if (!existing.lastOrderMonth || o.monthKey > existing.lastOrderMonth) {
          existing.lastOrderMonth = o.monthKey;
        }
      } else {
        // Check if email matches an existing non-customer user to borrow their phone/company
        const matchedUser = users.find((u) => u.email.trim().toLowerCase() === key);
        map.set(key, {
          key,
          userId: matchedUser?.id,
          displayName: o.customerName || matchedUser?.displayName || key,
          email: o.customerEmail,
          phone: matchedUser?.phone || '',
          company: matchedUser?.company || '',
          segment: matchedUser?.segment || 'Reguler',
          status: matchedUser?.status || 'active',
          notes: matchedUser?.notes || '',
          orderCount: 1,
          totalSpent: isCounted ? o.totalAmount : 0,
          lastOrderMonth: o.monthKey,
          orders: [o],
          isSavedInDirectory: Boolean(matchedUser),
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.totalSpent - a.totalSpent || b.orderCount - a.orderCount);
  }, [users, orders]);

  const filteredCustomers = useMemo(() => {
    const q = custSearch.trim().toLowerCase();
    return allCustomers.filter((c) => {
      const matchSeg = segmentFilter === 'all' || c.segment === segmentFilter;
      const matchQ =
        !q ||
        c.displayName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q);
      return matchSeg && matchQ;
    });
  }, [allCustomers, custSearch, segmentFilter]);

  const customerStats = useMemo(() => {
    const vipCorp = allCustomers.filter((c) => c.segment === 'VIP' || c.segment === 'Korporat').length;
    const totalSpent = allCustomers.reduce((sum, c) => sum + c.totalSpent, 0);
    const activeCount = allCustomers.filter((c) => c.status === 'active').length;
    return { total: allCustomers.length, vipCorp, totalSpent, activeCount };
  }, [allCustomers]);

  const filteredTeam = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchRole = roleFilter === 'all' || u.role === roleFilter;
      const matchQ = !q || u.displayName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
      return matchRole && matchQ;
    });
  }, [users, search, roleFilter]);

  useEffect(() => {
    setCustPage(1);
  }, [custSearch, segmentFilter, custPageSize]);

  useEffect(() => {
    setTeamPage(1);
  }, [search, roleFilter, teamPageSize]);

  const effectiveCustPageSize =
    custPageSize === 0 ? Math.max(1, filteredCustomers.length) : custPageSize;
  const custTotalPages = Math.max(1, Math.ceil(filteredCustomers.length / effectiveCustPageSize));
  const safeCustPage = Math.min(custPage, custTotalPages);
  const paginatedCustomers = useMemo(() => {
    const start = (safeCustPage - 1) * effectiveCustPageSize;
    return filteredCustomers.slice(start, start + effectiveCustPageSize);
  }, [filteredCustomers, safeCustPage, effectiveCustPageSize]);

  const effectiveTeamPageSize =
    teamPageSize === 0 ? Math.max(1, filteredTeam.length) : teamPageSize;
  const teamTotalPages = Math.max(1, Math.ceil(filteredTeam.length / effectiveTeamPageSize));
  const safeTeamPage = Math.min(teamPage, teamTotalPages);
  const paginatedTeam = useMemo(() => {
    const start = (safeTeamPage - 1) * effectiveTeamPageSize;
    return filteredTeam.slice(start, start + effectiveTeamPageSize);
  }, [filteredTeam, safeTeamPage, effectiveTeamPageSize]);

  const roleCounts = useMemo(
    () => ({
      admin: users.filter((u) => u.role === 'admin').length,
      editor: users.filter((u) => u.role === 'editor').length,
      customer: users.filter((u) => u.role === 'customer').length,
      member: users.filter((u) => u.role === 'member').length,
    }),
    [users]
  );

  const openCreateCustomer = () => {
    setEditingCustomerId(undefined);
    setCustForm(EMPTY_CUSTOMER_FORM);
    setCustError('');
    setCustModalOpen(true);
  };

  const openEditCustomer = (row: CustomerSummaryRow) => {
    setEditingCustomerId(row.isSavedInDirectory ? row.userId : undefined);
    setCustForm({
      displayName: row.displayName,
      email: row.email,
      phone: row.phone,
      company: row.company,
      segment: row.segment,
      notes: row.notes,
    });
    setCustError('');
    setDetailCustomer(null);
    setCustModalOpen(true);
  };

  const handleSaveCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustError('');
    if (custForm.displayName.trim().length < 2) {
      setCustError('Nama pelanggan minimal 2 karakter.');
      return;
    }
    if (!custForm.email.includes('@')) {
      setCustError('Masukkan alamat email pelanggan yang valid.');
      return;
    }
    setCustSaving(true);
    try {
      await onSaveCustomer(
        {
          displayName: custForm.displayName.trim(),
          email: custForm.email.trim().toLowerCase(),
          phone: custForm.phone.trim(),
          company: custForm.company.trim(),
          segment: custForm.segment,
          notes: custForm.notes.trim(),
        },
        editingCustomerId
      );
      setCustModalOpen(false);
    } catch (err) {
      setCustError(err instanceof Error ? err.message : 'Gagal menyimpan data pelanggan.');
    } finally {
      setCustSaving(false);
    }
  };

  const handleAddTeamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeamError('');
    if (teamName.trim().length < 2) {
      setTeamError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!teamEmail.includes('@')) {
      setTeamError('Masukkan alamat email yang valid.');
      return;
    }
    setTeamSaving(true);
    try {
      await onAddUser(teamName.trim(), teamEmail.trim().toLowerCase(), teamRole);
      setTeamName('');
      setTeamEmail('');
      setTeamRole('editor');
      setTeamModalOpen(false);
    } catch (err) {
      setTeamError(err instanceof Error ? err.message : 'Gagal menambahkan pengguna.');
    } finally {
      setTeamSaving(false);
    }
  };

  const handleExportCustomers = async () => {
    setExportingCust(true);
    try {
      await onExportCustomersCsv(filteredCustomers);
    } finally {
      setExportingCust(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Sub-tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">Manajemen Pengguna &amp; Pelanggan</h2>
          <p className="text-sm text-[#64748B] mt-1">
            Kelola direktori pelanggan beserta riwayat belanja serta atur hak akses tim Radena Digital.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {subTab === 'customers' && (
            <button
              type="button"
              disabled={exportingCust || filteredCustomers.length === 0}
              onClick={() => void handleExportCustomers()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {exportingCust ? 'Menyiapkan...' : 'Ekspor CSV'}
            </button>
          )}
          {isAdmin && subTab === 'customers' && (
            <button
              type="button"
              onClick={openCreateCustomer}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Pelanggan
            </button>
          )}
          {isAdmin && subTab === 'team' && (
            <button
              type="button"
              onClick={() => {
                setTeamError('');
                setTeamModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Pengguna
            </button>
          )}
        </div>
      </div>

      {/* Primary View Switcher */}
      <div className="flex flex-wrap items-center p-1 bg-[#EEF2F7] border border-[#D9E1EC] self-start w-fit">
        <button
          type="button"
          onClick={() => setSubTab('customers')}
          className={`px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            subTab === 'customers' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
          }`}
        >
          Pelanggan ({allCustomers.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('promo')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            subTab === 'promo' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
          }`}
        >
          <Megaphone className="w-3.5 h-3.5" />
          Prospek &amp; Promosi
        </button>
        <button
          type="button"
          onClick={() => setSubTab('team')}
          className={`px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            subTab === 'team' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
          }`}
        >
          Tim &amp; Hak Akses ({users.length})
        </button>
      </div>

      {/* ==================== PELANGGAN TAB ==================== */}
      {subTab === 'customers' && (
        <div className="space-y-5">
          {/* Customer Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-[#D9E1EC] p-5">
            <div>
              <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#0F2242]">
                {customerStats.total}
              </p>
              <p className="text-xs text-[#64748B] mt-0.5">Total Pelanggan</p>
            </div>
            <div className="lg:border-l lg:border-[#EEF2F7] lg:pl-5">
              <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#A16207]">
                {customerStats.vipCorp}
              </p>
              <p className="text-xs text-[#64748B] mt-0.5">VIP &amp; Korporat</p>
            </div>
            <div className="lg:border-l lg:border-[#EEF2F7] lg:pl-5">
              <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#B91C1C]">
                {formatCompactIDR(customerStats.totalSpent)}
              </p>
              <p className="text-xs text-[#64748B] mt-0.5">Total Belanja Terbayar</p>
            </div>
            <div className="lg:border-l lg:border-[#EEF2F7] lg:pl-5">
              <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#1D4ED8]">
                {customerStats.activeCount}
              </p>
              <p className="text-xs text-[#64748B] mt-0.5">Pelanggan Aktif</p>
            </div>
          </div>

          {/* Segment Filter & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EEF2F7] border border-[#D9E1EC] self-start">
              {([
                ['all', 'Semua Segmen'],
                ['Reguler', 'Reguler'],
                ['VIP', 'VIP'],
                ['Korporat', 'Korporat'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSegmentFilter(key)}
                  className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    segmentFilter === key ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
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
                value={custSearch}
                onChange={(e) => setCustSearch(e.target.value)}
                placeholder="Cari nama, email, telepon..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          {/* Customers Table */}
          <div className="bg-white border border-[#D9E1EC] overflow-x-auto">
            {filteredCustomers.length === 0 ? (
              <div className="py-16 text-center space-y-2 px-6">
                <p className="font-serif text-xl text-[#0F2242]">Belum ada data pelanggan</p>
                <p className="text-sm text-[#64748B]">
                  Tambahkan pelanggan secara manual atau isi data awal transaksi agar daftar pembeli otomatis terkumpul di sini.
                </p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#D9E1EC] text-left text-xs font-medium text-[#64748B] bg-[#F6F8FB]">
                    <th className="py-3 px-4">Pelanggan</th>
                    <th className="py-3 px-4">Kontak</th>
                    <th className="py-3 px-4">Segmen</th>
                    <th className="py-3 px-4 text-right">Pesanan</th>
                    <th className="py-3 px-4 text-right">Total Belanja</th>
                    <th className="py-3 px-4">Terakhir</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7]">
                  {paginatedCustomers.map((c) => (
                    <tr key={c.key} className="hover:bg-[#F6F8FB]">
                      <td className="py-3 px-4">
                        <div className="min-w-[180px]">
                          <p className="font-medium text-[#0F172A]">{c.displayName}</p>
                          <p className="text-xs text-[#64748B]">
                            {c.company || (c.isSavedInDirectory ? 'Tersimpan di direktori' : 'Dari riwayat transaksi')}
                          </p>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-xs font-mono text-[#334155]">{c.email}</p>
                        <p className="text-xs font-mono text-[#64748B]">{c.phone || '—'}</p>
                      </td>
                      <td className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${CUSTOMER_SEGMENT_COLORS[c.segment]}`}>
                        {c.segment}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-right text-[#0F172A] whitespace-nowrap">
                        {c.orderCount}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-right font-semibold text-[#B91C1C] whitespace-nowrap">
                        {formatIDR(c.totalSpent)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#64748B] whitespace-nowrap">
                        {c.lastOrderMonth || '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPromoForEmail(c.email)}
                            title={`Kirim promosi ke ${c.displayName}`}
                            aria-label={`Promosi untuk ${c.displayName}`}
                            className="p-1.5 text-[#B91C1C] hover:text-[#991B1B] cursor-pointer"
                          >
                            <Megaphone className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailCustomer(c)}
                            aria-label={`Lihat detail ${c.displayName}`}
                            className="p-1.5 text-[#1D4ED8] hover:text-[#0F2242] cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => openEditCustomer(c)}
                              aria-label={`Edit ${c.displayName}`}
                              className="p-1.5 text-[#334155] hover:text-[#A16207] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {isAdmin && c.isSavedInDirectory && c.userId && (
                            <button
                              type="button"
                              onClick={() => void onDeleteUser(c.userId as string)}
                              aria-label={`Hapus ${c.displayName}`}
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

          <PaginationBar
            totalItems={filteredCustomers.length}
            itemLabel="pelanggan"
            page={safeCustPage}
            pageSize={custPageSize}
            onPageChange={setCustPage}
            onPageSizeChange={setCustPageSize}
          />
        </div>
      )}

      {/* ==================== PROSPEK & PROMOSI TAB ==================== */}
      {subTab === 'promo' && (
        <ProspectPromoPanel
          users={users}
          orders={orders}
          products={products}
          coupons={coupons}
          preselectedEmail={promoPreselectEmail}
          onClearPreselected={() => setPromoPreselectEmail(null)}
          onNotify={onNotify}
        />
      )}

      {/* ==================== TIM & HAK AKSES TAB ==================== */}
      {subTab === 'team' && (
        <div className="space-y-5">
          {/* Role Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-white border border-[#D9E1EC] p-4 sm:p-5">
            <div>
              <p className="font-mono text-xl font-semibold tabular-nums text-[#B91C1C]">{roleCounts.admin}</p>
              <p className="text-xs text-[#64748B]">Administrator</p>
            </div>
            <div className="sm:border-l sm:border-[#EEF2F7] sm:pl-4">
              <p className="font-mono text-xl font-semibold tabular-nums text-[#A16207]">{roleCounts.editor}</p>
              <p className="text-xs text-[#64748B]">Editor CMS</p>
            </div>
            <div className="sm:border-l sm:border-[#EEF2F7] sm:pl-4">
              <p className="font-mono text-xl font-semibold tabular-nums text-[#1D4ED8]">{roleCounts.customer}</p>
              <p className="text-xs text-[#64748B]">Pelanggan</p>
            </div>
            <div className="sm:border-l sm:border-[#EEF2F7] sm:pl-4">
              <p className="font-mono text-xl font-semibold tabular-nums text-[#0F2242]">{roleCounts.member}</p>
              <p className="text-xs text-[#64748B]">Anggota</p>
            </div>
          </div>

          {/* Filter & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EEF2F7] border border-[#D9E1EC] self-start">
              {([
                ['all', 'Semua'],
                ['admin', 'Admin'],
                ['editor', 'Editor'],
                ['customer', 'Pelanggan'],
                ['member', 'Anggota'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRoleFilter(key)}
                  className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    roleFilter === key ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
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
                placeholder="Cari nama atau email..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          {/* Team Table */}
          <div className="bg-white border border-[#D9E1EC] overflow-x-auto">
            {filteredTeam.length === 0 ? (
              <div className="py-16 text-center space-y-2 px-6">
                <p className="font-serif text-xl text-[#0F2242]">Belum ada pengguna</p>
                <p className="text-sm text-[#64748B]">
                  Pengguna yang masuk dengan Google atau ditambahkan Admin akan muncul di sini.
                </p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#D9E1EC] text-left text-xs font-medium text-[#64748B] bg-[#F6F8FB]">
                    <th className="py-3 px-4">Nama &amp; Email</th>
                    <th className="py-3 px-4">Peran</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Bergabung</th>
                    {isAdmin && <th className="py-3 px-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7]">
                  {paginatedTeam.map((u) => {
                    const isRootAdmin = u.email === BOOTSTRAPPED_ADMIN_EMAIL || u.id === currentUserId;
                    return (
                      <tr key={u.id} className="hover:bg-[#F6F8FB]">
                        <td className="py-3 px-4">
                          <div className="min-w-[200px]">
                            <p className="font-medium text-[#0F172A]">{u.displayName}</p>
                            <p className="text-xs font-mono text-[#64748B]">{u.email}</p>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isAdmin && !isRootAdmin ? (
                            <select
                              aria-label={`Peran untuk ${u.displayName}`}
                              value={u.role}
                              onChange={(e) => void onUpdateRole(u.id, e.target.value as UserRole)}
                              className="text-xs bg-white border border-[#CBD5E1] px-2.5 py-1.5 text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                            >
                              <option value="admin">Administrator</option>
                              <option value="editor">Editor CMS</option>
                              <option value="customer">Pelanggan</option>
                              <option value="member">Anggota</option>
                            </select>
                          ) : (
                            <span className="text-xs font-semibold text-[#B91C1C]">{ROLE_LABELS[u.role]}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isAdmin && !isRootAdmin ? (
                            <button
                              type="button"
                              onClick={() => void onToggleStatus(u)}
                              className={`text-xs font-semibold underline-offset-4 hover:underline cursor-pointer ${
                                u.status === 'active' ? 'text-[#1D4ED8]' : 'text-[#64748B]'
                              }`}
                            >
                              {USER_STATUS_LABELS[u.status]}
                            </button>
                          ) : (
                            <span className="text-xs font-semibold text-[#1D4ED8]">{USER_STATUS_LABELS[u.status]}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-[#64748B] whitespace-nowrap">
                          {formatDateID(u.createdAt)}
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {!isRootAdmin ? (
                              <button
                                type="button"
                                onClick={() => void onDeleteUser(u.id)}
                                aria-label={`Hapus ${u.displayName}`}
                                className="p-1.5 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            ) : (
                              <span className="text-xs text-[#64748B]">Utama</span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <PaginationBar
            totalItems={filteredTeam.length}
            itemLabel="pengguna"
            page={safeTeamPage}
            pageSize={teamPageSize}
            onPageChange={setTeamPage}
            onPageSizeChange={setTeamPageSize}
          />
        </div>
      )}

      {/* ==================== CUSTOMER DETAIL DRAWER ==================== */}
      {detailCustomer && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Detail Pelanggan">
          <div className="fixed inset-0 bg-[#0A1628]/65 backdrop-blur-[2px]" onClick={() => setDetailCustomer(null)} />
          <aside className="relative w-full max-w-lg bg-[#F6F8FB] h-full flex flex-col border-l border-[#D9E1EC] shadow-2xl">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-6 py-5 bg-[#0F2242] text-white flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#FACC15]">Profil Pelanggan · {detailCustomer.segment}</p>
                <h3 className="font-serif text-xl font-semibold mt-0.5">{detailCustomer.displayName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailCustomer(null)}
                aria-label="Tutup detail pelanggan"
                className="w-9 h-9 flex items-center justify-center text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Contact Summary */}
              <div className="bg-white border border-[#D9E1EC] p-5 space-y-3 text-sm">
                <div className="flex justify-between gap-4 border-b border-[#EEF2F7] pb-2.5">
                  <span className="text-[#64748B]">Email</span>
                  <span className="font-mono text-xs text-[#0F172A] break-all text-right">{detailCustomer.email}</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#EEF2F7] pb-2.5">
                  <span className="text-[#64748B]">Telepon</span>
                  <span className="font-mono text-xs text-[#0F172A]">{detailCustomer.phone || 'Belum diisi'}</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#EEF2F7] pb-2.5">
                  <span className="text-[#64748B]">Perusahaan</span>
                  <span className="text-[#0F172A]">{detailCustomer.company || 'Perorangan'}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#64748B]">Total Belanja</span>
                  <span className="font-mono font-semibold tabular-nums text-[#B91C1C]">
                    {formatIDR(detailCustomer.totalSpent)}
                  </span>
                </div>
              </div>

              {detailCustomer.notes && (
                <div className="bg-[#FEFCE8] border border-[#FDE047] p-4 space-y-1">
                  <p className="text-xs font-semibold text-[#854D0E]">Catatan Internal</p>
                  <p className="text-sm text-[#334155] leading-relaxed">{detailCustomer.notes}</p>
                </div>
              )}

              {/* Order History */}
              <div className="space-y-3">
                <h4 className="font-serif text-lg font-semibold text-[#0F2242]">
                  Riwayat Transaksi ({detailCustomer.orders.length})
                </h4>
                {detailCustomer.orders.length === 0 ? (
                  <p className="text-xs text-[#64748B] bg-white border border-[#D9E1EC] p-5 text-center">
                    Pelanggan ini belum memiliki riwayat transaksi.
                  </p>
                ) : (
                  <div className="bg-white border border-[#D9E1EC] divide-y divide-[#EEF2F7]">
                    {detailCustomer.orders.map((ord) => (
                      <div key={ord.id} className="p-4 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#0F172A] truncate">{ord.productTitle}</p>
                          <p className="text-xs font-mono text-[#64748B]">
                            {ord.orderCode} · {ord.monthKey} · {ord.quantity}x
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-mono font-semibold tabular-nums text-[#0F172A]">
                            {formatIDR(ord.totalAmount)}
                          </p>
                          <p className={`text-xs font-semibold ${ORDER_STATUS_COLORS[ord.status]}`}>
                            {ORDER_STATUS_LABELS[ord.status]}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-5 bg-white border-t border-[#D9E1EC] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => openPromoForEmail(detailCustomer.email)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
              >
                <Megaphone className="w-3.5 h-3.5" />
                Kirim Promosi
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openEditCustomer(detailCustomer)}
                  className="px-5 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors cursor-pointer"
                >
                  {detailCustomer.isSavedInDirectory ? 'Edit Profil Pelanggan' : 'Simpan ke Direktori Pelanggan'}
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* ==================== ADD / EDIT CUSTOMER MODAL ==================== */}
      {custModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1628]/70 backdrop-blur-[2px]" role="dialog" aria-modal="true">
          <div className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-lg shadow-2xl">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold">
                {editingCustomerId ? 'Edit Data Pelanggan' : 'Tambah Pelanggan Baru'}
              </h3>
              <button type="button" onClick={() => setCustModalOpen(false)} className="text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveCustomerSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={custForm.displayName}
                    onChange={(e) => setCustForm((f) => ({ ...f, displayName: e.target.value }))}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Alamat Email</label>
                  <input
                    type="email"
                    required
                    disabled={Boolean(editingCustomerId)}
                    maxLength={160}
                    value={custForm.email}
                    onChange={(e) => setCustForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="budi@perusahaan.id"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none disabled:bg-[#EEF2F7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Nomor Telepon / WA</label>
                  <input
                    type="tel"
                    maxLength={30}
                    value={custForm.phone}
                    onChange={(e) => setCustForm((f) => ({ ...f, phone: e.target.value }))}
                    placeholder="0812-3456-7890"
                    className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Segmen Pelanggan</label>
                  <select
                    value={custForm.segment}
                    onChange={(e) => setCustForm((f) => ({ ...f, segment: e.target.value as CustomerSegment }))}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  >
                    <option value="Reguler">Reguler</option>
                    <option value="VIP">VIP</option>
                    <option value="Korporat">Korporat</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#334155] mb-1">Perusahaan / Instansi (Opsional)</label>
                  <input
                    type="text"
                    maxLength={100}
                    value={custForm.company}
                    onChange={(e) => setCustForm((f) => ({ ...f, company: e.target.value }))}
                    placeholder="Contoh: PT Studio Aksara"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#334155] mb-1">Catatan Internal (Opsional)</label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={custForm.notes}
                    onChange={(e) => setCustForm((f) => ({ ...f, notes: e.target.value }))}
                    placeholder="Preferensi produk, riwayat penawaran, atau kontak PIC..."
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              </div>

              {custError && <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-2.5">{custError}</p>}

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#D9E1EC]">
                <button
                  type="button"
                  onClick={() => setCustModalOpen(false)}
                  className="px-4 py-2 text-xs border border-[#CBD5E1] text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={custSaving}
                  className="px-5 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                >
                  {custSaving ? 'Menyimpan...' : 'Simpan Pelanggan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== ADD TEAM MEMBER MODAL ==================== */}
      {teamModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1628]/70 backdrop-blur-[2px]" role="dialog" aria-modal="true">
          <div className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-md shadow-2xl">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between">
              <h3 className="font-serif text-xl font-semibold">Tambah Anggota Tim</h3>
              <button type="button" onClick={() => setTeamModalOpen(false)} className="text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddTeamSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="Contoh: Nadia Kusuma"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Alamat Email</label>
                <input
                  type="email"
                  required
                  value={teamEmail}
                  onChange={(e) => setTeamEmail(e.target.value)}
                  placeholder="nadia@radenadigital.id"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Peran Akses</label>
                <select
                  value={teamRole}
                  onChange={(e) => setTeamRole(e.target.value as UserRole)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="editor">Editor CMS</option>
                  <option value="customer">Pelanggan</option>
                  <option value="member">Anggota</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>
              {teamError && <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-2.5">{teamError}</p>}
              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#D9E1EC]">
                <button
                  type="button"
                  onClick={() => setTeamModalOpen(false)}
                  className="px-4 py-2 text-xs border border-[#CBD5E1] text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={teamSaving}
                  className="px-5 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                >
                  {teamSaving ? 'Menyimpan...' : 'Simpan Pengguna'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
