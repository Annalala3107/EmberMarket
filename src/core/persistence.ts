import { NPC_UNLOCK_ORDER } from '../data/contractsAndEndings.ts';
import type { EndingId, PartnerNpcId } from './types.ts';

export const META_STORAGE_KEY = 'ember_market_meta_v1';

export interface MetaProgressionState {
  version: 1;
  unlockedEndings: EndingId[];
  unlockedNpcs: PartnerNpcId[];
  discoveredUpgrades: string[];
  runsCompleted: number;
  highestFireSold: number;
  bestEndlessNight: number;
}

export interface StorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const memoryStore = new Map<string, string>();

const defaultMemoryBackend: StorageBackend = {
  getItem: (key) => memoryStore.get(key) ?? null,
  setItem: (key, value) => {
    memoryStore.set(key, value);
  },
};

function resolveDefaultBackend(): StorageBackend {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore sandboxed storage errors and fall back to memory backend
  }
  return defaultMemoryBackend;
}

export function createDefaultMetaProgression(): MetaProgressionState {
  return {
    version: 1,
    unlockedEndings: [],
    unlockedNpcs: ['npc_ash', 'npc_shadow'],
    discoveredUpgrades: [],
    runsCompleted: 0,
    highestFireSold: 0,
    bestEndlessNight: 0,
  };
}

export function loadMetaProgression(
  backend: StorageBackend = resolveDefaultBackend(),
): MetaProgressionState {
  try {
    const raw = backend.getItem(META_STORAGE_KEY);
    if (!raw) return createDefaultMetaProgression();
    const parsed = JSON.parse(raw) as Partial<MetaProgressionState>;
    const base = createDefaultMetaProgression();
    return {
      version: 1,
      unlockedEndings: Array.isArray(parsed.unlockedEndings)
        ? (parsed.unlockedEndings as EndingId[])
        : base.unlockedEndings,
      unlockedNpcs:
        Array.isArray(parsed.unlockedNpcs) && parsed.unlockedNpcs.length > 0
          ? (parsed.unlockedNpcs as PartnerNpcId[])
          : base.unlockedNpcs,
      discoveredUpgrades: Array.isArray(parsed.discoveredUpgrades)
        ? (parsed.discoveredUpgrades as string[])
        : [],
      runsCompleted: typeof parsed.runsCompleted === 'number' ? parsed.runsCompleted : 0,
      highestFireSold: typeof parsed.highestFireSold === 'number' ? parsed.highestFireSold : 0,
      bestEndlessNight: typeof parsed.bestEndlessNight === 'number' ? parsed.bestEndlessNight : 0,
    };
  } catch {
    return createDefaultMetaProgression();
  }
}

export function saveMetaProgression(
  meta: MetaProgressionState,
  backend: StorageBackend = resolveDefaultBackend(),
): void {
  try {
    backend.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function recordDiscoveredUpgrade(
  upgradeId: string,
  backend: StorageBackend = resolveDefaultBackend(),
): void {
  const current = loadMetaProgression(backend);
  if (!current.discoveredUpgrades.includes(upgradeId)) {
    saveMetaProgression(
      { ...current, discoveredUpgrades: [...current.discoveredUpgrades, upgradeId] },
      backend,
    );
  }
}

export function recordEndlessNightProgress(
  nightReached: number,
  backend: StorageBackend = resolveDefaultBackend(),
): void {
  const current = loadMetaProgression(backend);
  if (nightReached > current.bestEndlessNight) {
    saveMetaProgression({ ...current, bestEndlessNight: nightReached }, backend);
  }
}

/**
 * Records a completed Ending and unlocks 1 new NPC from NPC_UNLOCK_ORDER per GDD Section 4.
 */
export function recordCompletedEnding(
  endingId: EndingId,
  totalFireSold: number,
  backend: StorageBackend = resolveDefaultBackend(),
): {
  meta: MetaProgressionState;
  newlyUnlocked: boolean;
  unlockedNewNpcId: PartnerNpcId | null;
} {
  const current = loadMetaProgression(backend);
  const newlyUnlocked = !current.unlockedEndings.includes(endingId);
  const unlockedEndings = newlyUnlocked
    ? [...current.unlockedEndings, endingId]
    : current.unlockedEndings;

  let unlockedNewNpcId: PartnerNpcId | null = null;
  const unlockedNpcs = [...current.unlockedNpcs];
  const nextLockedNpc = NPC_UNLOCK_ORDER.find((id) => !unlockedNpcs.includes(id));
  if (nextLockedNpc) {
    unlockedNpcs.push(nextLockedNpc);
    unlockedNewNpcId = nextLockedNpc;
  }

  const updated: MetaProgressionState = {
    ...current,
    unlockedEndings,
    unlockedNpcs,
    runsCompleted: current.runsCompleted + 1,
    highestFireSold: Math.max(current.highestFireSold, Math.round(totalFireSold)),
  };

  saveMetaProgression(updated, backend);
  return { meta: updated, newlyUnlocked, unlockedNewNpcId };
}

export function unlockAllMetaForDebug(
  backend: StorageBackend = resolveDefaultBackend(),
): MetaProgressionState {
  const current = loadMetaProgression(backend);
  const updated: MetaProgressionState = {
    ...current,
    unlockedNpcs: [...NPC_UNLOCK_ORDER],
    unlockedEndings: [
      'end_npc_ash',
      'end_npc_shadow',
      'end_npc_gambler',
      'end_npc_notary',
      'end_npc_soul',
      'end_npc_crow',
      'end_solo',
      'end_greed',
      'end_quit',
    ],
  };
  saveMetaProgression(updated, backend);
  return updated;
}
