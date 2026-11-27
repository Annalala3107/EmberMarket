import { describe, expect, it } from 'vitest';
import { resolveEnding } from '../data/contractsAndEndings.ts';
import { loadMetaProgression, type StorageBackend } from './persistence.ts';
import { pickUpgradeOffer } from './upgrades.ts';
import {
  chooseNight6SoloUpgrade,
  createInitialWorld,
  damageBoss,
  enterBossFight,
  enterNight6Contract,
  enterNightReceipt,
  grantUltimateForDebug,
  jumpToNight,
  sellFinalFireToBoss,
  signNight6Contract,
  skipNightReceipt,
  spawnEnemy,
  spawnNpcTrader,
  stepWorld,
  tryActivateUltimate,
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

describe('Day 3 MVP: Night 6 Contract, Ultimates, Night 8 Boss & Endings', () => {
  it('transitions to NIGHT_6_CONTRACT at end of Night 6, pauses fire drain, and ranks NPCs by trade count', () => {
    const world = createInitialWorld();
    world.runState.currentNight = 6;
    world.runState.fireLevel = 64;
    world.runState.npcTradeCount = { npc_shadow: 3, npc_ash: 1 };
    world.nightTimer = world.nightDuration + 0.1;

    stepWorld(
      world,
      { move: { x: 0, z: 0 }, aimAngle: 0, attackPressed: false, autoAttack: false },
      0.03,
    );

    expect(world.phase).toBe('NIGHT_6_CONTRACT');
    expect(world.contractState).not.toBeNull();
    expect(world.contractState!.candidates[0].npcId).toBe('npc_shadow');
    expect(world.enemies.length).toBe(0);

    // Fire drain must stay completely paused while deciding at Night 6
    for (let i = 0; i < 20; i++) {
      stepWorld(
        world,
        { move: { x: 1, z: 0 }, aimAngle: 0, attackPressed: false, autoAttack: false },
        0.05,
      );
    }
    expect(world.runState.fireLevel).toBe(64);
  });

  it('signing Night 6 NPC contract grants Ultimate and enforces Night 7 partner exclusivity', () => {
    const world = createInitialWorld();
    enterNight6Contract(world);

    const signed = signNight6Contract(world, 'npc_ash');
    expect(signed).toBe(true);
    expect(world.phase).toBe('COMBAT');
    expect(world.runState.currentNight).toBe(7);
    expect(world.runState.contractedNPC).toBe('npc_ash');
    expect(world.runState.activeUltimateId).toBe('ult_ash_meteor');

    // Check exclusivity across multiple rolls in Night 7
    for (let i = 0; i < 6; i++) {
      world.nextEntityId += 1;
      const offer = pickUpgradeOffer(world);
      expect(offer.npcId).toBe('npc_ash');
    }
  });

  it('tearing contract (Solo) grants 1 free Set 0 upgrade without draining fire', () => {
    const world = createInitialWorld();
    world.runState.fireLevel = 55;
    enterNight6Contract(world);

    const ok = chooseNight6SoloUpgrade(world, 'u_0_3');
    expect(ok).toBe(true);
    expect(world.runState.contractedNPC).toBeNull();
    expect(world.runState.activeUltimateId).toBeNull();
    expect(world.runState.ownedUpgrades).toContain('u_0_3');
    expect(world.runState.fireLevel).toBe(55);
    expect(world.runState.currentNight).toBe(7);
  });

  it('ult_ash_meteor spawns 5 meteors and one-shots regular enemies on impact', () => {
    const world = createInitialWorld();
    world.enemies = [];
    grantUltimateForDebug(world, 'ult_ash_meteor');

    const g1 = spawnEnemy(world, 'grunt');
    g1.pos = { x: 3, z: 3 };
    const g2 = spawnEnemy(world, 'thief');
    g2.pos = { x: -3, z: 2 };

    const cast = tryActivateUltimate(world);
    expect(cast).toBe(true);
    expect(world.meteors.length).toBe(5);
    expect(world.ultimateCooldown).toBeGreaterThan(20);

    // Step past meteor fall delay (~0.5s)
    for (let i = 0; i < 16; i++) {
      stepWorld(
        world,
        { move: { x: 0, z: 0 }, aimAngle: 0, attackPressed: false, autoAttack: false },
        0.05,
      );
    }

    expect(world.enemies.find((e) => e.id === g1.id)).toBeUndefined();
    expect(world.enemies.find((e) => e.id === g2.id)).toBeUndefined();
  });

  it('ult_shadow_freeze stitches all enemies motionless for 4 seconds', () => {
    const world = createInitialWorld();
    world.enemies = [];
    grantUltimateForDebug(world, 'ult_shadow_freeze');

    const enemy = spawnEnemy(world, 'grunt');
    enemy.pos = { x: 6, z: 0 };
    const startX = enemy.pos.x;

    expect(tryActivateUltimate(world)).toBe(true);
    expect(enemy.freezeTimer).toBeCloseTo(4.0, 2);

    stepWorld(
      world,
      { move: { x: 0, z: 0 }, aimAngle: 0, attackPressed: false, autoAttack: false },
      0.05,
    );
    expect(enemy.pos.x).toBe(startX);
  });

  it('transitions after Night 7 receipt to Night 8 BOSS_FIGHT, triggers Phase 2 + wood drops, and resolves Endings 1, 2, 7, 8, 9', () => {
    const world = createInitialWorld();
    world.runState.currentNight = 7;
    enterNightReceipt(world);
    skipNightReceipt(world);

    expect(world.phase).toBe('BOSS_FIGHT');
    expect(world.runState.currentNight).toBe(8);
    expect(world.boss).not.toBeNull();
    expect(world.boss!.phase).toBe(1);

    const startWoods = world.woods.length;
    // Drop Boss below 50% HP -> Phase 2 + milestone Soul Wood drops
    damageBoss(world, world.boss!.maxHp * 0.55, 0, 0);
    expect(world.boss!.phase).toBe(2);
    expect(world.woods.length).toBeGreaterThan(startWoods);

    // Finish Boss as Solo with totalFireSold <= 250 -> Ending 7 (end_solo)
    damageBoss(world, world.boss!.hp + 50, 0, 0);
    expect(world.phase).toBe('ENDING');
    expect(world.endingResult?.endingId).toBe('end_solo');

    // Verify resolveEnding priority table for Endings 1, 2, 8, 9
    expect(
      resolveEnding({ ...world.runState, contractedNPC: 'npc_ash', soldFinalFireToBoss: false }),
    ).toBe('end_npc_ash');
    expect(
      resolveEnding({ ...world.runState, contractedNPC: 'npc_shadow', soldFinalFireToBoss: false }),
    ).toBe('end_npc_shadow');
    expect(
      resolveEnding({
        ...world.runState,
        contractedNPC: null,
        totalFireSold: 265,
        soldFinalFireToBoss: false,
      }),
    ).toBe('end_greed');

    // Verify Ending 9 (sell 100% final fire near Boss) + persistence save
    const quitWorld = createInitialWorld();
    const mockStore = createMockStorage();
    quitWorld.runState.contractedNPC = 'npc_ash'; // Even if contracted, Ending 9 has highest priority!
    enterBossFight(quitWorld);
    quitWorld.player.pos = { x: quitWorld.boss!.pos.x, z: quitWorld.boss!.pos.z + 2.0 };

    stepWorld(
      quitWorld,
      { move: { x: 0, z: 0 }, aimAngle: 0, attackPressed: false, autoAttack: false },
      0.03,
    );
    expect(quitWorld.canSellFinalFire).toBe(true);

    const sold = sellFinalFireToBoss(quitWorld, mockStore);
    expect(sold).toBe(true);
    expect(quitWorld.phase).toBe('ENDING');
    expect(quitWorld.endingResult?.endingId).toBe('end_quit');
    expect(quitWorld.endingResult?.isNoir).toBe(true);

    const saved = loadMetaProgression(mockStore);
    expect(saved.unlockedEndings).toContain('end_quit');
    expect(saved.runsCompleted).toBe(1);

    // Jumping back to Night 1 via Debug after Ending 9 should cleanly restore fire & clear stale state
    spawnNpcTrader(quitWorld, 'npc_ash');
    jumpToNight(quitWorld, 1);
    expect(quitWorld.phase).toBe('COMBAT');
    expect(quitWorld.runState.fireLevel).toBe(100);
    expect(quitWorld.runState.soldFinalFireToBoss).toBe(false);
    expect(quitWorld.activeNpc).toBeNull();
    expect(quitWorld.endingResult).toBeNull();
  });
});
