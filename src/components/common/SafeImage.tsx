import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { isSafeImageUrl } from '../../lib/formatters';
import { getCachedProductImage, isProductImageRef, resolveProductImage } from '../../lib/productImage';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function SafeImage({ src, alt, className = 'w-full h-full object-cover', fallbackTitle }: SafeImageProps) {
  const isRef = isProductImageRef(src);
  const [resolvedMap, setResolvedMap] = useState<Record<string, string | null>>({});
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const cachedSync = isRef && src ? getCachedProductImage(src) : null;
  const effectiveSrc = isRef
    ? cachedSync ?? (src && src in resolvedMap ? resolvedMap[src] ?? undefined : undefined)
    : src;
  const isLoadingRef = isRef && !effectiveSrc && !(src && src in resolvedMap);

  useEffect(() => {
    if (!isRef || !src || cachedSync) return;
    let active = true;
    void resolveProductImage(src).then((dataUrl) => {
      if (!active) return;
      setResolvedMap((prev) => ({ ...prev, [src]: dataUrl }));
    });
    return () => {
      active = false;
    };
  }, [isRef, src, cachedSync]);

  if (isLoadingRef) {
    return (
      <div
        className={`bg-gradient-to-br from-[#0A1628] via-[#0F2242] to-[#1D4ED8]/60 animate-pulse ${className}`}
        role="img"
        aria-label={alt}
      />
    );
  }

  const valid = isSafeImageUrl(effectiveSrc) && failedSrc !== effectiveSrc;

  if (!valid) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0A1628] via-[#0F2242] to-[#1D4ED8] text-[#FDE047] p-6 text-center select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="w-10 h-10 rounded-full border border-[#FACC15]/60 flex items-center justify-center mb-3 bg-[#B91C1C]/30">
          <Sparkles className="w-4 h-4 text-[#FACC15]" />
        </div>
        <span className="font-serif text-sm tracking-wide text-white line-clamp-2 max-w-[16rem]">
          {fallbackTitle || alt || 'Radena Digital'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(effectiveSrc ?? null)}
      className={className}
    />
  );
}
