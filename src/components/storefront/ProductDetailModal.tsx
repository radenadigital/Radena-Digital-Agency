import { useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import type { Product } from '../../types/cms';
import { formatIDR } from '../../lib/formatters';
import { SafeImage } from '../common/SafeImage';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

export function ProductDetailModal({ product, onClose, onAddToCart }: ProductDetailModalProps) {
  const [qty, setQty] = useState(1);

  if (!product) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={product.title}
    >
      <div className="fixed inset-0 bg-[#0A1628]/70 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl grid grid-cols-1 md:grid-cols-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup detail produk"
          className="absolute top-4 right-4 z-10 w-9 h-9 bg-[#0F2242]/90 text-white hover:bg-[#B91C1C] flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="bg-[#0F2242] aspect-[4/3] md:aspect-auto md:h-full">
          <SafeImage src={product.imageUrl} alt={product.title} fallbackTitle={product.title} />
        </div>

        <div className="p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <span className="text-[#1D4ED8] font-semibold">{product.category}</span>
              <span aria-hidden="true">·</span>
              <span>
                {product.stock > 0 ? `Tersedia (${product.stock} lisensi)` : 'Stok habis'}
              </span>
            </div>

            <h2 className="font-serif text-3xl font-semibold text-[#0F172A] leading-tight">{product.title}</h2>
            <div className="triad-rule w-16" aria-hidden="true" />

            <div className="flex items-baseline gap-3 pb-4 border-b border-[#D9E1EC]">
              <span className="font-mono text-2xl font-semibold tabular-nums text-[#B91C1C]">
                {formatIDR(product.price)}
              </span>
              {product.comparePrice && product.comparePrice > product.price && (
                <span className="font-mono text-sm tabular-nums text-[#64748B] line-through">
                  {formatIDR(product.comparePrice)}
                </span>
              )}
            </div>

            <div className="text-sm text-[#334155] leading-relaxed whitespace-pre-line">{product.description}</div>
            {product.hasAccessLink && (
              <p className="text-xs text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] px-3.5 py-2.5 leading-relaxed">
                Produk ini menyertakan tautan akses atau unduh digital khusus yang dikirimkan melalui WhatsApp setelah pembayaran dikonfirmasi.
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-[#D9E1EC] space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="inline-flex items-center border border-[#CBD5E1] bg-white">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Kurangi jumlah"
                  className="w-10 h-10 flex items-center justify-center text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-sm font-mono tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                  aria-label="Tambah jumlah"
                  className="w-10 h-10 flex items-center justify-center text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => {
                  onAddToCart(product, qty);
                  setQty(1);
                  onClose();
                }}
                className="flex-1 py-2.5 px-5 text-sm font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 transition-colors cursor-pointer min-h-[42px]"
              >
                Tambah ke Keranjang
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
