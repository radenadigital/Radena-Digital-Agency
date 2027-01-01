import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  Megaphone,
  MessageCircle,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Tag,
  Users,
} from 'lucide-react';
import type { Coupon, CustomerSegment, Order, Product, UserProfile, UserRole } from '../../types/cms';
import {
  CUSTOMER_SEGMENT_COLORS,
  buildWhatsAppUrl,
  formatIDR,
  normalizeWhatsAppNumber,
} from '../../lib/formatters';
import {
  buildGmailComposeUrl,
  buildMailtoUrl,
  formatGreetingName,
  isValidFollowUpEmail,
  type GreetingStyle,
} from '../../lib/whatsappFollowUp';

export interface ProspectPromoPanelProps {
  users: UserProfile[];
  orders: Order[];
  products: Product[];
  coupons: Coupon[];
  preselectedEmail?: string | null;
  onClearPreselected?: () => void;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
}

type PromoAudienceFilter = 'all' | 'prospect' | 'free-member' | 'buyer' | 'vip-corp';
type PromoChannelFilter = 'all' | 'wa' | 'email' | 'unpromoted';
type PromoTemplateKey = 'welcome-prospect' | 'product-spotlight' | 'coupon-offer' | 'upsell-buyer' | 'flash-sale';

interface PromoContact {
  key: string;
  displayName: string;
  email: string;
  phone: string;
  company: string;
  role: UserRole;
  segment: CustomerSegment;
  paidOrderCount: number;
  pendingOrderCount: number;
  totalSpent: number;
  lastProductTitle: string;
  isProspect: boolean;
  isFreeMember: boolean;
  isVipCorp: boolean;
}

interface PromoLogEntry {
  count: number;
  lastSentAt: string;
  lastTemplate: PromoTemplateKey;
  lastChannel: 'wa' | 'email' | 'manual';
}

interface PromoTemplateDef {
  key: PromoTemplateKey;
  label: string;
  hint: string;
  subject: string;
  body: string;
}

const SITE_URL = 'https://mesindigital.web.id';
const PROMO_LOG_KEY = 'radena_promo_log_v1';
const PROMO_TEMPLATES_KEY = 'radena_promo_templates_v1';

const DEFAULT_PROMO_TEMPLATES: PromoTemplateDef[] = [
  {
    key: 'welcome-prospect',
    label: 'Sapaan Prospek Baru',
    hint: 'Ajak pendaftar gratis upgrade',
    subject: 'Penawaran Spesial untuk {{nama}} — Radena Digital',
    body: [
      'Halo {{nama}}, terima kasih sudah bergabung bersama Radena Digital!',
      '',
      'Sebagai member terdaftar, Anda sudah bisa menikmati produk gratis (Rp 0) dan referensi tools kami. Jika ingin membuka seluruh Kelas Video, Aset Digital Plus, dan Pustaka Prompt AI Premium, Anda bisa mulai dari produk unggulan kami:',
      '',
      '• {{produk}} — {{harga}}',
      '• Link Produk: {{link_produk}}',
      '',
      'Ada kebutuhan khusus untuk bisnis atau UMKM Anda? Balas pesan ini ya, siap kami bantu rekomendasikan yang paling pas!',
    ].join('\n'),
  },
  {
    key: 'product-spotlight',
    label: 'Promo Produk Pilihan',
    hint: 'Sorot 1 produk unggulan',
    subject: 'Rekomendasi Produk Pilihan: {{produk}} — Radena Digital',
    body: [
      'Halo {{nama}}, apa kabar?',
      '',
      'Kami ingin merekomendasikan solusi praktis yang sedang banyak dipakai pengguna Radena Digital:',
      '',
      '• Produk: {{produk}}',
      '• Harga Spesial: {{harga}}{{harga_coret_info}}',
      '• Cek detail & order: {{link_produk}}',
      '',
      'Sekali bayar langsung dapat akses penuh + bonus Kelas Video & Aset Digital Plus. Promo berlaku sampai {{batas_promo}}.',
    ].join('\n'),
  },
  {
    key: 'coupon-offer',
    label: 'Kirim Kode Kupon',
    hint: 'Bagikan voucher diskon aktif',
    subject: 'Kode Voucher {{kupon}} ({{diskon}}) Khusus untuk Anda!',
    body: [
      'Halo {{nama}}, ada kabar baik dari Radena Digital!',
      '',
      'Khusus untuk Anda, gunakan kode voucher berikut saat checkout:',
      '• Kode Kupon: {{kupon}}',
      '• Potongan: {{diskon}}',
      '• Rekomendasi produk: {{produk}} ({{harga}})',
      '• Link Katalog: {{link_produk}}',
      '',
      'Jangan lupa dipakai sebelum {{batas_promo}} ya!',
    ].join('\n'),
  },
  {
    key: 'upsell-buyer',
    label: 'Upsell Pelanggan Lama',
    hint: 'Tawarkan produk baru ke pembeli',
    subject: 'Terima Kasih & Rekomendasi Baru untuk {{nama}} — Radena Digital',
    body: [
      'Halo {{nama}}, terima kasih banyak sudah mempercayakan kebutuhan digital Anda di Radena Digital!',
      '',
      'Semoga produk sebelumnya sudah membantu operasional Anda. Kami punya rekomendasi lanjutan yang cocok melengkapi aset Anda:',
      '',
      '• {{produk}} — {{harga}}',
      '• Lihat detail: {{link_produk}}',
      '{{kupon_info}}',
      '',
      'Jika butuh bantuan atau diskusi fitur, langsung balas pesan ini saja ya!',
    ].join('\n'),
  },
  {
    key: 'flash-sale',
    label: 'Flash Sale / Terbatas',
    hint: 'Urgensi promo waktu singkat',
    subject: 'FLASH SALE: {{produk}} Hanya {{harga}} s/d {{batas_promo}}!',
    body: [
      'Halo {{nama}}, promo terbatas dari Radena Digital!',
      '',
      'Dapatkan {{produk}} dengan harga spesial:',
      '• Harga Promo: {{harga}}{{harga_coret_info}}',
      '{{kupon_info}}',
      '• Berlaku hingga: {{batas_promo}}',
      '',
      'Ambil sekarang sebelum promo berakhir di: {{link_produk}}',
    ].join('\n'),
  },
];

