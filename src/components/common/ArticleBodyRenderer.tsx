import type { ReactNode } from 'react';

interface ArticleBodyRendererProps {
  content: string;
}

function isSafeLinkUrl(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Parses inline markdown safely into React nodes (never uses dangerouslySetInnerHTML).
 * Supports: ***bold italic***, **bold**, __underline__, ~~strike~~, *italic*, _italic_,
 * `code`, and [text](https://...).
 */
function renderInlineFormatting(text: string, keyPrefix = 'in'): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern =
    /(\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|`[^`\n]+`|\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|\*[^*\n]+\*|(?<![\w])_[^_\n]+_(?![\w]))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const k = `${keyPrefix}-${idx++}`;

    if (token.startsWith('[')) {
      const m = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (m && isSafeLinkUrl(m[2])) {
        nodes.push(
          <a
            key={k}
            href={m[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#1D4ED8] underline underline-offset-4 decoration-[#1D4ED8]/60 hover:text-[#B91C1C] transition-colors"
          >
            {renderInlineFormatting(m[1], `${k}a`)}
          </a>
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={k}
          className="font-mono text-[0.9em] bg-[#EEF2F7] text-[#0F2242] px-1.5 py-0.5 border border-[#D9E1EC]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('***') && token.endsWith('***')) {
      nodes.push(
        <strong key={k} className="font-semibold italic text-[#0F172A]">
          {token.slice(3, -3)}
        </strong>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={k} className="font-semibold text-[#0F172A]">
          {renderInlineFormatting(token.slice(2, -2), `${k}b`)}
        </strong>
      );
    } else if (token.startsWith('__') && token.endsWith('__')) {
      nodes.push(
        <u key={k} className="underline underline-offset-4 decoration-[#334155]">
          {renderInlineFormatting(token.slice(2, -2), `${k}u`)}
        </u>
      );
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(
        <s key={k} className="line-through text-[#64748B]">
          {renderInlineFormatting(token.slice(2, -2), `${k}s`)}
        </s>
      );
    } else if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      nodes.push(
        <em key={k} className="italic text-[#0F172A]">
          {renderInlineFormatting(token.slice(1, -1), `${k}i`)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

interface ParsedListItem {
  indent: number;
  ordered: boolean;
  text: string;
}

function parseListLine(line: string): ParsedListItem | null {
  const ulMatch = line.match(/^([ ]*)[-*•]\s+(.+)$/);
  if (ulMatch) {
    return {
      indent: Math.floor(ulMatch[1].length / 2),
      ordered: false,
      text: ulMatch[2].trim(),
    };
  }
  const olMatch = line.match(/^([ ]*)\d+\.\s+(.+)$/);
  if (olMatch) {
    return {
      indent: Math.floor(olMatch[1].length / 2),
      ordered: true,
      text: olMatch[2].trim(),
    };
  }
  return null;
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.replace(/\\\|/g, '|').trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('-')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function renderListItems(items: ParsedListItem[], keyPrefix: string): ReactNode {
  const rootOrdered = items[0]?.ordered ?? false;
  const groups: Array<{ item: ParsedListItem; children: ParsedListItem[] }> = [];
  const baseIndent = Math.min(...items.map((i) => i.indent));

  for (const item of items) {
    if (item.indent <= baseIndent || groups.length === 0) {
      groups.push({ item, children: [] });
    } else {
      groups[groups.length - 1].children.push(item);
    }
  }

  const ListTag = rootOrdered ? 'ol' : 'ul';
  const listClass = rootOrdered
    ? 'space-y-2 pl-6 list-decimal marker:text-[#1D4ED8] marker:font-mono marker:text-sm'
    : 'space-y-2 pl-6 list-disc marker:text-[#B91C1C]';

  return (
    <ListTag key={keyPrefix} className={listClass}>
      {groups.map((g, idx) => (
        <li key={`${keyPrefix}-li-${idx}`} className="space-y-2">
          <span>{renderInlineFormatting(g.item.text, `${keyPrefix}-li-${idx}`)}</span>
          {g.children.length > 0 && renderListItems(g.children, `${keyPrefix}-sub-${idx}`)}
        </li>
      ))}
    </ListTag>
  );
}

export function ArticleBodyRenderer({ content }: ArticleBodyRendererProps) {
  const lines = content.replace(/\r\n?/g, '\n').split('\n');
  const elements: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block ```
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // skip closing ```
      elements.push(
        <pre
          key={`code-${i}`}
          className="bg-[#0F2242] text-[#E2E8F0] p-4 overflow-x-auto text-xs sm:text-sm font-mono leading-relaxed border border-[#2563EB]/30"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      elements.push(<hr key={`hr-${i}`} className="border-t border-[#CBD5E1] my-6" />);
      i += 1;
      continue;
    }

    // Headings
    if (trimmed.startsWith('#### ')) {
      elements.push(
        <h4 key={`h4-${i}`} className="font-serif text-lg font-semibold text-[#0F2242] pt-2">
          {renderInlineFormatting(trimmed.slice(5), `h4-${i}`)}
        </h4>
      );
      i += 1;
      continue;
    }
    if (trimmed.startsWith('### ')) {
      elements.push(
        <h3 key={`h3-${i}`} className="font-serif text-xl font-semibold text-[#0F2242] pt-3">
          {renderInlineFormatting(trimmed.slice(4), `h3-${i}`)}
        </h3>
      );
      i += 1;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      elements.push(
        <h2
          key={`h2-${i}`}
          className="font-serif text-2xl font-semibold text-[#0F2242] pt-5 border-b border-[#D9E1EC] pb-2"
        >
          {renderInlineFormatting(trimmed.slice(3), `h2-${i}`)}
        </h2>
      );
      i += 1;
      continue;
    }
    if (trimmed.startsWith('# ')) {
      elements.push(
        <h2
          key={`h1-${i}`}
          className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F2242] pt-5 border-b border-[#D9E1EC] pb-2"
        >
          {renderInlineFormatting(trimmed.slice(2), `h1-${i}`)}
        </h2>
      );
      i += 1;
      continue;
    }

    // Blockquote (consecutive > lines)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      elements.push(
        <blockquote
          key={`q-${i}`}
          className="border-l-4 border-[#EAB308] bg-[#FEFCE8] px-5 py-4 font-serif italic text-[17px] text-[#0F2242] leading-relaxed space-y-2"
        >
          {quoteLines.map((ql, qi) =>
            ql ? <p key={qi}>{renderInlineFormatting(ql, `q-${i}-${qi}`)}</p> : <div key={qi} className="h-1" />
          )}
        </blockquote>
      );
      continue;
    }

    // Markdown table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      i += 2; // skip header & separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim().length > 0) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      elements.push(
        <div key={`tbl-${i}`} className="overflow-x-auto border border-[#CBD5E1] bg-white">
          <table className="w-full text-sm border-collapse">
            <thead className="bg-[#0F2242] text-white">
              <tr>
                {headers.map((h, hi) => (
                  <th
                    key={hi}
                    className="px-3.5 py-2.5 text-left font-semibold border-r border-[#2563EB]/25 last:border-r-0"
                  >
                    {renderInlineFormatting(h, `th-${i}-${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {rows.map((row, ri) => (
                <tr key={ri} className="even:bg-[#F8FAFC]">
                  {headers.map((_, ci) => (
                    <td
                      key={ci}
                      className="px-3.5 py-2.5 text-[#1E293B] border-r border-[#EEF2F7] last:border-r-0 align-top"
                    >
                      {renderInlineFormatting(row[ci] || '', `td-${i}-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Lists (unordered & ordered, including nested indentation)
    const firstListItem = parseListLine(rawLine);
    if (firstListItem) {
      const listItems: ParsedListItem[] = [];
      while (i < lines.length) {
        const parsed = parseListLine(lines[i]);
        if (!parsed) break;
        listItems.push(parsed);
        i += 1;
      }
      elements.push(renderListItems(listItems, `list-${i}`));
      continue;
    }

    // Paragraph (collect consecutive plain lines, preserving intentional single line breaks)
    const pLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i];
      const ct = cur.trim();
      if (
        !ct ||
        ct.startsWith('#') ||
        ct.startsWith('>') ||
        ct.startsWith('```') ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(ct) ||
        parseListLine(cur) !== null ||
        (ct.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      pLines.push(ct);
      i += 1;
    }

    elements.push(
      <p key={`p-${i}`} className="max-w-[70ch]">
        {pLines.map((pl, pi) => (
          <span key={pi}>
            {pi > 0 && <br />}
            {renderInlineFormatting(pl, `p-${i}-${pi}`)}
          </span>
        ))}
      </p>
    );
  }

  return <div className="space-y-5 text-[15.5px] leading-[1.78] text-[#1E293B]">{elements}</div>;
}
