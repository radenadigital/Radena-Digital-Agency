import { useRef, useState } from 'react';
import { Image as ImageIcon, Link2, Upload, Wand2 } from 'lucide-react';
import type { ProductImageUpload } from '../../types/cms';
import { IMAGE_PRESET_OPTIONS } from '../../lib/seedData';
import { formatFileSize } from '../../lib/paymentProof';
import { compressProductImage, isProductImageRef } from '../../lib/productImage';
import { SafeImage } from '../common/SafeImage';
import {
  ThumbnailGeneratorModal,
  type ThumbnailGeneratorContext,
} from './ThumbnailGeneratorModal';

export type ImageInputMode = 'upload' | 'url' | 'preset';

interface VisualImageInputProps {
  label: string;
  imageUrl: string;
  imageUpload: ProductImageUpload | null;
  fallbackUrl: string;
  previewTitle?: string;
  previewAspectClass?: string;
  previewLabel?: string;
  urlPlaceholder?: string;
  mode: ImageInputMode;
  onModeChange: (mode: ImageInputMode) => void;
  onImageUrlChange: (url: string) => void;
  onImageUploadChange: (upload: ProductImageUpload | null) => void;
  generatorContext?: ThumbnailGeneratorContext;
}

export function VisualImageInput({
  label,
  imageUrl,
  imageUpload,
  fallbackUrl,
  previewTitle,
  previewAspectClass = 'aspect-[16/9]',
  previewLabel = 'Pratinjau (16:9)',
  urlPlaceholder = 'https://contoh.com/gambar.jpg',
  mode,
  onModeChange,
  onImageUrlChange,
  onImageUploadChange,
  generatorContext,
}: VisualImageInputProps) {
  const [compressing, setCompressing] = useState(false);
  const [imageError, setImageError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setImageError('');
    setCompressing(true);
    try {
      const compressed = await compressProductImage(file);
      onImageUploadChange(compressed);
      onModeChange('upload');
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="sm:col-span-2 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-medium text-[#334155]">{label}</label>
        <div className="flex flex-wrap items-center gap-1.5">
          {generatorContext && (
            <button
              type="button"
              onClick={() => {
                setImageError('');
                setGeneratorOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors cursor-pointer"
            >
              <Wand2 className="w-3 h-3 text-[#FACC15]" />
              Buat Otomatis
            </button>
          )}
          <div className="inline-flex items-center p-0.5 bg-[#EEF2F7] border border-[#D9E1EC] text-[11px] font-semibold">
            {(
              [
                { key: 'upload', label: 'Upload', icon: Upload },
                { key: 'url', label: 'Link URL', icon: Link2 },
                { key: 'preset', label: 'Bawaan', icon: ImageIcon },
              ] as const
            ).map(({ key, label: tabLabel, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  onModeChange(key);
                  setImageError('');
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 cursor-pointer transition-colors ${
                  mode === key ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-3 h-3" />
                {tabLabel}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
        <div className="sm:col-span-8 space-y-2">
          {mode === 'upload' && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                void handleFile(e.dataTransfer.files?.[0]);
              }}
              className={`border border-dashed p-3.5 text-center transition-colors ${
                dragging
                  ? 'border-[#2563EB] bg-[#EFF6FF]'
                  : 'border-[#94A3B8] bg-white hover:border-[#2563EB]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleFile(e.target.files?.[0])}
                className="hidden"
              />
              <Upload className="w-5 h-5 text-[#1D4ED8] mx-auto mb-1.5" />
              <p className="text-xs font-medium text-[#0F172A] break-words">
                {compressing
                  ? 'Mengompres gambar...'
                  : imageUpload
                    ? `${imageUpload.fileName} (${formatFileSize(imageUpload.sizeBytes)})`
                    : isProductImageRef(imageUrl)
                      ? 'Gambar hasil upload aktif tersimpan'
                      : 'Tarik gambar ke sini atau pilih dari perangkat'}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                JPG, PNG, atau WebP (otomatis dikompres agar ringan)
              </p>
              <div className="mt-2.5 flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={compressing}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 text-[11px] font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#163366] disabled:opacity-50 cursor-pointer"
                >
                  {imageUpload || isProductImageRef(imageUrl) ? 'Ganti Gambar' : 'Pilih Gambar'}
                </button>
                {(imageUpload || isProductImageRef(imageUrl)) && (
                  <button
                    type="button"
                    onClick={() => {
                      onImageUploadChange(null);
                      if (isProductImageRef(imageUrl)) {
                        onImageUrlChange(fallbackUrl);
                      }
                    }}
                    className="px-3 py-1.5 text-[11px] font-medium border border-[#CBD5E1] text-[#B91C1C] bg-white hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
          )}

          {mode === 'url' && (
            <div className="space-y-1.5">
              <input
                type="text"
                inputMode="url"
                maxLength={500}
                value={isProductImageRef(imageUrl) ? '' : imageUrl}
                onChange={(e) => {
                  onImageUploadChange(null);
                  onImageUrlChange(e.target.value);
                }}
                placeholder={urlPlaceholder}
                className="w-full px-3.5 py-2 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
              <p className="text-[11px] text-[#64748B]">
                Tempel link alamat gambar langsung (awalan <span className="font-mono">https://</span>) atau path aset lokal.
              </p>
            </div>
          )}

          {mode === 'preset' && (
            <div className="space-y-1.5">
              <select
                value={IMAGE_PRESET_OPTIONS.some((o) => o.url === imageUrl) ? imageUrl : ''}
                onChange={(e) => {
                  if (e.target.value) {
                    onImageUploadChange(null);
                    onImageUrlChange(e.target.value);
                  }
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              >
                <option value="">Pilih aset studio bawaan...</option>
                {IMAGE_PRESET_OPTIONS.map((opt) => (
                  <option key={opt.url} value={opt.url}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[#64748B]">
                Gunakan visual bawaan Radena Digital jika belum menyiapkan gambar sendiri.
              </p>
            </div>
          )}

          {imageError && (
            <p className="text-[11px] text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-1.5">
              {imageError}
            </p>
          )}
        </div>

        <div className="sm:col-span-4 space-y-1">
          <div className={`w-full ${previewAspectClass} bg-[#0F2242] border border-[#D9E1EC] overflow-hidden`}>
            <SafeImage
              src={imageUpload?.dataUrl || imageUrl}
              alt={previewTitle || 'Pratinjau gambar'}
              fallbackTitle={previewTitle || 'Pratinjau'}
              className="w-full h-full object-cover"
            />
          </div>
          <p className="text-[10px] text-[#64748B] text-center">{previewLabel}</p>
        </div>
      </div>

      {generatorContext && (
        <ThumbnailGeneratorModal
          open={generatorOpen}
          context={generatorContext}
          onClose={() => setGeneratorOpen(false)}
          onApply={(upload) => {
            onImageUploadChange(upload);
            onModeChange('upload');
          }}
        />
      )}
    </div>
  );
}
