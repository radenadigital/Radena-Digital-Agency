export interface SmartPasteResult {
  markdown: string;
  hadRichFormat: boolean;
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'META', 'LINK', 'NOSCRIPT', 'TITLE', 'HEAD', 'SVG', 'PATH', 'IFRAME']);
const BLOCK_TAGS = new Set([
  'P',
  'DIV',
  'SECTION',
  'ARTICLE',
  'HEADER',
  'FOOTER',
  'MAIN',
  'ASIDE',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'UL',
  'OL',
  'BLOCKQUOTE',
  'PRE',
  'TABLE',
  'HR',
  'FIGURE',
  'FIGCAPTION',
]);

function normalizeWhitespace(text: string): string {
  return text.replace(/\u00A0/g, ' ').replace(/[\u200B-\u200D\uFEFF]/g, '');
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function hasBoldStyle(el: HTMLElement): boolean {
  const fw = el.style?.fontWeight?.toLowerCase() || '';
  if (!fw) return false;
  if (fw === 'bold' || fw === 'bolder') return true;
  const num = Number.parseInt(fw, 10);
  return Number.isFinite(num) && num >= 600;
}

function hasItalicStyle(el: HTMLElement): boolean {
  const fs = el.style?.fontStyle?.toLowerCase() || '';
  return fs === 'italic' || fs === 'oblique';
}

function hasUnderlineStyle(el: HTMLElement): boolean {
  const td = `${el.style?.textDecoration || ''} ${el.style?.textDecorationLine || ''}`.toLowerCase();
  return td.includes('underline');
}

function hasStrikeStyle(el: HTMLElement): boolean {
  const td = `${el.style?.textDecoration || ''} ${el.style?.textDecorationLine || ''}`.toLowerCase();
  return td.includes('line-through');
}

function wrapInline(text: string, prefix: string, suffix: string): string {
  if (!text) return '';
  const lead = text.match(/^\s*/)?.[0] || '';
  const trail = text.match(/\s*$/)?.[0] || '';
  const core = text.trim();
  if (!core) return text;
  // Avoid double-wrapping identical markers
  if (core.startsWith(prefix) && core.endsWith(suffix) && core.length > prefix.length + suffix.length) {
    return text;
  }
  return `${lead}${prefix}${core}${suffix}${trail}`;
}

function serializeTable(tableEl: HTMLElement): string {
  const rows: string[][] = [];
  const rowEls = Array.from(tableEl.querySelectorAll('tr'));
  for (const tr of rowEls) {
    // Skip nested table rows belonging to a child table
    if (tr.closest('table') !== tableEl) continue;
    const cells = Array.from(tr.children).filter(
      (c): c is HTMLElement => c.tagName === 'TD' || c.tagName === 'TH'
    );
    if (cells.length === 0) continue;
    const parsedCells = cells.map((cell) =>
      serializeChildren(cell, 0)
        .replace(/\n+/g, ' ')
        .replace(/\|/g, '\\|')
        .replace(/\s+/g, ' ')
        .trim()
    );
    rows.push(parsedCells);
  }
  if (rows.length === 0) return '';
  const colCount = Math.max(...rows.map((r) => r.length));
  const padded = rows.map((r) => {
    const copy = [...r];
    while (copy.length < colCount) copy.push('');
    return copy;
  });

  const header = `| ${padded[0].join(' | ')} |`;
  const sep = `| ${padded[0].map(() => '---').join(' | ')} |`;
  const body = padded.slice(1).map((r) => `| ${r.join(' | ')} |`);
  return `\n\n${[header, sep, ...body].join('\n')}\n\n`;
}

function serializeList(listEl: HTMLElement, listDepth: number): string {
  const ordered = listEl.tagName === 'OL';
  const startAttr = Number.parseInt(listEl.getAttribute('start') || '1', 10);
  let counter = Number.isFinite(startAttr) && startAttr > 0 ? startAttr : 1;
  const indent = '  '.repeat(listDepth);
  const lines: string[] = [];

  for (const child of Array.from(listEl.children)) {
    if (child.tagName !== 'LI') continue;
    const li = child as HTMLElement;
    const marker = ordered ? `${counter++}. ` : '- ';

    // Separate nested lists from inline text content of this <li>
    const textParts: string[] = [];
    const nestedLists: string[] = [];

    for (const node of Array.from(li.childNodes)) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as HTMLElement;
        if (el.tagName === 'UL' || el.tagName === 'OL') {
          const nested = serializeList(el, listDepth + 1).trimEnd();
          if (nested) nestedLists.push(nested);
          continue;
        }
      }
      textParts.push(serializeNode(node, listDepth));
    }

    const itemText = textParts
      .join('')
      .replace(/[ \t]*\n+[ \t]*/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();

    if (itemText) {
      lines.push(`${indent}${marker}${itemText}`);
    }
    for (const nested of nestedLists) {
      lines.push(nested);
    }
  }

  if (lines.length === 0) return '';
  return listDepth === 0 ? `\n\n${lines.join('\n')}\n\n` : `\n${lines.join('\n')}`;
}

