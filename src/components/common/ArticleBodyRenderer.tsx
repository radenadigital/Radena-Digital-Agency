import type { ReactNode } from 'react';

interface ArticleBodyRendererProps {
  content: string;
}

function renderInlineFormatting(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#0F172A]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

export function ArticleBodyRenderer({ content }: ArticleBodyRendererProps) {
  const blocks = content.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);

  return (
    <div className="space-y-5 text-[15.5px] leading-[1.78] text-[#1E293B]">
      {blocks.map((block, index) => {
        if (block.startsWith('### ')) {
          return (
            <h3 key={index} className="font-serif text-xl font-semibold text-[#0F2242] pt-3">
              {block.slice(4)}
            </h3>
          );
        }
        if (block.startsWith('## ')) {
          return (
            <h2 key={index} className="font-serif text-2xl font-semibold text-[#0F2242] pt-5 border-b border-[#D9E1EC] pb-2">
              {block.slice(3)}
            </h2>
          );
        }
        if (block.startsWith('> ')) {
          return (
            <blockquote
              key={index}
              className="border-y border-[#EAB308]/60 bg-[#FEFCE8] px-6 py-5 font-serif italic text-lg text-[#0F2242] leading-relaxed"
            >
              {renderInlineFormatting(block.slice(2))}
            </blockquote>
          );
        }

        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
        if (lines.every((l) => l.startsWith('- ') || l.startsWith('* '))) {
          return (
            <ul key={index} className="space-y-2.5 pl-5 list-disc marker:text-[#B91C1C]">
              {lines.map((line, li) => (
                <li key={li}>{renderInlineFormatting(line.slice(2))}</li>
              ))}
            </ul>
          );
        }

        if (lines.every((l) => /^\d+\.\s+/.test(l))) {
          return (
            <ol key={index} className="space-y-2.5 pl-5 list-decimal marker:text-[#1D4ED8] marker:font-mono marker:text-sm">
              {lines.map((line, li) => (
                <li key={li}>{renderInlineFormatting(line.replace(/^\d+\.\s+/, ''))}</li>
              ))}
            </ol>
          );
        }

        return (
          <p key={index} className="max-w-[68ch]">
            {renderInlineFormatting(lines.join(' '))}
          </p>
        );
      })}
    </div>
  );
}
