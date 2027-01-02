import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Inbox,
  Mail,
  MessageCircle,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Inquiry, InquiryStatus } from '../../types/cms';
import { buildWhatsAppUrl, formatDateID, normalizeWhatsAppNumber } from '../../lib/formatters';
import { buildGmailComposeUrl, buildMailtoUrl, isValidFollowUpEmail } from '../../lib/whatsappFollowUp';

interface InquiriesPanelProps {
  inquiries: Inquiry[];
  isAdmin: boolean;
  onUpdateInquiry: (id: string, status: InquiryStatus, adminNote: string) => Promise<void>;
  onDeleteInquiry: (id: string) => Promise<void>;
  onExportCsv: (rows: Inquiry[]) => Promise<void>;
}

const STATUS_LABELS: Record<InquiryStatus, string> = {
  new: 'Baru',
  replied: 'Dibalas',
  closed: 'Selesai',
};

const STATUS_COLORS: Record<InquiryStatus, string> = {
  new: 'text-[#B91C1C]',
  replied: 'text-[#1D4ED8]',
  closed: 'text-[#15803D]',
};

function getInquiryWhatsapp(inquiry: Inquiry): string {
  const wa = (inquiry.whatsapp || '').trim();
  if (wa) return wa;
  const legacy = (inquiry.contact || '').trim();
  if (legacy && !legacy.includes('@')) return legacy;
  return '';
}

function getInquiryEmail(inquiry: Inquiry): string {
  const email = (inquiry.email || '').trim();
  if (email) return email;
  const legacy = (inquiry.contact || '').trim();
  if (legacy && legacy.includes('@')) return legacy;
  return '';
}

type InquiryReplyTemplateKey = 'free-member' | 'catalog' | 'general';

const INQUIRY_REPLY_TEMPLATES: Array<{
  key: InquiryReplyTemplateKey;
  label: string;
  hint: string;
}> = [
  { key: 'free-member', label: 'Sambutan Daftar Gratis', hint: 'Panduan akses bonus & login' },
  { key: 'catalog', label: 'Info Katalog & Produk', hint: 'Arahkan ke produk & kelas' },
  { key: 'general', label: 'Balasan Umum', hint: 'Tindak lanjut pertanyaan' },
];

const SITE_URL = 'https://mesindigital.web.id';

function getDefaultTemplateForInquiry(inquiry: Inquiry): InquiryReplyTemplateKey {
  if (/daftar gratis/i.test(inquiry.topic) || /form daftar gratis/i.test(inquiry.message)) {
    return 'free-member';
  }
  return 'general';
}

function buildInquiryReplySubject(inquiry: Inquiry, templateKey: InquiryReplyTemplateKey): string {
  if (templateKey === 'free-member') {
    return `Selamat Datang di Radena Digital — Info Akses Bonus Gratis untuk ${inquiry.name}`;
  }
  if (templateKey === 'catalog') {
    return `Rekomendasi Produk Digital Radena Digital — ${inquiry.name}`;
  }
  return `Balasan dari Radena Digital: ${inquiry.topic}`;
}

function buildInquiryReplyBody(inquiry: Inquiry, templateKey: InquiryReplyTemplateKey): string {
  const email = getInquiryEmail(inquiry);
  const name = inquiry.name.trim() || 'Kak';
  if (templateKey === 'free-member') {
    return [
      `Halo Kak ${name}, terima kasih sudah mendaftar di *Radena Digital*! 🙌`,
      '',
      'Data pendaftaran Kakak sudah kami terima. Berikut langkah cepat untuk membuka *Akses Bonus & Produk Gratis (Rp 0)*:',
      `1. Buka Dashboard Member: ${SITE_URL}/dashboard`,
      `2. Klik *Masuk dengan Google*${email ? ` menggunakan email *${email}*` : ''}.`,
      '3. Setelah masuk, Kakak langsung bisa membuka:',
      '   • Menu *Akses Produk* → Produk Gratis (Rp 0)',
      '   • Menu *Extra Bonus* → Bonus & Template Gratis untuk Member',
      '   • Menu *Pustaka Prompt AI*, *Bank Hook*, & *Direktori AI & Tools*',
      '',
      `Untuk produk berbayar & seluruh Kelas Video, Kakak bisa eksplor katalog kapan saja di ${SITE_URL}/produk.`,
      '',
      'Kalau ada kendala saat login atau butuh rekomendasi produk yang cocok, langsung balas pesan ini ya. Selamat belajar & sukses selalu! 😊',
    ].join('\n');
  }
  if (templateKey === 'catalog') {
    return [
      `Halo Kak ${name}, terima kasih sudah menghubungi Radena Digital!`,
      '',
      `Menindaklanjuti minat Kakak mengenai "${inquiry.topic}", berikut katalog lengkap produk digital, tools, dan kelas kami:`,
      `• Katalog Produk: ${SITE_URL}/produk`,
      `• Daftar Gratis Member: ${SITE_URL}/daftar-gratis`,
      '',
      'Boleh ceritakan sedikit kebutuhan utama Kakak saat ini? Nanti saya bantu rekomendasikan produk yang paling pas ya! 😊',
    ].join('\n');
  }
  return [
    `Halo Kak ${name}, terima kasih telah menghubungi Radena Digital.`,
    `Menindaklanjuti pesan Kakak tentang "${inquiry.topic}":`,
    '',
    'Ada hal lain yang ingin ditanyakan atau dibantu? Balas pesan ini ya, siap membantu!',
  ].join('\n');
}