function serializeChildren(parent: Node, listDepth: number): string {
  let out = '';
  for (const child of Array.from(parent.childNodes)) {
    out += serializeNode(child, listDepth);
  }
  return out;
}

function serializeNode(node: Node, listDepth: number): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return normalizeWhitespace(node.textContent || '').replace(/\r?\n/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as HTMLElement;
  const tag = el.tagName.toUpperCase();
  if (SKIP_TAGS.has(tag)) return '';

  if (tag === 'BR') return '\n';
  if (tag === 'HR') return '\n\n---\n\n';

  if (tag === 'PRE') {
    const codeText = normalizeWhitespace(el.textContent || '').replace(/\r\n/g, '\n').replace(/\n+$/, '');
    if (!codeText.trim()) return '';
    return `\n\n\`\`\`\n${codeText}\n\`\`\`\n\n`;
  }

  if (tag === 'CODE') {
    const inner = normalizeWhitespace(el.textContent || '').trim();
    if (!inner) return '';
    return `\`${inner.replace(/`/g, '')}\``;
  }

  if (tag === 'UL' || tag === 'OL') {
    return serializeList(el, listDepth);
  }

  if (tag === 'TABLE') {
    return serializeTable(el);
  }

  if (tag === 'BLOCKQUOTE') {
    const inner = serializeChildren(el, listDepth)
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (!inner) return '';
    const quoted = inner
      .split('\n')
      .map((line) => `> ${line.trim()}`)
      .join('\n');
    return `\n\n${quoted}\n\n`;
  }

  if (/^H[1-6]$/.test(tag)) {
    const level = Number.parseInt(tag[1], 10);
    const prefix = level <= 2 ? '## ' : level === 3 ? '### ' : '#### ';
    const headingText = serializeChildren(el, listDepth)
      .replace(/\s+/g, ' ')
      .replace(/\*\*/g, '')
      .trim();
    if (!headingText) return '';
    return `\n\n${prefix}${headingText}\n\n`;
  }

  if (tag === 'A') {
    const text = serializeChildren(el, listDepth).replace(/\s+/g, ' ').trim();
    const href = (el.getAttribute('href') || '').trim();
    if (!text) return '';
    if (isSafeHttpUrl(href) && text !== href) {
      return `[${text}](${href})`;
    }
    return text;
  }

  // Handle inline content + Google Docs / Word style spans
  let inner = serializeChildren(el, listDepth);
  const tagBold = tag === 'STRONG' || tag === 'B';
  const tagItalic = tag === 'EM' || tag === 'I';
  const tagUnderline = tag === 'U';
  const tagStrike = tag === 'S' || tag === 'STRIKE' || tag === 'DEL';

  // Google Docs sometimes wraps the entire document in <b id="docs-internal-guid-..." style="font-weight:normal">
  const docsWrapperNormal =
    tag === 'B' && el.style?.fontWeight?.toLowerCase() === 'normal';

  const applyBold = (tagBold && !docsWrapperNormal) || hasBoldStyle(el);
  const applyItalic = tagItalic || hasItalicStyle(el);
  const applyUnderline = tagUnderline || hasUnderlineStyle(el);
  const applyStrike = tagStrike || hasStrikeStyle(el);

  // Only wrap inline markers when the element doesn't span multiple block elements
  const containsBlock = Array.from(el.children).some((c) => BLOCK_TAGS.has(c.tagName.toUpperCase()));
  if (!containsBlock && inner.trim()) {
    if (applyStrike) inner = wrapInline(inner, '~~', '~~');
    if (applyUnderline) inner = wrapInline(inner, '__', '__');
    if (applyBold && applyItalic) inner = wrapInline(inner, '***', '***');
    else if (applyBold) inner = wrapInline(inner, '**', '**');
    else if (applyItalic) inner = wrapInline(inner, '*', '*');
  }

  // Word list paragraph fallback (MsoListParagraph)
  const cls = (el.className || '').toString();
  if (tag === 'P' && cls.includes('MsoListParagraph')) {
    const cleaned = inner.trim();
    if (cleaned) {
      const stripped = cleaned.replace(/^[•●▪◦‣·\-o]\s+/i, '');
      return `\n- ${stripped}\n`;
    }
  }

  if (tag === 'P' || tag === 'DIV' || tag === 'SECTION' || tag === 'ARTICLE' || tag === 'FIGCAPTION') {
    const trimmed = inner.trim();
    if (!trimmed) return '\n';
    // Keep clean double newline for real paragraphs
    return tag === 'P' ? `\n\n${trimmed}\n\n` : `\n${trimmed}\n`;
  }

  if (tag === 'LI') {
    return `${inner.trim()}\n`;
  }

  return inner;
}

