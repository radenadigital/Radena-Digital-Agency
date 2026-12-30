import { useMemo, useState } from 'react';
import { ListVideo, Pencil, PlayCircle, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import type { Course, CourseLevel, CoursePrivate, ProductImageUpload, PublishStatus } from '../../types/cms';
import {
  ASSET_IMAGES,
  COURSE_CATEGORY_SUGGESTIONS,
  IMAGE_PRESET_OPTIONS,
} from '../../lib/seedData';
import {
  extractYouTubeVideoId,
  getYouTubeThumbnailUrl,
  isSafeImageUrl,
  slugifyClient,
} from '../../lib/formatters';
import { isProductImageRef } from '../../lib/productImage';
import { SafeImage } from '../common/SafeImage';
import { CourseLessonsModal } from './CourseLessonsModal';
import { VisualImageInput, type ImageInputMode } from './VisualImageInput';

export interface CourseFormInput {
  title: string;
  slug: string;
  category: string;
  level: CourseLevel;
  instructor: string;
  duration: string;
  youtubeUrl: string;
  allowPreview: boolean;
  shortDesc: string;
  description: string;
  imageUrl: string;
  imageUpload?: ProductImageUpload | null;
  featured: boolean;
  status: PublishStatus;
}

interface CourseCmsPanelProps {
  courses: Course[];
  coursePrivateMap?: Record<string, CoursePrivate>;
  canEdit: boolean;
  isAdmin?: boolean;
  onSave: (data: CourseFormInput, existingId?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onToggleStatus: (course: Course) => Promise<void>;
  onLessonCountChanged: (courseId: string, nextCount: number) => Promise<void>;
  onSyncCourseAccess?: () => Promise<void>;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
}

const LEVEL_OPTIONS: CourseLevel[] = ['Pemula', 'Menengah', 'Semua Level'];

const EMPTY_FORM: CourseFormInput = {
  title: '',
  slug: '',
  category: 'Digital Marketing',
  level: 'Semua Level',
  instructor: 'Radena Digital',
  duration: '',
  youtubeUrl: '',
  allowPreview: false,
  shortDesc: '',
  description: '',
  imageUrl: ASSET_IMAGES.uiSystem,
  featured: false,
  status: 'published',
};

export function CourseCmsPanel({
  courses,
  coursePrivateMap = {},
  canEdit,
  isAdmin = false,
  onSave,
  onDelete,
  onToggleStatus,
  onLessonCountChanged,
  onSyncCourseAccess,
  onNotify,
}: CourseCmsPanelProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PublishStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [managingCourse, setManagingCourse] = useState<Course | null>(null);
  const [form, setForm] = useState<CourseFormInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [syncingAccess, setSyncingAccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [imageMode, setImageMode] = useState<ImageInputMode>('upload');
  const [imageUpload, setImageUpload] = useState<ProductImageUpload | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      const matchStatus = statusFilter === 'all' || c.status === statusFilter;
      const matchQ =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.instructor.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [courses, search, statusFilter]);

  const detectedVideoId = extractYouTubeVideoId(form.youtubeUrl);
  const youtubeThumb = getYouTubeThumbnailUrl(form.youtubeUrl);

  const openCreate = () => {
    setEditingId(undefined);
    setForm(EMPTY_FORM);
    setImageMode('upload');
    setImageUpload(null);
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEdit = (c: Course) => {
    const privateUrl = coursePrivateMap[c.id]?.youtubeUrl || c.youtubeUrl || '';
    const hasPublicPreview = Boolean(c.previewYoutubeUrl && (!c.lessonCount || c.lessonCount === 0));
    setEditingId(c.id);
    setForm({
      title: c.title,
      slug: c.slug,
      category: c.category,
      level: c.level,
      instructor: c.instructor,
      duration: c.duration || '',
      youtubeUrl: privateUrl,
      allowPreview: hasPublicPreview,
      shortDesc: c.shortDesc,
      description: c.description,
      imageUrl: c.imageUrl,
      featured: c.featured,
      status: c.status,
    });
    setImageUpload(null);
    if (isProductImageRef(c.imageUrl)) {
      setImageMode('upload');
    } else if (IMAGE_PRESET_OPTIONS.some((o) => o.url === c.imageUrl)) {
      setImageMode('preset');
    } else {
      setImageMode('url');
    }
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleAutoSlug = async (title: string) => {
    try {
      const resp = await fetch('/api/cms/slugify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as { slug?: string };
        if (json.slug) {
          setForm((prev) => ({ ...prev, slug: json.slug || prev.slug }));
          return;
        }
      }
    } catch {
      // Fallback client slugify
    }
    setForm((prev) => ({ ...prev, slug: slugifyClient(title) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const finalSlug = slugifyClient(form.slug || form.title);
    if (form.title.trim().length < 2) {
      setErrorMsg('Judul kelas minimal 2 karakter.');
      return;
    }
    if (finalSlug.length < 2) {
      setErrorMsg('Slug URL kelas tidak valid.');
      return;
    }
    if (form.instructor.trim().length < 2) {
      setErrorMsg('Nama pemateri/instruktur minimal 2 karakter.');
      return;
    }
    if (form.youtubeUrl.trim() && !extractYouTubeVideoId(form.youtubeUrl)) {
      setErrorMsg(
        'Link video YouTube harus diawali https:// (contoh: https://www.youtube.com/watch?v=... atau https://youtu.be/...), atau kosongkan jika semua video diisi lewat tombol Materi.'
      );
      return;
    }
    if (form.shortDesc.trim().length < 4 || form.description.trim().length < 4) {
      setErrorMsg('Ringkasan singkat dan deskripsi materi wajib diisi.');
      return;
    }

    if (!imageUpload && form.imageUrl.trim() && !isProductImageRef(form.imageUrl) && !isSafeImageUrl(form.imageUrl.trim())) {
      setErrorMsg('Link gambar tidak valid. Gunakan URL yang diawali https:// atau pilih Upload Gambar.');
      return;
    }

    const finalImageUrl = imageUpload
      ? form.imageUrl
      : form.imageUrl.trim() || youtubeThumb || ASSET_IMAGES.uiSystem;

    setSaving(true);
    try {
      await onSave(
        {
          ...form,
          title: form.title.trim(),
          slug: finalSlug,
          category: form.category.trim(),
          instructor: form.instructor.trim(),
          duration: form.duration.trim(),
          youtubeUrl: form.youtubeUrl.trim(),
          shortDesc: form.shortDesc.trim(),
          description: form.description.trim(),
          imageUrl: finalImageUrl,
          imageUpload,
        },
        editingId
      );
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan kelas.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
            CMS Kelas &amp; eCourse
          </h2>
          <p className="text-sm text-[#64748B] mt-1">
            Tambah, edit, atau hapus kelas video YouTube beserta daftar materinya. Seluruh kelas otomatis terbuka bagi pembeli yang memiliki minimal satu produk berstatus Dibayar atau Selesai.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
          {isAdmin && onSyncCourseAccess && (
            <button
              type="button"
              disabled={syncingAccess}
              onClick={async () => {
                setSyncingAccess(true);
                try {
                  await onSyncCourseAccess();
                } finally {
                  setSyncingAccess(false);
                }
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#EFF6FF] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingAccess ? 'animate-spin' : ''}`} />
              {syncingAccess ? 'Menyinkronkan...' : 'Sinkronkan Akses Pembeli'}
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Kelas
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-[#EEF2F7] border border-[#D9E1EC] self-start">
          {(
            [
              ['all', 'Semua'],
              ['published', 'Terbit'],
              ['draft', 'Draf'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                statusFilter === key ? 'bg-[#0F2242] text-[#FACC15]' : 'text-[#334155] hover:text-[#0F172A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul, kategori, pemateri..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#D9E1EC] overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="py-16 text-center space-y-2 px-6">
            <PlayCircle className="w-7 h-7 text-[#94A3B8] mx-auto" />
            <p className="font-serif text-xl text-[#0F2242]">Belum ada kelas</p>
            <p className="text-sm text-[#64748B]">
              Tambahkan kelas atau eCourse pertama Anda menggunakan tautan video YouTube.
            </p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#D9E1EC] text-left text-xs font-medium text-[#64748B] bg-[#F6F8FB]">
                <th className="py-3 px-4">Kelas</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Materi</th>
                <th className="py-3 px-4">Level</th>
                <th className="py-3 px-4">Status</th>
                {canEdit && <th className="py-3 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {filtered.map((c) => {
                const thumb = c.imageUrl || getYouTubeThumbnailUrl(c.youtubeUrl) || '';
                return (
                  <tr key={c.id} className="hover:bg-[#F6F8FB]">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[240px]">
                        <div className="w-16 h-9 shrink-0 overflow-hidden bg-[#0F2242] relative">
                          <SafeImage src={thumb} alt={c.title} fallbackTitle={c.title} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-[#0F172A] truncate">{c.title}</p>
                          <p className="text-xs text-[#64748B] truncate flex items-center gap-1.5">
                            <span>{c.instructor}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[#B91C1C] font-medium">
                              <PlayCircle className="w-3 h-3" />
                              YouTube
                            </span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#334155] whitespace-nowrap">{c.category}</td>
                    <td className="py-3 px-4 text-xs font-mono whitespace-nowrap">
                      {canEdit ? (
                        <button
                          type="button"
                          onClick={() => setManagingCourse(c)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#1D4ED8] text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#1D4ED8] hover:text-white transition-colors font-semibold cursor-pointer"
                        >
                          <ListVideo className="w-3.5 h-3.5" />
                          {c.lessonCount ? `${c.lessonCount} materi` : 'Atur materi'}
                        </button>
                      ) : (
                        <span className="text-[#64748B]">
                          {c.lessonCount ? `${c.lessonCount} materi` : c.duration || '1 video'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#334155] whitespace-nowrap">{c.level}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {canEdit ? (
                        <button
                          type="button"
                          onClick={() => void onToggleStatus(c)}
                          className={`text-xs font-semibold underline-offset-4 hover:underline cursor-pointer ${
                            c.status === 'published' ? 'text-[#1D4ED8]' : 'text-[#A16207]'
                          }`}
                        >
                          {c.status === 'published' ? 'Terbit' : 'Draf'}
                        </button>
                      ) : (
                        <span
                          className={`text-xs font-semibold ${
                            c.status === 'published' ? 'text-[#1D4ED8]' : 'text-[#A16207]'
                          }`}
                        >
                          {c.status === 'published' ? 'Terbit' : 'Draf'}
                        </span>
                      )}
                    </td>
                    {canEdit && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setManagingCourse(c)}
                            title="Kelola daftar materi"
                            aria-label={`Kelola materi ${c.title}`}
                            className="p-1.5 text-[#1D4ED8] hover:bg-[#EFF6FF] cursor-pointer"
                          >
                            <ListVideo className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            aria-label={`Edit ${c.title}`}
                            className="p-1.5 text-[#334155] hover:text-[#1D4ED8] cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {confirmDeleteId === c.id ? (
                            <div className="inline-flex items-center gap-1.5 text-xs">
                              <button
                                type="button"
                                onClick={() => {
                                  void onDelete(c.id);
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
                              onClick={() => setConfirmDeleteId(c.id)}
                              aria-label={`Hapus ${c.title}`}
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
        )}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1628]/70 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="triad-rule w-full" aria-hidden="true" />
            <div className="px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between border-b border-[#2563EB]/30">
              <h3 className="font-serif text-xl font-semibold">
                {editingId ? 'Edit Kelas / eCourse' : 'Tambah Kelas Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup form kelas"
                className="text-[#E2E8F0] hover:text-[#FACC15] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="course-title" className="block text-xs font-medium text-[#334155] mb-1">
                    Judul Kelas / eCourse
                  </label>
                  <input
                    id="course-title"
                    type="text"
                    required
                    maxLength={120}
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    onBlur={() => {
                      if (!form.slug && form.title) void handleAutoSlug(form.title);
                    }}
                    placeholder="Contoh: Membangun Landing Page Konversi Tinggi untuk UMKM"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 bg-[#FEF2F2] border border-[#FECACA] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="course-youtube" className="text-xs font-semibold text-[#991B1B] inline-flex items-center gap-1.5">
                      <PlayCircle className="w-4 h-4" />
                      Video Utama YouTube (Terproteksi Pembeli)
                    </label>
                    {detectedVideoId && (
                      <span className="text-[11px] font-mono text-[#15803D] font-semibold">
                        ID valid: {detectedVideoId}
                      </span>
                    )}
                  </div>
                  <input
                    id="course-youtube"
                    type="url"
                    maxLength={500}
                    value={form.youtubeUrl}
                    onChange={(e) => setForm((f) => ({ ...f, youtubeUrl: e.target.value }))}
                    placeholder="https://www.youtube.com/watch?v=... (disimpan aman, kosongkan jika pakai daftar Materi)"
                    className="w-full px-3.5 py-2 text-xs font-mono bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                  <label className="inline-flex items-start gap-2 text-xs text-[#334155] cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={form.allowPreview}
                      onChange={(e) => setForm((f) => ({ ...f, allowPreview: e.target.checked }))}
                      className="mt-0.5 accent-[#1D4ED8]"
                    />
                    <span>
                      Tampilkan link video ini sebagai <strong>Preview Gratis</strong> sebelum beli (untuk kelas multi-materi, Materi #1 otomatis menjadi Preview Gratis).
                    </span>
                  </label>
                  {youtubeThumb && (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                      <div className="w-32 aspect-video bg-[#0F2242] overflow-hidden shrink-0 border border-[#CBD5E1]">
                        <img
                          src={youtubeThumb}
                          alt="Pratinjau thumbnail YouTube"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setImageUpload(null);
                          setImageMode('url');
                          setForm((f) => ({ ...f, imageUrl: youtubeThumb }));
                        }}
                        className="px-3 py-1.5 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white transition-colors self-start cursor-pointer"
                      >
                        Pakai Thumbnail YouTube sebagai Sampul
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="course-slug" className="block text-xs font-medium text-[#334155] mb-1">
                    Slug URL
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="course-slug"
                      type="text"
                      required
                      maxLength={140}
                      value={form.slug}
                      onChange={(e) => setForm((f) => ({ ...f, slug: slugifyClient(e.target.value) }))}
                      placeholder="landing-page-umkm"
                      className="flex-1 px-3.5 py-2 text-xs font-mono bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAutoSlug(form.title)}
                      className="px-3 py-2 text-xs border border-[#CBD5E1] bg-white hover:bg-[#EEF2F7] text-[#334155] cursor-pointer whitespace-nowrap"
                    >
                      Otomatis
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="course-category" className="block text-xs font-medium text-[#334155] mb-1">
                    Kategori
                  </label>
                  <input
                    id="course-category"
                    type="text"
                    required
                    maxLength={60}
                    list="radena-course-categories"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    placeholder="Digital Marketing / AI & Produktivitas"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                  <datalist id="radena-course-categories">
                    {COURSE_CATEGORY_SUGGESTIONS.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label htmlFor="course-level" className="block text-xs font-medium text-[#334155] mb-1">
                    Level Kelas
                  </label>
                  <select
                    id="course-level"
                    value={form.level}
                    onChange={(e) => setForm((f) => ({ ...f, level: e.target.value as CourseLevel }))}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  >
                    {LEVEL_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="course-status" className="block text-xs font-medium text-[#334155] mb-1">
                    Status Publikasi
                  </label>
                  <select
                    id="course-status"
                    value={form.status}
                    onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as PublishStatus }))}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  >
                    <option value="published">Terbit (Tampil di Web)</option>
                    <option value="draft">Draf (Disimpan Internal)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="course-instructor" className="block text-xs font-medium text-[#334155] mb-1">
                    Pemateri / Instruktur
                  </label>
                  <input
                    id="course-instructor"
                    type="text"
                    required
                    maxLength={80}
                    value={form.instructor}
                    onChange={(e) => setForm((f) => ({ ...f, instructor: e.target.value }))}
                    placeholder="Radena Digital"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="course-duration" className="block text-xs font-medium text-[#334155] mb-1">
                    Durasi (Opsional)
                  </label>
                  <input
                    id="course-duration"
                    type="text"
                    maxLength={40}
                    value={form.duration}
                    onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
                    placeholder="Contoh: 25 menit / 1 jam 10 mnt"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <VisualImageInput
                  label="Gambar Sampul Kelas"
                  imageUrl={form.imageUrl}
                  imageUpload={imageUpload}
                  fallbackUrl={youtubeThumb || ASSET_IMAGES.uiSystem}
                  previewTitle={form.title || 'Pratinjau Kelas'}
                  previewAspectClass="aspect-video"
                  previewLabel="Pratinjau (16:9)"
                  urlPlaceholder="https://... atau klik thumbnail YouTube di atas"
                  mode={imageMode}
                  onModeChange={setImageMode}
                  onImageUrlChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))}
                  onImageUploadChange={setImageUpload}
                  generatorContext={{
                    kind: 'course',
                    title: form.title,
                    category: form.category,
                    description: form.shortDesc || form.description,
                    metaText: `${form.instructor || 'Radena Digital'} · Level ${form.level}`,
                    defaultRatio: '16:9',
                    backgroundImageUrl:
                      youtubeThumb || (!isProductImageRef(form.imageUrl) ? form.imageUrl : undefined),
                  }}
                />

                <div className="sm:col-span-2">
                  <label htmlFor="course-short-desc" className="block text-xs font-medium text-[#334155] mb-1">
                    Ringkasan Singkat
                  </label>
                  <input
                    id="course-short-desc"
                    type="text"
                    required
                    maxLength={240}
                    value={form.shortDesc}
                    onChange={(e) => setForm((f) => ({ ...f, shortDesc: e.target.value }))}
                    placeholder="Satu kalimat manfaat utama yang akan dipelajari peserta..."
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="course-desc" className="block text-xs font-medium text-[#334155] mb-1">
                    Deskripsi &amp; Daftar Materi
                  </label>
                  <textarea
                    id="course-desc"
                    required
                    rows={4}
                    maxLength={5000}
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="Rincian topik yang dibahas, target peserta, dan catatan belajar..."
                    className="w-full px-3.5 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <label className="sm:col-span-2 inline-flex items-center gap-2 text-sm text-[#1E293B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                    className="accent-[#B91C1C]"
                  />
                  Tandai sebagai kelas unggulan
                </label>
              </div>

              {errorMsg && (
                <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-2.5">
                  {errorMsg}
                </p>
              )}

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
                  {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Terbitkan Kelas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CourseLessonsModal
        course={managingCourse}
        onClose={() => setManagingCourse(null)}
        onLessonCountChanged={onLessonCountChanged}
        onNotify={onNotify}
      />
    </div>
  );
}
