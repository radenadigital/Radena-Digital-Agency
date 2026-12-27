import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowDown,
  ArrowUp,
  ListVideo,
  Pencil,
  PlayCircle,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Course, CourseLesson } from '../../types/cms';
import { db } from '../../lib/firebase';
import {
  extractErrorMessage,
  extractYouTubeVideoId,
  getYouTubeThumbnailUrl,
} from '../../lib/formatters';
import { SafeImage } from '../common/SafeImage';

interface CourseLessonsModalProps {
  course: Course | null;
  onClose: () => void;
  onLessonCountChanged: (courseId: string, nextCount: number) => Promise<void>;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
}

interface LessonFormState {
  title: string;
  order: number;
  duration: string;
  youtubeUrl: string;
  notes: string;
}

function makeLessonId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `lsn-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function CourseLessonsModal({
  course,
  onClose,
  onLessonCountChanged,
  onNotify,
}: CourseLessonsModalProps) {
  const [lessons, setLessons] = useState<CourseLesson[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [form, setForm] = useState<LessonFormState>({
    title: '',
    order: 1,
    duration: '',
    youtubeUrl: '',
    notes: '',
  });

  const loadLessons = useCallback(async (courseId: string) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const snap = await getDocs(
        query(
          collection(db, 'courses', courseId, 'lessons'),
          orderBy('order', 'asc'),
          limit(200)
        )
      );
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CourseLesson, 'id'>),
      }));
      list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      setLessons(list);
      setForm((prev) =>
        editingId ? prev : { ...prev, order: Math.max(1, list.length + 1) }
      );
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Gagal memuat daftar materi kelas.'));
    } finally {
      setLoading(false);
    }
  }, [editingId]);

  useEffect(() => {
    if (!course) {
      setLessons([]);
      setEditingId(null);
      setConfirmDeleteId(null);
      setErrorMsg('');
      return;
    }
    setEditingId(null);
    setConfirmDeleteId(null);
    setForm({
      title: '',
      order: 1,
      duration: '',
      youtubeUrl: '',
      notes: '',
    });
    void loadLessons(course.id);
  }, [course?.id]);

  if (!course) return null;

  const detectedVideoId = extractYouTubeVideoId(form.youtubeUrl);
  const youtubeThumb = getYouTubeThumbnailUrl(form.youtubeUrl);

  const resetForm = (nextLength: number) => {
    setEditingId(null);
    setErrorMsg('');
    setForm({
      title: '',
      order: Math.max(1, nextLength + 1),
      duration: '',
      youtubeUrl: '',
      notes: '',
    });
  };

  const handleEdit = (lsn: CourseLesson) => {
    setEditingId(lsn.id);
    setErrorMsg('');
    setForm({
      title: lsn.title,
      order: lsn.order || 1,
      duration: lsn.duration || '',
      youtubeUrl: lsn.youtubeUrl,
      notes: lsn.notes || '',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const title = form.title.trim();
    const youtubeUrl = form.youtubeUrl.trim();
    const orderNum = Math.max(1, Math.min(500, Math.floor(Number(form.order) || 1)));

    if (title.length < 2) {
      setErrorMsg('Judul materi minimal 2 karakter.');
      return;
    }
    if (!extractYouTubeVideoId(youtubeUrl)) {
      setErrorMsg(
        'Masukkan link video YouTube HTTPS yang valid (contoh: https://www.youtube.com/watch?v=... atau https://youtu.be/...).'
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.slice(0, 120),
        order: orderNum,
        duration: form.duration.trim().slice(0, 40),
        youtubeUrl: youtubeUrl.slice(0, 500),
        notes: form.notes.trim().slice(0, 1000),
        updatedAt: serverTimestamp(),
      };

      const isEdit = Boolean(editingId);
      if (editingId) {
        await updateDoc(doc(db, 'courses', course.id, 'lessons', editingId), payload);
      } else {
        const id = makeLessonId();
        await setDoc(doc(db, 'courses', course.id, 'lessons', id), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }

      const snap = await getDocs(
        query(collection(db, 'courses', course.id, 'lessons'), orderBy('order', 'asc'), limit(200))
      );
      const updatedList = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CourseLesson, 'id'>) }))
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      setLessons(updatedList);

      // Sync lessonCount and free Materi 1 preview URL on parent course
      await updateDoc(doc(db, 'courses', course.id), {
        lessonCount: updatedList.length,
        previewYoutubeUrl: updatedList[0]?.youtubeUrl || '',
        updatedAt: serverTimestamp(),
      });
      await onLessonCountChanged(course.id, updatedList.length);
      onNotify(
        isEdit
          ? 'Materi berhasil diperbarui.'
          : 'Materi baru ditambahkan (Materi #1 otomatis jadi Preview Gratis).'
      );

      resetForm(updatedList.length);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, 'Gagal menyimpan materi kelas.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (lessonId: string) => {
    try {
      await deleteDoc(doc(db, 'courses', course.id, 'lessons', lessonId));
      const remaining = lessons.filter((l) => l.id !== lessonId);
      setLessons(remaining);
      setConfirmDeleteId(null);
      if (editingId === lessonId) resetForm(remaining.length);

      await updateDoc(doc(db, 'courses', course.id), {
        lessonCount: remaining.length,
        previewYoutubeUrl: remaining[0]?.youtubeUrl || '',
        updatedAt: serverTimestamp(),
      });
      await onLessonCountChanged(course.id, remaining.length);
      onNotify('Materi berhasil dihapus.');
    } catch (err) {
      onNotify(extractErrorMessage(err, 'Gagal menghapus materi.'), 'error');
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= lessons.length || reordering) return;
    setReordering(true);
    try {
      const copy = [...lessons];
      const temp = copy[index];
      copy[index] = copy[targetIdx];
      copy[targetIdx] = temp;

      const batch = writeBatch(db);
      const normalized = copy.map((lsn, idx) => {
        const nextOrder = idx + 1;
        batch.update(doc(db, 'courses', course.id, 'lessons', lsn.id), {
          order: nextOrder,
          updatedAt: serverTimestamp(),
        });
        return { ...lsn, order: nextOrder };
      });
      batch.update(doc(db, 'courses', course.id), {
        previewYoutubeUrl: normalized[0]?.youtubeUrl || '',
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setLessons(normalized);
      await onLessonCountChanged(course.id, normalized.length);
      onNotify('Urutan materi diperbarui (Materi 1 jadi Preview Gratis).');
    } catch (err) {
      onNotify(extractErrorMessage(err, 'Gagal mengubah urutan materi.'), 'error');
    } finally {
      setReordering(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#0A1628]/75 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Kelola Materi ${course.title}`}
    >
      <div className="bg-[#F6F8FB] border border-[#D9E1EC] w-full max-w-5xl max-h-[92vh] overflow-hidden shadow-2xl flex flex-col">
        <div className="triad-rule w-full shrink-0" aria-hidden="true" />

        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-[#0F2242] text-white flex items-center justify-between gap-4 border-b border-[#2563EB]/30 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#FACC15] inline-flex items-center gap-1.5">
              <ListVideo className="w-3.5 h-3.5" />
              Kurikulum Kelas · {lessons.length} Materi
            </p>
            <h3 className="font-serif text-lg sm:text-xl font-semibold truncate">{course.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kelola materi"
            className="w-9 h-9 bg-[#163366] text-white hover:bg-[#B91C1C] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body split: Form + Playlist */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Add / Edit Lesson Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 p-5 sm:p-6 bg-white border-b lg:border-b-0 lg:border-r border-[#D9E1EC] space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-serif text-lg font-semibold text-[#0F172A]">
                {editingId ? 'Edit Materi' : 'Tambah Materi Baru'}
              </h4>
              {editingId && (
                <button
                  type="button"
                  onClick={() => resetForm(lessons.length)}
                  className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  + Materi Baru
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="lesson-order" className="block text-xs font-medium text-[#334155] mb-1">
                  Urutan #
                </label>
                <input
                  id="lesson-order"
                  type="number"
                  min={1}
                  max={500}
                  required
                  value={form.order}
                  onChange={(e) => setForm((f) => ({ ...f, order: Number(e.target.value) }))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="lesson-duration" className="block text-xs font-medium text-[#334155] mb-1">
                  Durasi (Opsional)
                </label>
                <input
                  id="lesson-duration"
                  type="text"
                  maxLength={40}
                  value={form.duration}
                  onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
                  placeholder="Contoh: 12:30 / 15 mnt"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="lesson-title" className="block text-xs font-medium text-[#334155] mb-1">
                Judul Materi / Pelajaran
              </label>
              <input
                id="lesson-title"
                type="text"
                required
                maxLength={120}
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Contoh: Mengenal Domain & Hosting"
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="bg-[#FEF2F2] border border-[#FECACA] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="lesson-youtube"
                  className="text-xs font-semibold text-[#991B1B] inline-flex items-center gap-1.5"
                >
                  <PlayCircle className="w-3.5 h-3.5" />
                  Link YouTube Materi
                </label>
                {detectedVideoId && (
                  <span className="text-[11px] font-mono text-[#15803D] font-semibold">
                    {detectedVideoId}
                  </span>
                )}
              </div>
              <input
                id="lesson-youtube"
                type="url"
                required
                maxLength={500}
                value={form.youtubeUrl}
                onChange={(e) => setForm((f) => ({ ...f, youtubeUrl: e.target.value }))}
                placeholder="https://www.youtube.com/watch?v=... atau https://youtu.be/..."
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
              {youtubeThumb && (
                <div className="w-32 aspect-video bg-[#0F2242] overflow-hidden border border-[#CBD5E1]">
                  <img
                    src={youtubeThumb}
                    alt="Thumbnail materi YouTube"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>

            <div>
              <label htmlFor="lesson-notes" className="block text-xs font-medium text-[#334155] mb-1">
                Catatan / Rangkuman Singkat (Opsional)
              </label>
              <textarea
                id="lesson-notes"
                rows={3}
                maxLength={1000}
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Poin penting, checklist praktik, atau referensi tambahan untuk materi ini..."
                className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            {errorMsg && (
              <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] p-2.5">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan Materi' : 'Tambahkan ke Kurikulum'}
            </button>
          </form>

          {/* Right: Ordered Lessons Playlist */}
          <div className="lg:col-span-7 p-5 sm:p-6 space-y-3 bg-[#F6F8FB]">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-serif text-lg font-semibold text-[#0F172A]">
                Daftar Materi ({lessons.length})
              </h4>
              <p className="text-[11px] text-[#64748B]">Gunakan panah ↑ ↓ untuk mengatur urutan</p>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-[#64748B]">Memuat daftar materi...</div>
            ) : lessons.length === 0 ? (
              <div className="bg-white border border-[#D9E1EC] py-12 px-6 text-center space-y-2">
                <ListVideo className="w-7 h-7 text-[#94A3B8] mx-auto" />
                <p className="font-serif text-lg text-[#0F2242]">Belum ada materi di kelas ini</p>
                <p className="text-xs text-[#64748B] max-w-sm mx-auto">
                  Tambahkan pelajaran ke-1, ke-2, hingga seterusnya lewat form di samping agar peserta bisa belajar berurutan.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {lessons.map((lsn, idx) => {
                  const thumb = getYouTubeThumbnailUrl(lsn.youtubeUrl) || '';
                  const isEditing = editingId === lsn.id;
                  return (
                    <div
                      key={lsn.id}
                      className={`bg-white border p-3 flex items-center gap-3 transition-colors ${
                        isEditing ? 'border-[#1D4ED8] bg-[#EFF6FF]/40' : 'border-[#D9E1EC]'
                      }`}
                    >
                      <span className="w-7 h-7 shrink-0 bg-[#0F2242] text-[#FACC15] text-xs font-mono font-semibold flex items-center justify-center">
                        {String(idx + 1).padStart(2, '0')}
                      </span>

                      <div className="w-16 aspect-video bg-[#0F2242] overflow-hidden shrink-0 hidden sm:block">
                        <SafeImage src={thumb} alt={lsn.title} fallbackTitle={lsn.title} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[#0F172A] truncate">{lsn.title}</p>
                        <p className="text-[11px] text-[#64748B] flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[#B91C1C]">YouTube</span>
                          {lsn.duration && <span>· {lsn.duration}</span>}
                          {idx === 0 && (
                            <span className="text-[#1D4ED8] font-semibold">· Teaser Gratis</span>
                          )}
                        </p>
                      </div>

                      <div className="inline-flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0 || reordering}
                          onClick={() => void handleMove(idx, -1)}
                          aria-label={`Naikkan ${lsn.title}`}
                          className="p-1 text-[#64748B] hover:text-[#0F2242] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === lessons.length - 1 || reordering}
                          onClick={() => void handleMove(idx, 1)}
                          aria-label={`Turunkan ${lsn.title}`}
                          className="p-1 text-[#64748B] hover:text-[#0F2242] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEdit(lsn)}
                          aria-label={`Edit ${lsn.title}`}
                          className="p-1.5 text-[#334155] hover:text-[#1D4ED8] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteId === lsn.id ? (
                          <div className="inline-flex items-center gap-1 text-[11px]">
                            <button
                              type="button"
                              onClick={() => void handleDelete(lsn.id)}
                              className="px-2 py-0.5 bg-[#B91C1C] text-white cursor-pointer"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-0.5 border border-[#CBD5E1] text-[#334155] cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(lsn.id)}
                            aria-label={`Hapus ${lsn.title}`}
                            className="p-1.5 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
