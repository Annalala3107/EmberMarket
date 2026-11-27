import { describe, expect, it } from 'vitest';
import { pickUpgradeOffer, UPGRADE_CATALOG } from './upgrades.ts';
import {
  createInitialWorld,
  performSlash,
  resolveNpcTrade,
  spawnEnemy,
  spawnNpcTrader,
  stepWorld,
  tryApplyPlayerDamage,
  tryPlayerDash,
} from './world.ts';

describe('core/upgrades (Sets 0–6 — 28 upgrades)', () => {
  it('defines all 12 base upgrades from GDD Sets 0, 1, and 2 within the 28-item catalog', () => {
    const expectedIds = [
      'u_0_1', 'u_0_2', 'u_0_3', 'u_0_4',
      'u_1_1', 'u_1_2', 'u_1_3', 'u_1_4',
      'u_2_1', 'u_2_2', 'u_2_3', 'u_2_4',
    ];
    for (const id of expectedIds) {
      expect(UPGRADE_CATALOG.some((u) => u.id === id)).toBe(true);
    }
    expect(UPGRADE_CATALOG.length).toBe(28);
  });

  it('u_1_2 triggers AoE explosion on kill and chains damage to nearby enemies', () => {
    const world = createInitialWorld();
    world.enemies = [];
    world.player.pos = { x: 0, z: 4 };
    world.runState.ownedUpgrades.push('u_1_2');

    const primary = spawnEnemy(world, 'grunt');
    primary.pos = { x: 1.5, z: 4 };
    primary.hp = 15;

    const bystander = spawnEnemy(world, 'elite');
    bystander.pos = { x: 2.5, z: 4 }; // Within 2.6m explosion radius, outside if only 1 hit? Actually check HP drop > 25
    const startHp = bystander.hp;

    performSlash(world, 0);
    // Slash (25) + u_1_2 explosion (24) = 49 total damage
    expect(startHp - bystander.hp).toBeCloseTo(49, 2);
  });

  it('u_2_1 restores 1 HP on every 15th kill', () => {
    const world = createInitialWorld();
    world.enemies = [];
    world.player.pos = { x: 0, z: 4 };
    world.runState.hp = 2;
    world.killsCount = 14;
    world.runState.ownedUpgrades.push('u_2_1');

    const target = spawnEnemy(world, 'grunt');
    target.pos = { x: 1.2, z: 4 };
    target.hp = 10;

    performSlash(world, 0);
    expect(world.killsCount).toBe(15);
    expect(world.runState.hp).toBe(3);
  });

  it('u_2_3 revives player once with 50% HP and 30% fire on fatal hit', () => {
    const world = createInitialWorld();
    world.runState.hp = 1;
    world.runState.maxHp = 4;
    world.runState.fireLevel = 12;
    world.runState.ownedUpgrades.push('u_2_3');

    const hit = tryApplyPlayerDamage(world, 0.99);
    expect(hit).toBe(true);
    expect(world.isGameOver).toBe(false);
    expect(world.reviveUsed).toBe(true);
    expect(world.runState.hp).toBe(2); // 50% of 4
    expect(world.runState.fireLevel).toBe(30);
  });

  it('u_2_2 spawns shadow zone on dash that slows nearby enemies', () => {
    const world = createInitialWorld();
    world.enemies = [];
    world.player.pos = { x: 0, z: 4 };
    world.runState.ownedUpgrades.push('u_2_2');

    const enemy = spawnEnemy(world, 'grunt');
    enemy.pos = { x: 0.8, z: 4 };

    const dashed = tryPlayerDash(world, { x: 1, z: 0 });
    expect(dashed).toBe(true);
    expect(world.shadowZones.length).toBe(1);

    stepWorld(
      world,
      { move: { x: 0, z: 0 }, aimAngle: 0, attackPressed: false, autoAttack: false },
      0.04,
    );
    expect(enemy.slowTimer).toBeGreaterThan(0);
  });

  it('surfaces Set 0 Solo upgrades after skipping 2 trades consecutively', () => {
    const world = createInitialWorld();
    spawnNpcTrader(world, 'npc_ash');
    resolveNpcTrade(world, 'LEAVE');
    spawnNpcTrader(world, 'npc_shadow');
    resolveNpcTrade(world, 'LEAVE');

    expect(world.skipStreak).toBe(2);
    const offer = pickUpgradeOffer(world);
    expect(offer.npcId).toBe('solo');
  });
});
