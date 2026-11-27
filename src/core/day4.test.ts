import { describe, expect, it } from 'vitest';
import {
  ALL_ENDING_IDS,
  NPC_UNLOCK_ORDER,
  resolveEnding,
} from '../data/contractsAndEndings.ts';
import {
  loadMetaProgression,
  recordCompletedEnding,
  type StorageBackend,
} from './persistence.ts';
import { pickUpgradeOffer, UPGRADE_CATALOG } from './upgrades.ts';
import {
  createInitialWorld,
  enterBossFight,
  enterNight6Contract,
  getComputedPlayerStats,
  grantUltimateForDebug,
  grantUpgradeForDebug,
  onAcquireUpgrade,
  resolveNpcTrade,
  resolvePendingRecycleChoice,
  spawnEnemy,
  spawnNpcTrader,
  stepWorld,
  tryActivateUltimate,
  tryApplyPlayerDamage,
} from './world.ts';

function createMockStorage(): StorageBackend {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe('Increment 4: Full 6 NPCs, 28 Upgrades, 9 Endings & Endless Mode', () => {
  it('defines all 28 GDD upgrades across Sets 0–6', () => {
    expect(UPGRADE_CATALOG.length).toBe(28);
    for (let setIdx = 0; setIdx <= 6; setIdx++) {
      for (let itemIdx = 1; itemIdx <= 4; itemIdx++) {
        const id = `u_${setIdx}_${itemIdx}`;
        expect(UPGRADE_CATALOG.some((u) => u.id === id)).toBe(true);
      }
    }
  });

  it('resolves all 9/9 Endings accurately and progressively unlocks all 6 NPCs', () => {
    const store = createMockStorage();
    const baseState = createInitialWorld().runState;

    for (const npcId of NPC_UNLOCK_ORDER) {
      const resolved = resolveEnding({
        ...baseState,
        contractedNPC: npcId,
        soldFinalFireToBoss: false,
      });
      expect(resolved).toBe(`end_${npcId}`);
    }
    expect(resolveEnding({ ...baseState, contractedNPC: null, totalFireSold: 200 })).toBe(
      'end_solo',
    );
    expect(resolveEnding({ ...baseState, contractedNPC: null, totalFireSold: 260 })).toBe(
      'end_greed',
    );
    expect(
      resolveEnding({ ...baseState, contractedNPC: 'npc_crow', soldFinalFireToBoss: true }),
    ).toBe('end_quit');

    // Progressive unlock: starts with 2 NPCs, each run unlocks 1 more until all 6 are unlocked
    expect(loadMetaProgression(store).unlockedNpcs.length).toBe(2);
    for (let i = 0; i < 4; i++) {
      recordCompletedEnding(ALL_ENDING_IDS[i], 150, store);
    }
    expect(loadMetaProgression(store).unlockedNpcs).toEqual(NPC_UNLOCK_ORDER);
  });

  it('ranks Top 3 unlocked NPCs in Night 6 Contract', () => {
    const world = createInitialWorld();
    world.runState.npcTradeCount = {
      npc_crow: 5,
      npc_gambler: 3,
      npc_notary: 2,
      npc_ash: 1,
    };
    enterNight6Contract(world, NPC_UNLOCK_ORDER);
    expect(world.contractState!.candidates.length).toBe(3);
    expect(world.contractState!.candidates.map((c) => c.npcId)).toEqual([
      'npc_crow',
      'npc_gambler',
      'npc_notary',
    ]);
  });

  it('supports Sets 3–6 signature upgrades (Blind Box, Blood Contract, Soul Shield, Recycle 3-choice)', () => {
    const world = createInitialWorld();

    // u_3_1 Blind Box jackpot vs brick
    const baseDmg = getComputedPlayerStats(world).damage;
    world.runState.ownedUpgrades.push('u_3_1');
    onAcquireUpgrade(world, 'u_3_1', 0.1); // Jackpot (+100% dmg)
    expect(getComputedPlayerStats(world).damage).toBeCloseTo(baseDmg * 2, 1);

    // u_3_4 hides HP UI
    grantUpgradeForDebug(world, 'u_3_4');
    expect(world.hideHpBar).toBe(true);

    // u_4_2 converts excess HP into +25% fire per heart
    world.runState.hp = 4;
    world.runState.fireLevel = 20;
    grantUpgradeForDebug(world, 'u_4_2');
    expect(world.runState.hp).toBe(1);
    expect(world.runState.fireLevel).toBe(95);

    // u_5_3 Soul Shield blocks 1 full hit (clear u_4_2 iframe first)
    world.iframeTimer = 0;
    grantUpgradeForDebug(world, 'u_5_3');
    expect(world.soulShieldReady).toBe(true);
    const dmgTaken = tryApplyPlayerDamage(world, 0.99);
    expect(dmgTaken).toBe(false);
    expect(world.runState.hp).toBe(1);
    expect(world.soulShieldReady).toBe(false);

    // u_6_1 recycles 1 old item for +60% fire
    world.runState.fireLevel = 25;
    spawnNpcTrader(world, 'npc_crow');
    world.activeNpc!.offer = UPGRADE_CATALOG.find((u) => u.id === 'u_6_1')!;
    const prevCount = world.runState.ownedUpgrades.length;
    expect(resolveNpcTrade(world, 'BUY')).toBe(true);
    expect(world.runState.fireLevel).toBe(85);
    expect(world.runState.ownedUpgrades.length).toBe(prevCount); // +1 added, -1 recycled

    // u_6_4 opens 3-choice recycle picker and applies selected item
    grantUpgradeForDebug(world, 'u_6_4');
    expect(world.pendingRecycleChoices).not.toBeNull();
    expect(world.pendingRecycleChoices!.length).toBe(3);
    const pickId = world.pendingRecycleChoices![0].id;
    expect(resolvePendingRecycleChoice(world, pickId)).toBe(true);
    expect(world.pendingRecycleChoices).toBeNull();
    expect(world.runState.ownedUpgrades).toContain(pickId);
  });

  it('activates all 4 new Ultimates (Gambler, Notary, Soul, Crow)', () => {
    const world = createInitialWorld();
    world.enemies = [];

    // ult_gambler_wheel (+40% fire branch vs 3x DMG branch)
    world.runState.fireLevel = 40;
    grantUltimateForDebug(world, 'ult_gambler_wheel');
    expect(tryActivateUltimate(world, 0.2)).toBe(true);
    expect(world.runState.fireLevel).toBe(80);

    world.ultimateCooldown = 0;
    expect(tryActivateUltimate(world, 0.8)).toBe(true);
    expect(world.gamblerDmgBoostTimer).toBe(6.0);

    // ult_notary_seize collects woods and converts up to 3 enemies into fire
    world.runState.fireLevel = 30;
    world.woods = [{ id: 500, pos: { x: 4, z: 4 }, value: 8 }];
    spawnEnemy(world, 'grunt');
    spawnEnemy(world, 'grunt');
    grantUltimateForDebug(world, 'ult_notary_seize');
    expect(tryActivateUltimate(world)).toBe(true);
    expect(world.woods.length).toBe(0);
    expect(world.enemies.length).toBe(0);
    expect(world.runState.fireLevel).toBe(30 + 8 + 16);

    // ult_soul_salvation maximizes light for 5s and knocks enemies to edge
    const pushedEnemy = spawnEnemy(world, 'grunt', 0, 3);
    grantUltimateForDebug(world, 'ult_soul_salvation');
    expect(tryActivateUltimate(world)).toBe(true);
    expect(world.salvationLightTimer).toBe(5.0);
    expect(Math.hypot(pushedEnemy.pos.x, pushedEnemy.pos.z)).toBeGreaterThan(12);

    // ult_crow_flock damages Boss periodically over 6s
    enterBossFight(world, 8);
    const bossStartHp = world.boss!.hp;
    grantUltimateForDebug(world, 'ult_crow_flock');
    expect(tryActivateUltimate(world)).toBe(true);
    for (let i = 0; i < 20; i++) {
      stepWorld(
        world,
        { move: { x: 0, z: 0 }, aimAngle: 0, attackPressed: false, autoAttack: false },
        0.05,
      );
    }
    expect(world.boss!.hp).toBeLessThan(bossStartHp);
  });

  it('stress-tests Endless Mode through Night 15+ with unlimited item stacking & companion', () => {
    const world = createInitialWorld({
      isEndless: true,
      loadout: { companionNpcId: 'npc_ash', startingWeaponId: 'weapon_cup' },
    });
    expect(world.runState.isEndless).toBe(true);

    // Stack all 4 upgrades of npc_ash and verify pickUpgradeOffer still allows unlimited duplicates
    world.runState.ownedUpgrades.push('u_1_1', 'u_1_2', 'u_1_3', 'u_1_4', 'u_1_1', 'u_1_1');
    const offer = pickUpgradeOffer(world, 'npc_ash', NPC_UNLOCK_ORDER);
    expect(offer.npcId).toBe('npc_ash');

    // Simulate Night 16 through 300 steps without NaN or crash
    world.runState.currentNight = 16;
    world.godMode = false;
    for (let step = 0; step < 300; step++) {
      if (world.runState.fireLevel < 40) world.runState.fireLevel = 80;
      if (world.runState.hp <= 1) world.runState.hp = 4;
      stepWorld(
        world,
        { move: { x: Math.cos(step * 0.1), z: Math.sin(step * 0.1) }, aimAngle: 0, attackPressed: false, autoAttack: true },
        0.05,
      );
    }

    expect(Number.isNaN(world.runState.fireLevel)).toBe(false);
    expect(Number.isNaN(world.player.pos.x)).toBe(false);
    expect(world.isGameOver).toBe(false);
  });
});
