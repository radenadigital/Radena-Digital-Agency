import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileEdit,
  Image as ImageIcon,
  Mail,
  MessageCircle,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  Order,
  OrderStatus,
  ProductAccess,
  SiteSettings,
  UserProfile,
} from '../../types/cms';
import { buildWhatsAppUrl, formatIDR } from '../../lib/formatters';
import {
  DEFAULT_FOLLOW_UP_TEMPLATES,
  FOLLOW_UP_PLACEHOLDERS,
  FOLLOW_UP_TEMPLATE_LABELS,
  buildFollowUpEmailSubject,
  buildGmailComposeUrl,
  buildMailtoUrl,
  clearFollowUpLogEntry,
  getOrderAgeHours,
  getOrderAgeLabel,
  getOrderTimestampMs,
  getRecommendedTemplateForOrder,
  isValidFollowUpEmail,
  loadCustomFollowUpTemplates,
  loadFollowUpLog,
  recordFollowUpSent,
  renderFollowUpTemplate,
  resetCustomFollowUpTemplates,
  saveCustomFollowUpTemplates,
  type FollowUpLogEntry,
  type FollowUpTemplateKey,
  type GreetingStyle,
} from '../../lib/whatsappFollowUp';

interface WhatsAppFollowUpPanelProps {
  orders: Order[];
  productAccessMap: Record<string, ProductAccess>;
  users: UserProfile[];
  settings: SiteSettings;
  isAdmin: boolean;
  onUpdateStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onOpenOrdersTab: () => void;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
}

type PanelMode = 'generator' | 'templates';
type QueueFilter = 'all' | 'uncontacted' | 'contacted' | 'with-proof';

const DEADLINE_PRESETS = [
  'hari ini pukul 21.00 WIB',
  '24 jam ke depan',
  'besok pukul 12.00 WIB',
];

const PENDING_TEMPLATE_META = FOLLOW_UP_TEMPLATE_LABELS.filter((t) => t.group === 'pending');

const SAMPLE_ORDER: Order = {
  id: 'sample-order',
  orderCode: 'RD-2026-1042',
  buyerUid: 'sample-buyer',
  customerName: 'Budi Santoso',
  customerEmail: 'budi@contoh.id',
  customerPhone: '081234567890',
  productId: 'sample-product',
  productTitle: 'All-Access Pass — 500 Ide Produk Digital',
  category: 'Web App & Tools',
  quantity: 1,
  unitPrice: 99000,
  totalAmount: 99000,
  monthKey: '2026-12',
  status: 'pending',
};

