import { useMemo, useState } from 'react';
import { ArrowRight, Calculator, Compass, Flame, ShieldCheck, Sparkles, Store } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppView, Order, Product } from '../../types/cms';
import { formatCompactIDR, formatIDR } from '../../lib/formatters';
import { PromptLibrarySection } from './PromptLibrarySection';
import { BankHookSection } from './BankHookSection';
import { AiDirectorySection } from './AiDirectorySection';

interface FinancialCalculatorViewProps {
  products: Product[];
  orders?: Order[];
  isSignedIn?: boolean;
  userId?: string;
  isAdmin?: boolean;
  onSignIn?: () => Promise<void>;
  onSelectProduct: (product: Product) => void;
  onNavigate: (view: AppView) => void;
}

type CalcTab = 'budget' | 'emergency' | 'hpp' | 'prompts' | 'hooks' | 'directory';

const HPP_PRESETS = [
  { id: 'fnb', label: 'Makanan / Minuman', material: 750000, packaging: 150000, ops: 100000, qty: 100, margin: 40, discount: 0 },
  { id: 'digital', label: 'Produk Digital', material: 200000, packaging: 50000, ops: 250000, qty: 50, margin: 70, discount: 15 },
  { id: 'fashion', label: 'Fashion / Kriya', material: 1800000, packaging: 250000, ops: 350000, qty: 40, margin: 35, discount: 10 },
] as const;

interface BudgetPreset {
  id: string;
  label: string;
  desc: string;
  needs: number;
  wants: number;
  savings: number;
}

const BUDGET_PRESETS: BudgetPreset[] = [
  {
    id: 'balanced',
    label: '50 / 30 / 20 Seimbang',
    desc: 'Cocok untuk mulai disiplin mengatur gaji pertama.',
    needs: 50,
    wants: 30,
    savings: 20,
  },
  {
    id: 'aggressive',
    label: '40 / 20 / 40 Agresif Nabung',
    desc: 'Untuk mempercepat dana darurat atau target aset.',
    needs: 40,
    wants: 20,
    savings: 40,
  },
  {
    id: 'starter',
    label: '60 / 25 / 15 Awal Karier',
    desc: 'Realistis saat biaya hidup pokok masih dominan.',
    needs: 60,
    wants: 25,
    savings: 15,
  },
];

const QUICK_INCOMES = [3000000, 5000000, 7500000, 10000000];

const DEPENDENT_OPTIONS = [
  { key: 'single', label: 'Lajang', months: 6, note: 'Ideal 6x pengeluaran wajib bulanan' },
  { key: 'married', label: 'Menikah (tanpa anak)', months: 9, note: 'Ideal 9x pengeluaran wajib bulanan' },
  { key: 'family', label: 'Menikah (dengan anak)', months: 12, note: 'Ideal 12x pengeluaran wajib bulanan' },
] as const;

