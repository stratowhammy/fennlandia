import type { Algebra2Module } from './curriculum.js';

export const MODULES: Record<string, Algebra2Module>;
export const MODULE_LIST: Algebra2Module[];
export function escHtml(s: unknown): string;
export function frac(n: string | number, d: string | number): string;
export function rad(n: string | number): string;
export function gradeCubicFactoring(
  userInput: unknown,
  coeffs: [number, number, number, number]
): { ok: boolean; msg: string; errorPointer?: string };
export function gradeGraphWidget(
  q: Record<string, unknown>,
  d: Record<string, unknown>
): { ok: boolean; msg: string; errorPointer?: string };
export function checkPracticeQuestionClient(
  q: Record<string, unknown>,
  d: Record<string, unknown>
): { ok: boolean; trap?: boolean; msg: string };
export function checkDiagnosticStep(
  moduleId: string,
  qKey: string,
  level: 'high' | 'medium' | 'easy',
  userSel: unknown
): Record<string, unknown>;
export function gradeAssessment(
  moduleId: string,
  assessmentType: string,
  sectionId: string | null,
  userAnswers: Record<string, unknown>
): Record<string, unknown>;
export function gradeDiagnosticAssessment(
  mod: Algebra2Module,
  items: Array<Record<string, unknown>>,
  userAnswers: Record<string, unknown>
): Record<string, unknown>;
export function getSanitizedModule(moduleId: string): Algebra2Module | null;
