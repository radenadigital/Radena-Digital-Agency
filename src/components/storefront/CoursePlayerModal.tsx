import { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, limit, orderBy, query } from 'firebase/firestore';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  GraduationCap,
  Link2,
  ListVideo,
  Lock,
  Play,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { Course, CourseLesson } from '../../types/cms';
import { db } from '../../lib/firebase';
import {
  buildYouTubeEmbedUrl,
  formatDateID,
  getYouTubeThumbnailUrl,
  isSafeExternalHttpsUrl,
} from '../../lib/formatters';
import {
  getCompletedLessonIds,
  SINGLE_LESSON_KEY,
  toggleLessonCompleted,
} from '../../lib/courseProgress';
import { SafeImage } from '../common/SafeImage';

interface CoursePlayerModalProps {
  course: Course | null;
  relatedCourses?: Course[];
  hasCourseAccess: boolean;
  isSignedIn: boolean;
  userId?: string;
  onClose: () => void;
  onSelectCourse: (course: Course) => void;
  onGoToProducts: () => void;
  onSignIn: () => Promise<void>;
}

export function CoursePlayerModal({
  course,
  relatedCourses = [],
  hasCourseAccess,
  isSignedIn,
  userId,
  onClose,
  onSelectCourse,
  onGoToProducts,
  onSignIn,
}: CoursePlayerModalProps) {
  const [lessons, setLessons] = useState<CourseLesson[]>([]);
  const [privateVideoUrl, setPrivateVideoUrl] = useState('');
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [accessSyncPending, setAccessSyncPending] = useState(false);
  const [activeLessonIndex, setActiveLessonIndex] = useState(0);
  const [linkCopied, setLinkCopied] = useState(false);
  const [completedIds, setCompletedIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!course || !hasCourseAccess) {
      setLessons([]);
      setPrivateVideoUrl('');
      setActiveLessonIndex(0);
      setAccessSyncPending(false);
      setLoadingLessons(false);
      return;
    }

    let cancelled = false;
    setLoadingLessons(true);
    setAccessSyncPending(false);
    setPrivateVideoUrl('');
    setActiveLessonIndex(0);

    const load = async () => {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'courses', course.id, 'lessons'),
            orderBy('order', 'asc'),
            limit(200)
          )
        );
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CourseLesson, 'id'>) }))
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

        if (!cancelled) {
          setLessons(list);
        }

        // If no playlist lessons, fetch protected single-video URL from /coursePrivate/{courseId}
        if (list.length === 0) {
          try {
            const privSnap = await getDoc(doc(db, 'coursePrivate', course.id));
            if (!cancelled && privSnap.exists()) {
              const url = String(privSnap.data()?.youtubeUrl || '');
              setPrivateVideoUrl(url);
            }
          } catch (privErr) {
            const privCode =
              typeof privErr === 'object' && privErr !== null && 'code' in privErr
                ? String((privErr as { code?: unknown }).code)
                : '';
            if (privCode === 'permission-denied' && !cancelled) {
              setAccessSyncPending(true);
            }
          }
        }
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (code === 'permission-denied') {
          if (!cancelled) setAccessSyncPending(true);
        } else {
          console.warn('Course lessons read skipped:', err);
        }
        if (!cancelled) setLessons([]);
      } finally {
        if (!cancelled) setLoadingLessons(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [course?.id, hasCourseAccess]);

  useEffect(() => {
    if (!course) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [course, onClose]);

  useEffect(() => {
    setLinkCopied(false);
    if (course?.id) {
      setCompletedIds(getCompletedLessonIds(userId, course.id));
    } else {
      setCompletedIds(new Set());
    }
  }, [course?.id, userId]);

  if (!course) return null;

  const handleToggleCompleted = (lessonId: string) => {
    const next = toggleLessonCompleted(userId, course.id, lessonId);
    setCompletedIds(new Set(next));
  };

  const handleCopyCourseLink = async () => {
    if (typeof window === 'undefined') return;
    const slug = (course.slug || course.id).trim();
    const url = `${window.location.origin}/kelas/${encodeURIComponent(slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2200);
    } catch {
      // Clipboard optional
    }
  };

  const hasPlaylist = hasCourseAccess && lessons.length > 0;
  const activeLesson = hasPlaylist
    ? lessons[Math.min(activeLessonIndex, lessons.length - 1)]
    : null;
  const completedCount = hasPlaylist
    ? lessons.reduce((acc, l) => acc + (completedIds.has(l.id) ? 1 : 0), 0)
    : completedIds.has(SINGLE_LESSON_KEY)
      ? 1
      : 0;
  const progressPct = hasPlaylist
    ? Math.round((completedCount / lessons.length) * 100)
    : completedCount * 100;
  const isActiveLessonDone = activeLesson ? completedIds.has(activeLesson.id) : false;
  const isSingleCourseDone = completedIds.has(SINGLE_LESSON_KEY);

  const hasFreePreview = !hasCourseAccess && Boolean(course.previewYoutubeUrl);
  const fullVideoUrl = activeLesson
    ? activeLesson.youtubeUrl
    : privateVideoUrl || course.youtubeUrl || course.previewYoutubeUrl || '';
  const activeVideoUrl = hasCourseAccess
    ? fullVideoUrl
    : hasFreePreview
      ? course.previewYoutubeUrl || ''
      : '';
  const embedUrl = activeVideoUrl ? buildYouTubeEmbedUrl(activeVideoUrl) : '';
  const safeYoutubeLink =
    activeVideoUrl && isSafeExternalHttpsUrl(activeVideoUrl) ? activeVideoUrl : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={course.title}
    >
      <div className="fixed inset-0 bg-[#0A1628]/75 backdrop-blur-[2px]" onClick={onClose} />

      <div
        className={`relative bg-[#F6F8FB] border border-[#D9E1EC] w-full ${
          hasPlaylist ? 'max-w-6xl' : 'max-w-4xl'
        } max-h-[92vh] overflow-y-auto shadow-2xl`}
      >
        <div className="triad-rule w-full" aria-hidden="true" />

        {/* Header */}
        <div className="px-5 sm:px-7 py-4 bg-[#0F2242] text-white flex items-start justify-between gap-4 border-b border-[#2563EB]/30">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#FACC15]">
              <span className="font-semibold">{course.category}</span>
              <span aria-hidden="true" className="text-[#93C5FD]">·</span>
              <span className="text-[#E2E8F0]">{course.level}</span>
              {(hasPlaylist || (course.lessonCount ?? 0) > 0) && (
                <>
                  <span aria-hidden="true" className="text-[#93C5FD]">·</span>
                  <span className="font-mono text-[#E2E8F0]">
                    {hasPlaylist ? lessons.length : course.lessonCount} materi
                  </span>
                </>
              )}
              {!hasCourseAccess && (
                <>
                  <span aria-hidden="true" className="text-[#93C5FD]">·</span>
                  <span className="inline-flex items-center gap-1 text-[#FDE047] font-semibold">
                    {hasFreePreview ? (
                      <>
                        <Play className="w-3 h-3" />
                        Gratis Preview Materi 1
                      </>
                    ) : (
                      <>
                        <Lock className="w-3 h-3" />
                        Khusus Pembeli Produk
                      </>
                    )}
                  </span>
                </>
              )}
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-white leading-snug">
              {course.title}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyCourseLink()}
              aria-label="Salin link kelas"
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold bg-[#163366] text-[#FACC15] hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              {linkCopied ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{linkCopied ? 'Link Tersalin' : 'Salin Link'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pemutar kelas"
              className="w-9 h-9 bg-[#163366] text-white hover:bg-[#B91C1C] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Video Area + Optional Playlist Sidebar */}
        <div className={hasPlaylist ? 'grid grid-cols-1 lg:grid-cols-12' : ''}>
          {/* Left / Main Video & Info */}
          <div className={hasPlaylist ? 'lg:col-span-8 flex flex-col' : ''}>
            <div className="bg-[#0A1628]">
              {!hasCourseAccess && !hasFreePreview ? (
                <div className="aspect-video flex flex-col items-center justify-center gap-4 px-6 py-10 text-center bg-gradient-to-b from-[#0F2242] to-[#0A1628] text-white">
                  <div className="w-14 h-14 bg-[#163366] border border-[#FACC15]/50 flex items-center justify-center">
                    <Lock className="w-7 h-7 text-[#FACC15]" />
                  </div>
                  <div className="space-y-2 max-w-md">
                    <h3 className="font-serif text-xl sm:text-2xl font-semibold text-white">
                      Akses Kelas Khusus Pembeli Produk
                    </h3>
                    <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                      Anda dapat membuka seluruh Kelas &amp; eCourse beserta semua daftar materinya cukup dengan membeli salah satu Produk digital yang tersedia (status pesanan Dibayar atau Selesai).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoToProducts();
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#FACC15] text-[#0A1628] hover:bg-[#EAB308] transition-colors cursor-pointer"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      Lihat Produk Tersedia
                    </button>
                    {!isSignedIn && (
                      <button
                        type="button"
                        onClick={() => {
                          void onSignIn();
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold border border-[#93C5FD]/60 text-white hover:bg-[#163366] transition-colors cursor-pointer"
                      >
                        Login Akun
                      </button>
                    )}
                  </div>
                </div>
              ) : embedUrl ? (
                <div className="relative w-full aspect-video">
                  <iframe
                    key={activeVideoUrl}
                    src={embedUrl}
                    title={activeLesson ? activeLesson.title : course.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    className="w-full h-full border-0"
                  />
                </div>
              ) : (
                <div className="aspect-video flex flex-col items-center justify-center gap-3 p-6 text-center text-[#CBD5E1]">
                  <Play className="w-10 h-10 text-[#FACC15]" />
                  <p className="text-sm max-w-md leading-relaxed">
                    {loadingLessons
                      ? 'Memuat daftar materi...'
                      : accessSyncPending
                        ? 'Akses daftar materi Anda sedang menunggu sinkronisasi Admin. Silakan hubungi Admin melalui tombol Tanya Admin jika materi belum terbuka.'
                        : 'Video YouTube belum tersedia untuk diputar langsung di halaman ini.'}
                  </p>
                  {safeYoutubeLink && (
                    <a
                      href={safeYoutubeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Buka Video di YouTube
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Free Preview Conversion Banner */}
            {hasFreePreview && (
              <div className="px-5 py-4 bg-[#FFFBEB] border-b border-[#EAB308]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs font-semibold text-[#0F2242] inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#A16207]" />
                    Preview Gratis Materi 1 — Sisa Materi Terkunci
                  </p>
                  <p className="text-xs text-[#334155] leading-relaxed">
                    Beli salah satu Produk digital yang tersedia untuk membuka{' '}
                    {course.lessonCount && course.lessonCount > 1
                      ? `seluruh ${course.lessonCount} materi`
                      : 'akses penuh kelas ini'}{' '}
                    dan semua Kelas &amp; eCourse lainnya.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoToProducts();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Buka Semua Kelas
                  </button>
                  {!isSignedIn && (
                    <button
                      type="button"
                      onClick={() => {
                        void onSignIn();
                      }}
                      className="px-3.5 py-2 text-xs font-semibold border border-[#0F2242] bg-white text-[#0F2242] hover:bg-[#EEF2F7] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Login
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Active Lesson Controls */}
            {activeLesson && (
              <div className="px-5 py-3.5 bg-white border-b border-[#D9E1EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-mono font-semibold text-[#1D4ED8]">
                    Materi {String(activeLessonIndex + 1).padStart(2, '0')} dari{' '}
                    {String(lessons.length).padStart(2, '0')}
                    {activeLesson.duration ? ` · ${activeLesson.duration}` : ''}
                  </p>
                  <p className="font-serif text-base sm:text-lg font-semibold text-[#0F172A] truncate">
                    {activeLesson.title}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleCompleted(activeLesson.id)}
                    aria-pressed={isActiveLessonDone}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      isActiveLessonDone
                        ? 'bg-[#15803D] border-[#15803D] text-white hover:bg-[#166534]'
                        : 'bg-white border-[#15803D] text-[#15803D] hover:bg-[#F0FDF4]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {isActiveLessonDone ? 'Sudah Selesai' : 'Tandai Selesai'}
                  </button>
                  <button
                    type="button"
                    disabled={activeLessonIndex <= 0}
                    onClick={() => setActiveLessonIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-[#CBD5E1] bg-white text-[#334155] hover:border-[#1D4ED8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={activeLessonIndex >= lessons.length - 1}
                    onClick={() => setActiveLessonIndex((i) => Math.min(lessons.length - 1, i + 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#B91C1C] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Berikutnya
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Metadata & Description */}
            <div className="p-5 sm:p-7 space-y-5">
              {activeLesson?.notes && (
                <div className="bg-[#EFF6FF] border border-[#BFDBFE] p-4 space-y-1">
                  <p className="text-xs font-semibold text-[#1E3A8A]">Catatan Materi Ini</p>
                  <p className="text-xs text-[#334155] leading-relaxed whitespace-pre-line">
                    {activeLesson.notes}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#D9E1EC]">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#334155]">
                  <span className="inline-flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-[#1D4ED8]" />
                    <strong className="text-[#0F172A]">{course.instructor}</strong>
                  </span>
                  {course.duration && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-[#A16207]" />
                      <span>{course.duration}</span>
                    </span>
                  )}
                  <span className="text-[#64748B]">Dipublikasikan {formatDateID(course.createdAt)}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {hasCourseAccess && !hasPlaylist && !loadingLessons && (
                    <button
                      type="button"
                      onClick={() => handleToggleCompleted(SINGLE_LESSON_KEY)}
                      aria-pressed={isSingleCourseDone}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                        isSingleCourseDone
                          ? 'bg-[#15803D] border-[#15803D] text-white hover:bg-[#166534]'
                          : 'bg-white border-[#15803D] text-[#15803D] hover:bg-[#F0FDF4]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {isSingleCourseDone ? 'Kelas Selesai' : 'Tandai Kelas Selesai'}
                    </button>
                  )}
                  {safeYoutubeLink && (
                    <a
                      href={safeYoutubeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-[#1D4ED8] hover:text-white transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Tonton di YouTube
                    </a>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#1D4ED8]">
                  Tentang Kelas Ini
                </h3>
                <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-line">
                  {course.description}
                </p>
              </div>
            </div>
          </div>

          {/* Right: Multi-Lesson Curriculum Sidebar */}
          {hasPlaylist && (
            <aside className="lg:col-span-4 bg-white border-t lg:border-t-0 lg:border-l border-[#D9E1EC] flex flex-col max-h-[420px] lg:max-h-[680px]">
              <div className="px-4 py-3.5 bg-[#EEF2F7] border-b border-[#D9E1EC] space-y-2.5 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#0F2242] inline-flex items-center gap-1.5">
                    <ListVideo className="w-4 h-4 text-[#1D4ED8]" />
                    Daftar Materi ({lessons.length})
                  </p>
                  <span
                    className={`font-mono text-[11px] font-semibold tabular-nums ${
                      progressPct === 100 ? 'text-[#15803D]' : 'text-[#1D4ED8]'
                    }`}
                  >
                    {completedCount}/{lessons.length} · {progressPct}%
                  </span>
                </div>
                <div className="space-y-1">
                  <div
                    className="w-full h-1.5 bg-[#CBD5E1] overflow-hidden"
                    role="progressbar"
                    aria-valuenow={progressPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Progress belajar ${progressPct}%`}
                  >
                    <div
                      className={`h-full transition-all duration-300 ${
                        progressPct === 100 ? 'bg-[#15803D]' : 'bg-[#1D4ED8]'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  {progressPct === 100 && (
                    <p className="text-[11px] font-semibold text-[#15803D] inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Semua materi telah selesai dipelajari!
                    </p>
                  )}
                </div>
              </div>

              <div className="divide-y divide-[#EEF2F7] overflow-y-auto flex-1">
                {lessons.map((lsn, idx) => {
                  const active = idx === activeLessonIndex;
                  const done = completedIds.has(lsn.id);
                  return (
                    <div
                      key={lsn.id}
                      className={`w-full px-4 py-3 flex items-start gap-3 transition-colors ${
                        active
                          ? 'bg-[#0F2242] text-white'
                          : 'bg-white text-[#0F172A] hover:bg-[#F6F8FB]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleCompleted(lsn.id)}
                        aria-pressed={done}
                        aria-label={
                          done ? `Batalkan selesai: ${lsn.title}` : `Tandai selesai: ${lsn.title}`
                        }
                        title={done ? 'Sudah selesai (klik untuk batalkan)' : 'Tandai selesai'}
                        className={`w-6 h-6 shrink-0 font-mono text-[11px] font-semibold flex items-center justify-center mt-0.5 transition-colors cursor-pointer ${
                          done
                            ? 'bg-[#15803D] text-white'
                            : active
                              ? 'bg-[#FACC15] text-[#0A1628]'
                              : 'bg-[#EEF2F7] text-[#334155] hover:bg-[#DCFCE7] hover:text-[#15803D]'
                        }`}
                      >
                        {done ? <Check className="w-3.5 h-3.5" /> : String(idx + 1).padStart(2, '0')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveLessonIndex(idx)}
                        className="min-w-0 flex-1 space-y-0.5 text-left cursor-pointer"
                      >
                        <p
                          className={`text-xs font-semibold leading-snug line-clamp-2 ${
                            active ? 'text-white' : 'text-[#0F172A]'
                          }`}
                        >
                          {lsn.title}
                        </p>
                        <p
                          className={`text-[11px] flex items-center gap-1.5 ${
                            done
                              ? active
                                ? 'text-[#86EFAC]'
                                : 'text-[#15803D]'
                              : active
                                ? 'text-[#FDE047]'
                                : 'text-[#64748B]'
                          }`}
                        >
                          {done ? (
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                          ) : (
                            <Play className="w-3 h-3 shrink-0" />
                          )}
                          <span>
                            {done ? 'Selesai' : lsn.duration || 'Video YouTube'}
                            {done && lsn.duration ? ` · ${lsn.duration}` : ''}
                          </span>
                        </p>
                      </button>
                    </div>
                  );
                })}
              </div>
            </aside>
          )}
        </div>

        {/* Related Courses */}
        {relatedCourses.length > 0 && (
          <div className="px-5 sm:px-7 py-6 border-t border-[#D9E1EC] space-y-3 bg-[#F6F8FB]">
            <h3 className="font-serif text-lg font-semibold text-[#0F172A]">Kelas Lainnya</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {relatedCourses.slice(0, 3).map((rel) => {
                const thumb = rel.imageUrl || getYouTubeThumbnailUrl(rel.youtubeUrl) || '';
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectCourse(rel)}
                    className="text-left bg-white border border-[#D9E1EC] hover:border-[#2563EB] transition-colors overflow-hidden cursor-pointer flex flex-col"
                  >
                    <div className="aspect-video bg-[#0F2242] overflow-hidden relative">
                      <SafeImage
                        src={thumb}
                        alt={rel.title}
                        fallbackTitle={rel.title}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute inset-0 bg-[#0A1628]/25 flex items-center justify-center">
                        <span className="w-8 h-8 rounded-full bg-[#B91C1C]/90 text-white flex items-center justify-center">
                          <Play className="w-3.5 h-3.5 ml-0.5" />
                        </span>
                      </span>
                    </div>
                    <div className="p-3 space-y-1">
                      <p className="text-[11px] font-semibold text-[#1D4ED8] truncate">
                        {rel.category}
                        {rel.lessonCount ? ` · ${rel.lessonCount} materi` : ''}
                      </p>
                      <p className="font-serif text-sm font-semibold text-[#0F172A] line-clamp-2 leading-snug">
                        {rel.title}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