export function cleanupMarkdownSpacing(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function convertPlainTextFormatting(raw: string): SmartPasteResult {
  const normalized = normalizeWhitespace(raw).replace(/\r\n?/g, '\n');
  let hadRich = false;

  const lines = normalized.split('\n').map((line) => {
    const leadingSpaces = line.match(/^\s*/)?.[0].length || 0;
    const indent = leadingSpaces >= 2 ? '  '.repeat(Math.min(3, Math.floor(leadingSpaces / 2))) : '';
    const trimmed = line.trim();

    // Convert unicode bullets to standard markdown bullets
    if (/^[•●▪◦‣▸►–—]\s+/.test(trimmed)) {
      hadRich = true;
      return `${indent}- ${trimmed.replace(/^[•●▪◦‣▸►–—]\s+/, '')}`;
    }
    return line.replace(/[ \t]+$/, '');
  });

  return {
    markdown: cleanupMarkdownSpacing(lines.join('\n')),
    hadRichFormat: hadRich,
  };
}

export function looksLikeHtmlCode(raw: string): boolean {
  if (!raw || !raw.includes('<') || !raw.includes('>')) return false;
  return /<\/?(p|h[1-6]|div|article|section|ul|ol|li|strong|b|em|i|u|s|del|blockquote|pre|code|table|tr|th|td|br|hr|a)\b[^>]*>/i.test(
    raw
  );
}

export function convertHtmlCodeToMarkdown(htmlCode: string): string {
  if (!htmlCode || !htmlCode.trim()) return '';
  if (typeof DOMParser === 'undefined') return cleanupMarkdownSpacing(htmlCode);
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlCode, 'text/html');
    const converted = serializeChildren(doc.body, 0);
    return cleanupMarkdownSpacing(
      converted
        .replace(/^\s*\*\*\s*\*\*$/gm, '')
        .replace(/^([ ]*[-*] .+)\n\n([ ]*[-*] )/gm, '$1\n$2')
        .replace(/^([ ]*\d+\. .+)\n\n([ ]*\d+\. )/gm, '$1\n$2')
    );
  } catch {
    return cleanupMarkdownSpacing(htmlCode);
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatInlineToHtml(text: string): string {
  let s = escapeHtml(text);
  // Links [label](https://...)
  s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label: string, url: string) => {
    if (!isSafeHttpUrl(url)) return label;
    return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });
  s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*\*([^*\n]+)\*\*\*/g, '<strong><em>$1</em></strong>');
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/__([^_\n]+)__/g, '<u>$1</u>');
  s = s.replace(/~~([^~\n]+)~~/g, '<s>$1</s>');
  s = s.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  s = s.replace(/(?<![\w])_([^_\n]+)_(?![\w])/g, '<em>$1</em>');
  return s;
}

