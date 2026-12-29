const STORAGE_PREFIX = 'radena_course_progress_';
export const COURSE_PROGRESS_EVENT = 'radena:course-progress-updated';
export const SINGLE_LESSON_KEY = '__single__';

type ProgressMap = Record<string, string[]>;

function getStorageKey(userId?: string): string {
  return `${STORAGE_PREFIX}${userId || 'guest'}`;
}

function readAllProgress(userId?: string): ProgressMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: ProgressMap = {};
    for (const [courseId, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(val)) {
        result[courseId] = Array.from(
          new Set(val.filter((item): item is string => typeof item === 'string' && item.length > 0))
        );
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeAllProgress(userId: string | undefined, map: ProgressMap): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(COURSE_PROGRESS_EVENT, { detail: { userId } }));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function getCompletedLessonIds(userId: string | undefined, courseId: string): Set<string> {
  const all = readAllProgress(userId);
  return new Set(all[courseId] || []);
}

export function toggleLessonCompleted(
  userId: string | undefined,
  courseId: string,
  lessonId: string
): Set<string> {
  const all = readAllProgress(userId);
  const current = new Set(all[courseId] || []);
  if (current.has(lessonId)) {
    current.delete(lessonId);
  } else {
    current.add(lessonId);
  }
  all[courseId] = Array.from(current);
  writeAllProgress(userId, all);
  return current;
}

export function getCourseProgressStats(
  userId: string | undefined,
  courseId: string,
  totalLessons: number
): { completed: number; total: number; percent: number; isComplete: boolean } {
  const completedSet = getCompletedLessonIds(userId, courseId);
  if (totalLessons <= 0) {
    const done = completedSet.has(SINGLE_LESSON_KEY) ? 1 : 0;
    return {
      completed: done,
      total: 1,
      percent: done * 100,
      isComplete: done === 1,
    };
  }
  const completed = completedSet.size;
  const clamped = Math.min(completed, totalLessons);
  const percent = Math.round((clamped / totalLessons) * 100);
  return {
    completed: clamped,
    total: totalLessons,
    percent,
    isComplete: clamped >= totalLessons,
  };
}
