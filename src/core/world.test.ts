import { describe, expect, it } from 'vitest';
import {
  createInitialWorld,
  isEmberFrenzy,
  performSlash,
  resolveNpcTrade,
  spawnEnemy,
  spawnNpcTrader,
  stepWorld,
} from './world.ts';

describe('core/world graybox simulation', () => {
  it('slashes nearby red enemies, deals knockback, and drops Soul Wood on kill', () => {
    const world = createInitialWorld();
    world.enemies = [];
    world.woods = [];
    world.player.pos = { x: 0, z: 4 };

    const enemy = spawnEnemy(world, 'grunt');
    enemy.pos = { x: 1.5, z: 4 };
    enemy.hp = 20;

    performSlash(world, 0); // Aim east (+X)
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

    // Move near central campfire (within CAMPFIRE_DELIVERY_RADIUS = 2.8)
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
    expect(startHp - enemy.hp).toBeCloseTo(50, 3); // 25 base * 2.0 frenzy
  });

  it('blocks enemies from entering Yellow NPC truce ring and pushes enemies on trade', () => {
    const world = createInitialWorld();
    world.enemies = [];
    spawnNpcTrader(world);
    expect(world.activeNpc).not.toBeNull();

    const npcPos = { ...world.activeNpc!.pos };
    world.player.pos = { ...npcPos };

    // Put an enemy right inside the truce ring; stepWorld should push it outside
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
    expect(world.runState.hp).toBe(startHp); // Protected inside truce ring!

    // Buy upgrade -> deducts fire, records upgrade, despawns NPC, spawns golden shockwave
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
});
