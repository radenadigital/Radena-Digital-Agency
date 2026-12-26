import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { isSafeImageUrl } from '../../lib/formatters';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function SafeImage({ src, alt, className = 'w-full h-full object-cover', fallbackTitle }: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const valid = isSafeImageUrl(src) && !failed;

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
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
