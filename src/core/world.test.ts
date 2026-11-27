import { describe, expect, it } from 'vitest';
import {
  createInitialWorld,
  enterNightReceipt,
  isEmberFrenzy,
  performSlash,
  resolveNpcTrade,
  skipNightReceipt,
  spawnEnemy,
  spawnNpcTrader,
  stepWorld,
} from './world.ts';

describe('core/world simulation', () => {
  it('slashes nearby red enemies, deals knockback, and drops Soul Wood on kill', () => {
    const world = createInitialWorld();
    world.enemies = [];
    world.woods = [];
    world.player.pos = { x: 0, z: 4 };

    const enemy = spawnEnemy(world, 'grunt');
    enemy.pos = { x: 1.5, z: 4 };
    enemy.hp = 20;

    performSlash(world, 0);
    expect(world.enemies.length).toBe(0);
    expect(world.killsCount).toBe(1);
    expect(world.woods.length).toBe(1);
  });

  it('picks up Soul Wood and refuels orange campfire when stepping near center', () => {
    const world = createInitialWorld();
    world.enemies = [];
    world.runState.fireLevel = 60;
    world.player.pos = { x: 4, z: 0 };
    world.woods = [{ id: 99, pos: { x: 4.2, z: 0 }, value: 12 }];

    stepWorld(
      world,
      { move: { x: 0, z: 0 }, aimAngle: 0, attackPressed: false, autoAttack: false },
      0.03,
    );
    expect(world.carryingWoodCount).toBe(1);

    world.player.pos = { x: 0, z: 2.2 };
    stepWorld(
      world,
      { move: { x: 0, z: 0 }, aimAngle: 0, attackPressed: false, autoAttack: false },
      0.03,
    );
    expect(world.carryingWoodCount).toBe(0);
    expect(world.runState.fireLevel).toBeGreaterThan(70);
  });

  it('activates Ember Frenzy below 30% fire and doubles slash damage', () => {
    const world = createInitialWorld();
    world.enemies = [];
    world.player.pos = { x: 0, z: 4 };
    world.runState.fireLevel = 25;
    expect(isEmberFrenzy(world.runState.fireLevel)).toBe(true);

    const enemy = spawnEnemy(world, 'elite');
    enemy.pos = { x: 1.6, z: 4 };
    const startHp = enemy.hp;

    performSlash(world, 0);
    expect(startHp - enemy.hp).toBeCloseTo(50, 3);
  });

  it('blocks enemies from entering Yellow NPC truce ring and pushes enemies on trade', () => {
    const world = createInitialWorld();
    world.enemies = [];
    spawnNpcTrader(world, 'npc_ash');
    expect(world.activeNpc).not.toBeNull();

    const npcPos = { ...world.activeNpc!.pos };
    world.player.pos = { ...npcPos };

    const enemy = spawnEnemy(world, 'grunt');
    enemy.pos = { x: npcPos.x + 0.5, z: npcPos.z };
    const startHp = world.runState.hp;

    stepWorld(
      world,
      { move: { x: 0, z: 0 }, aimAngle: 0, attackPressed: false, autoAttack: false },
      0.03,
    );

    const distFromNpc = Math.hypot(enemy.pos.x - npcPos.x, enemy.pos.z - npcPos.z);
    expect(distFromNpc).toBeGreaterThanOrEqual(world.activeNpc!.truceRadius + enemy.radius - 1e-3);
    expect(world.runState.hp).toBe(startHp);

    const startFire = world.runState.fireLevel;
    const cost = world.activeNpc!.offer.fireCost;
    const traded = resolveNpcTrade(world, 'BUY');
    expect(traded).toBe(true);
    expect(world.activeNpc).toBeNull();
    expect(world.runState.fireLevel).toBeCloseTo(startFire - cost, 2);
    expect(world.runState.ownedUpgrades.length).toBe(1);
    expect(world.shockwaves.length).toBeGreaterThan(0);
    expect(Math.hypot(enemy.knockbackVel.x, enemy.knockbackVel.z)).toBeGreaterThan(0);
  });

  it('transitions to 5s NIGHT_RECEIPT after night completes and resets night debuffs on skip', () => {
    const world = createInitialWorld();
    world.nightModifiers.damageMult = 0.85;
    enterNightReceipt(world);

    expect(world.phase).toBe('NIGHT_RECEIPT');
    expect(world.receiptState).not.toBeNull();
    expect(world.receiptState!.completedNight).toBe(1);

    skipNightReceipt(world);
    expect(world.phase).toBe('COMBAT');
    expect(world.runState.currentNight).toBe(2);
    expect(world.nightModifiers.damageMult).toBe(1.0);
  });

  it('spawns ranged enemy that fires projectiles toward player', () => {
    const world = createInitialWorld();
    world.enemies = [];
    world.projectiles = [];
    world.player.pos = { x: 0, z: 4 };

    const ranged = spawnEnemy(world, 'ranged');
    ranged.pos = { x: 6.5, z: 4 };
    ranged.attackTimer = 0.01;

    stepWorld(
      world,
      { move: { x: 0, z: 0 }, aimAngle: 0, attackPressed: false, autoAttack: false },
      0.04,
    );
    expect(world.projectiles.length).toBe(1);
    expect(world.projectiles[0].vel.x).toBeLessThan(0); // Fired west toward player
  });
});
