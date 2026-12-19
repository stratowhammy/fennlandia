import { tier1 } from './tier1';
import { tier2 } from './tier2';
import { tier3 } from './tier3';
import { tier4 } from './tier4';
import { tier5 } from './tier5';
import { tier6 } from './tier6';
import type { ModuleDefinition, TierDefinition } from './types';

export * from './types';

export const ALL_TIERS: readonly TierDefinition[] = [tier1, tier2, tier3, tier4, tier5, tier6];

export const ALL_MODULES: readonly ModuleDefinition[] = ALL_TIERS.flatMap((t) => t.modules);

export function getTierById(tierId: number): TierDefinition {
  return ALL_TIERS.find((t) => t.id === tierId) ?? tier1;
}

export function getModuleById(moduleId: string): ModuleDefinition | undefined {
  return ALL_MODULES.find((m) => m.id === moduleId);
}