function formatShortTimestamp(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function WhatsAppFollowUpPanel({
  orders,
  productAccessMap,
  users,
  settings,
  isAdmin,
  onUpdateStatus,
  onOpenOrdersTab,
  onNotify,
}: WhatsAppFollowUpPanelProps) {
  const [panelMode, setPanelMode] = useState<PanelMode>('generator');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('all');
  const [sortOrder, setSortOrder] = useState<'oldest' | 'newest'>('oldest');
  const [search, setSearch] = useState('');

  const [templates, setTemplates] = useState<Record<FollowUpTemplateKey, string>>(() =>
    loadCustomFollowUpTemplates()
  );
  const [draftTemplates, setDraftTemplates] = useState<Record<FollowUpTemplateKey, string>>(() =>
    loadCustomFollowUpTemplates()
  );
  const [editingTemplateKey, setEditingTemplateKey] = useState<FollowUpTemplateKey>('reminder');
  const templateTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [followUpLog, setFollowUpLog] = useState<Record<string, FollowUpLogEntry>>(() =>
    loadFollowUpLog()
  );

  const [greeting, setGreeting] = useState<GreetingStyle>('kak');
  const [deadlineText, setDeadlineText] = useState(DEADLINE_PRESETS[0]);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [activeTemplate, setActiveTemplate] = useState<FollowUpTemplateKey>('reminder');
  const [phoneInput, setPhoneInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [isSubjectEdited, setIsSubjectEdited] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [isMessageEdited, setIsMessageEdited] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);

  const userPhoneByEmail = useMemo(() => {
    const map: Record<string, string> = {};
    users.forEach((u) => {
      if (u.email && u.phone) {
        map[u.email.toLowerCase()] = u.phone;
      }
    });
    return map;
  }, [users]);

  const pendingOrders = useMemo(() => {
    const list = orders.filter((o) => o.status === 'pending');
    return list.sort((a, b) => {
      const ta = getOrderTimestampMs(a) ?? 0;
      const tb = getOrderTimestampMs(b) ?? 0;
      return sortOrder === 'oldest' ? ta - tb : tb - ta;
    });
  }, [orders, sortOrder]);

  const stats = useMemo(() => {
    let totalValue = 0;
    let contacted = 0;
    let withProof = 0;
    pendingOrders.forEach((o) => {
      totalValue += o.totalAmount;
      if (followUpLog[o.id]?.count > 0) contacted += 1;
      if (o.paymentNote || o.hasPaymentProof) withProof += 1;
    });
    return {
      totalCount: pendingOrders.length,
      totalValue,
      contacted,
      uncontacted: Math.max(0, pendingOrders.length - contacted),
      withProof,
    };
  }, [followUpLog, pendingOrders]);

  const filteredQueue = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pendingOrders.filter((o) => {
      const isContacted = (followUpLog[o.id]?.count || 0) > 0;
      const hasProof = Boolean(o.paymentNote || o.hasPaymentProof);
      if (queueFilter === 'uncontacted' && isContacted) return false;
      if (queueFilter === 'contacted' && !isContacted) return false;
      if (queueFilter === 'with-proof' && !hasProof) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        o.productTitle.toLowerCase().includes(q)
      );
    });
  }, [followUpLog, pendingOrders, queueFilter, search]);

  const selectedOrder = useMemo(
    () =>
      filteredQueue.find((o) => o.id === selectedOrderId) ||
      pendingOrders.find((o) => o.id === selectedOrderId) ||
      filteredQueue[0] ||
      pendingOrders[0] ||
      null,
    [filteredQueue, pendingOrders, selectedOrderId]
  );

  // Sync phone, email & recommended template whenever selectedOrder changes
  useEffect(() => {
    if (!selectedOrder) {
      setPhoneInput('');
      setEmailInput('');
      setEmailSubject('');
      setIsSubjectEdited(false);
      setMessageText('');
      setIsMessageEdited(false);
      return;
    }
    const buyerPhone =
      selectedOrder.customerPhone ||
      userPhoneByEmail[selectedOrder.customerEmail.toLowerCase()] ||
      '';
    const recommended = getRecommendedTemplateForOrder(
      selectedOrder,
      followUpLog[selectedOrder.id]
    );
    setSelectedOrderId(selectedOrder.id);
    setPhoneInput(buyerPhone);
    setEmailInput(selectedOrder.customerEmail || '');
    setEmailSubject(buildFollowUpEmailSubject(recommended, selectedOrder));
    setIsSubjectEdited(false);
    setActiveTemplate(recommended);
    setIsMessageEdited(false);
    setCopied(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedOrder?.id]);

  // Regenerate subject when template changes (unless user manually edited it)
  useEffect(() => {
    if (!selectedOrder || isSubjectEdited) return;
    setEmailSubject(buildFollowUpEmailSubject(activeTemplate, selectedOrder));
  }, [activeTemplate, isSubjectEdited, selectedOrder]);

  // Regenerate message automatically when options or template change (unless user manually edited it)
  useEffect(() => {
    if (!selectedOrder || isMessageEdited) return;
    const access = productAccessMap[selectedOrder.productId];
    const nextText = renderFollowUpTemplate(
      templates[activeTemplate],
      selectedOrder,
      access,
      settings,
      { greeting, deadlineText }
    );
    setMessageText(nextText);
  }, [
    activeTemplate,
    deadlineText,
    greeting,
    isMessageEdited,
    productAccessMap,
    selectedOrder,
    settings,
    templates,
  ]);

  const handleSelectOrder = (order: Order) => {
    setSelectedOrderId(order.id);
    setIsMessageEdited(false);
    setIsSubjectEdited(false);
    setCopied(false);
  };

  const handleRegenerate = () => {
    if (!selectedOrder) return;
    const access = productAccessMap[selectedOrder.productId];
    setMessageText(
      renderFollowUpTemplate(templates[activeTemplate], selectedOrder, access, settings, {
        greeting,
        deadlineText,
      })
    );
    setEmailSubject(buildFollowUpEmailSubject(activeTemplate, selectedOrder));
    setIsMessageEdited(false);
    setIsSubjectEdited(false);
    setCopied(false);
  };

  const handleCopyMessage = async () => {
    if (!messageText.trim()) return;
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      onNotify('Pesan follow-up berhasil disalin.', 'success');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      onNotify('Gagal menyalin pesan ke clipboard.', 'error');
    }
  };

  const handleMarkSent = (orderId: string, templateKey: FollowUpTemplateKey, silent = false) => {
    const next = recordFollowUpSent(orderId, templateKey);
    setFollowUpLog(next);
    if (!silent) {
      onNotify('Riwayat follow-up pesanan tercatat.', 'success');
    }
  };

  const handleResetOrderLog = (orderId: string) => {
    const next = clearFollowUpLogEntry(orderId);
    setFollowUpLog(next);
  };

  const handleJumpNextUncontacted = () => {
    if (pendingOrders.length === 0) return;
    const pool = pendingOrders.filter(
      (o) => o.id !== selectedOrder?.id && (followUpLog[o.id]?.count || 0) === 0
    );
    const nextOrder =
      pool[0] || pendingOrders.find((o) => o.id !== selectedOrder?.id) || null;
    if (nextOrder) {
      setSelectedOrderId(nextOrder.id);
      setIsMessageEdited(false);
      setCopied(false);
    }
  };

  const handleQuickStatusUpdate = async (order: Order, nextStatus: OrderStatus) => {
    if (!isAdmin) return;
    setStatusUpdating(true);
    try {
      await onUpdateStatus(order.id, nextStatus);
      setIsMessageEdited(false);
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleInsertPlaceholder = (token: string) => {
    const textarea = templateTextareaRef.current;
    const current = draftTemplates[editingTemplateKey];
    if (!textarea) {
      setDraftTemplates((prev) => ({
        ...prev,
        [editingTemplateKey]: `${current}${token}`,
      }));
      return;
    }
    const start = textarea.selectionStart ?? current.length;
    const end = textarea.selectionEnd ?? current.length;
    const updated = current.slice(0, start) + token + current.slice(end);
    setDraftTemplates((prev) => ({
      ...prev,
      [editingTemplateKey]: updated,
    }));
    window.requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const handleSaveTemplates = () => {
    saveCustomFollowUpTemplates(draftTemplates);
    setTemplates({ ...draftTemplates });
    setIsMessageEdited(false);
    onNotify('Template follow-up WhatsApp berhasil disimpan di browser ini.', 'success');
  };

  const handleResetTemplates = () => {
    const defaults = resetCustomFollowUpTemplates();
    setTemplates(defaults);
    setDraftTemplates(defaults);
    setIsMessageEdited(false);
    onNotify('Semua template dikembalikan ke versi bawaan.', 'success');
  };

  const selectedWaUrl = selectedOrder
    ? buildWhatsAppUrl(phoneInput.trim(), messageText)
    : null;
  const selectedMailtoUrl = selectedOrder
    ? buildMailtoUrl(emailInput.trim(), emailSubject, messageText)
    : null;
  const selectedGmailUrl = selectedOrder
    ? buildGmailComposeUrl(emailInput.trim(), emailSubject, messageText)
    : null;

  const selectedLog = selectedOrder ? followUpLog[selectedOrder.id] : undefined;
  const recommendedKey = selectedOrder
    ? getRecommendedTemplateForOrder(selectedOrder, selectedLog)
    : 'reminder';

  const previewOrder = selectedOrder || SAMPLE_ORDER;
  const templateLivePreview = renderFollowUpTemplate(
    draftTemplates[editingTemplateKey],
    previewOrder,
    productAccessMap[previewOrder.productId],
    settings,
    { greeting, deadlineText }
  );
  const templateEmailSubjectPreview = buildFollowUpEmailSubject(
    editingTemplateKey,
    previewOrder
  );
  const templateMailtoPreview = buildMailtoUrl(
    previewOrder.customerEmail,
    templateEmailSubjectPreview,
    templateLivePreview
  );

  const hasUnsavedTemplateChanges =
    draftTemplates[editingTemplateKey] !== templates[editingTemplateKey];

  const pendingAgeHours = selectedOrder ? getOrderAgeHours(selectedOrder) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
            Generator Follow-up WhatsApp &amp; Email
          </h2>
          <p className="text-sm text-[#64748B] mt-1 max-w-2xl">
            Siapkan pesan pengingat pembayaran otomatis untuk pesanan yang masih menunggu bayar, sesuaikan template dengan variabel dinamis, lalu salin, kirim via WhatsApp, atau kirim ke Email pembeli.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#EEF2F7] border border-[#D9E1EC] self-start shrink-0">
          <button
            type="button"
            onClick={() => setPanelMode('generator')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              panelMode === 'generator'
                ? 'bg-[#0F2242] text-[#FACC15]'
                : 'text-[#334155] hover:text-[#0F172A]'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
            Generator Pesan ({stats.totalCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setDraftTemplates({ ...templates });
              setPanelMode('templates');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              panelMode === 'templates'
                ? 'bg-[#0F2242] text-[#FACC15]'
                : 'text-[#334155] hover:text-[#0F172A]'
            }`}
          >
            <FileEdit className="w-3.5 h-3.5" />
            Atur Template Otomatis
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-[#64748B]">Menunggu Pembayaran</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-[#0F2242]">
            {stats.totalCount}
            <span className="text-xs font-sans font-normal text-[#64748B] ml-1.5">pesanan</span>
          </p>
          {stats.withProof > 0 && (
            <p className="text-[11px] font-medium text-[#1D4ED8]">
              {stats.withProof} sudah mengirim catatan/bukti bayar
            </p>
          )}
        </div>

        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-[#64748B]">Nilai Potensi Tertunda</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-[#B91C1C]">
            {formatIDR(stats.totalValue)}
          </p>
          <p className="text-[11px] text-[#64748B]">Total nominal seluruh pesanan menunggu bayar</p>
        </div>

        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-[#64748B]">Status Follow-up (Browser Ini)</p>
          <div className="flex items-baseline gap-3">
            <p className="font-mono text-2xl font-bold tabular-nums text-[#A16207]">
              {stats.uncontacted}
              <span className="text-xs font-sans font-normal text-[#64748B] ml-1">belum</span>
            </p>
            <span className="text-[#CBD5E1]">/</span>
            <p className="font-mono text-lg font-semibold tabular-nums text-[#15803D]">
              {stats.contacted}
              <span className="text-xs font-sans font-normal text-[#64748B] ml-1">sudah</span>
            </p>
          </div>
          <p className="text-[11px] text-[#64748B]">Otomatis tercatat saat klik Kirim via WhatsApp / Email</p>
        </div>
      </div>

      {panelMode === 'templates' ? (
        /* ================= TEMPLATE EDITOR MODE ================= */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Template Picker + Variable Buttons */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white border border-[#D9E1EC] p-4 space-y-2.5">
              <p className="text-xs font-semibold text-[#0F2242]">Pilih Template</p>
              <div className="space-y-1.5">
                {DEFAULT_FOLLOW_UP_TEMPLATES.map((tpl) => {
                  const active = editingTemplateKey === tpl.key;
                  const modified = draftTemplates[tpl.key] !== tpl.body;
                  return (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() => setEditingTemplateKey(tpl.key)}
                      className={`w-full text-left p-3 border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                          : 'bg-[#F8FAFC] text-[#0F172A] border-[#D9E1EC] hover:border-[#2563EB]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{tpl.label}</span>
                        <span
                          className={`text-[10px] font-mono ${
                            active ? 'text-[#FDE047]' : modified ? 'text-[#1D4ED8]' : 'text-[#64748B]'
                          }`}
                        >
                          {tpl.group === 'delivery' ? 'Akses' : modified ? 'Kustom' : 'Bawaan'}
                        </span>
                      </div>
                      <p
                        className={`text-[11px] mt-0.5 ${
                          active ? 'text-[#CBD5E1]' : 'text-[#64748B]'
                        }`}
                      >
                        {tpl.hint}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-[#D9E1EC] p-4 space-y-2.5">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#0F2242]">Variabel Otomatis</p>
                <p className="text-[11px] text-[#64748B]">
                  Klik variabel untuk menyisipkannya ke posisi kursor di template.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FOLLOW_UP_PLACEHOLDERS.map((item) => (
                  <button
                    key={item.token}
                    type="button"
                    onClick={() => handleInsertPlaceholder(item.token)}
                    title={item.desc}
                    className="px-2 py-1 text-[11px] font-mono bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
                  >
                    {item.token}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Editor & Live Preview */}
          <div className="lg:col-span-8 space-y-5">
            <div className="bg-white border border-[#D9E1EC] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EEF2F7]">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#0F172A]">
                    Edit:{' '}
                    {
                      DEFAULT_FOLLOW_UP_TEMPLATES.find((t) => t.key === editingTemplateKey)
                        ?.label
                    }
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Perubahan otomatis dipakai di panel ini maupun tombol WhatsApp di menu Pesanan.
                  </p>
                </div>
                {hasUnsavedTemplateChanges && (
                  <span className="text-[11px] font-semibold text-[#A16207] bg-[#FEFCE8] border border-[#FDE047] px-2 py-0.5">
                    Belum disimpan
                  </span>
                )}
              </div>

              <textarea
                ref={templateTextareaRef}
                rows={10}
                value={draftTemplates[editingTemplateKey]}
                onChange={(e) =>
                  setDraftTemplates((prev) => ({
                    ...prev,
                    [editingTemplateKey]: e.target.value,
                  }))
                }
                className="w-full px-3.5 py-3 text-xs sm:text-sm font-mono leading-relaxed bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleResetTemplates}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#B91C1C] hover:text-[#B91C1C] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Semua ke Default
                </button>

                <button
                  type="button"
                  onClick={handleSaveTemplates}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] transition-colors cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Simpan Template
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#D9E1EC] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#0F2242]">
                  Pratinjau Hasil ({previewOrder.orderCode} · {previewOrder.customerName})
                </p>
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { key: 'kak', label: 'Kak' },
                      { key: 'bapak-ibu', label: 'Bapak/Ibu' },
                      { key: 'plain', label: 'Nama saja' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setGreeting(opt.key)}
                      className={`px-2 py-1 text-[11px] font-semibold border cursor-pointer ${
                        greeting === opt.key
                          ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                          : 'bg-white text-[#475569] border-[#CBD5E1] hover:border-[#1D4ED8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="bg-[#EFF6FF] border border-[#BFDBFE] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <p className="text-[#1E3A8A] truncate min-w-0">
                  <span className="font-semibold">Subjek Email:</span> {templateEmailSubjectPreview}
                </p>
                {templateMailtoPreview && (
                  <a
                    href={templateMailtoPreview}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-white border border-[#93C5FD] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors shrink-0"
                  >
                    <Mail className="w-3 h-3" />
                    Coba di Email
                  </a>
                )}
              </div>
              <div className="bg-[#F0FDF4] border border-[#BBF7D0] p-4 text-xs sm:text-sm text-[#0F172A] leading-relaxed whitespace-pre-wrap">
                {templateLivePreview}
              </div>
            </div>
          </div>
        </div>
      ) : pendingOrders.length === 0 ? (
        /* ================= EMPTY STATE (ALL CLEAR) ================= */
        <div className="bg-white border border-[#D9E1EC] py-16 px-6 text-center space-y-4">
          <CheckCircle2 className="w-10 h-10 text-[#15803D] mx-auto" />
          <div className="space-y-1">
            <h3 className="font-serif text-2xl font-semibold text-[#0F2242]">
              Semua pesanan sudah beres!
            </h3>
            <p className="text-sm text-[#64748B] max-w-md mx-auto">
              Saat ini tidak ada pesanan berstatus menunggu pembayaran. Pesanan baru yang belum dibayar akan otomatis masuk ke antrean ini.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setDraftTemplates({ ...templates });
                setPanelMode('templates');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] transition-colors cursor-pointer"
            >
              <FileEdit className="w-3.5 h-3.5" />
              Siapkan Template Otomatis
            </button>
            <button
              type="button"
              onClick={onOpenOrdersTab}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#2563EB] transition-colors cursor-pointer"
            >
              Lihat Semua Pesanan
            </button>
          </div>
        </div>
      ) : (
        /* ================= GENERATOR WORKSPACE ================= */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Pending Orders Queue */}
          <div className="lg:col-span-5 bg-white border border-[#D9E1EC] flex flex-col">
            <div className="p-4 border-b border-[#D9E1EC] space-y-3 bg-[#F8FAFC]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#0F2242] uppercase tracking-wider">
                  Antrean Menunggu Bayar
                </p>
                <button
                  type="button"
                  onClick={() => setSortOrder((prev) => (prev === 'oldest' ? 'newest' : 'oldest'))}
                  className="text-[11px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  Urut: {sortOrder === 'oldest' ? 'Terlama dulu' : 'Terbaru dulu'}
                </button>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari kode, nama, produk..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: 'all', label: `Semua (${stats.totalCount})` },
                    { key: 'uncontacted', label: `Belum (${stats.uncontacted})` },
                    { key: 'contacted', label: `Sudah (${stats.contacted})` },
                    { key: 'with-proof', label: `Ada Bukti (${stats.withProof})` },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setQueueFilter(item.key)}
                    className={`px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      queueFilter === item.key
                        ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                        : 'bg-white text-[#475569] border-[#CBD5E1] hover:border-[#2563EB]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-[#EEF2F7] max-h-[640px] overflow-y-auto">
              {filteredQueue.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#64748B]">
                  Tidak ada pesanan menunggu bayar yang cocok dengan filter ini.
                </div>
              ) : (
                filteredQueue.map((order) => {
                  const active = selectedOrder?.id === order.id;
                  const log = followUpLog[order.id];
                  const phone =
                    order.customerPhone || userPhoneByEmail[order.customerEmail.toLowerCase()] || '';
                  const hasProof = Boolean(order.paymentNote || order.hasPaymentProof);
                  const ageHours = getOrderAgeHours(order);

                  return (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() => handleSelectOrder(order)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer block border-l-4 ${
                        active
                          ? 'bg-[#EFF6FF] border-l-[#B91C1C]'
                          : 'bg-white border-l-transparent hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                            <span className="font-semibold text-[#0F2242]">{order.orderCode}</span>
                            <span
                              className={`inline-flex items-center gap-1 font-sans font-medium ${
                                ageHours !== null && ageHours >= 24
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#64748B]'
                              }`}
                            >
                              <Clock className="w-3 h-3" />
                              {getOrderAgeLabel(order)}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-[#0F172A] truncate mt-1">
                            {order.customerName}
                          </p>
                          <p className="text-xs text-[#64748B] truncate">
                            {order.productTitle} · {order.quantity}x
                          </p>
                        </div>
                        <p className="font-mono text-xs font-bold tabular-nums text-[#B91C1C] shrink-0">
                          {formatIDR(order.totalAmount)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 mt-2.5 text-[10px] font-semibold">
                        {log && log.count > 0 ? (
                          <span className="px-1.5 py-0.5 bg-[#DCFCE7] text-[#166534] border border-[#BBF7D0]">
                            Sudah follow-up {log.count}x
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 bg-[#FEFCE8] text-[#A16207] border border-[#FDE047]">
                            Belum follow-up
                          </span>
                        )}

                        {phone ? (
                          <span className="px-1.5 py-0.5 bg-white text-[#15803D] border border-[#CBD5E1] font-mono">
                            WA siap
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 bg-white text-[#64748B] border border-[#CBD5E1]">
                            Tanpa No. WA
                          </span>
                        )}

                        {isValidFollowUpEmail(order.customerEmail) && (
                          <span className="px-1.5 py-0.5 bg-white text-[#1D4ED8] border border-[#BFDBFE] font-mono">
                            Email siap
                          </span>
                        )}

                        {hasProof && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
                            <ImageIcon className="w-2.5 h-2.5" />
                            Ada bukti bayar
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Generator & Sender */}
          <div className="lg:col-span-7 bg-white border border-[#D9E1EC] overflow-hidden">
            <div className="triad-rule w-full" aria-hidden="true" />
            {selectedOrder && (
              <div className="p-5 sm:p-6 space-y-5">
                {/* Selected Order Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#EEF2F7]">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className="font-bold text-[#0F2242]">{selectedOrder.orderCode}</span>
                      <span className="px-1.5 py-0.5 bg-[#FEFCE8] text-[#A16207] border border-[#FDE047] font-sans font-semibold">
                        Menunggu Pembayaran
                      </span>
                      <span className="text-[#64748B] font-sans">
                        {getOrderAgeLabel(selectedOrder)}
                      </span>
                    </div>
                    <h3 className="font-serif text-xl font-semibold text-[#0F172A] truncate">
                      {selectedOrder.customerName}
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      <span className="font-mono">{selectedOrder.customerEmail}</span> ·{' '}
                      <strong className="text-[#334155]">{selectedOrder.productTitle}</strong> (
                      {selectedOrder.quantity}x)
                    </p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <p className="font-mono text-xl font-bold tabular-nums text-[#B91C1C]">
                      {formatIDR(selectedOrder.totalAmount)}
                    </p>
                    {selectedLog && selectedLog.count > 0 && (
                      <div className="text-[11px] text-[#15803D] mt-0.5 flex sm:justify-end items-center gap-2">
                        <span>
                          Terkirim {selectedLog.count}x ·{' '}
                          {formatShortTimestamp(selectedLog.lastSentAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleResetOrderLog(selectedOrder.id)}
                          className="text-[#64748B] hover:text-[#B91C1C] underline cursor-pointer"
                        >
                          reset
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Proof Alert if Customer Already Confirmed */}
                {(selectedOrder.paymentNote || selectedOrder.hasPaymentProof) && (
                  <div className="bg-[#EFF6FF] border border-[#BFDBFE] p-3.5 text-xs text-[#1E3A8A] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-semibold inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#1D4ED8]" />
                        Pembeli sudah mengirim konfirmasi pembayaran
                      </p>
                      {selectedOrder.paymentNote && (
                        <p className="text-[#1E40AF] break-words">{selectedOrder.paymentNote}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={onOpenOrdersTab}
                      className="text-[11px] font-semibold text-[#1D4ED8] hover:underline shrink-0 cursor-pointer text-left"
                    >
                      Cek Bukti di Pesanan →
                    </button>
                  </div>
                )}

                {/* Template Picker */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#0F2242]">
                      Pilih Skenario Follow-up
                    </p>
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#1D4ED8] font-medium">
                      <Sparkles className="w-3 h-3" />
                      Otomatis disarankan sesuai umur pesanan ({pendingAgeHours !== null && pendingAgeHours >= 24 ? '≥24 jam' : '<24 jam'})
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {PENDING_TEMPLATE_META.map((tpl) => {
                      const active = activeTemplate === tpl.key;
                      const isRec = recommendedKey === tpl.key;
                      return (
                        <button
                          key={tpl.key}
                          type="button"
                          onClick={() => {
                            setActiveTemplate(tpl.key);
                            setIsMessageEdited(false);
                            setIsSubjectEdited(false);
                            setCopied(false);
                          }}
                          className={`p-2.5 text-left border transition-colors cursor-pointer relative ${
                            active
                              ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                              : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                          }`}
                        >
                          <p className="text-[11px] font-semibold leading-tight">{tpl.label}</p>
                          <p
                            className={`text-[10px] mt-0.5 leading-tight ${
                              active ? 'text-[#CBD5E1]' : 'text-[#64748B]'
                            }`}
                          >
                            {isRec ? 'Disarankan' : tpl.hint}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Personalization Options */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-6">
                    <label
                      htmlFor="wa-gen-phone"
                      className="block text-[11px] font-semibold text-[#0F2242] mb-1"
                    >
                      Nomor WhatsApp Pembeli
                    </label>
                    <input
                      id="wa-gen-phone"
                      type="tel"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="Contoh: 081234567890"
                      className="w-full px-3 py-2 text-xs font-mono bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-6">
                    <label
                      htmlFor="wa-gen-email"
                      className="block text-[11px] font-semibold text-[#0F2242] mb-1"
                    >
                      Email Pembeli (Kirim via Email)
                    </label>
                    <input
                      id="wa-gen-email"
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="pembeli@email.com"
                      className="w-full px-3 py-2 text-xs font-mono bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-5">
                    <p className="text-[11px] font-semibold text-[#0F2242] mb-1">Sapaan</p>
                    <div className="grid grid-cols-3 border border-[#CBD5E1] bg-white">
                      {(
                        [
                          { key: 'kak', label: 'Kak' },
                          { key: 'bapak-ibu', label: 'Bp/Ibu' },
                          { key: 'plain', label: 'Polos' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => {
                            setGreeting(opt.key);
                            setIsMessageEdited(false);
                          }}
                          className={`py-2 text-[11px] font-semibold cursor-pointer transition-colors ${
                            greeting === opt.key
                              ? 'bg-[#1D4ED8] text-white'
                              : 'text-[#475569] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="sm:col-span-7">
                    <label
                      htmlFor="wa-gen-deadline"
                      className="block text-[11px] font-semibold text-[#0F2242] mb-1"
                    >
                      Batas Waktu
                    </label>
                    <input
                      id="wa-gen-deadline"
                      type="text"
                      value={deadlineText}
                      onChange={(e) => {
                        setDeadlineText(e.target.value);
                        setIsMessageEdited(false);
                      }}
                      placeholder="hari ini pukul 21.00 WIB"
                      className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 -mt-1">
                  <span className="text-[10px] font-medium text-[#64748B]">Preset batas waktu:</span>
                  {DEADLINE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setDeadlineText(preset);
                        setIsMessageEdited(false);
                      }}
                      className={`px-2 py-0.5 text-[10px] font-medium border cursor-pointer transition-colors ${
                        deadlineText === preset
                          ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                          : 'bg-white border-[#D9E1EC] text-[#475569] hover:border-[#2563EB]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                {/* Email Subject */}
                <div className="space-y-1">
                  <label
                    htmlFor="wa-gen-subject"
                    className="block text-[11px] font-semibold text-[#0F2242]"
                  >
                    Subjek Email (digunakan saat Kirim ke Email)
                  </label>
                  <input
                    id="wa-gen-subject"
                    type="text"
                    value={emailSubject}
                    onChange={(e) => {
                      setEmailSubject(e.target.value);
                      setIsSubjectEdited(true);
                    }}
                    placeholder="Pengingat Pembayaran Pesanan..."
                    className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                {/* Generated Message Textarea */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="wa-gen-message"
                      className="text-xs font-semibold text-[#0F2242]"
                    >
                      Pesan Otomatis (bisa diedit sebelum dikirim)
                    </label>
                    {isMessageEdited && (
                      <button
                        type="button"
                        onClick={handleRegenerate}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Generate Ulang
                      </button>
                    )}
                  </div>
                  <textarea
                    id="wa-gen-message"
                    rows={9}
                    value={messageText}
                    onChange={(e) => {
                      setMessageText(e.target.value);
                      setIsMessageEdited(true);
                      setCopied(false);
                    }}
                    className="w-full px-3.5 py-3 text-xs sm:text-sm leading-relaxed bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                  {(!selectedWaUrl || !selectedMailtoUrl) && (
                    <div className="space-y-0.5 text-[11px] text-[#A16207]">
                      {!selectedWaUrl && (
                        <p>
                          Nomor WhatsApp belum valid/kosong — isi nomor di atas, kirim ke Email, atau klik &ldquo;Salin Pesan&rdquo;.
                        </p>
                      )}
                      {!selectedMailtoUrl && (
                        <p>
                          Alamat email pembeli belum valid/kosong — perbaiki email di atas untuk mengaktifkan tombol Kirim ke Email.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Primary Actions */}
                <div className="space-y-3 pt-3 border-t border-[#D9E1EC]">
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedWaUrl ? (
                      <a
                        href={selectedWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleMarkSent(selectedOrder.id, activeTemplate, true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#15803D] text-white hover:bg-[#166534] transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Kirim via WhatsApp
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#94A3B8] text-white opacity-70 cursor-not-allowed">
                        <MessageCircle className="w-3.5 h-3.5" />
                        Kirim via WhatsApp
                      </span>
                    )}

                    {selectedMailtoUrl ? (
                      <a
                        href={selectedMailtoUrl}
                        onClick={() => handleMarkSent(selectedOrder.id, activeTemplate, true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Kirim ke Email
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#94A3B8] text-white opacity-70 cursor-not-allowed">
                        <Mail className="w-3.5 h-3.5" />
                        Kirim ke Email
                      </span>
                    )}

                    {selectedGmailUrl ? (
                      <a
                        href={selectedGmailUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => handleMarkSent(selectedOrder.id, activeTemplate, true)}
                        title="Buka draft email langsung di Gmail Web"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Buka di Gmail
                      </a>
                    ) : null}

                    {pendingOrders.length > 1 && (
                      <button
                        type="button"
                        onClick={handleJumpNextUncontacted}
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] transition-colors cursor-pointer sm:ml-auto"
                      >
                        Berikutnya
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyMessage()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#0F2242] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#15803D]" />
                          <span className="text-[#15803D]">Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin Pesan</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMarkSent(selectedOrder.id, activeTemplate)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#15803D] hover:text-[#15803D] transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Tandai Sudah Follow-up
                    </button>
                  </div>
                </div>

                {/* Quick Status Updates */}
                {isAdmin && (
                  <div className="pt-3 border-t border-[#EEF2F7] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#64748B]">Pembeli sudah konfirmasi?</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={statusUpdating}
                        onClick={() => void handleQuickStatusUpdate(selectedOrder, 'paid')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-[#EFF6FF] border border-[#93C5FD] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Tandai Dibayar
                      </button>
                      <button
                        type="button"
                        disabled={statusUpdating}
                        onClick={() => void handleQuickStatusUpdate(selectedOrder, 'cancelled')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-white border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Batalkan Pesanan
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
