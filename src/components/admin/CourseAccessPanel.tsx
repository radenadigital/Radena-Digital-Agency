import { useMemo, useState } from 'react';
import {
  Clock,
  GraduationCap,
  Lock,
  Play,
  Search,
  ShoppingBag,
  Unlock,
} from 'lucide-react';
import type { Course } from '../../types/cms';
import { getYouTubeThumbnailUrl } from '../../lib/formatters';
import { SafeImage } from '../common/SafeImage';

interface CourseAccessPanelProps {
  courses: Course[];
  hasCourseAccess: boolean;
  onSelectCourse: (course: Course) => void;
  onOpenCatalog: () => void;
}

export function CourseAccessPanel({
  courses,
  hasCourseAccess,
  onSelectCourse,
  onOpenCatalog,
}: CourseAccessPanelProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Semua');

  const publishedCourses = useMemo(
    () => courses.filter((c) => c.status === 'published'),
    [courses]
  );

  const categories = useMemo(() => {
    const set = new Set(publishedCourses.map((c) => c.category));
    return ['Semua', ...Array.from(set)];
  }, [publishedCourses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return publishedCourses.filter((c) => {
      const matchCat = category === 'Semua' || c.category === category;
      const matchQ =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.shortDesc.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.instructor.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [publishedCourses, category, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]">
            Akses Kelas &amp; eCourse
          </h2>
          <p className="text-sm text-[#64748B] mt-1">
            Tonton seluruh kelas video beserta daftar materinya langsung dari Dashboard Anda.
          </p>
        </div>
        <p className="text-xs font-mono text-[#64748B] whitespace-nowrap">
          <strong className="text-[#0F2242]">{publishedCourses.length}</strong> kelas tersedia
        </p>
      </div>

      {/* Entitlement Banner */}
      <div
        className={`border px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          hasCourseAccess
            ? 'bg-[#EFF6FF] border-[#93C5FD]'
            : 'bg-[#FFFBEB] border-[#EAB308]/70'
        }`}
      >
        <div className="flex items-start gap-3">
          {hasCourseAccess ? (
            <Unlock className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-0.5" />
          ) : (
            <Lock className="w-5 h-5 text-[#A16207] shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-[#0F2242]">
              {hasCourseAccess
                ? 'Akses Semua Kelas Aktif'
                : 'Terkunci · Khusus Pembeli Produk'}
            </p>
            <p className="text-xs text-[#334155] leading-relaxed">
              {hasCourseAccess
                ? 'Terima kasih telah membeli produk Radena Digital. Anda dapat membuka seluruh Kelas & eCourse Video beserta daftar materinya.'
                : 'Beli salah satu Produk digital yang tersedia (setelah pesanan berstatus Dibayar atau Selesai) untuk membuka seluruh Kelas & eCourse.'}
            </p>
          </div>
        </div>
        {!hasCourseAccess && (
          <button
            type="button"
            onClick={onOpenCatalog}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F2242] text-[#FACC15] hover:bg-[#B91C1C] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Lihat Produk Tersedia
          </button>
        )}
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EEF2F7] border border-[#D9E1EC]">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                category === cat
                  ? 'bg-[#0F2242] text-[#FACC15]'
                  : 'text-[#334155] hover:text-[#0F172A]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul kelas atau pemateri..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
        </div>
      </div>

      {/* Course Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#D9E1EC] py-16 px-6 text-center space-y-2">
          <GraduationCap className="w-8 h-8 text-[#94A3B8] mx-auto" />
          <p className="font-serif text-xl text-[#0F2242]">
            {publishedCourses.length === 0
              ? 'Belum ada kelas yang diterbitkan'
              : 'Kelas tidak ditemukan'}
          </p>
          <p className="text-sm text-[#64748B]">
            {publishedCourses.length === 0
              ? 'Kelas video akan tampil di sini setelah diterbitkan oleh Admin.'
              : 'Coba gunakan kata kunci pencarian atau kategori kelas lainnya.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((course) => {
            const thumb =
              course.imageUrl ||
              getYouTubeThumbnailUrl(course.previewYoutubeUrl || course.youtubeUrl) ||
              '';
            const hasPreview = !hasCourseAccess && Boolean(course.previewYoutubeUrl);
            return (
              <article
                key={course.id}
                className="group bg-white border border-[#D9E1EC] flex flex-col hover:border-[#2563EB]/60 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectCourse(course)}
                  className="block w-full aspect-video overflow-hidden bg-[#0F2242] cursor-pointer text-left relative"
                >
                  <SafeImage
                    src={thumb}
                    alt={course.title}
                    fallbackTitle={course.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span className="absolute inset-0 bg-[#0A1628]/25 group-hover:bg-[#0A1628]/40 transition-colors flex items-center justify-center">
                    <span
                      className={`w-11 h-11 rounded-full flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-105 ${
                        hasCourseAccess
                          ? 'bg-[#B91C1C]/95 text-white'
                          : hasPreview
                            ? 'bg-[#1D4ED8]/95 text-white'
                            : 'bg-[#0F2242]/95 text-[#FACC15] border border-[#FACC15]/60'
                      }`}
                    >
                      {hasCourseAccess || hasPreview ? (
                        <Play className="w-4.5 h-4.5 ml-0.5" />
                      ) : (
                        <Lock className="w-4.5 h-4.5" />
                      )}
                    </span>
                  </span>
                </button>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                      <span className="text-[#1D4ED8] font-semibold truncate">{course.category}</span>
                      <span className="shrink-0">
                        {hasPreview ? 'Preview Materi 1' : course.level}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectCourse(course)}
                      className="text-left block w-full cursor-pointer"
                    >
                      <h3 className="font-serif text-[18px] font-semibold text-[#0F172A] leading-snug group-hover:text-[#B91C1C] transition-colors">
                        {course.title}
                      </h3>
                    </button>
                    <p className="text-xs text-[#334155] line-clamp-2 leading-relaxed">
                      {course.shortDesc}
                    </p>
                  </div>

                  <div className="pt-3.5 border-t border-[#EEF2F7] flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5 text-xs text-[#64748B]">
                      <p className="inline-flex items-center gap-1.5 text-[#0F172A] font-medium truncate max-w-full">
                        <GraduationCap className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                        <span className="truncate">{course.instructor}</span>
                      </p>
                      <p className="inline-flex items-center gap-1 text-[11px]">
                        <Clock className="w-3 h-3 text-[#A16207] shrink-0" />
                        <span>
                          {course.lessonCount && course.lessonCount > 0
                            ? `${course.lessonCount} materi${course.duration ? ` · ${course.duration}` : ''}`
                            : course.duration || 'Video kelas'}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectCourse(course)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        hasCourseAccess
                          ? 'bg-[#0F2242] text-[#FACC15] hover:bg-[#B91C1C] hover:text-white'
                          : hasPreview
                            ? 'bg-[#1D4ED8] text-white hover:bg-[#0F2242]'
                            : 'bg-[#EEF2F7] text-[#0F2242] border border-[#CBD5E1] hover:border-[#0F2242] hover:bg-[#0F2242] hover:text-[#FACC15]'
                      }`}
                    >
                      {hasCourseAccess ? (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          Tonton
                        </>
                      ) : hasPreview ? (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          Preview
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          Terkunci
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
