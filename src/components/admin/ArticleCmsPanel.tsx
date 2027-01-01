import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ClipboardCheck,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  LayoutGrid,
  Link2,
  List,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Article, ProductImageUpload, PublishStatus } from '../../types/cms';
import { ARTICLE_CATEGORY_SUGGESTIONS, ASSET_IMAGES, IMAGE_PRESET_OPTIONS } from '../../lib/seedData';
import { formatDateID, isSafeImageUrl, slugifyClient } from '../../lib/formatters';
import { isProductImageRef } from '../../lib/productImage';
import {
  convertClipboardToMarkdown,
  convertHtmlCodeToMarkdown,
  markdownToCleanHtml,
} from '../../lib/pasteToMarkdown';
import { ArticleBodyRenderer } from '../common/ArticleBodyRenderer';
import { SafeImage } from '../common/SafeImage';
import { VisualImageInput, type ImageInputMode } from './VisualImageInput';

export interface ArticleFormInput {
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  content: string;
  imageUrl: string;
  imageUpload?: ProductImageUpload | null;
  authorName: string;
  readTimeMinutes: number;
  featured: boolean;
  status: PublishStatus;
}

interface ArticleCmsPanelProps {
  articles: Article[];
  defaultAuthorName: string;
  canEdit: boolean;
  onSave: (data: ArticleFormInput, existingId?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onToggleStatus: (article: Article) => Promise<void>;
}

export function ArticleCmsPanel({
  articles,
  defaultAuthorName,
  canEdit,
  onSave,
  onDelete,
  onToggleStatus,
}: ArticleCmsPanelProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PublishStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<'write' | 'html' | 'preview'>('write');
  const [htmlDraft, setHtmlDraft] = useState('');
  const [htmlDirty, setHtmlDirty] = useState(false);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [imageMode, setImageMode] = useState<ImageInputMode>('upload');
  const [imageUpload, setImageUpload] = useState<ProductImageUpload | null>(null);
  const [preservePasteFormat, setPreservePasteFormat] = useState(true);
  const [pasteNotice, setPasteNotice] = useState('');
  const contentRef = useRef<HTMLTextAreaElement | null>(null);
  const pasteTimerRef = useRef<number | null>(null);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>(() => {
    try {
      const saved = window.localStorage.getItem('radena_cms_article_view_mode');
      return saved === 'grid' ? 'grid' : 'table';
    } catch {
      return 'table';
    }
  });
  const [copiedArticleId, setCopiedArticleId] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem('radena_cms_article_view_mode', viewMode);
    } catch {
      // Ignore storage errors
    }
  }, [viewMode]);

  const getArticleLinkMeta = (a: Article) => {
    const slug = (a.slug || a.id).trim();
    const path = `/artikel/${encodeURIComponent(slug)}`;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://mesindigital.web.id';
    return {
      path,
      fullUrl: `${origin}${path}`,
      displayPath: `/artikel/${slug}`,
      isPublished: a.status === 'published',
    };
  };

  const handleCopyArticleLink = async (articleId: string, url: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(url);
      } else {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedArticleId(articleId);
      window.setTimeout(() => {
        setCopiedArticleId((prev) => (prev === articleId ? null : prev));
      }, 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopiedArticleId(articleId);
        window.setTimeout(() => {
          setCopiedArticleId((prev) => (prev === articleId ? null : prev));
        }, 2000);
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  const emptyForm: ArticleFormInput = {
    title: '',
    slug: '',
    category: 'Aset Digital UMKM',
    excerpt: '',
    content: '',
    imageUrl: ASSET_IMAGES.editorialDesk,
    authorName: defaultAuthorName || 'Redaksi Radena',
    readTimeMinutes: 3,
    featured: false,
    status: 'published',
  };

  const [form, setForm] = useState<ArticleFormInput>(emptyForm);

  const statusCounts = useMemo(() => {
    let published = 0;
    let draft = 0;
    for (const a of articles) {
      if (a.status === 'published') published += 1;
      else draft += 1;
    }
    return { all: articles.length, published, draft };
  }, [articles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      const matchStatus = statusFilter === 'all' || a.status === statusFilter;
      const matchQ =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.authorName.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [articles, search, statusFilter]);

  const openCreate = () => {
    setEditingId(undefined);
    setForm(emptyForm);
    setImageMode('upload');
    setImageUpload(null);
    setEditorMode('write');
    setHtmlDraft('');
    setHtmlDirty(false);
    setPasteNotice('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEdit = (a: Article, initialMode: 'write' | 'html' | 'preview' = 'write') => {
    setEditingId(a.id);
    setForm({
      title: a.title,
      slug: a.slug,
      category: a.category,
      excerpt: a.excerpt,
      content: a.content,
      imageUrl: a.imageUrl,
      authorName: a.authorName,
      readTimeMinutes: a.readTimeMinutes,
      featured: a.featured,
      status: a.status,
    });
    setImageUpload(null);
    if (isProductImageRef(a.imageUrl)) {
      setImageMode('upload');
    } else if (IMAGE_PRESET_OPTIONS.some((o) => o.url === a.imageUrl)) {
      setImageMode('preset');
    } else {
      setImageMode('url');
    }
    setEditorMode(initialMode);
    setHtmlDraft('');
    setHtmlDirty(false);
    setPasteNotice('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const syncSlugAndReadTime = async (title: string, content: string) => {
    try {
      const resp = await fetch('/api/cms/slugify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as { slug?: string; readTimeMinutes?: number };
        setForm((prev) => ({
          ...prev,
          slug: json.slug || prev.slug || slugifyClient(title),
          readTimeMinutes: json.readTimeMinutes || prev.readTimeMinutes,
        }));
        return;
      }
    } catch {
      // Fallback calculation
    }
    const words = content.trim().split(/\s+/).filter(Boolean).length;
    setForm((prev) => ({
      ...prev,
      slug: prev.slug || slugifyClient(title),
      readTimeMinutes: Math.max(1, Math.ceil(words / 180)),
    }));
  };

  const insertSnippet = (snippet: string) => {
    const el = contentRef.current;
    if (!el) {
      setForm((prev) => ({
        ...prev,
        content: prev.content ? `${prev.content}\n\n${snippet}` : snippet,
      }));
      setEditorMode('write');
      return;
    }
    const start = el.selectionStart ?? form.content.length;
    const end = el.selectionEnd ?? form.content.length;
    const before = form.content.slice(0, start);
    const after = form.content.slice(end);
    const prefix = before && !before.endsWith('\n') ? '\n\n' : '';
    const suffix = after && !after.startsWith('\n') ? '\n\n' : '';
    const nextContent = `${before}${prefix}${snippet}${suffix}${after}`.slice(0, 15000);
    setForm((prev) => ({ ...prev, content: nextContent }));
    setEditorMode('write');
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = Math.min(nextContent.length, start + prefix.length + snippet.length);
      el.setSelectionRange(pos, pos);
    });
  };

  const wrapSelection = (beforeMark: string, afterMark: string, placeholder: string) => {
    const el = contentRef.current;
    if (!el) {
      insertSnippet(`${beforeMark}${placeholder}${afterMark}`);
      return;
    }
    const start = el.selectionStart ?? form.content.length;
    const end = el.selectionEnd ?? form.content.length;
    const selected = form.content.slice(start, end) || placeholder;
    const replacement = `${beforeMark}${selected}${afterMark}`;
    const nextContent = `${form.content.slice(0, start)}${replacement}${form.content.slice(end)}`.slice(0, 15000);
    setForm((prev) => ({ ...prev, content: nextContent }));
    setEditorMode('write');
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + beforeMark.length, start + beforeMark.length + selected.length);
    });
  };

  const handleContentPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (!preservePasteFormat) return;
    const htmlData = e.clipboardData.getData('text/html');
    const plainData = e.clipboardData.getData('text/plain');
    if (!htmlData && !plainData) return;

    const { markdown, hadRichFormat } = convertClipboardToMarkdown(htmlData, plainData);
    if (!hadRichFormat || !markdown) return;

    e.preventDefault();
    const target = e.currentTarget;
    const start = target.selectionStart ?? form.content.length;
    const end = target.selectionEnd ?? form.content.length;
    const before = form.content.slice(0, start);
    const after = form.content.slice(end);
    const nextContent = `${before}${markdown}${after}`.slice(0, 15000);
    const truncated = before.length + markdown.length + after.length > 15000;

    setForm((prev) => ({ ...prev, content: nextContent }));
    setPasteNotice(
      truncated
        ? 'Format berhasil dipertahankan, tetapi teks dipotong di batas 15.000 karakter.'
        : 'Format tulisan otomatis dipertahankan (paragraf, tebal, miring, daftar, dll). Cek tab Pratinjau!'
    );
    if (pasteTimerRef.current) window.clearTimeout(pasteTimerRef.current);
    pasteTimerRef.current = window.setTimeout(() => setPasteNotice(''), 5500);

    window.requestAnimationFrame(() => {
      target.focus();
      const cursor = Math.min(nextContent.length, start + markdown.length);
      target.setSelectionRange(cursor, cursor);
    });
  };

  const showPasteFeedback = (msg: string) => {
    setPasteNotice(msg);
    if (pasteTimerRef.current) window.clearTimeout(pasteTimerRef.current);
    pasteTimerRef.current = window.setTimeout(() => setPasteNotice(''), 5500);
  };

  const switchEditorMode = (nextMode: 'write' | 'html' | 'preview') => {
    if (nextMode === editorMode) return;
    if (nextMode === 'html') {
      // Populate HTML view from current Markdown when opening HTML tab freshly
      if (!htmlDirty) {
        setHtmlDraft(form.content.trim() ? markdownToCleanHtml(form.content) : '');
      }
      setEditorMode('html');
      return;
    }
    // Switching away from HTML view with unsaved HTML edits -> sync into form.content safely
    if (editorMode === 'html' && htmlDirty) {
      const converted = convertHtmlCodeToMarkdown(htmlDraft).slice(0, 15000);
      setForm((prev) => ({ ...prev, content: converted }));
      setHtmlDirty(false);
      if (converted) {
        showPasteFeedback('Kode HTML berhasil diterapkan dengan format rapi.');
      }
    }
    setEditorMode(nextMode);
  };

  const handleCopyHtml = async () => {
    const code = editorMode === 'html' ? htmlDraft : markdownToCleanHtml(form.content);
    if (!code.trim()) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedHtml(true);
      window.setTimeout(() => setCopiedHtml(false), 2000);
    } catch {
      setErrorMsg('Gagal menyalin kode HTML.');
    }
  };

  const handleApplyHtmlToWrite = () => {
    const converted = convertHtmlCodeToMarkdown(htmlDraft).slice(0, 15000);
    setForm((prev) => ({ ...prev, content: converted }));
    setHtmlDirty(false);
    setEditorMode('write');
    if (converted) {
      showPasteFeedback('Kode HTML berhasil dikonversi ke editor tulisan.');
    }
  };

  const effectiveContent = htmlDirty ? convertHtmlCodeToMarkdown(htmlDraft).slice(0, 15000) : form.content;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const finalContent = htmlDirty
      ? convertHtmlCodeToMarkdown(htmlDraft).slice(0, 15000)
      : form.content;
    const finalSlug = slugifyClient(form.slug || form.title);
    if (form.title.trim().length < 3) {
      setErrorMsg('Judul artikel minimal 3 karakter.');
      return;
    }
    if (form.excerpt.trim().length < 10) {
      setErrorMsg('Ringkasan artikel minimal 10 karakter.');
      return;
    }
    if (finalContent.trim().length < 20) {
      setErrorMsg('Isi artikel minimal 20 karakter.');
      return;
    }

    if (!imageUpload && form.imageUrl.trim() && !isProductImageRef(form.imageUrl) && !isSafeImageUrl(form.imageUrl.trim())) {
      setErrorMsg('Link gambar tidak valid. Gunakan URL yang diawali https:// atau pilih Upload Gambar.');
      return;
    }

    const words = finalContent.trim().split(/\s+/).filter(Boolean).length;
    const readTimeMinutes = Math.max(1, Math.min(120, Math.ceil(words / 180)));

    setSaving(true);
    try {
      await onSave(
        {
          ...form,
          content: finalContent,
          title: form.title.trim(),
          slug: finalSlug,
          imageUrl: imageUpload ? form.imageUrl : form.imageUrl.trim(),
          imageUpload,
          readTimeMinutes,
        },
        editingId
      );
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan artikel.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">CMS Jurnal &amp; Artikel</h2>
          <p className="text-sm text-[#64748B] mt-1">
            Tulis, pratinjau, jadwalkan draf, dan terbitkan artikel langsung ke situs Radena Digital.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Tulis Artikel
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-[#EEF2F7] border border-[#D9E1EC] self-start">
          {([
            ['all', 'Semua'],
            ['published', 'Terbit'],
            ['draft', 'Draf'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                statusFilter === key ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
              }`}
            >
              {label} <span className="font-mono tabular-nums opacity-75">({statusCounts[key]})</span>
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
          <div className="relative w-full sm:w-64 lg:w-72">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul atau penulis..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div
            className="inline-flex items-center p-1 bg-[#EEF2F7] border border-[#D9E1EC] self-start sm:self-auto shrink-0"
            role="group"
            aria-label="Pilihan tampilan katalog artikel"
          >
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              title="Tampilan Tabel / List"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[#0F2242] text-[#FACC15]'
                  : 'text-[#334155] hover:text-[#0F172A]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Tabel</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              title="Tampilan Grid / Kartu"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#0F2242] text-[#FACC15]'
                  : 'text-[#334155] hover:text-[#0F172A]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
          </div>
        </div>
      </div>

      {/* Article List / Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#D9E1EC] py-16 text-center space-y-3 px-6">
          <p className="font-serif text-xl text-[#0F2242]">Belum ada artikel</p>
          <p className="text-sm text-[#64748B]">Mulai tulis artikel editorial pertama Anda menggunakan editor CMS.</p>
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white border border-[#D9E1EC] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#D9E1EC] text-left text-xs font-medium text-[#64748B] bg-[#F6F8FB]">
                <th className="py-3 px-4">Artikel</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Penulis</th>
                <th className="py-3 px-4">Terbit</th>
                {canEdit && <th className="py-3 px-4">Link Artikel Admin</th>}
                <th className="py-3 px-4">Status</th>
                {canEdit && <th className="py-3 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {filtered.map((a) => {
                const linkMeta = getArticleLinkMeta(a);
                const isCopied = copiedArticleId === a.id;
                return (
                <tr key={a.id} className="hover:bg-[#F6F8FB]">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3 min-w-[240px]">
                      <div className="w-12 h-9 shrink-0 overflow-hidden bg-[#0F2242]">
                        <SafeImage src={a.imageUrl} alt={a.title} fallbackTitle={a.title} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-[#0F172A] truncate max-w-[280px] flex items-center gap-1.5">
                          <span className="truncate">{a.title}</span>
                          {a.featured && (
                            <Star className="w-3 h-3 text-[#EAB308] fill-[#EAB308] shrink-0" aria-label="Artikel pilihan" />
                          )}
                        </p>
                        <p className="text-xs text-[#64748B]">{a.readTimeMinutes} menit baca</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#334155] whitespace-nowrap">{a.category}</td>
                  <td className="py-3 px-4 text-xs text-[#334155] whitespace-nowrap">{a.authorName}</td>
                  <td className="py-3 px-4 text-xs font-mono text-[#64748B] whitespace-nowrap">
                    {formatDateID(a.createdAt)}
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        {linkMeta.isPublished ? (
                          <a
                            href={linkMeta.path}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={linkMeta.fullUrl}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            <span>Buka Link</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEdit(a, 'preview')}
                            title="Masih Draf — klik untuk pratinjau di editor"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#FEFCE8] border border-[#FDE047] text-[#854D0E] hover:bg-[#FEF08A] transition-colors cursor-pointer"
                          >
                            <Eye className="w-3 h-3 shrink-0" />
                            <span>Pratinjau</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopyArticleLink(a.id, linkMeta.fullUrl)}
                          title={linkMeta.isPublished ? 'Salin link publik artikel' : 'Salin rencana link artikel'}
                          aria-label={`Salin link artikel ${a.title}`}
                          className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                            isCopied
                              ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#166534]'
                              : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#EEF2F7] hover:text-[#0F172A]'
                          }`}
                        >
                          {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{isCopied ? 'Tersalin' : 'Salin'}</span>
                        </button>
                      </div>
                    </td>
                  )}
                  <td className="py-3 px-4 whitespace-nowrap">
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => void onToggleStatus(a)}
                        className={`text-xs font-semibold underline-offset-4 hover:underline cursor-pointer ${
                          a.status === 'published' ? 'text-[#1D4ED8]' : 'text-[#A16207]'
                        }`}
                      >
                        {a.status === 'published' ? 'Terbit' : 'Draf'}
                      </button>
                    ) : (
                      <span className={`text-xs font-semibold ${a.status === 'published' ? 'text-[#1D4ED8]' : 'text-[#A16207]'}`}>
                        {a.status === 'published' ? 'Terbit' : 'Draf'}
                      </span>
                    )}
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(a)}
                          aria-label={`Edit ${a.title}`}
                          className="p-1.5 text-[#334155] hover:text-[#1D4ED8] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {confirmDeleteId === a.id ? (
                          <div className="inline-flex items-center gap-1.5 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                void onDelete(a.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 bg-[#B91C1C] text-white cursor-pointer"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 border border-[#CBD5E1] text-[#334155] cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(a.id)}
                            aria-label={`Hapus ${a.title}`}
                            className="p-1.5 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((a) => {
            const linkMeta = getArticleLinkMeta(a);
            const isCopied = copiedArticleId === a.id;
            return (
              <article
                key={a.id}
                className="bg-white border border-[#D9E1EC] hover:border-[#94A3B8] flex flex-col overflow-hidden transition-colors"
              >
                {/* 16:9 Cover */}
                <div className="relative aspect-[16/9] bg-[#0F2242] overflow-hidden border-b border-[#D9E1EC]">
                  <SafeImage src={a.imageUrl} alt={a.title} fallbackTitle={a.title} />

                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    {a.featured && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-[#FACC15] text-[#0A1628]">
                        <Star className="w-2.5 h-2.5 fill-[#0A1628]" />
                        Pilihan
                      </span>
                    )}
                    <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-[#0F2242]/90 text-white border border-white/20">
                      {a.readTimeMinutes} mnt baca
                    </span>
                  </div>

                  <div className="absolute top-2.5 right-2.5">
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => void onToggleStatus(a)}
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide cursor-pointer transition-colors ${
                          a.status === 'published'
                            ? 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                            : 'bg-[#FEF08A] text-[#713F12] hover:bg-[#FDE047]'
                        }`}
                      >
                        {a.status === 'published' ? 'Terbit' : 'Draf'}
                      </button>
                    ) : (
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          a.status === 'published'
                            ? 'bg-[#1D4ED8] text-white'
                            : 'bg-[#FEF08A] text-[#713F12]'
                        }`}
                      >
                        {a.status === 'published' ? 'Terbit' : 'Draf'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Body */}
                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#1D4ED8] truncate">{a.category}</span>
                      <span className="text-[11px] font-mono text-[#64748B] shrink-0">
                        {formatDateID(a.createdAt)}
                      </span>
                    </div>
                    <h3 className="font-serif text-base font-semibold text-[#0F172A] leading-snug line-clamp-2">
                      {a.title}
                    </h3>
                    <p className="text-xs text-[#64748B] line-clamp-2 leading-relaxed">{a.excerpt}</p>
                    <p className="text-[11px] text-[#475569] truncate">
                      Oleh <span className="font-medium text-[#0F172A]">{a.authorName}</span>
                    </p>
                  </div>

                  {/* Admin Article Link Box */}
                  {canEdit && (
                    <div className="mt-auto bg-[#EFF6FF] border border-[#BFDBFE] p-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#1E3A8A]">
                          <Link2 className="w-3 h-3" />
                          Link Artikel Admin
                        </span>
                        {!linkMeta.isPublished && (
                          <span className="text-[10px] font-semibold text-[#854D0E]">Belum publik</span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-[#1E3A8A] truncate" title={linkMeta.fullUrl}>
                        {linkMeta.displayPath}
                      </p>
                      <div className="flex items-center gap-1.5">
                        {linkMeta.isPublished ? (
                          <a
                            href={linkMeta.path}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={linkMeta.fullUrl}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            Buka Link
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEdit(a, 'preview')}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#FEFCE8] border border-[#FDE047] text-[#854D0E] hover:bg-[#FEF08A] transition-colors cursor-pointer"
                          >
                            <Eye className="w-3 h-3 shrink-0" />
                            Pratinjau Draf
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopyArticleLink(a.id, linkMeta.fullUrl)}
                          title={linkMeta.isPublished ? 'Salin link publik artikel' : 'Salin rencana link artikel'}
                          aria-label={`Salin link artikel ${a.title}`}
                          className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold border transition-colors cursor-pointer ${
                            isCopied
                              ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#166534]'
                              : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#EEF2F7] hover:text-[#0F172A]'
                          }`}
                        >
                          {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{isCopied ? 'Tersalin' : 'Salin'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Footer */}
                {canEdit && (
                  <div className="px-4 py-2.5 bg-[#F6F8FB] border-t border-[#D9E1EC] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(a, 'preview')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:text-[#1D4ED8] hover:border-[#93C5FD] cursor-pointer transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Pratinjau
                    </button>

                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(a)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:text-[#1D4ED8] hover:border-[#93C5FD] cursor-pointer transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      {confirmDeleteId === a.id ? (
                        <div className="inline-flex items-center gap-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              void onDelete(a.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1.5 bg-[#B91C1C] text-white font-semibold cursor-pointer"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 border border-[#CBD5E1] bg-white text-[#334155] cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(a.id)}
                          aria-label={`Hapus ${a.title}`}
                          className="p-1.5 border border-[#CBD5E1] bg-white text-[#64748B] hover:text-[#B91C1C] hover:border-[#FCA5A5] cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Article CMS Editor Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1628]/70 backdrop-blur-[2px]" role="dialog" aria-modal="true">
          <div className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between border-b border-[#2563EB]/30">
              <h3 className="font-serif text-xl font-semibold">
                {editingId ? 'Edit Artikel Jurnal' : 'Tulis Artikel Baru'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#334155] mb-1">Judul Artikel</label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    onBlur={() => {
                      if (!form.slug && form.title) void syncSlugAndReadTime(form.title, form.content);
                    }}
                    placeholder="Contoh: Panduan Membangun Konten Editorial Berkelanjutan"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Slug URL</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      maxLength={180}
                      value={form.slug}
                      onChange={(e) => setForm((f) => ({ ...f, slug: slugifyClient(e.target.value) }))}
                      className="flex-1 px-3 py-2 text-xs font-mono bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void syncSlugAndReadTime(form.title, form.content)}
                      className="px-3 py-2 text-xs border border-[#CBD5E1] bg-white hover:bg-[#EEF2F7] text-[#334155] cursor-pointer whitespace-nowrap"
                    >
                      Hitung
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Kategori</label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    list="radena-article-categories"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    placeholder="Aset Digital UMKM / E-Book & Edukasi / Website UMKM / Tools AI"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                  <datalist id="radena-article-categories">
                    {ARTICLE_CATEGORY_SUGGESTIONS.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Nama Penulis</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={form.authorName}
                    onChange={(e) => setForm((f) => ({ ...f, authorName: e.target.value }))}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Status Publikasi</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as PublishStatus }))}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  >
                    <option value="published">Terbit (Tampil di Jurnal)</option>
                    <option value="draft">Draf (Simpan Sementara)</option>
                  </select>
                </div>

                <VisualImageInput
                  label="Gambar Sampul Artikel"
                  imageUrl={form.imageUrl}
                  imageUpload={imageUpload}
                  fallbackUrl={ASSET_IMAGES.editorialDesk}
                  previewTitle={form.title || 'Pratinjau Artikel'}
                  previewAspectClass="aspect-[16/9]"
                  previewLabel="Pratinjau (16:9)"
                  urlPlaceholder="https://contoh.com/gambar-artikel.jpg"
                  mode={imageMode}
                  onModeChange={setImageMode}
                  onImageUrlChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))}
                  onImageUploadChange={setImageUpload}
                  generatorContext={{
                    kind: 'article',
                    title: form.title,
                    category: form.category,
                    description: form.excerpt || form.content,
                    metaText: `${form.authorName || defaultAuthorName} · ${Math.max(1, Math.ceil(form.content.trim().split(/\s+/).filter(Boolean).length / 180))} mnt baca`,
                    defaultRatio: '16:9',
                    backgroundImageUrl: !isProductImageRef(form.imageUrl) ? form.imageUrl : undefined,
                  }}
                />

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#334155] mb-1">Ringkasan (Excerpt)</label>
                  <textarea
                    required
                    rows={2}
                    maxLength={360}
                    value={form.excerpt}
                    onChange={(e) => setForm((f) => ({ ...f, excerpt: e.target.value }))}
                    placeholder="Pengantar singkat yang muncul di kartu artikel dan hasil pencarian..."
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                {/* Rich Formatting Toolbar + Write / HTML / Preview Tabs */}
                <div className="sm:col-span-2 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-medium text-[#334155]">
                      Isi Artikel · Estimasi {Math.max(1, Math.ceil(effectiveContent.trim().split(/\s+/).filter(Boolean).length / 180))} menit baca
                    </label>
                    <div className="inline-flex border border-[#CBD5E1] bg-white">
                      <button
                        type="button"
                        onClick={() => switchEditorMode('write')}
                        className={`px-3 py-1 text-xs font-semibold cursor-pointer ${
                          editorMode === 'write' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
                        }`}
                      >
                        Tulis
                      </button>
                      <button
                        type="button"
                        onClick={() => switchEditorMode('html')}
                        className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold cursor-pointer border-x border-[#CBD5E1] ${
                          editorMode === 'html' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
                        }`}
                      >
                        <Code2 className="w-3 h-3" />
                        Tampilan HTML
                      </button>
                      <button
                        type="button"
                        onClick={() => switchEditorMode('preview')}
                        className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold cursor-pointer ${
                          editorMode === 'preview' ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
                        }`}
                      >
                        <Eye className="w-3 h-3" />
                        Pratinjau
                      </button>
                    </div>
                  </div>

                  {editorMode === 'write' ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => insertSnippet('## Judul Sub-bab Baru')}
                            className="px-2.5 py-1 text-xs border border-[#CBD5E1] bg-white hover:bg-[#EEF2F7] text-[#334155] cursor-pointer"
                          >
                            Sub-bab
                          </button>
                          <button
                            type="button"
                            onClick={() => wrapSelection('**', '**', 'teks tebal')}
                            className="px-2.5 py-1 text-xs font-bold border border-[#CBD5E1] bg-white hover:bg-[#EEF2F7] text-[#0F172A] cursor-pointer"
                            title="Tebal"
                          >
                            B
                          </button>
                          <button
                            type="button"
                            onClick={() => wrapSelection('*', '*', 'teks miring')}
                            className="px-2.5 py-1 text-xs italic border border-[#CBD5E1] bg-white hover:bg-[#EEF2F7] text-[#0F172A] cursor-pointer"
                            title="Miring"
                          >
                            I
                          </button>
                          <button
                            type="button"
                            onClick={() => wrapSelection('__', '__', 'teks bergaris bawah')}
                            className="px-2.5 py-1 text-xs underline border border-[#CBD5E1] bg-white hover:bg-[#EEF2F7] text-[#0F172A] cursor-pointer"
                            title="Garis bawah"
                          >
                            U
                          </button>
                          <button
                            type="button"
                            onClick={() => wrapSelection('~~', '~~', 'teks dicoret')}
                            className="px-2.5 py-1 text-xs line-through border border-[#CBD5E1] bg-white hover:bg-[#EEF2F7] text-[#64748B] cursor-pointer"
                            title="Coret"
                          >
                            S
                          </button>
                          <button
                            type="button"
                            onClick={() => insertSnippet('- Poin penting pertama\n- Poin penting kedua')}
                            className="px-2.5 py-1 text-xs border border-[#CBD5E1] bg-white hover:bg-[#EEF2F7] text-[#334155] cursor-pointer"
                          >
                            Bullet
                          </button>
                          <button
                            type="button"
                            onClick={() => insertSnippet('1. Langkah pertama\n2. Langkah kedua')}
                            className="px-2.5 py-1 text-xs border border-[#CBD5E1] bg-white hover:bg-[#EEF2F7] text-[#334155] cursor-pointer"
                          >
                            1. 2. 3.
                          </button>
                          <button
                            type="button"
                            onClick={() => insertSnippet('> Kutipan utama dari artikel ini.')}
                            className="px-2.5 py-1 text-xs border border-[#CBD5E1] bg-white hover:bg-[#EEF2F7] text-[#334155] cursor-pointer"
                          >
                            Kutipan
                          </button>
                          <button
                            type="button"
                            onClick={() => wrapSelection('[', '](https://contoh.com)', 'teks tautan')}
                            className="px-2.5 py-1 text-xs border border-[#CBD5E1] bg-white hover:bg-[#EEF2F7] text-[#1D4ED8] cursor-pointer"
                          >
                            Link
                          </button>
                        </div>

                        <label className="inline-flex items-center gap-1.5 text-[11px] text-[#334155] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={preservePasteFormat}
                            onChange={(e) => setPreservePasteFormat(e.target.checked)}
                            className="accent-[#1D4ED8]"
                          />
                          Pertahankan format saat paste
                        </label>
                      </div>

                      {pasteNotice && (
                        <div className="flex items-center gap-2 text-xs text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-2">
                          <ClipboardCheck className="w-4 h-4 shrink-0" />
                          <span>{pasteNotice}</span>
                        </div>
                      )}

                      <textarea
                        ref={contentRef}
                        required
                        rows={10}
                        maxLength={15000}
                        value={form.content}
                        onPaste={handleContentPaste}
                        onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                        placeholder="Paste artikel langsung dari Word, Google Docs, Notion, atau website — paragraf, huruf tebal, miring, bullet/numbering, link, dan tabel otomatis dipertahankan."
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none leading-relaxed font-mono sm:font-sans"
                      />
                      <p className="text-[11px] text-[#64748B]">
                        Tip: Copy-paste langsung dari Word / Google Docs / Notion / web — klik tab <strong>Pratinjau</strong> untuk melihat hasil akhirnya.
                      </p>
                    </>
                  ) : editorMode === 'html' ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#EEF2F7] border border-[#CBD5E1] px-3 py-2">
                        <p className="text-[11px] text-[#334155]">
                          Paste kode HTML artikel di sini (seperti mode <strong>Tampilan HTML</strong> Blogger/WordPress).
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyHtml()}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-white border border-[#CBD5E1] text-[#0F2242] hover:border-[#1D4ED8] cursor-pointer"
                          >
                            {copiedHtml ? <Check className="w-3 h-3 text-[#15803D]" /> : <Copy className="w-3 h-3" />}
                            {copiedHtml ? 'Tersalin!' : 'Salin HTML'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setHtmlDraft('');
                              setHtmlDirty(true);
                            }}
                            className="px-2.5 py-1 text-[11px] font-medium bg-white border border-[#CBD5E1] text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            Bersihkan
                          </button>
                          <button
                            type="button"
                            onClick={handleApplyHtmlToWrite}
                            className="px-2.5 py-1 text-[11px] font-bold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] cursor-pointer"
                          >
                            Terapkan ke Tulis
                          </button>
                        </div>
                      </div>
                      <textarea
                        rows={11}
                        value={htmlDraft}
                        onChange={(e) => {
                          setHtmlDraft(e.target.value);
                          setHtmlDirty(true);
                        }}
                        spellCheck={false}
                        placeholder={'<h2>Judul Sub-bab</h2>\n<p>Tulis atau paste kode <strong>HTML artikel</strong> di sini...</p>\n<ul>\n  <li>Poin pertama</li>\n  <li>Poin kedua</li>\n</ul>'}
                        className="w-full px-3.5 py-3 text-xs font-mono bg-[#0A1628] text-[#E2E8F0] border border-[#2563EB]/40 focus:border-[#FACC15] focus:outline-none leading-relaxed placeholder:text-[#64748B]"
                      />
                      <p className="text-[11px] text-[#64748B]">
                        Aman dari skrip berbahaya — saat klik <strong>Pratinjau</strong> atau <strong>Terbitkan Artikel</strong>, tag seperti <code>&lt;h2&gt;</code>, <code>&lt;p&gt;</code>, <code>&lt;strong&gt;</code>, <code>&lt;em&gt;</code>, <code>&lt;ul&gt;</code>, <code>&lt;ol&gt;</code>, <code>&lt;blockquote&gt;</code>, <code>&lt;table&gt;</code>, dan <code>&lt;a&gt;</code> otomatis ditampilkan rapi.
                      </p>
                    </div>
                  ) : (
                    <div className="min-h-[240px] max-h-[380px] overflow-y-auto p-5 bg-white border border-[#CBD5E1]">
                      {effectiveContent.trim() ? (
                        <ArticleBodyRenderer content={effectiveContent} />
                      ) : (
                        <p className="text-xs text-[#64748B]">Belum ada isi artikel untuk dipratinjau.</p>
                      )}
                    </div>
                  )}
                </div>

                <label className="sm:col-span-2 inline-flex items-center gap-2 text-sm text-[#1E293B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                    className="accent-[#1D4ED8]"
                  />
                  Tampilkan sebagai artikel pilihan
                </label>
              </div>

              {errorMsg && <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-2.5">{errorMsg}</p>}

              <div className="pt-4 border-t border-[#D9E1EC] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-[#CBD5E1] text-[#334155] hover:bg-[#EEF2F7] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Terbitkan Artikel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
