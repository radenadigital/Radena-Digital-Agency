import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Share2, X } from 'lucide-react';
import type { Article } from '../../types/cms';
import { formatDateID } from '../../lib/formatters';
import { ArticleBodyRenderer } from '../common/ArticleBodyRenderer';
import { SafeImage } from '../common/SafeImage';

interface ArticleReaderModalProps {
  article: Article | null;
  related: Article[];
  onClose: () => void;
  onSelectArticle: (article: Article) => void;
}

export function ArticleReaderModal({ article, related, onClose, onSelectArticle }: ArticleReaderModalProps) {
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setCopiedLink(false);
  }, [article?.id]);

  if (!article) return null;

  const handleCopyLink = async () => {
    try {
      const slug = (article.slug || article.id).trim();
      const shareUrl = `${window.location.origin}/artikel/${encodeURIComponent(slug)}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard optional
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-6 bg-[#0A1628]/75 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={article.title}
    >
      <div className="relative bg-[#F6F8FB] w-full max-w-4xl h-full sm:h-auto sm:max-h-[92vh] overflow-y-auto border border-[#D9E1EC] shadow-2xl">
        <div className="triad-rule w-full sticky top-0 z-20" aria-hidden="true" />
        <div className="sticky top-[3px] z-10 bg-[#F6F8FB]/95 backdrop-blur border-b border-[#D9E1EC] px-4 sm:px-6 py-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#1D4ED8] hover:text-[#B91C1C] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Jurnal</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#0F2242] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#15803D]" />
                  <span className="text-[#15803D]">Tersalin</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Salin Link</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup artikel"
              className="w-8 h-8 flex items-center justify-center text-[#334155] hover:text-[#B91C1C] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <article className="px-6 sm:px-12 py-8 sm:py-10 space-y-8">
          <header className="space-y-4 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span className="text-[#B91C1C] font-semibold">{article.category}</span>
              <span aria-hidden="true">·</span>
              <span>{article.authorName}</span>
              <span aria-hidden="true">·</span>
              <span>{formatDateID(article.createdAt)}</span>
              <span aria-hidden="true">·</span>
              <span>{article.readTimeMinutes} menit baca</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F172A] leading-[1.2]">
              {article.title}
            </h1>
            <p className="text-base text-[#334155] leading-relaxed">{article.excerpt}</p>
          </header>

          <div className="aspect-[16/9] w-full overflow-hidden bg-[#0F2242]">
            <SafeImage src={article.imageUrl} alt={article.title} fallbackTitle={article.title} />
          </div>

          <div className="max-w-[68ch]">
            <ArticleBodyRenderer content={article.content} />
          </div>

          {related.length > 0 && (
            <section className="pt-8 border-t border-[#D9E1EC] space-y-5">
              <h2 className="font-serif text-xl font-semibold text-[#0F2242]">Artikel Terkait</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {related.slice(0, 2).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectArticle(item)}
                    className="text-left group cursor-pointer space-y-2 border-b border-[#D9E1EC] pb-4"
                  >
                    <p className="text-xs text-[#1D4ED8] font-medium">
                      {item.category} · {item.readTimeMinutes} menit baca
                    </p>
                    <h3 className="font-serif text-lg text-[#0F172A] group-hover:text-[#B91C1C] transition-colors">
                      {item.title}
                    </h3>
                  </button>
                ))}
              </div>
            </section>
          )}
        </article>
      </div>
    </div>
  );
}