export function FinancialCalculatorView({
  products,
  orders = [],
  isSignedIn = false,
  userId,
  isAdmin = false,
  onSignIn,
  onSelectProduct,
  onNavigate,
}: FinancialCalculatorViewProps) {
  const [activeTab, setActiveTab] = useState<CalcTab>(() => {
    if (typeof window === 'undefined') return 'budget';
    const path = window.location.pathname.replace(/\/+$/, '');
    if (path === '/pustaka-prompt') return 'prompts';
    if (path === '/bank-hook') return 'hooks';
    if (path === '/direktori-ai' || path === '/tools-ai') return 'directory';
    return 'budget';
  });

  const hasPremiumPromptAccess = useMemo(
    () =>
      isAdmin ||
      orders.some((o) => (o.status === 'paid' || o.status === 'completed') && o.totalAmount > 0),
    [isAdmin, orders]
  );

  // Budget calculator state
  const [monthlyIncome, setMonthlyIncome] = useState(5000000);
  const [presetId, setPresetId] = useState<string>('balanced');

  // Emergency fund calculator state
  const [monthlyExpense, setMonthlyExpense] = useState(3000000);
  const [statusKey, setStatusKey] = useState<(typeof DEPENDENT_OPTIONS)[number]['key']>('single');
  const [currentSaved, setCurrentSaved] = useState(4500000);
  const [monthlySaving, setMonthlySaving] = useState(1000000);

  // HPP & Margin UMKM state
  const [hppMaterial, setHppMaterial] = useState(750000);
  const [hppPackaging, setHppPackaging] = useState(150000);
  const [hppOps, setHppOps] = useState(100000);
  const [hppQty, setHppQty] = useState(100);
  const [targetMarginPct, setTargetMarginPct] = useState(40);
  const [promoDiscountPct, setPromoDiscountPct] = useState(0);

  const selectedPreset = useMemo(
    () => BUDGET_PRESETS.find((p) => p.id === presetId) || BUDGET_PRESETS[0],
    [presetId]
  );

  const budgetBreakdown = useMemo(() => {
    const safeIncome = Math.max(0, Number.isFinite(monthlyIncome) ? monthlyIncome : 0);
    const needsAmt = Math.round((safeIncome * selectedPreset.needs) / 100);
    const wantsAmt = Math.round((safeIncome * selectedPreset.wants) / 100);
    const savingsAmt = Math.max(0, safeIncome - needsAmt - wantsAmt);
    return [
      {
        name: 'Kebutuhan Pokok',
        percent: selectedPreset.needs,
        value: needsAmt,
        color: '#B91C1C',
        hint: 'Kos/kontrakan, makan harian, transportasi, listrik, dan cicilan wajib.',
      },
      {
        name: 'Keinginan & Gaya Hidup',
        percent: selectedPreset.wants,
        value: wantsAmt,
        color: '#EAB308',
        hint: 'Nongkrong, hiburan, langganan aplikasi, hobi, dan belanja non-prioritas.',
      },
      {
        name: 'Tabungan & Investasi',
        percent: selectedPreset.savings,
        value: savingsAmt,
        color: '#1D4ED8',
        hint: 'Dana darurat, tabungan tujuan jangka pendek, serta instrumen investasi.',
      },
    ];
  }, [monthlyIncome, selectedPreset]);

  const selectedDependent = useMemo(
    () => DEPENDENT_OPTIONS.find((d) => d.key === statusKey) || DEPENDENT_OPTIONS[0],
    [statusKey]
  );

  const emergencyResult = useMemo(() => {
    const expense = Math.max(0, Number.isFinite(monthlyExpense) ? monthlyExpense : 0);
    const saved = Math.max(0, Number.isFinite(currentSaved) ? currentSaved : 0);
    const savingPerMonth = Math.max(0, Number.isFinite(monthlySaving) ? monthlySaving : 0);

    const target = expense * selectedDependent.months;
    const gap = Math.max(0, target - saved);
    const progressPercent = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
    const monthsNeeded = gap === 0 ? 0 : savingPerMonth > 0 ? Math.ceil(gap / savingPerMonth) : null;

    return { target, saved, gap, progressPercent, monthsNeeded };
  }, [monthlyExpense, currentSaved, monthlySaving, selectedDependent]);

  const finansiaProduct = useMemo(
    () =>
      products.find(
        (p) =>
          p.status === 'published' &&
          (p.slug.includes('finansia') || p.title.toLowerCase().includes('finansia'))
      ) || products.find((p) => p.status === 'published' && p.category === 'E-Book Interaktif'),
    [products]
  );

  const hppResult = useMemo(() => {
    const material = Math.max(0, Number.isFinite(hppMaterial) ? hppMaterial : 0);
    const packaging = Math.max(0, Number.isFinite(hppPackaging) ? hppPackaging : 0);
    const ops = Math.max(0, Number.isFinite(hppOps) ? hppOps : 0);
    const qty = Math.max(1, Math.floor(Number.isFinite(hppQty) ? hppQty : 1));
    const marginPct = Math.min(90, Math.max(5, Number.isFinite(targetMarginPct) ? targetMarginPct : 40));
    const discountPct = Math.min(80, Math.max(0, Number.isFinite(promoDiscountPct) ? promoDiscountPct : 0));

    const totalBatchCost = material + packaging + ops;
    const hppPerUnit = Math.round(totalBatchCost / qty);
    const recommendedPrice = Math.round(hppPerUnit / (1 - marginPct / 100));
    const finalPrice = Math.round(recommendedPrice * (1 - discountPct / 100));
    const profitPerUnit = finalPrice - hppPerUnit;
    const effectiveMarginPct = finalPrice > 0 ? Math.round((profitPerUnit / finalPrice) * 1000) / 10 : 0;
    const markupPct = hppPerUnit > 0 ? Math.round(((finalPrice - hppPerUnit) / hppPerUnit) * 1000) / 10 : 0;
    const totalRevenue = finalPrice * qty;
    const totalProfit = totalRevenue - totalBatchCost;
    const bepUnits = finalPrice > 0 ? Math.ceil(totalBatchCost / finalPrice) : null;

    const chartData = [
      { name: 'HPP / Unit', value: hppPerUnit, color: '#0F2242' },
      { name: 'Harga Jual', value: finalPrice, color: '#1D4ED8' },
      { name: profitPerUnit >= 0 ? 'Laba / Unit' : 'Rugi / Unit', value: Math.abs(profitPerUnit), color: profitPerUnit >= 0 ? '#15803D' : '#B91C1C' },
    ];

    return {
      totalBatchCost,
      hppPerUnit,
      recommendedPrice,
      finalPrice,
      profitPerUnit,
      effectiveMarginPct,
      markupPct,
      totalRevenue,
      totalProfit,
      bepUnits,
      qty,
      discountPct,
      chartData,
    };
  }, [hppMaterial, hppPackaging, hppOps, hppQty, targetMarginPct, promoDiscountPct]);

  return (
    <section className="max-w-[1200px] mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
      <div className="space-y-3 max-w-2xl border-b border-[#D9E1EC] pb-6">
        <p className="text-xs font-semibold text-[#1D4ED8]">Tools Gratis Interaktif</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F172A] leading-tight">
          Kalkulator, Prompt &amp; Direktori AI
        </h1>
        <p className="text-sm text-[#334155] leading-relaxed">
          Simulasikan keuangan &amp; HPP UMKM, jelajahi pustaka prompt, bank hook, serta direktori 4.800+ tools AI &amp; produktivitas dalam satu tempat.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EEF2F7] border border-[#D9E1EC] w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('budget')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'budget' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
          }`}
        >
          <Calculator className="w-3.5 h-3.5" />
          Alokasi Gaji Bulanan
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('emergency')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'emergency' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Target Dana Darurat
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('hpp')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'hpp' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          HPP &amp; Margin UMKM
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('prompts')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'prompts' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Pustaka Prompt AI
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('hooks')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'hooks' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          Bank Hook (68)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'directory' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          Direktori AI &amp; Tools
        </button>
      </div>

      {activeTab === 'prompts' ? (
        <PromptLibrarySection
          products={products}
          hasPremiumAccess={hasPremiumPromptAccess}
          isSignedIn={isSignedIn}
          userId={userId}
          onSignIn={onSignIn || (async () => {})}
          onSelectProduct={onSelectProduct}
          onNavigate={onNavigate}
        />
      ) : activeTab === 'hooks' ? (
        <BankHookSection userId={userId} />
      ) : activeTab === 'directory' ? (
        <AiDirectorySection userId={userId} />
      ) : activeTab === 'budget' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Input Panel */}
          <div className="lg:col-span-5 bg-white border border-[#D9E1EC] p-6 space-y-6">
            <div className="space-y-2">
              <label htmlFor="calc-income" className="block text-xs font-semibold text-[#0F2242]">
                Penghasilan Bersih per Bulan (IDR)
              </label>
              <input
                id="calc-income"
                type="number"
                min={0}
                step={100000}
                value={monthlyIncome}
                onChange={(e) => setMonthlyIncome(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 text-lg font-mono tabular-nums font-semibold bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {QUICK_INCOMES.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setMonthlyIncome(amt)}
                    className={`px-2.5 py-1 text-[11px] font-mono tabular-nums border transition-colors cursor-pointer ${
                      monthlyIncome === amt
                        ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                        : 'bg-[#F6F8FB] text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                    }`}
                  >
                    {(amt / 1000000).toString().replace('.', ',')} Jt
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-[#EEF2F7]">
              <p className="text-xs font-semibold text-[#0F2242]">Pilih Strategi Alokasi</p>
              <div className="space-y-2">
                {BUDGET_PRESETS.map((preset) => {
                  const active = preset.id === presetId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setPresetId(preset.id)}
                      className={`w-full text-left p-3.5 border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F2242] text-white border-[#0F2242]'
                          : 'bg-[#F6F8FB] text-[#0F172A] border-[#D9E1EC] hover:border-[#2563EB]'
                      }`}
                    >
                      <p className={`text-xs font-semibold ${active ? 'text-[#FACC15]' : 'text-[#0F2242]'}`}>
                        {preset.label}
                      </p>
                      <p className={`text-xs mt-0.5 ${active ? 'text-[#CBD5E1]' : 'text-[#64748B]'}`}>
                        {preset.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Results + Chart */}
          <div className="lg:col-span-7 bg-white border border-[#D9E1EC] p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#EEF2F7]">
              <div>
                <p className="text-xs text-[#64748B]">Hasil Simulasi Bulanan</p>
                <h2 className="font-serif text-2xl font-semibold text-[#0F2242]">{selectedPreset.label}</h2>
              </div>
              <p className="font-mono text-lg tabular-nums font-semibold text-[#B91C1C]">
                {formatIDR(monthlyIncome)}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-5 h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={budgetBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={86}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {budgetBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatIDR(Number(val))}
                      contentStyle={{
                        backgroundColor: '#0F2242',
                        border: 'none',
                        color: '#FFFFFF',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="md:col-span-7 space-y-4">
                {budgetBreakdown.map((row) => (
                  <div key={row.name} className="pb-3.5 border-b border-[#EEF2F7] last:border-b-0 last:pb-0">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                        <span
                          className="w-2.5 h-2.5 inline-block shrink-0"
                          style={{ backgroundColor: row.color }}
                          aria-hidden="true"
                        />
                        {row.name} · {row.percent}%
                      </span>
                      <span className="font-mono text-sm font-semibold tabular-nums text-[#0F2242] whitespace-nowrap">
                        {formatIDR(row.value)}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{row.hint}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === 'emergency' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Emergency Fund Inputs */}
          <div className="lg:col-span-5 bg-white border border-[#D9E1EC] p-6 space-y-5">
            <div>
              <label htmlFor="ef-expense" className="block text-xs font-semibold text-[#0F2242] mb-1.5">
                Pengeluaran Wajib per Bulan (IDR)
              </label>
              <input
                id="ef-expense"
                type="number"
                min={0}
                step={100000}
                value={monthlyExpense}
                onChange={(e) => setMonthlyExpense(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0F2242]">Status &amp; Tanggungan</p>
              <div className="grid grid-cols-1 gap-2">
                {DEPENDENT_OPTIONS.map((opt) => {
                  const active = opt.key === statusKey;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setStatusKey(opt.key)}
                      className={`text-left px-3.5 py-2.5 border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F2242] text-white border-[#0F2242]'
                          : 'bg-[#F6F8FB] text-[#0F172A] border-[#D9E1EC] hover:border-[#2563EB]'
                      }`}
                    >
                      <span className={`text-xs font-semibold ${active ? 'text-[#FACC15]' : 'text-[#0F2242]'}`}>
                        {opt.label}
                      </span>
                      <span className={`block text-[11px] mt-0.5 ${active ? 'text-[#CBD5E1]' : 'text-[#64748B]'}`}>
                        {opt.note}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="ef-saved" className="block text-xs font-semibold text-[#0F2242] mb-1.5">
                Dana Darurat Saat Ini (IDR)
              </label>
              <input
                id="ef-saved"
                type="number"
                min={0}
                step={250000}
                value={currentSaved}
                onChange={(e) => setCurrentSaved(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ef-saving" className="block text-xs font-semibold text-[#0F2242] mb-1.5">
                Rencana Nabung per Bulan (IDR)
              </label>
              <input
                id="ef-saving"
                type="number"
                min={0}
                step={100000}
                value={monthlySaving}
                onChange={(e) => setMonthlySaving(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          {/* Emergency Fund Result */}
          <div className="lg:col-span-7 bg-white border border-[#D9E1EC] p-6 space-y-6">
            <div className="pb-4 border-b border-[#EEF2F7]">
              <p className="text-xs text-[#64748B]">Target Ideal ({selectedDependent.months}x Pengeluaran Wajib)</p>
              <p className="font-mono text-3xl sm:text-4xl font-semibold tabular-nums text-[#0F2242] mt-1">
                {formatIDR(emergencyResult.target)}
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1D4ED8]">Progres Dana Darurat</span>
                <span className="font-mono tabular-nums font-semibold text-[#0F2242]">
                  {emergencyResult.progressPercent}%
                </span>
              </div>
              <div className="w-full h-3 bg-[#EEF2F7] overflow-hidden">
                <div
                  className="h-full bg-[#1D4ED8] transition-all duration-300"
                  style={{ width: `${emergencyResult.progressPercent}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="bg-[#F6F8FB] border border-[#D9E1EC] p-4">
                <p className="text-[11px] text-[#64748B]">Tersedia Saat Ini</p>
                <p className="font-mono text-base font-semibold tabular-nums text-[#0F2242] mt-1">
                  {formatIDR(emergencyResult.saved)}
                </p>
              </div>
              <div className="bg-[#F6F8FB] border border-[#D9E1EC] p-4">
                <p className="text-[11px] text-[#64748B]">Masih Dibutuhkan</p>
                <p className="font-mono text-base font-semibold tabular-nums text-[#B91C1C] mt-1">
                  {formatIDR(emergencyResult.gap)}
                </p>
              </div>
              <div className="bg-[#FEFCE8] border border-[#FDE047] p-4">
                <p className="text-[11px] text-[#713F12]">Estimasi Tercapai</p>
                <p className="font-mono text-base font-semibold tabular-nums text-[#0F2242] mt-1">
                  {emergencyResult.gap === 0
                    ? 'Sudah Tercapai'
                    : emergencyResult.monthsNeeded === null
                    ? 'Isi nabung/bulan'
                    : `${emergencyResult.monthsNeeded} bulan`}
                </p>
              </div>
            </div>

            <p className="text-xs text-[#334155] leading-relaxed bg-[#EFF6FF] border border-[#BFDBFE] p-4">
              {emergencyResult.gap === 0
                ? 'Target dana darurat Anda sudah terpenuhi. Pertimbangkan menjaga dana di instrumen likuid yang aman sebelum memindahkan kelebihan tabungan ke investasi jangka panjang.'
                : `Dengan menyisihkan ${formatIDR(monthlySaving)} setiap bulan, Anda membutuhkan sekitar ${
                    emergencyResult.monthsNeeded ?? '-'
                  } bulan (${
                    emergencyResult.monthsNeeded ? `${(emergencyResult.monthsNeeded / 12).toFixed(1).replace('.', ',')} tahun` : '-'
                  }) untuk mencapai titik aman finansial.`}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* HPP Inputs */}
          <div className="lg:col-span-5 bg-white border border-[#D9E1EC] p-6 space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#0F2242]">Contoh Cepat Bisnis</p>
              <div className="flex flex-wrap gap-1.5">
                {HPP_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setHppMaterial(preset.material);
                      setHppPackaging(preset.packaging);
                      setHppOps(preset.ops);
                      setHppQty(preset.qty);
                      setTargetMarginPct(preset.margin);
                      setPromoDiscountPct(preset.discount);
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium bg-[#F6F8FB] border border-[#CBD5E1] text-[#0F2242] hover:border-[#2563EB] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#EEF2F7]">
              <div>
                <label htmlFor="hpp-material" className="block text-xs font-medium text-[#334155] mb-1">
                  Biaya Bahan Baku (IDR)
                </label>
                <input
                  id="hpp-material"
                  type="number"
                  min={0}
                  step={10000}
                  value={hppMaterial}
                  onChange={(e) => setHppMaterial(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="hpp-packaging" className="block text-xs font-medium text-[#334155] mb-1">
                  Kemasan &amp; Produksi (IDR)
                </label>
                <input
                  id="hpp-packaging"
                  type="number"
                  min={0}
                  step={10000}
                  value={hppPackaging}
                  onChange={(e) => setHppPackaging(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="hpp-ops" className="block text-xs font-medium text-[#334155] mb-1">
                  Operasional &amp; Iklan (IDR)
                </label>
                <input
                  id="hpp-ops"
                  type="number"
                  min={0}
                  step={10000}
                  value={hppOps}
                  onChange={(e) => setHppOps(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="hpp-qty" className="block text-xs font-medium text-[#334155] mb-1">
                  Jumlah Produksi (Unit)
                </label>
                <input
                  id="hpp-qty"
                  type="number"
                  min={1}
                  value={hppQty}
                  onChange={(e) => setHppQty(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-[#EEF2F7]">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="hpp-margin" className="font-semibold text-[#0F2242]">
                  Target Margin Laba Kotor
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#1D4ED8]">{targetMarginPct}%</span>
              </div>
              <input
                id="hpp-margin"
                type="range"
                min={5}
                max={85}
                step={5}
                value={targetMarginPct}
                onChange={(e) => setTargetMarginPct(Number(e.target.value))}
                className="w-full accent-[#1D4ED8] cursor-pointer"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="hpp-discount" className="font-semibold text-[#0F2242]">
                  Simulasi Diskon Promo (Opsional)
                </label>
                <span className="font-mono tabular-nums font-semibold text-[#B91C1C]">{promoDiscountPct}%</span>
              </div>
              <input
                id="hpp-discount"
                type="range"
                min={0}
                max={60}
                step={5}
                value={promoDiscountPct}
                onChange={(e) => setPromoDiscountPct(Number(e.target.value))}
                className="w-full accent-[#B91C1C] cursor-pointer"
              />
            </div>
          </div>

          {/* HPP Result & Chart */}
          <div className="lg:col-span-7 bg-white border border-[#D9E1EC] p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#EEF2F7]">
              <div>
                <p className="text-xs text-[#64748B]">
                  {hppResult.discountPct > 0
                    ? `Harga Setelah Diskon ${hppResult.discountPct}% (Normal ${formatIDR(hppResult.recommendedPrice)})`
                    : 'Rekomendasi Harga Jual / Unit'}
                </p>
                <p className="font-mono text-3xl sm:text-4xl font-semibold tabular-nums text-[#0F2242] mt-1">
                  {formatIDR(hppResult.finalPrice)}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-[11px] text-[#64748B]">HPP / Unit</p>
                <p className="font-mono text-lg font-semibold tabular-nums text-[#B91C1C]">
                  {formatIDR(hppResult.hppPerUnit)}
                </p>
              </div>
            </div>

            <div className="h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hppResult.chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#334155' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                  <YAxis
                    tickFormatter={(v) => formatCompactIDR(Number(v))}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    width={72}
                  />
                  <Tooltip
                    formatter={(val) => formatIDR(Number(val))}
                    contentStyle={{ backgroundColor: '#0F2242', border: 'none', color: '#FFFFFF', fontSize: '12px' }}
                  />
                  <Bar dataKey="value" maxBarSize={68}>
                    {hppResult.chartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-[#F6F8FB] border border-[#D9E1EC] p-3.5">
                <p className="text-[11px] text-[#64748B]">Laba / Unit</p>
                <p
                  className={`font-mono text-sm sm:text-base font-semibold tabular-nums mt-0.5 ${
                    hppResult.profitPerUnit >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {hppResult.profitPerUnit >= 0 ? formatIDR(hppResult.profitPerUnit) : `-${formatIDR(Math.abs(hppResult.profitPerUnit))}`}
                </p>
              </div>
              <div className="bg-[#F6F8FB] border border-[#D9E1EC] p-3.5">
                <p className="text-[11px] text-[#64748B]">Margin · Markup</p>
                <p className="font-mono text-sm sm:text-base font-semibold tabular-nums text-[#1D4ED8] mt-0.5">
                  {hppResult.effectiveMarginPct}% · {hppResult.markupPct}%
                </p>
              </div>
              <div className="bg-[#F6F8FB] border border-[#D9E1EC] p-3.5">
                <p className="text-[11px] text-[#64748B]">Titik Impas (BEP)</p>
                <p className="font-mono text-sm sm:text-base font-semibold tabular-nums text-[#0F2242] mt-0.5">
                  {hppResult.bepUnits !== null ? `${hppResult.bepUnits} unit` : '-'}
                </p>
              </div>
              <div className="bg-[#FEFCE8] border border-[#FDE047] p-3.5">
                <p className="text-[11px] text-[#713F12]">Total Laba Batch</p>
                <p
                  className={`font-mono text-sm sm:text-base font-semibold tabular-nums mt-0.5 ${
                    hppResult.totalProfit >= 0 ? 'text-[#0F2242]' : 'text-[#B91C1C]'
                  }`}
                >
                  {hppResult.totalProfit >= 0 ? formatCompactIDR(hppResult.totalProfit) : `-${formatCompactIDR(Math.abs(hppResult.totalProfit))}`}
                </p>
              </div>
            </div>

            <p
              className={`text-xs leading-relaxed p-4 border ${
                hppResult.profitPerUnit >= 0
                  ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              {hppResult.profitPerUnit >= 0
                ? `Dengan modal batch ${formatIDR(hppResult.totalBatchCost)} untuk ${hppResult.qty} unit, potensi omzet kotor sebesar ${formatIDR(hppResult.totalRevenue)}. Jual minimal ${hppResult.bepUnits ?? '-'} unit untuk balik modal.`
                : `Peringatan: Diskon promo ${hppResult.discountPct}% membuat harga jual berada di bawah HPP per unit. Kurangi persentase diskon atau naikkan harga jual normal agar tidak rugi.`}
            </p>
          </div>
        </div>
      )}

      {/* Contextual CTA to Finansia E-Book */}
      {activeTab !== 'prompts' && activeTab !== 'hooks' && activeTab !== 'directory' && (
        <div className="bg-[#0F2242] text-white border border-[#2563EB]/40 overflow-hidden">
          <div className="triad-rule w-full" aria-hidden="true" />
          <div className="p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <p className="text-xs font-semibold text-[#FACC15]">Lanjutkan Belajar</p>
              <h3 className="font-serif text-2xl font-semibold">
                {finansiaProduct ? finansiaProduct.title : 'Panduan Keuangan Interaktif Radena Digital'}
              </h3>
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                Dapatkan panduan lengkap, checklist bulanan, dan template pelacak keuangan siap pakai untuk mempraktikkan hasil simulasi di atas secara konsisten.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (finansiaProduct) {
                  onSelectProduct(finansiaProduct);
                } else {
                  onNavigate('products');
                }
              }}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 text-xs font-bold bg-[#FACC15] text-[#0A1628] hover:bg-[#FDE047] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
            >
              {finansiaProduct ? `Lihat Detail · ${formatIDR(finansiaProduct.price)}` : 'Jelajahi Katalog'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