export function markdownToCleanHtml(markdown: string): string {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith('```')) {
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        code.push(escapeHtml(lines[i]));
        i += 1;
      }
      if (i < lines.length) i += 1;
      out.push(`<pre><code>${code.join('\n')}</code></pre>`);
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      out.push('<hr />');
      i += 1;
      continue;
    }

    if (trimmed.startsWith('#### ')) {
      out.push(`<h4>${formatInlineToHtml(trimmed.slice(5))}</h4>`);
      i += 1;
      continue;
    }
    if (trimmed.startsWith('### ')) {
      out.push(`<h3>${formatInlineToHtml(trimmed.slice(4))}</h3>`);
      i += 1;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      out.push(`<h2>${formatInlineToHtml(trimmed.slice(3))}</h2>`);
      i += 1;
      continue;
    }
    if (trimmed.startsWith('# ')) {
      out.push(`<h1>${formatInlineToHtml(trimmed.slice(2))}</h1>`);
      i += 1;
      continue;
    }

    if (trimmed.startsWith('>')) {
      const q: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        q.push(formatInlineToHtml(lines[i].trim().replace(/^>\s?/, '')));
        i += 1;
      }
      out.push(`<blockquote>\n  <p>${q.join('<br />')}</p>\n</blockquote>`);
      continue;
    }

    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      lines[i + 1].trim().includes('-') &&
      lines[i + 1]
        .trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .every((c) => /^:?-{2,}:?$/.test(c.trim()))
    ) {
      const splitRow = (line: string) =>
        line
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split(/(?<!\\)\|/)
          .map((c) => c.replace(/\\\|/g, '|').trim());
      const headers = splitRow(trimmed);
      i += 2;
      const bodyRows: string[] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim().length > 0) {
        const cols = splitRow(lines[i]);
        bodyRows.push(
          `    <tr>\n${headers
            .map((_, ci) => `      <td>${formatInlineToHtml(cols[ci] || '')}</td>`)
            .join('\n')}\n    </tr>`
        );
        i += 1;
      }
      out.push(
        `<table>\n  <thead>\n    <tr>\n${headers
          .map((h) => `      <th>${formatInlineToHtml(h)}</th>`)
          .join('\n')}\n    </tr>\n  </thead>\n  <tbody>\n${bodyRows.join('\n')}\n  </tbody>\n</table>`
      );
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(`  <li>${formatInlineToHtml(lines[i].trim().replace(/^[-*•]\s+/, ''))}</li>`);
        i += 1;
      }
      out.push(`<ul>\n${items.join('\n')}\n</ul>`);
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`  <li>${formatInlineToHtml(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
        i += 1;
      }
      out.push(`<ol>\n${items.join('\n')}\n</ol>`);
      continue;
    }

    const pLines: string[] = [];
    while (i < lines.length) {
      const t = lines[i].trim();
      if (
        !t ||
        t.startsWith('#') ||
        t.startsWith('>') ||
        t.startsWith('```') ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(t) ||
        /^[-*•]\s+/.test(t) ||
        /^\d+\.\s+/.test(t)
      ) {
        break;
      }
      pLines.push(formatInlineToHtml(t));
      i += 1;
    }
    out.push(`<p>${pLines.join('<br />\n')}</p>`);
  }

  return out.join('\n\n');
}

export function convertClipboardToMarkdown(
  htmlData: string,
  plainData: string
): SmartPasteResult {
  // If plain text itself is raw HTML code (e.g., copied from ChatGPT code block or Blogger HTML view)
  if (looksLikeHtmlCode(plainData)) {
    const cleaned = convertHtmlCodeToMarkdown(plainData);
    if (cleaned) {
      return { markdown: cleaned, hadRichFormat: true };
    }
  }

  if (htmlData && htmlData.trim().length > 0 && typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(htmlData, 'text/html');
      const hasRichTags = Boolean(
        doc.body.querySelector(
          'h1, h2, h3, h4, strong, b, em, i, u, s, strike, del, ul, ol, li, blockquote, pre, code, table, a, p'
        )
      );

      if (hasRichTags) {
        const cleaned = convertHtmlCodeToMarkdown(htmlData);
        if (cleaned) {
          return { markdown: cleaned, hadRichFormat: true };
        }
      }
    } catch {
      // Fall back gracefully to plain text formatting
    }
  }

  return convertPlainTextFormatting(plainData);
}
