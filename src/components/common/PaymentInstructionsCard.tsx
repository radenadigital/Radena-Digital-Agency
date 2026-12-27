import { useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Maximize2,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { formatIDR } from '../../lib/formatters';

export const PAYMENT_ACCOUNT_NAME = 'R. Andriansyah (Radena Digital)';
export const QRIS_IMAGE_URL = '/assets/aistudio/WhatsApp_Image_2026-12-27_at_23.02.57_e2eca961.jpeg';
export const QRIS_MERCHANT_NAME = 'RADENA DIGITAL AGENCY';
export const QRIS_NMID = 'ID1025461466662';

export interface PaymentAccountItem {
  id: string;
  label: string;
  displayNumber: string;
  copyNumber: string;
  badgeClass: string;
}

export const BANK_ACCOUNTS: readonly PaymentAccountItem[] = [
  {
    id: 'bri',
    label: 'BRI',
    displayNumber: '0421 0108 2456 500',
    copyNumber: '042101082456500',
    badgeClass: 'bg-[#00529C] text-white',
  },
  {
    id: 'bsi',
    label: 'BSI',
    displayNumber: '1043935778',
    copyNumber: '1043935778',
    badgeClass: 'bg-[#00A39D] text-white',
  },
  {
    id: 'seabank',
    label: 'SeaBank',
    displayNumber: '901987650734',
    copyNumber: '901987650734',
    badgeClass: 'bg-[#EA580C] text-white',
  },
] as const;

export const EWALLET_ACCOUNTS: readonly PaymentAccountItem[] = [
  {
    id: 'dana',
    label: 'DANA',
    displayNumber: '082297658084',
    copyNumber: '082297658084',
    badgeClass: 'bg-[#118EEA] text-white',
  },
  {
    id: 'gopay',
    label: 'GoPay',
    displayNumber: '085134334979',
    copyNumber: '085134334979',
    badgeClass: 'bg-[#00AA13] text-white',
  },
] as const;

export const DEFAULT_PAYMENT_INFO_TEXT = [
  `Pembayaran An. ${PAYMENT_ACCOUNT_NAME}:`,
  '',
  'Metode Transfer Bank:',
  '- BRI: 0421 0108 2456 500',
  '- BSI: 1043935778',
  '- SeaBank: 901987650734',
  '',
  'e-Wallet:',
  '- DANA: 082297658084',
  '- GoPay: 085134334979',
  '',
  `QRIS: ${QRIS_MERCHANT_NAME} (NMID: ${QRIS_NMID}) - tersedia di halaman pesanan.`,
  '',
  'Setelah selesai melakukan transaksi pembayaran, silakan Konfirmasi Via WA dengan menyertakan bukti transfer untuk Aktivasi Produk.',
].join('\n');

const LEGACY_PLACEHOLDER_PREFIX = 'Instruksi transfer bank / QRIS akan dikirimkan melalui WhatsApp';

interface PaymentInstructionsCardProps {
  compact?: boolean;
  collapsible?: boolean;
  defaultOpen?: boolean;
  title?: string;
  paymentNote?: string;
  totalAmount?: number;
  orderCode?: string;
  whatsappUrl?: string | null;
  whatsappLabel?: string;
}

export function PaymentInstructionsCard({
  compact = false,
  collapsible = false,
  defaultOpen = true,
  title = 'Metode Pembayaran Resmi',
  paymentNote,
  totalAmount,
  orderCode,
  whatsappUrl,
  whatsappLabel = 'Konfirmasi via WA untuk Aktivasi',
}: PaymentInstructionsCardProps) {
  const [open, setOpen] = useState(collapsible ? defaultOpen : true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrisZoomOpen, setQrisZoomOpen] = useState(false);

  const handleCopy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2200);
    } catch {
      // Clipboard optional
    }
  };

  const trimmedNote = paymentNote?.trim() || '';
  const showCustomNote =
    trimmedNote.length > 0 &&
    !trimmedNote.startsWith(LEGACY_PLACEHOLDER_PREFIX) &&
    !trimmedNote.includes('0421 0108 2456 500');

  const renderAccountRow = (item: PaymentAccountItem) => {
    const isCopied = copiedId === item.id;
    return (
      <div
        key={item.id}
        className={`flex items-center justify-between gap-2 bg-white border border-[#D9E1EC] ${
          compact ? 'px-2.5 py-2' : 'px-3 py-2.5'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`px-2 py-0.5 text-[10px] font-bold tracking-wide shrink-0 ${item.badgeClass}`}
          >
            {item.label}
          </span>
          <span
            className={`font-mono font-semibold text-[#0F172A] tabular-nums truncate ${
              compact ? 'text-[11px]' : 'text-xs'
            }`}
          >
            {item.displayNumber}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void handleCopy(item.id, item.copyNumber)}
          aria-label={`Salin nomor ${item.label}`}
          className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold border transition-colors shrink-0 cursor-pointer ${
            isCopied
              ? 'border-[#15803D] bg-[#F0FDF4] text-[#15803D]'
              : 'border-[#CBD5E1] bg-[#F6F8FB] text-[#0F2242] hover:bg-[#EFF6FF] hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
          }`}
        >
          {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          <span>{isCopied ? 'Tersalin' : 'Salin'}</span>
        </button>
      </div>
    );
  };

  return (
    <>
      <div className="bg-[#F8FAFC] border border-[#CBD5E1] overflow-hidden">
        {collapsible ? (
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="w-full px-4 py-3 bg-[#0F2242] text-white flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#163366] transition-colors"
            aria-expanded={open}
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#FACC15] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{title}</span>
              </p>
              <p className="text-[11px] text-[#CBD5E1] truncate mt-0.5">
                Transfer Bank (BRI/BSI/SeaBank), e-Wallet (DANA/GoPay) &amp; QRIS
              </p>
            </div>
            {open ? (
              <ChevronUp className="w-4 h-4 text-[#FACC15] shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#FACC15] shrink-0" />
            )}
          </button>
        ) : (
          <div className="px-4 py-3 bg-[#0F2242] text-white flex flex-wrap items-center justify-between gap-2 border-b border-[#2563EB]/30">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[#FACC15] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{title}</span>
              </p>
              <p className="text-[11px] text-[#E2E8F0]">
                An. <span className="font-semibold text-white">{PAYMENT_ACCOUNT_NAME}</span>
              </p>
            </div>
            {typeof totalAmount === 'number' && totalAmount >= 0 && (
              <div className="text-right">
                {orderCode && (
                  <p className="text-[10px] font-mono text-[#CBD5E1]">{orderCode}</p>
                )}
                <p className="font-mono text-xs font-bold text-[#FACC15] tabular-nums">
                  {formatIDR(totalAmount)}
                </p>
              </div>
            )}
          </div>
        )}

        {open && (
          <div className={`${compact ? 'p-3.5 space-y-3.5' : 'p-4 sm:p-5 space-y-4'}`}>
            {collapsible && (
              <div className="bg-white border border-[#D9E1EC] px-3 py-2 text-[11px] text-[#334155]">
                Seluruh rekening atas nama{' '}
                <span className="font-semibold text-[#0F2242]">{PAYMENT_ACCOUNT_NAME}</span>.
              </div>
            )}

            <div className={`grid gap-3.5 ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
              {/* Left column: Transfer Bank & e-Wallet */}
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#0F2242] flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    <span>Metode Transfer Bank</span>
                  </p>
                  <div className="space-y-1.5">{BANK_ACCOUNTS.map(renderAccountRow)}</div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#0F2242] flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>e-Wallet</span>
                  </p>
                  <div className="space-y-1.5">{EWALLET_ACCOUNTS.map(renderAccountRow)}</div>
                </div>
              </div>

              {/* Right column: QRIS */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-[#0F2242] flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5 text-[#B91C1C]" />
                    <span>QRIS (Semua Bank &amp; e-Wallet)</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setQrisZoomOpen(true)}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    <Maximize2 className="w-3 h-3" />
                    Perbesar
                  </button>
                </div>

                <div className="bg-white border border-[#D9E1EC] p-2.5 flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQrisZoomOpen(true)}
                    className="group relative w-full max-w-[220px] overflow-hidden border border-[#EEF2F7] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    aria-label="Perbesar kode QRIS Radena Digital Agency"
                  >
                    <img
                      src={QRIS_IMAGE_URL}
                      alt={`QRIS ${QRIS_MERCHANT_NAME}`}
                      className="w-full h-auto object-contain block"
                    />
                    <span className="absolute inset-x-0 bottom-0 bg-[#0F2242]/80 text-white text-[10px] font-semibold py-1 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                      <Maximize2 className="w-3 h-3" />
                      Klik untuk perbesar QRIS
                    </span>
                  </button>
                  <div className="text-center space-y-0.5">
                    <p className="text-[11px] font-bold text-[#0F2242]">{QRIS_MERCHANT_NAME}</p>
                    <p className="text-[10px] font-mono text-[#64748B]">NMID: {QRIS_NMID}</p>
                  </div>
                  <a
                    href={QRIS_IMAGE_URL}
                    download="QRIS-Radena-Digital-Agency.jpeg"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-semibold border border-[#CBD5E1] bg-[#F6F8FB] text-[#0F2242] hover:bg-[#EFF6FF] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors"
                  >
                    <Download className="w-3 h-3" />
                    Simpan Gambar QRIS
                  </a>
                </div>
              </div>
            </div>

            {showCustomNote && (
              <div className="bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-2 text-[11px] text-[#1E3A8A] whitespace-pre-line leading-relaxed">
                {trimmedNote}
              </div>
            )}

            {/* Mandatory WA confirmation & activation guidance */}
            <div className="bg-[#FEFCE8] border border-[#FDE047] border-l-4 border-l-[#EAB308] p-3 space-y-2.5">
              <div className="space-y-1 text-[11px] text-[#713F12] leading-relaxed">
                <p className="font-bold text-[#0F2242]">
                  Penting: Konfirmasi via WhatsApp untuk Aktivasi Produk
                </p>
                <p>
                  Setelah selesai melakukan transaksi pembayaran (Transfer Bank, e-Wallet, atau
                  QRIS), silakan kirim bukti pembayaran dan{' '}
                  <span className="font-semibold text-[#15803D]">Konfirmasi via WA</span> kepada
                  admin agar produk digital &amp; akses kelas Anda segera diaktifkan.
                </p>
              </div>
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold bg-[#15803D] text-white hover:bg-[#166534] transition-colors w-full sm:w-auto"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  {whatsappLabel}
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {qrisZoomOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[#0A1628]/85 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Preview QRIS RADENA DIGITAL AGENCY"
          onClick={() => setQrisZoomOpen(false)}
        >
          <div
            className="relative bg-white border border-[#D9E1EC] max-w-md w-full shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-4 py-3 bg-[#0F2242] text-white flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#FACC15]">QRIS Resmi Radena Digital</p>
                <p className="text-[11px] text-[#CBD5E1]">
                  {QRIS_MERCHANT_NAME} · NMID {QRIS_NMID}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrisZoomOpen(false)}
                aria-label="Tutup preview QRIS"
                className="w-8 h-8 flex items-center justify-center text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-[#F6F8FB] flex flex-col items-center gap-3">
              <img
                src={QRIS_IMAGE_URL}
                alt={`QRIS ${QRIS_MERCHANT_NAME}`}
                className="w-full max-h-[68vh] object-contain bg-white border border-[#D9E1EC]"
              />
              <div className="w-full flex flex-wrap items-center justify-center gap-2">
                <a
                  href={QRIS_IMAGE_URL}
                  download="QRIS-Radena-Digital-Agency.jpeg"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F2242] text-white hover:bg-[#1D4ED8] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Simpan Gambar QRIS
                </a>
                <button
                  type="button"
                  onClick={() => setQrisZoomOpen(false)}
                  className="px-4 py-2 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                >
                  Tutup
                </button>
              </div>
              <p className="text-[11px] text-center text-[#334155]">
                Setelah membayar, jangan lupa kirim bukti transfer &amp;{' '}
                <span className="font-semibold text-[#15803D]">Konfirmasi via WA</span> untuk
                aktivasi produk.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