function extractPhoneReplyUrl(inquiry: Inquiry, customMessage?: string): string | null {
  const rawPhone = getInquiryWhatsapp(inquiry);
  if (!rawPhone) return null;
  const digits = normalizeWhatsAppNumber(rawPhone);
  if (digits.length < 9 || digits.length > 15) return null;
  const replyText =
    customMessage !== undefined
      ? customMessage
      : buildInquiryReplyBody(inquiry, getDefaultTemplateForInquiry(inquiry));
  return buildWhatsAppUrl(digits, replyText);
}

export function InquiriesPanel({
  inquiries,
  isAdmin,
  onUpdateInquiry,
  onDeleteInquiry,
  onExportCsv,
}: InquiriesPanelProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InquiryStatus>('all');
  const [selected, setSelected] = useState<Inquiry | null>(null);
  const [draftStatus, setDraftStatus] = useState<InquiryStatus>('replied');
  const [draftNote, setDraftNote] = useState('');
  const [replyTemplate, setReplyTemplate] = useState<InquiryReplyTemplateKey>('general');
  const [replyMessage, setReplyMessage] = useState('');
  const [replyCopied, setReplyCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const res = { all: inquiries.length, new: 0, replied: 0, closed: 0 };
    inquiries.forEach((inq) => {
      if (inq.status in res) res[inq.status] += 1;
    });
    return res;
  }, [inquiries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter((inq) => {
      const matchStatus = statusFilter === 'all' || inq.status === statusFilter;
      const matchQ =
        !q ||
        inq.name.toLowerCase().includes(q) ||
        (inq.whatsapp || '').toLowerCase().includes(q) ||
        (inq.email || '').toLowerCase().includes(q) ||
        (inq.contact || '').toLowerCase().includes(q) ||
        inq.topic.toLowerCase().includes(q) ||
        inq.message.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [inquiries, search, statusFilter]);

  const openDetail = (inq: Inquiry) => {
    const defaultTpl = getDefaultTemplateForInquiry(inq);
    setSelected(inq);
    setDraftStatus(inq.status);
    setDraftNote(inq.adminNote || '');
    setReplyTemplate(defaultTpl);
    setReplyMessage(buildInquiryReplyBody(inq, defaultTpl));
    setReplyCopied(false);
  };

  const handleSelectReplyTemplate = (tplKey: InquiryReplyTemplateKey) => {
    setReplyTemplate(tplKey);
    if (selected) {
      setReplyMessage(buildInquiryReplyBody(selected, tplKey));
    }
    setReplyCopied(false);
  };

  const handleCopyReply = async () => {
    if (!replyMessage.trim()) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(replyMessage);
      } else {
        const ta = document.createElement('textarea');
        ta.value = replyMessage;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setReplyCopied(true);
      window.setTimeout(() => setReplyCopied(false), 2000);
    } catch {
      // Clipboard optional
    }
  };

  const handleSaveDetail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await onUpdateInquiry(selected.id, draftStatus, draftNote.trim());
      setSelected(null);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await onExportCsv(filtered);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
            Pesan Masuk &amp; Lead Tanya Admin
          </h2>
          <p className="text-sm text-[#64748B] mt-1">
            Pantau setiap pertanyaan pengunjung yang masuk dari form Tanya Admin sebelum diteruskan ke WhatsApp.
          </p>
        </div>
        {isAdmin && inquiries.length > 0 && (
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <Download className="w-4 h-4" />
            {exporting ? 'Mengekspor...' : 'Ekspor CSV'}
          </button>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Total Pesan</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#0F2242] mt-1">{counts.all}</p>
        </div>
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Belum Dibalas</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#B91C1C] mt-1">{counts.new}</p>
        </div>
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Sudah Dibalas</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#1D4ED8] mt-1">{counts.replied}</p>
        </div>
        <div className="bg-white border border-[#D9E1EC] p-4 sm:p-5">
          <p className="text-[11px] sm:text-xs text-[#64748B]">Selesai</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#15803D] mt-1">{counts.closed}</p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EEF2F7] border border-[#D9E1EC] self-start">
          {(
            [
              { key: 'all', label: 'Semua', count: counts.all },
              { key: 'new', label: 'Baru', count: counts.new },
              { key: 'replied', label: 'Dibalas', count: counts.replied },
              { key: 'closed', label: 'Selesai', count: counts.closed },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === item.key
                  ? 'bg-[#0F2242] text-[#FACC15]'
                  : 'text-[#334155] hover:text-[#0F172A]'
              }`}
            >
              {item.label} <span className="font-mono tabular-nums opacity-80">({item.count})</span>
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, kontak, topik..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
          />
        </div>
      </div>

      {/* Inbox Table */}
      <div className="bg-white border border-[#D9E1EC] overflow-x-auto">
        {!isAdmin ? (
          <div className="py-12 text-center px-6">
            <p className="text-sm text-[#64748B]">Kotak masuk pesan lead hanya tersedia untuk Administrator.</p>
          </div>
        ) : inquiries.length === 0 ? (
          <div className="py-16 text-center space-y-2 px-6">
            <Inbox className="w-7 h-7 text-[#94A3B8] mx-auto" />
            <p className="font-serif text-xl text-[#0F2242]">Belum ada pesan masuk</p>
            <p className="text-sm text-[#64748B]">
              Pesan dari pengunjung yang mengisi form Tanya Admin akan tersimpan otomatis di sini.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center space-y-2 px-6">
            <p className="font-serif text-xl text-[#0F2242]">Tidak ada pesan yang cocok</p>
            <p className="text-sm text-[#64748B]">Coba ubah filter status atau kata kunci pencarian.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#D9E1EC] text-left text-xs font-medium text-[#64748B] bg-[#F6F8FB]">
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">Pengunjung</th>
                <th className="py-3 px-4">Topik &amp; Pesan</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {filtered.map((inq) => {
                const replyWaUrl = extractPhoneReplyUrl(inq);
                return (
                  <tr key={inq.id} className="hover:bg-[#F6F8FB]">
                    <td className="py-3 px-4 text-xs font-mono text-[#64748B] whitespace-nowrap align-top">
                      {formatDateID(inq.createdAt)}
                    </td>
                    <td className="py-3 px-4 align-top">
                      <p className="text-[#0F172A] font-medium whitespace-nowrap">{inq.name}</p>
                      {getInquiryWhatsapp(inq) && (
                        <p className="text-xs font-mono text-[#15803D]">{getInquiryWhatsapp(inq)}</p>
                      )}
                      {getInquiryEmail(inq) && (
                        <p className="text-xs font-mono text-[#64748B]">{getInquiryEmail(inq)}</p>
                      )}
                      {!getInquiryWhatsapp(inq) && !getInquiryEmail(inq) && (
                        <p className="text-xs font-mono text-[#94A3B8]">Tanpa kontak</p>
                      )}
                    </td>
                    <td className="py-3 px-4 align-top max-w-[360px]">
                      <p className="text-xs font-semibold text-[#1D4ED8]">{inq.topic}</p>
                      <p className="text-xs text-[#334155] line-clamp-2 mt-0.5">{inq.message}</p>
                      {inq.adminNote && (
                        <p className="text-[11px] text-[#A16207] mt-1 line-clamp-1">Catatan: {inq.adminNote}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap align-top">
                      <select
                        aria-label={`Status pesan ${inq.name}`}
                        value={inq.status}
                        onChange={(e) =>
                          void onUpdateInquiry(inq.id, e.target.value as InquiryStatus, inq.adminNote || '')
                        }
                        className={`text-xs font-semibold bg-white border border-[#CBD5E1] px-2 py-1 focus:border-[#2563EB] focus:outline-none ${STATUS_COLORS[inq.status]}`}
                      >
                        <option value="new">Baru</option>
                        <option value="replied">Dibalas</option>
                        <option value="closed">Selesai</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap align-top">
                      <div className="inline-flex items-center gap-1">
                        {replyWaUrl && (
                          <a
                            href={replyWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Balas via WhatsApp"
                            aria-label={`Balas ${inq.name} via WhatsApp`}
                            className="p-1.5 text-[#15803D] hover:bg-[#DCFCE7] transition-colors"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openDetail(inq)}
                          title="Lihat detail & catatan"
                          aria-label={`Detail pesan ${inq.name}`}
                          className="p-1.5 text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {confirmDeleteId === inq.id ? (
                          <div className="inline-flex items-center gap-1 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                void onDeleteInquiry(inq.id);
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
                            onClick={() => setConfirmDeleteId(inq.id)}
                            aria-label={`Hapus pesan ${inq.name}`}
                            className="p-1.5 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Detail & Admin Note Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1628]/70 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail pesan dari ${selected.name}`}
        >
          <div className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between border-b border-[#2563EB]/30">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FACC15]">Detail Lead Masuk</p>
                <h3 className="font-serif text-xl font-semibold">{selected.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Tutup detail pesan"
                className="text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDetail} className="p-6 space-y-4">
              <div className="bg-white border border-[#D9E1EC] p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 text-[#64748B]">
                  <span>Tanggal: {formatDateID(selected.createdAt)}</span>
                  <span className={`font-semibold ${STATUS_COLORS[selected.status]}`}>
                    {STATUS_LABELS[selected.status]}
                  </span>
                </div>
                <div className="space-y-1 font-mono text-[#0F172A]">
                  <p>
                    <span className="text-[#64748B] font-sans">No. WhatsApp: </span>
                    {getInquiryWhatsapp(selected) || '-'}
                  </p>
                  <p>
                    <span className="text-[#64748B] font-sans">Email: </span>
                    {getInquiryEmail(selected) ? (
                      <a
                        href={`mailto:${getInquiryEmail(selected)}`}
                        className="text-[#1D4ED8] hover:underline"
                      >
                        {getInquiryEmail(selected)}
                      </a>
                    ) : (
                      '-'
                    )}
                  </p>
                </div>
                <p className="font-semibold text-[#1D4ED8]">{selected.topic}</p>
                <p className="text-sm text-[#0F172A] leading-relaxed whitespace-pre-line pt-1 border-t border-[#EEF2F7]">
                  {selected.message}
                </p>
              </div>

              {/* Template Balasan Siap Kirim */}
              <div className="bg-[#EFF6FF] border border-[#BFDBFE] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#1E3A8A]">Template Balasan Cepat</p>
                  <button
                    type="button"
                    onClick={() => void handleCopyReply()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-white border border-[#93C5FD] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
                  >
                    {replyCopied ? <Check className="w-3 h-3 text-[#15803D]" /> : <Copy className="w-3 h-3" />}
                    <span>{replyCopied ? 'Tersalin' : 'Salin Balasan'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {INQUIRY_REPLY_TEMPLATES.map((tpl) => {
                    const active = replyTemplate === tpl.key;
                    return (
                      <button
                        key={tpl.key}
                        type="button"
                        onClick={() => handleSelectReplyTemplate(tpl.key)}
                        className={`p-2 text-left border transition-colors cursor-pointer ${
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

                <textarea
                  aria-label="Isi balasan cepat"
                  rows={7}
                  value={replyMessage}
                  onChange={(e) => {
                    setReplyMessage(e.target.value);
                    setReplyCopied(false);
                  }}
                  className="w-full px-3 py-2 text-xs leading-relaxed bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />

                <div className="flex flex-wrap items-center gap-2">
                  {extractPhoneReplyUrl(selected, replyMessage) && (
                    <a
                      href={extractPhoneReplyUrl(selected, replyMessage)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setDraftStatus('replied')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#15803D] text-white hover:bg-[#166534] transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Balas via WhatsApp
                    </a>
                  )}
                  {isValidFollowUpEmail(getInquiryEmail(selected)) && (
                    <>
                      <a
                        href={
                          buildMailtoUrl(
                            getInquiryEmail(selected),
                            buildInquiryReplySubject(selected, replyTemplate),
                            replyMessage
                          ) || '#'
                        }
                        onClick={() => setDraftStatus('replied')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Kirim ke Email
                      </a>
                      <a
                        href={
                          buildGmailComposeUrl(
                            getInquiryEmail(selected),
                            buildInquiryReplySubject(selected, replyTemplate),
                            replyMessage
                          ) || '#'
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setDraftStatus('replied')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Buka di Gmail
                      </a>
                    </>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="inq-status" className="block text-xs font-medium text-[#334155] mb-1">
                  Status Tindak Lanjut
                </label>
                <select
                  id="inq-status"
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value as InquiryStatus)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="new">Baru (Belum dibalas)</option>
                  <option value="replied">Dibalas (Sudah ditindaklanjuti)</option>
                  <option value="closed">Selesai</option>
                </select>
              </div>

              <div>
                <label htmlFor="inq-note" className="block text-xs font-medium text-[#334155] mb-1">
                  Catatan Internal Admin
                </label>
                <textarea
                  id="inq-note"
                  rows={2}
                  maxLength={500}
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  placeholder="Contoh: Sudah dikirim panduan akses bonus gratis via WA..."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2 border-t border-[#D9E1EC]">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="px-4 py-2 text-xs border border-[#CBD5E1] text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Tindak Lanjut'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
