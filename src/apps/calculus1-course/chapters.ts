import type { Calculus1UnitId, CalculusChapter, CalculusUnitMeta } from './chapterTypes';
import { UNIT1_CHAPTERS } from './data/unit1';
import { UNIT2_CHAPTERS } from './data/unit2';
import { UNIT3_CHAPTERS } from './data/unit3';
import { UNIT4_CHAPTERS } from './data/unit4';
import { UNIT5_CHAPTERS } from './data/unit5';

export * from './chapterTypes';

export const CALCULUS1_VIDEO_ID = 'z92Y8TJPg0I';
export const CALCULUS1_TOTAL_SECONDS = 12704;

export const CALCULUS1_UNITS: readonly CalculusUnitMeta[] = [
  { id: 'unit-1', number: 1, title: 'Unit 1: Limits', shortTitle: 'Limits', chapterCount: 16 },
  { id: 'unit-2', number: 2, title: 'Unit 2: Derivatives', shortTitle: 'Derivatives', chapterCount: 16 },
  { id: 'unit-3', number: 3, title: 'Unit 3: Applications of Derivatives', shortTitle: 'App. of Derivatives', chapterCount: 17 },
  { id: 'unit-4', number: 4, title: 'Unit 4: Integrals', shortTitle: 'Integrals', chapterCount: 18 },
  { id: 'unit-5', number: 5, title: 'Unit 5: Applications of Integrals', shortTitle: 'App. of Integrals', chapterCount: 15 },
] as const;

export const CALCULUS1_CHAPTERS: readonly CalculusChapter[] = [
  ...UNIT1_CHAPTERS,
  ...UNIT2_CHAPTERS,
  ...UNIT3_CHAPTERS,
  ...UNIT4_CHAPTERS,
  ...UNIT5_CHAPTERS,
];

export const CALCULUS1_CHAPTER_BY_ID: Record<string, CalculusChapter> = Object.fromEntries(
  CALCULUS1_CHAPTERS.map((ch) => [ch.id, ch])
);

export function getChapterById(id: string): CalculusChapter {
  return CALCULUS1_CHAPTER_BY_ID[id] ?? CALCULUS1_CHAPTERS[0];
}

export function getChaptersByUnit(unitId: Calculus1UnitId): CalculusChapter[] {
  return CALCULUS1_CHAPTERS.filter((ch) => ch.unitId === unitId);
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}