function loadPromoLog(): Record<string, PromoLogEntry> {
  try {
    const raw = window.localStorage.getItem(PROMO_LOG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, PromoLogEntry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function savePromoLogEntry(
  key: string,
  templateKey: PromoTemplateKey,
  channel: 'wa' | 'email' | 'manual'
): Record<string, PromoLogEntry> {
  const current = loadPromoLog();
  const prev = current[key];
  const next: Record<string, PromoLogEntry> = {
    ...current,
    [key]: {
      count: (prev?.count || 0) + 1,
      lastSentAt: new Date().toISOString(),
      lastTemplate: templateKey,
      lastChannel: channel,
    },
  };
  try {
    window.localStorage.setItem(PROMO_LOG_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

function loadCustomPromoTemplates(): Record<PromoTemplateKey, { subject: string; body: string }> {
  const base = {} as Record<PromoTemplateKey, { subject: string; body: string }>;
  for (const tpl of DEFAULT_PROMO_TEMPLATES) {
    base[tpl.key] = { subject: tpl.subject, body: tpl.body };
  }
  try {
    const raw = window.localStorage.getItem(PROMO_TEMPLATES_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Record<PromoTemplateKey, { subject?: unknown; body?: unknown }>>;
    for (const tpl of DEFAULT_PROMO_TEMPLATES) {
      const saved = parsed[tpl.key];
      if (saved && typeof saved.subject === 'string' && saved.subject.trim()) {
        base[tpl.key].subject = saved.subject;
      }
      if (saved && typeof saved.body === 'string' && saved.body.trim()) {
        base[tpl.key].body = saved.body;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return base;
}

function formatCouponDiscount(coupon?: Coupon): string {
  if (!coupon) return '';
  return coupon.discountType === 'percent'
    ? `Diskon ${coupon.discountValue}%`
    : `Potongan ${formatIDR(coupon.discountValue)}`;
}

function formatShortTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function renderPromoText(
  template: string,
  contact: PromoContact,
  greeting: GreetingStyle,
  product: Product | undefined,
  coupon: Coupon | undefined,
  deadlineText: string
): string {
  const productTitle = product?.title || 'Katalog Produk Digital Radena';
  const productPrice = product
    ? product.price === 0
      ? 'Gratis (Rp 0)'
      : formatIDR(product.price)
    : 'Harga Spesial';
  const compareInfo =
    product?.comparePrice && product.comparePrice > product.price
      ? ` (normal ${formatIDR(product.comparePrice)})`
      : '';
  const productLink = product?.slug
    ? `${SITE_URL}/produk/${encodeURIComponent(product.slug)}`
    : `${SITE_URL}/produk`;
  const couponCode = coupon?.code || 'RADENA';
  const discountLabel = coupon ? formatCouponDiscount(coupon) : 'Promo Spesial';
  const couponInfo = coupon
    ? `• Pakai kode kupon ${coupon.code} untuk ${formatCouponDiscount(coupon)}.`
    : '';

  return template
    .replaceAll('{{nama}}', formatGreetingName(contact.displayName, greeting))
    .replaceAll('{{produk}}', productTitle)
    .replaceAll('{{harga}}', productPrice)
    .replaceAll('{{harga_coret_info}}', compareInfo)
    .replaceAll('{{link_produk}}', productLink)
    .replaceAll('{{kupon}}', couponCode)
    .replaceAll('{{diskon}}', discountLabel)
    .replaceAll('{{kupon_info}}', couponInfo)
    .replaceAll('{{batas_promo}}', deadlineText.trim() || 'akhir minggu ini')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function ProspectPromoPanel({
  users,
  orders,
  products,
  coupons,
  preselectedEmail,
  onClearPreselected,
  onNotify,
}: ProspectPromoPanelProps) {
  const [audienceFilter, setAudienceFilter] = useState<PromoAudienceFilter>('prospect');
  const [channelFilter, setChannelFilter] = useState<PromoChannelFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [activeContactKey, setActiveContactKey] = useState<string | null>(null);

  const [templates, setTemplates] = useState(() => loadCustomPromoTemplates());
  const [activeTemplateKey, setActiveTemplateKey] = useState<PromoTemplateKey>('welcome-prospect');
  const [promoLog, setPromoLog] = useState<Record<string, PromoLogEntry>>(() => loadPromoLog());

  const publishedProducts = useMemo(
    () => products.filter((p) => p.status === 'published'),
    [products]
  );
  const paidProducts = useMemo(
    () => publishedProducts.filter((p) => p.price > 0),
    [publishedProducts]
  );
  const activeCoupons = useMemo(
    () => coupons.filter((c) => c.status === 'active'),
    [coupons]
  );

  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [selectedCouponId, setSelectedCouponId] = useState<string>('');
  const [greeting, setGreeting] = useState<GreetingStyle>('kak');
  const [deadlineText, setDeadlineText] = useState('akhir minggu ini');

  const [subjectText, setSubjectText] = useState('');
  const [messageText, setMessageText] = useState('');
  const [isEdited, setIsEdited] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Pick smart default product & coupon
  useEffect(() => {
    if (!selectedProductId && (paidProducts.length > 0 || publishedProducts.length > 0)) {
      const pick = paidProducts.find((p) => p.featured) || paidProducts[0] || publishedProducts[0];
      if (pick) setSelectedProductId(pick.id);
    }
  }, [paidProducts, publishedProducts, selectedProductId]);

  useEffect(() => {
    if (!selectedCouponId && activeCoupons.length > 0) {
      setSelectedCouponId(activeCoupons[0].id);
    }
  }, [activeCoupons, selectedCouponId]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId),
    [products, selectedProductId]
  );
  const selectedCoupon = useMemo(
    () => activeCoupons.find((c) => c.id === selectedCouponId),
    [activeCoupons, selectedCouponId]
  );

  // Build unified promotional contacts (members + customers + order buyers; skip admins/editors unless they have orders)
  const allContacts = useMemo<PromoContact[]>(() => {
    const map = new Map<string, PromoContact>();

    for (const u of users) {
      if (u.role === 'admin' || u.role === 'editor') continue;
      const key = u.email.trim().toLowerCase();
      if (!key) continue;
      map.set(key, {
        key,
        displayName: u.displayName || key,
        email: u.email.trim(),
        phone: u.phone?.trim() || '',
        company: u.company?.trim() || '',
        role: u.role,
        segment: u.segment || 'Reguler',
        paidOrderCount: 0,
        pendingOrderCount: 0,
        totalSpent: 0,
        lastProductTitle: '',
        isProspect: true,
        isFreeMember: u.role === 'member',
        isVipCorp: u.segment === 'VIP' || u.segment === 'Korporat',
      });
    }

    for (const o of orders) {
      const key = o.customerEmail.trim().toLowerCase();
      if (!key) continue;
      const isPaid = (o.status === 'paid' || o.status === 'completed') && o.totalAmount > 0;
      const isPending = o.status === 'pending';
      const existing = map.get(key);
      if (existing) {
        if (isPaid) {
          existing.paidOrderCount += 1;
          existing.totalSpent += o.totalAmount;
        }
        if (isPending) existing.pendingOrderCount += 1;
        if (!existing.phone && o.customerPhone?.trim()) {
          existing.phone = o.customerPhone.trim();
        }
        if (!existing.lastProductTitle && o.productTitle) {
          existing.lastProductTitle = o.productTitle;
        }
      } else {
        const matchedUser = users.find((u) => u.email.trim().toLowerCase() === key);
        if (matchedUser && (matchedUser.role === 'admin' || matchedUser.role === 'editor')) {
          continue;
        }
        map.set(key, {
          key,
          displayName: o.customerName || key,
          email: o.customerEmail.trim(),
          phone: o.customerPhone?.trim() || matchedUser?.phone?.trim() || '',
          company: matchedUser?.company?.trim() || '',
          role: matchedUser?.role || 'customer',
          segment: matchedUser?.segment || 'Reguler',
          paidOrderCount: isPaid ? 1 : 0,
          pendingOrderCount: isPending ? 1 : 0,
          totalSpent: isPaid ? o.totalAmount : 0,
          lastProductTitle: o.productTitle || '',
          isProspect: !isPaid,
          isFreeMember: matchedUser?.role === 'member',
          isVipCorp: matchedUser?.segment === 'VIP' || matchedUser?.segment === 'Korporat',
        });
      }
    }

    const list = Array.from(map.values()).map((c) => ({
      ...c,
      isProspect: c.paidOrderCount === 0,
      isFreeMember: c.role === 'member',
      isVipCorp: c.segment === 'VIP' || c.segment === 'Korporat',
    }));

    return list.sort((a, b) => {
      // Prospects first, then highest spend
      if (a.isProspect !== b.isProspect) return a.isProspect ? -1 : 1;
      return b.totalSpent - a.totalSpent || a.displayName.localeCompare(b.displayName);
    });
  }, [users, orders]);

  // Honor preselected email jumped from Pelanggan tab
  useEffect(() => {
    if (!preselectedEmail) return;
    const key = preselectedEmail.trim().toLowerCase();
    const target = allContacts.find((c) => c.key === key);
    if (target) {
      setAudienceFilter('all');
      setChannelFilter('all');
      setSearch('');
      setActiveContactKey(target.key);
      if (target.paidOrderCount > 0) {
        setActiveTemplateKey('upsell-buyer');
      } else {
        setActiveTemplateKey('welcome-prospect');
      }
      setIsEdited(false);
    }
    onClearPreselected?.();
  }, [preselectedEmail, allContacts, onClearPreselected]);

  const stats = useMemo(() => {
    const prospects = allContacts.filter((c) => c.isProspect).length;
    const freeMembers = allContacts.filter((c) => c.isFreeMember).length;
    const buyers = allContacts.filter((c) => !c.isProspect).length;
    const promoted = allContacts.filter((c) => (promoLog[c.key]?.count || 0) > 0).length;
    const vipCorp = allContacts.filter((c) => c.isVipCorp).length;
    return { total: allContacts.length, prospects, freeMembers, buyers, promoted, vipCorp };
  }, [allContacts, promoLog]);

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allContacts.filter((c) => {
      if (audienceFilter === 'prospect' && !c.isProspect) return false;
      if (audienceFilter === 'free-member' && !c.isFreeMember) return false;
      if (audienceFilter === 'buyer' && c.isProspect) return false;
      if (audienceFilter === 'vip-corp' && !c.isVipCorp) return false;

      if (channelFilter === 'wa' && !buildWhatsAppUrl(c.phone)) return false;
      if (channelFilter === 'email' && !isValidFollowUpEmail(c.email)) return false;
      if (channelFilter === 'unpromoted' && (promoLog[c.key]?.count || 0) > 0) return false;

      if (!q) return true;
      return (
        c.displayName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q)
      );
    });
  }, [allContacts, audienceFilter, channelFilter, search, promoLog]);

  const activeContact = useMemo(
    () =>
      filteredContacts.find((c) => c.key === activeContactKey) ||
      allContacts.find((c) => c.key === activeContactKey) ||
      filteredContacts[0] ||
      null,
    [filteredContacts, allContacts, activeContactKey]
  );

  // Auto-generate personalized subject & message for activeContact
  useEffect(() => {
    if (!activeContact || isEdited) return;
    const tpl = templates[activeTemplateKey];
    setSubjectText(
      renderPromoText(tpl.subject, activeContact, greeting, selectedProduct, selectedCoupon, deadlineText)
    );
    setMessageText(
      renderPromoText(tpl.body, activeContact, greeting, selectedProduct, selectedCoupon, deadlineText)
    );
  }, [
    activeContact,
    activeTemplateKey,
    deadlineText,
    greeting,
    isEdited,
    selectedCoupon,
    selectedProduct,
    templates,
  ]);

  const copyText = async (text: string, key: string, successMessage: string) => {
    if (!text.trim()) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedKey(key);
      onNotify(successMessage, 'success');
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2200);
    } catch {
      onNotify('Gagal menyalin ke clipboard.', 'error');
    }
  };

  const handleMarkPromoted = (
    contactKey: string,
    channel: 'wa' | 'email' | 'manual',
    silent = false
  ) => {
    const next = savePromoLogEntry(contactKey, activeTemplateKey, channel);
    setPromoLog(next);
    if (!silent) {
      onNotify('Status promosi kontak berhasil dicatat.', 'success');
    }
  };

  const handleSaveCurrentTemplate = () => {
    if (!subjectText.trim() || !messageText.trim()) return;
    const next = {
      ...templates,
      [activeTemplateKey]: { subject: subjectText.trim(), body: messageText.trim() },
    };
    setTemplates(next);
    try {
      window.localStorage.setItem(PROMO_TEMPLATES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    onNotify('Perubahan template promosi disimpan di browser ini.', 'success');
  };

  const handleResetTemplates = () => {
    const base = {} as Record<PromoTemplateKey, { subject: string; body: string }>;
    for (const tpl of DEFAULT_PROMO_TEMPLATES) {
      base[tpl.key] = { subject: tpl.subject, body: tpl.body };
    }
    setTemplates(base);
    setIsEdited(false);
    try {
      window.localStorage.removeItem(PROMO_TEMPLATES_KEY);
    } catch {
      // Ignore storage errors
    }
    onNotify('Template promosi dikembalikan ke bawaan.', 'success');
  };

  const toggleSelectContact = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const allFilteredSelected =
    filteredContacts.length > 0 && filteredContacts.every((c) => selectedKeys.has(c.key));

  const toggleSelectAllFiltered = () => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filteredContacts.forEach((c) => next.delete(c.key));
      } else {
        filteredContacts.forEach((c) => next.add(c.key));
      }
      return next;
    });
  };

  // Bulk target uses checked contacts if any, otherwise current filtered list
  const bulkTargets = useMemo(() => {
    const checked = allContacts.filter((c) => selectedKeys.has(c.key));
    return checked.length > 0 ? checked : filteredContacts;
  }, [allContacts, selectedKeys, filteredContacts]);

  const bulkValidEmails = useMemo(
    () => Array.from(new Set(bulkTargets.map((c) => c.email.trim()).filter(isValidFollowUpEmail))),
    [bulkTargets]
  );

  const bulkValidPhones = useMemo(
    () =>
      Array.from(
        new Set(
          bulkTargets
            .map((c) => normalizeWhatsAppNumber(c.phone))
            .filter((digits) => digits.length >= 8 && digits.length <= 15)
        )
      ),
    [bulkTargets]
  );

  // Bulk BCC Gmail URL (safe cap at 40 recipients)
  const bulkGmailBccUrl = useMemo(() => {
    if (bulkValidEmails.length === 0 || bulkValidEmails.length > 40) return null;
    const genericContact: PromoContact = {
      key: 'bulk',
      displayName: 'Sahabat Radena',
      email: '',
      phone: '',
      company: '',
      role: 'member',
      segment: 'Reguler',
      paidOrderCount: 0,
      pendingOrderCount: 0,
      totalSpent: 0,
      lastProductTitle: '',
      isProspect: true,
      isFreeMember: true,
      isVipCorp: false,
    };
    const tpl = templates[activeTemplateKey];
    const su = renderPromoText(tpl.subject, genericContact, 'plain', selectedProduct, selectedCoupon, deadlineText);
    const body = renderPromoText(tpl.body, genericContact, 'plain', selectedProduct, selectedCoupon, deadlineText);
    const params = new URLSearchParams({
      view: 'cm',
      fs: '1',
      bcc: bulkValidEmails.join(','),
      su,
      body,
    });
    return `https://mail.google.com/mail/?${params.toString()}`;
  }, [bulkValidEmails, templates, activeTemplateKey, selectedProduct, selectedCoupon, deadlineText]);

  const activeWaUrl = activeContact ? buildWhatsAppUrl(activeContact.phone, messageText) : null;
  const activeMailtoUrl = activeContact
    ? buildMailtoUrl(activeContact.email, subjectText, messageText)
    : null;
  const activeGmailUrl = activeContact
    ? buildGmailComposeUrl(activeContact.email, subjectText, messageText)
    : null;

  const handleJumpNext = () => {
    if (filteredContacts.length <= 1) return;
    const unpromoted = filteredContacts.filter(
      (c) => c.key !== activeContact?.key && (promoLog[c.key]?.count || 0) === 0
    );
    const next =
      unpromoted[0] ||
      filteredContacts[(filteredContacts.findIndex((c) => c.key === activeContact?.key) + 1) % filteredContacts.length];
    if (next) {
      setActiveContactKey(next.key);
      setIsEdited(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-[#D9E1EC] p-5">
        <div>
          <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#B91C1C]">
            {stats.prospects}
          </p>
          <p className="text-xs text-[#64748B] mt-0.5">Prospek (Belum Beli)</p>
        </div>
        <div className="lg:border-l lg:border-[#EEF2F7] lg:pl-5">
          <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#1D4ED8]">
            {stats.freeMembers}
          </p>
          <p className="text-xs text-[#64748B] mt-0.5">Member Daftar Gratis</p>
        </div>
        <div className="lg:border-l lg:border-[#EEF2F7] lg:pl-5">
          <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#0F2242]">
            {stats.buyers}
          </p>
          <p className="text-xs text-[#64748B] mt-0.5">Sudah Pernah Beli</p>
        </div>
        <div className="lg:border-l lg:border-[#EEF2F7] lg:pl-5">
          <p className="font-mono text-xl sm:text-2xl font-semibold tabular-nums text-[#15803D]">
            {stats.promoted}
          </p>
          <p className="text-xs text-[#64748B] mt-0.5">Sudah Dipromosikan</p>
        </div>
      </div>

      {/* Bulk Campaign Toolbar */}
      <div className="bg-[#0F2242] text-white border border-[#2563EB]/30 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-xs font-bold text-[#FACC15] inline-flex items-center gap-1.5">
            <Megaphone className="w-3.5 h-3.5" />
            Aksi Promosi Massal ({selectedKeys.size > 0 ? `${selectedKeys.size} dipilih` : `${filteredContacts.length} terfilter`})
          </p>
          <p className="text-[11px] text-[#CBD5E1]">
            {bulkValidEmails.length} email valid · {bulkValidPhones.length} nomor WA siap dihubungi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={bulkValidEmails.length === 0}
            onClick={() =>
              void copyText(
                bulkValidEmails.join(', '),
                'bulk-email',
                `${bulkValidEmails.length} alamat email berhasil disalin untuk BCC.`
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white text-[#0F2242] hover:bg-[#FACC15] disabled:opacity-40 transition-colors cursor-pointer"
          >
            {copiedKey === 'bulk-email' ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedKey === 'bulk-email' ? 'Email Tersalin' : `Salin Email (${bulkValidEmails.length})`}</span>
          </button>

          <button
            type="button"
            disabled={bulkValidPhones.length === 0}
            onClick={() =>
              void copyText(
                bulkValidPhones.join('\n'),
                'bulk-wa',
                `${bulkValidPhones.length} nomor WhatsApp berhasil disalin.`
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white/10 border border-white/25 text-white hover:bg-white/20 disabled:opacity-40 transition-colors cursor-pointer"
          >
            {copiedKey === 'bulk-wa' ? <Check className="w-3.5 h-3.5 text-[#FACC15]" /> : <MessageCircle className="w-3.5 h-3.5" />}
            <span>{copiedKey === 'bulk-wa' ? 'No. WA Tersalin' : `Salin No. WA (${bulkValidPhones.length})`}</span>
          </button>

          {bulkGmailBccUrl ? (
            <a
              href={bulkGmailBccUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Buka draft email massal (BCC) di Gmail Web"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Blast BCC Gmail</span>
            </a>
          ) : (
            <span
              title={bulkValidEmails.length > 40 ? 'Lebih dari 40 email — gunakan tombol Salin Email lalu tempel ke BCC Gmail.' : 'Tidak ada email valid.'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-white/15 text-white/60 cursor-not-allowed"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{bulkValidEmails.length > 40 ? 'Salin BCC (>40)' : 'Blast BCC Gmail'}</span>
            </span>
          )}
        </div>
      </div>

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Target Audience List */}
        <div className="lg:col-span-5 bg-white border border-[#D9E1EC] flex flex-col">
          <div className="p-4 border-b border-[#D9E1EC] space-y-3 bg-[#F8FAFC]">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'prospect', label: `Prospek (${stats.prospects})` },
                  { key: 'free-member', label: `Daftar Gratis (${stats.freeMembers})` },
                  { key: 'buyer', label: `Pembeli (${stats.buyers})` },
                  { key: 'vip-corp', label: `VIP/Korporat (${stats.vipCorp})` },
                  { key: 'all', label: `Semua (${stats.total})` },
                ] as const
              ).map((seg) => (
                <button
                  key={seg.key}
                  type="button"
                  onClick={() => setAudienceFilter(seg.key)}
                  className={`px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    audienceFilter === seg.key
                      ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                      : 'bg-white text-[#475569] border-[#CBD5E1] hover:border-[#2563EB]'
                  }`}
                >
                  {seg.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, email, no. WA..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { key: 'all', label: 'Semua' },
                    { key: 'wa', label: 'WA Siap' },
                    { key: 'email', label: 'Email Siap' },
                    { key: 'unpromoted', label: 'Belum Promo' },
                  ] as const
                ).map((ch) => (
                  <button
                    key={ch.key}
                    type="button"
                    onClick={() => setChannelFilter(ch.key)}
                    className={`px-2 py-0.5 font-semibold border cursor-pointer transition-colors ${
                      channelFilter === ch.key
                        ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                        : 'bg-white border-[#D9E1EC] text-[#64748B] hover:border-[#2563EB]'
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>

              {filteredContacts.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAllFiltered}
                  className="font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  {allFilteredSelected ? 'Batal Pilih' : 'Pilih Semua'}
                </button>
              )}
            </div>
          </div>

          <div className="divide-y divide-[#EEF2F7] max-h-[640px] overflow-y-auto">
            {filteredContacts.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Users className="w-6 h-6 text-[#94A3B8] mx-auto" />
                <p className="text-xs text-[#64748B]">Tidak ada kontak yang cocok dengan filter ini.</p>
              </div>
            ) : (
              filteredContacts.map((c) => {
                const isActive = activeContact?.key === c.key;
                const isChecked = selectedKeys.has(c.key);
                const log = promoLog[c.key];
                const hasWa = Boolean(buildWhatsAppUrl(c.phone));
                const hasEmail = isValidFollowUpEmail(c.email);
                return (
                  <div
                    key={c.key}
                    className={`p-3.5 flex items-start gap-3 transition-colors border-l-4 ${
                      isActive
                        ? 'bg-[#EFF6FF] border-l-[#B91C1C]'
                        : 'bg-white border-l-transparent hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleSelectContact(c.key)}
                      aria-label={`Pilih ${c.displayName}`}
                      className="mt-1 accent-[#1D4ED8] shrink-0 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setActiveContactKey(c.key);
                        setIsEdited(false);
                      }}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-[#0F172A] truncate">{c.displayName}</p>
                        {c.isProspect ? (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] shrink-0">
                            {c.isFreeMember ? 'Daftar Gratis' : 'Prospek'}
                          </span>
                        ) : (
                          <span className={`text-[10px] font-bold shrink-0 ${CUSTOMER_SEGMENT_COLORS[c.segment]}`}>
                            {c.segment === 'Reguler' ? `${c.paidOrderCount}x beli` : c.segment}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-[#64748B] truncate mt-0.5">{c.email}</p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[10px] font-semibold">
                        {hasWa && (
                          <span className="px-1.5 py-0.5 bg-white text-[#15803D] border border-[#BBF7D0] font-mono">
                            WA siap
                          </span>
                        )}
                        {hasEmail && (
                          <span className="px-1.5 py-0.5 bg-white text-[#1D4ED8] border border-[#BFDBFE] font-mono">
                            Email siap
                          </span>
                        )}
                        {log && log.count > 0 ? (
                          <span className="px-1.5 py-0.5 bg-[#DCFCE7] text-[#166534] border border-[#86EFAC]">
                            Promo {log.count}x
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 bg-[#FEFCE8] text-[#A16207] border border-[#FDE047]">
                            Belum promo
                          </span>
                        )}
                      </div>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Personalized Promo Composer */}
        <div className="lg:col-span-7 bg-white border border-[#D9E1EC] overflow-hidden">
          <div className="triad-rule w-full" aria-hidden="true" />
          <div className="p-5 sm:p-6 space-y-5">
            {activeContact ? (
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#EEF2F7]">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-bold text-[#0F2242]">
                      {activeContact.isProspect ? (activeContact.isFreeMember ? 'Prospek · Daftar Gratis' : 'Prospek') : `Pelanggan · ${activeContact.segment}`}
                    </span>
                    {activeContact.pendingOrderCount > 0 && (
                      <span className="px-1.5 py-0.5 bg-[#FEFCE8] text-[#A16207] border border-[#FDE047] font-semibold">
                        {activeContact.pendingOrderCount} pesanan tertunda
                      </span>
                    )}
                  </div>
                  <h3 className="font-serif text-xl font-semibold text-[#0F172A] truncate">
                    {activeContact.displayName}
                  </h3>
                  <p className="text-xs font-mono text-[#64748B] truncate">
                    {activeContact.email} · {activeContact.phone || 'Belum ada No. WA'}
                  </p>
                </div>
                <div className="sm:text-right shrink-0">
                  <p className="font-mono text-sm font-bold tabular-nums text-[#0F2242]">
                    {activeContact.totalSpent > 0 ? formatIDR(activeContact.totalSpent) : 'Rp 0 (Prospek)'}
                  </p>
                  {promoLog[activeContact.key] && (
                    <p className="text-[11px] text-[#15803D] mt-0.5">
                      Terakhir: {formatShortTime(promoLog[activeContact.key].lastSentAt)}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="pb-4 border-b border-[#EEF2F7]">
                <h3 className="font-serif text-lg font-semibold text-[#0F172A]">Siapkan Pesan Promosi</h3>
                <p className="text-xs text-[#64748B]">Pilih kontak dari daftar di sebelah kiri untuk pratinjau pesan personal.</p>
              </div>
            )}

            {/* Template Picker */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#0F2242] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  Pilih Template Promosi
                </p>
                <button
                  type="button"
                  onClick={handleResetTemplates}
                  className="text-[11px] font-semibold text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                >
                  Reset Template
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {DEFAULT_PROMO_TEMPLATES.map((tpl) => {
                  const active = activeTemplateKey === tpl.key;
                  return (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() => {
                        setActiveTemplateKey(tpl.key);
                        setIsEdited(false);
                      }}
                      className={`p-2.5 text-left border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F2242] text-[#FACC15] border-[#0F2242]'
                          : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                      }`}
                    >
                      <p className="text-[11px] font-semibold leading-tight">{tpl.label}</p>
                      <p className={`text-[10px] mt-0.5 leading-tight ${active ? 'text-[#CBD5E1]' : 'text-[#64748B]'}`}>
                        {tpl.hint}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Product / Coupon / Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="promo-product" className="block text-[11px] font-semibold text-[#0F2242] mb-1">
                  Produk yang Dipromosikan
                </label>
                <select
                  id="promo-product"
                  value={selectedProductId}
                  onChange={(e) => {
                    setSelectedProductId(e.target.value);
                    setIsEdited(false);
                  }}
                  className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                >
                  {publishedProducts.length === 0 ? (
                    <option value="">Katalog Umum Radena Digital</option>
                  ) : (
                    publishedProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.price === 0 ? 'Gratis' : formatIDR(p.price)})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label htmlFor="promo-coupon" className="block text-[11px] font-semibold text-[#0F2242] mb-1 inline-flex items-center gap-1">
                  <Tag className="w-3 h-3 text-[#B91C1C]" />
                  Kode Kupon Aktif (Opsional)
                </label>
                <select
                  id="promo-coupon"
                  value={selectedCouponId}
                  onChange={(e) => {
                    setSelectedCouponId(e.target.value);
                    setIsEdited(false);
                  }}
                  className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                >
                  <option value="">Tanpa kupon</option>
                  {activeCoupons.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {formatCouponDiscount(c)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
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
                        setIsEdited(false);
                      }}
                      className={`py-2 text-[11px] font-semibold cursor-pointer transition-colors ${
                        greeting === opt.key ? 'bg-[#1D4ED8] text-white' : 'text-[#475569] hover:bg-[#F1F5F9]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="promo-deadline" className="block text-[11px] font-semibold text-[#0F2242] mb-1">
                  Batas Waktu / Info Promo
                </label>
                <input
                  id="promo-deadline"
                  type="text"
                  value={deadlineText}
                  onChange={(e) => {
                    setDeadlineText(e.target.value);
                    setIsEdited(false);
                  }}
                  placeholder="akhir minggu ini / 3 hari lagi"
                  className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Subject & Message */}
            <div className="space-y-3">
              <div>
                <label htmlFor="promo-subject" className="block text-[11px] font-semibold text-[#0F2242] mb-1">
                  Subjek Email
                </label>
                <input
                  id="promo-subject"
                  type="text"
                  value={subjectText}
                  onChange={(e) => {
                    setSubjectText(e.target.value);
                    setIsEdited(true);
                  }}
                  className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="promo-message" className="text-xs font-semibold text-[#0F2242]">
                    Pesan Promosi (siap kirim ke WA / Email)
                  </label>
                  <div className="flex items-center gap-3">
                    {isEdited && (
                      <button
                        type="button"
                        onClick={() => setIsEdited(false)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Generate Ulang
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveCurrentTemplate}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F2242] hover:text-[#1D4ED8] cursor-pointer"
                    >
                      <Save className="w-3 h-3" />
                      Simpan Template
                    </button>
                  </div>
                </div>
                <textarea
                  id="promo-message"
                  rows={9}
                  value={messageText}
                  onChange={(e) => {
                    setMessageText(e.target.value);
                    setIsEdited(true);
                  }}
                  className="w-full px-3.5 py-3 text-xs sm:text-sm leading-relaxed bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Individual Send Actions */}
            {activeContact && (
              <div className="space-y-3 pt-3 border-t border-[#D9E1EC]">
                <div className="flex flex-wrap items-center gap-2">
                  {activeWaUrl ? (
                    <a
                      href={activeWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleMarkPromoted(activeContact.key, 'wa', true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#15803D] text-white hover:bg-[#166534] transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Kirim WA
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#94A3B8] text-white opacity-70 cursor-not-allowed">
                      <MessageCircle className="w-3.5 h-3.5" />
                      Tanpa No. WA
                    </span>
                  )}

                  {activeMailtoUrl ? (
                    <a
                      href={activeMailtoUrl}
                      onClick={() => handleMarkPromoted(activeContact.key, 'email', true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Kirim ke Email
                    </a>
                  ) : null}

                  {activeGmailUrl ? (
                    <a
                      href={activeGmailUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleMarkPromoted(activeContact.key, 'email', true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Buka di Gmail
                    </a>
                  ) : null}

                  {filteredContacts.length > 1 && (
                    <button
                      type="button"
                      onClick={handleJumpNext}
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
                    onClick={() => void copyText(messageText, 'single-msg', 'Pesan promosi berhasil disalin.')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#0F2242] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    {copiedKey === 'single-msg' ? (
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
                    onClick={() => handleMarkPromoted(activeContact.key, 'manual')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#15803D] hover:text-[#15803D] transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Tandai Sudah Promo
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
