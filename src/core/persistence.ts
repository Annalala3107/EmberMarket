import type { EndingId, PartnerNpcId } from './types.ts';

export const META_STORAGE_KEY = 'ember_market_meta_v1';

export interface MetaProgressionState {
  version: 1;
  unlockedEndings: EndingId[];
  unlockedNpcs: PartnerNpcId[];
  runsCompleted: number;
  highestFireSold: number;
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
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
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
    runsCompleted: 0,
    highestFireSold: 0,
  };
}

export function loadMetaProgression(backend: StorageBackend = resolveDefaultBackend()): MetaProgressionState {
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
      unlockedNpcs: Array.isArray(parsed.unlockedNpcs) && parsed.unlockedNpcs.length > 0
        ? (parsed.unlockedNpcs as PartnerNpcId[])
        : base.unlockedNpcs,
      runsCompleted: typeof parsed.runsCompleted === 'number' ? parsed.runsCompleted : 0,
      highestFireSold: typeof parsed.highestFireSold === 'number' ? parsed.highestFireSold : 0,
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

export function recordCompletedEnding(
  endingId: EndingId,
  totalFireSold: number,
  backend: StorageBackend = resolveDefaultBackend(),
): { meta: MetaProgressionState; newlyUnlocked: boolean } {
  const current = loadMetaProgression(backend);
  const newlyUnlocked = !current.unlockedEndings.includes(endingId);
  const unlockedEndings = newlyUnlocked
    ? [...current.unlockedEndings, endingId]
    : current.unlockedEndings;

  const updated: MetaProgressionState = {
    ...current,
    unlockedEndings,
    runsCompleted: current.runsCompleted + 1,
    highestFireSold: Math.max(current.highestFireSold, Math.round(totalFireSold)),
  };

  saveMetaProgression(updated, backend);
  return { meta: updated, newlyUnlocked };
}
