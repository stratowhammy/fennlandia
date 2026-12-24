export interface Algebra2Module {
  id: string;
  number: number;
  title: string;
  shortTitle: string;
  subtitle: string;
  topTraps: Array<{ title: string; desc: string }>;
  checklistItems: string[];
  sections: Array<{
    id: string;
    title: string;
    subtitle?: string;
    concepts: Array<Record<string, unknown>>;
    practice: Array<Record<string, unknown>>;
    quiz: Array<Record<string, unknown>>;
  }>;
  diagnostic: Array<Record<string, unknown>>;
  testA: { id: string; title: string; subtitle: string; items: Array<Record<string, unknown>> };
  testB: { id: string; title: string; subtitle: string; items: Array<Record<string, unknown>> };
}

export const MOD1: Algebra2Module;
export const MOD2: Algebra2Module;
export const MOD3: Algebra2Module;
export const MOD4: Algebra2Module;
export const MODULES: Record<string, Algebra2Module>;
export const MODULE_LIST: Algebra2Module[];
