import {
  ARENA_RADIUS,
  BASE_ATTACK_ARC,
  BASE_ATTACK_COOLDOWN,
  BASE_ATTACK_DAMAGE,
  BASE_ATTACK_RANGE,
  BASE_FIRE_DRAIN_PER_SEC,
  BASE_KNOCKBACK,
  CAMPFIRE_COLLISION_RADIUS,
  CAMPFIRE_DELIVERY_RADIUS,
  EMBER_FRENZY_DMG_MULT,
  EMBER_FRENZY_SPEED_MULT,
  EMBER_FRENZY_THRESHOLD,
  NIGHT_DURATION_SECONDS,
  NPC_SHOCKWAVE_RADIUS,
  NPC_SPAWN_INTERVAL,
  NPC_TRUCE_RADIUS,
  NPC_WAIT_DURATION,
  PLAYER_IFRAME_DURATION,
  PLAYER_RADIUS,
  WOOD_BASE_FIRE_VALUE,
  WOOD_PICKUP_RADIUS,
} from './constants.ts';
import {
  createInitialPlayerBody,
  createInitialRunState,
  stepPlayerMovement,
  triggerDash,
} from './movement.ts';
import type {
  EnemyEntity,
  EnemyKind,
  GameWorldState,
  TradeChoice,
  Vec2,
  WorldInput,
} from './types.ts';
import { countUpgrade, GRAYBOX_UPGRADE_POOL } from './upgrades.ts';

export function isEmberFrenzy(fireLevel: number): boolean {
  return fireLevel > 0 && fireLevel < EMBER_FRENZY_THRESHOLD;
}

export function getLightRadiusForFire(fireLevel: number): number {
  const ratio = Math.max(0, Math.min(1, fireLevel / 100));
  return 4.2 + ratio * 9.8; // 4.2m -> 14.0m
}

export function createInitialWorld(): GameWorldState {
  const world: GameWorldState = {
    phase: 'COMBAT',
    runState: createInitialRunState(),
    player: createInitialPlayerBody(),
    enemies: [],
    woods: [],
    carryingWoodCount: 0,
    carryingWoodValue: 0,
    activeNpc: null,
    slashes: [],
    shockwaves: [],
    aimAngle: 0,
    attackCooldown: 0,
    iframeTimer: 0,
    screenShake: 0,
    elapsedTime: 0,
    nightTimer: 0,
    nightDuration: NIGHT_DURATION_SECONDS,
    enemySpawnTimer: 1.2,
    npcSpawnTimer: 8.0, // First yellow NPC spawns early (8s) so user sees trading quickly!
    enemySpeedMultiplier: 1.0,
    fireDrainMultiplier: 1.0,
    orbitAngle: 0,
    orbitHitCooldowns: {},
    dashTrailNodes: [],
    killsCount: 0,
    isGameOver: false,
    gameOverReason: null,
    bannerText: 'Bảo vệ Lửa Cam • Đánh Quái Đỏ • Nhặt Củi Hồn • Giao dịch với NPC Vàng!',
    bannerTimer: 5.0,
    nextEntityId: 1,
  };

  // Spawn 3 starter red enemies right away so the arena immediately feels alive
  spawnEnemyWave(world, 3);
  return world;
}

function allocId(world: GameWorldState): number {
  return world.nextEntityId++;
}

function setBanner(world: GameWorldState, text: string, duration = 3.2): void {
  world.bannerText = text;
  world.bannerTimer = duration;
}

export function spawnEnemy(
  world: GameWorldState,
  kind: EnemyKind,
  angle?: number,
  distance?: number,
): EnemyEntity {
  const spawnAngle = angle ?? ((world.nextEntityId * 2.39996) % (Math.PI * 2));
  const spawnDist = distance ?? ARENA_RADIUS - 1.2;
  const pos: Vec2 = {
    x: Math.cos(spawnAngle) * spawnDist,
    z: Math.sin(spawnAngle) * spawnDist,
  };

  let hp = 45 + (world.runState.currentNight - 1) * 10;
  let speed = 2.65;
  let radius = 0.52;

  if (kind === 'thief') {
    hp = 30 + (world.runState.currentNight - 1) * 6;
    speed = 3.6;
    radius = 0.42;
  } else if (kind === 'elite') {
    hp = 140 + (world.runState.currentNight - 1) * 28;
    speed = 2.25;
    radius = 0.85;
  }

  const enemy: EnemyEntity = {
    id: allocId(world),
    kind,
    pos,
    knockbackVel: { x: 0, z: 0 },
    hp,
    maxHp: hp,
    speed,
    radius,
    hitFlashTimer: 0,
  };
  world.enemies.push(enemy);
  return enemy;
}

export function spawnEnemyWave(world: GameWorldState, count: number, includeElite = false): void {
  const baseAngle = (world.elapsedTime * 1.37) % (Math.PI * 2);
  for (let i = 0; i < count; i++) {
    const angle = baseAngle + (i / Math.max(1, count)) * Math.PI * 2;
    const kind: EnemyKind = i % 4 === 3 ? 'thief' : 'grunt';
    spawnEnemy(world, kind, angle);
  }
  if (includeElite) {
    spawnEnemy(world, 'elite', baseAngle + 0.6);
  }
}

export function spawnNpcTrader(world: GameWorldState): void {
  if (world.activeNpc || world.isGameOver) return;

  const offerIdx = (world.nextEntityId + world.runState.ownedUpgrades.length) % GRAYBOX_UPGRADE_POOL.length;
  const offer = GRAYBOX_UPGRADE_POOL[offerIdx];

  // Place NPC near the edge of current light radius (clamped comfortably inside arena)
  const lightR = Math.min(10.5, Math.max(5.5, getLightRadiusForFire(world.runState.fireLevel) * 0.78));
  const angle = ((world.nextEntityId * 1.85) % (Math.PI * 2));
  const pos: Vec2 = {
    x: Math.cos(angle) * lightR,
    z: Math.sin(angle) * lightR,
  };

  world.activeNpc = {
    id: allocId(world),
    pos,
    truceRadius: NPC_TRUCE_RADIUS,
    timer: NPC_WAIT_DURATION,
    maxTimer: NPC_WAIT_DURATION,
    offer,
    playerInside: false,
  };

  setBanner(world, `🔔 ${offer.npcName} (NPC Vàng) vừa xuất hiện! Bước vào vòng vàng để giao dịch.`, 4.0);
}

export function triggerShockwave(
  world: GameWorldState,
  origin: Vec2,
  maxRadius = NPC_SHOCKWAVE_RADIUS,
  color: 'gold' | 'fire' = 'gold',
): void {
  world.shockwaves.push({
    id: allocId(world),
    pos: { ...origin },
    maxRadius,
    timer: 0.38,
    maxTimer: 0.38,
    color,
  });

  for (const enemy of world.enemies) {
    const dx = enemy.pos.x - origin.x;
    const dz = enemy.pos.z - origin.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= maxRadius) {
      const nx = dist > 1e-4 ? dx / dist : 1;
      const nz = dist > 1e-4 ? dz / dist : 0;
      const strength = 16 * (1 - dist / (maxRadius + 2));
      enemy.knockbackVel.x += nx * strength;
      enemy.knockbackVel.z += nz * strength;
    }
  }

  world.screenShake = Math.max(world.screenShake, 0.25);
}

export function resolveNpcTrade(world: GameWorldState, choice: TradeChoice): boolean {
  const npc = world.activeNpc;
  if (!npc || world.isGameOver) return false;

  const { offer } = npc;

  if (choice === 'BUY') {
    world.runState.fireLevel = Math.max(1, world.runState.fireLevel - offer.fireCost);
    world.runState.totalFireSold += offer.fireCost;
    world.runState.ownedUpgrades.push(offer.id);
    world.runState.npcTradeCount[offer.npcId] = (world.runState.npcTradeCount[offer.npcId] ?? 0) + 1;
    applyImmediateUpgradeEffect(world, offer.id);
    setBanner(world, `Đã mua [${offer.name}] (-${offer.fireCost}% Lửa)! Sóng xung kích đẩy văng quái!`, 3.5);
  } else if (choice === 'BARGAIN') {
    world.runState.ownedUpgrades.push(offer.id);
    world.runState.npcTradeCount[offer.npcId] = (world.runState.npcTradeCount[offer.npcId] ?? 0) + 1;
    applyImmediateUpgradeEffect(world, offer.id);

    if (offer.bargainPenalty === 'spawn_elite') {
      spawnEnemy(world, 'elite');
    } else if (offer.bargainPenalty === 'enemy_haste') {
      world.enemySpeedMultiplier *= 1.15;
    } else if (offer.bargainPenalty === 'fire_drain_up') {
      world.fireDrainMultiplier *= 1.15;
    }
    setBanner(world, `Mặc cả [${offer.name}]! Nhận bất lợi: ${offer.bargainText}`, 3.8);
  } else {
    setBanner(world, `Từ chối giao dịch với ${offer.npcName}. Sóng xung kích mở đường!`, 2.6);
  }

  const origin = { ...npc.pos };
  world.activeNpc = null;
  world.npcSpawnTimer = NPC_SPAWN_INTERVAL;
  triggerShockwave(world, origin, NPC_SHOCKWAVE_RADIUS, 'gold');
  return true;
}

function applyImmediateUpgradeEffect(world: GameWorldState, upgradeId: string): void {
  if (upgradeId === 'u_5_1') {
    world.runState.hp = world.runState.maxHp;
  }
}

export function tryPlayerDash(world: GameWorldState, moveInput: Vec2): boolean {
  if (world.isGameOver) return false;
  const res = triggerDash(world.player, moveInput);
  world.player = res.body;
  return res.triggered;
}

function getComputedPlayerStats(world: GameWorldState) {
  const owned = world.runState.ownedUpgrades;
  const frenzy = isEmberFrenzy(world.runState.fireLevel);

  const swordCount = countUpgrade(owned, 'u_1_1');
  const shovelCount = countUpgrade(owned, 'u_1_4');
  const soulSpeedCount = countUpgrade(owned, 'u_5_1');
  const magnetCount = countUpgrade(owned, 'u_5_2');
  const orbitCount = countUpgrade(owned, 'u_1_3');
  const dashFireCount = countUpgrade(owned, 'u_0_2');

  const speedMult =
    (1 + soulSpeedCount * 0.15) * (frenzy ? EMBER_FRENZY_SPEED_MULT : 1.0);
  const damage =
    BASE_ATTACK_DAMAGE *
    (1 + swordCount * 0.65) *
    (frenzy ? EMBER_FRENZY_DMG_MULT : 1.0);
  const attackCooldown = BASE_ATTACK_COOLDOWN / (1 + shovelCount * 0.3);
  const attackRange = BASE_ATTACK_RANGE * (1 + swordCount * 0.22);
  const knockback = BASE_KNOCKBACK * (1 + shovelCount * 0.65);
  const woodPickupRadius = WOOD_PICKUP_RADIUS * (1 + magnetCount * 0.9);
  const woodValueMult = 1 + magnetCount * 0.25;

  return {
    frenzy,
    speedMult,
    damage,
    attackCooldown,
    attackRange,
    knockback,
    woodPickupRadius,
    woodValueMult,
    swordCount,
    orbitCount,
    dashFireCount,
  };
}

function normalizeAngleDiff(a: number, b: number): number {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff);
}

export function performSlash(world: GameWorldState, angle: number): void {
  const stats = getComputedPlayerStats(world);
  world.attackCooldown = stats.attackCooldown;

  world.slashes.push({
    id: allocId(world),
    pos: { ...world.player.pos },
    angle,
    range: stats.attackRange,
    arcAngle: BASE_ATTACK_ARC,
    timer: 0.16,
    maxTimer: 0.16,
    isFrenzy: stats.frenzy,
  });

  let hitAny = false;
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const enemy = world.enemies[i];
    const dx = enemy.pos.x - world.player.pos.x;
    const dz = enemy.pos.z - world.player.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist <= stats.attackRange + enemy.radius) {
      const angleToEnemy = Math.atan2(dz, dx);
      const angleDiff = normalizeAngleDiff(angleToEnemy, angle);

      // Very close enemies (< 0.95m) are always hit even if slightly beside the player
      if (angleDiff <= BASE_ATTACK_ARC * 0.5 || dist < 0.95) {
        hitAny = true;
        damageEnemy(world, i, stats.damage, angleToEnemy, stats.knockback, stats.woodValueMult);
      }
    }
  }

  if (hitAny) {
    world.screenShake = Math.max(world.screenShake, 0.14);
    if (stats.swordCount > 0) {
      world.runState.fireLevel = Math.max(1, world.runState.fireLevel - 0.35);
    }
  }
}

function damageEnemy(
  world: GameWorldState,
  enemyIndex: number,
  damage: number,
  pushAngle: number,
  knockback: number,
  woodValueMult: number,
): void {
  const enemy = world.enemies[enemyIndex];
  if (!enemy) return;

  enemy.hp -= damage;
  enemy.hitFlashTimer = 0.11;
  const kbScale = enemy.kind === 'elite' ? 0.45 : 1.0;
  enemy.knockbackVel.x += Math.cos(pushAngle) * knockback * kbScale;
  enemy.knockbackVel.z += Math.sin(pushAngle) * knockback * kbScale;

  if (enemy.hp <= 0) {
    const dropCount = enemy.kind === 'elite' ? 3 : 1;
    for (let d = 0; d < dropCount; d++) {
      const offsetAngle = (d / dropCount) * Math.PI * 2;
      const offsetDist = dropCount > 1 ? 0.45 : 0;
      world.woods.push({
        id: allocId(world),
        pos: {
          x: enemy.pos.x + Math.cos(offsetAngle) * offsetDist,
          z: enemy.pos.z + Math.sin(offsetAngle) * offsetDist,
        },
        value: WOOD_BASE_FIRE_VALUE * woodValueMult,
      });
    }
    world.enemies.splice(enemyIndex, 1);
    world.killsCount += 1;
  }
}

export function stepWorld(world: GameWorldState, input: WorldInput, rawDt: number): void {
  if (world.isGameOver) return;
  const dt = Math.max(0, Math.min(rawDt, 0.05));

  world.elapsedTime += dt;
  world.nightTimer += dt;
  world.aimAngle = input.aimAngle;
  world.attackCooldown = Math.max(0, world.attackCooldown - dt);
  world.iframeTimer = Math.max(0, world.iframeTimer - dt);
  world.screenShake = Math.max(0, world.screenShake - dt * 1.4);
  if (world.bannerTimer > 0) {
    world.bannerTimer = Math.max(0, world.bannerTimer - dt);
    if (world.bannerTimer === 0) {
      world.bannerText = null;
    }
  }

  // Advance Night counter smoothly every NIGHT_DURATION_SECONDS
  if (world.nightTimer >= world.nightDuration) {
    world.nightTimer -= world.nightDuration;
    world.runState.currentNight += 1;
    setBanner(
      world,
      `🌙 Bước sang Đêm ${world.runState.currentNight}! Quái đông hơn — giữ vững ngọn lửa!`,
      4.0,
    );
    spawnEnemyWave(world, 2 + Math.min(4, world.runState.currentNight), world.runState.currentNight >= 3);
  }

  const stats = getComputedPlayerStats(world);

  // 1. Step Player Movement
  const wasDashing = world.player.dashTimer > 0;
  world.player = stepPlayerMovement(world.player, input.move, dt, stats.speedMult);

  if (Math.cos(world.aimAngle) >= 0 && !world.player.isMoving) {
    world.player.facingX = 1;
  } else if (Math.cos(world.aimAngle) < 0 && !world.player.isMoving) {
    world.player.facingX = -1;
  }

  // Spawn dash fire trail nodes if player owns u_0_2
  if ((wasDashing || world.player.dashTimer > 0) && stats.dashFireCount > 0) {
    const lastNode = world.dashTrailNodes[world.dashTrailNodes.length - 1];
    const distFromLast = lastNode
      ? Math.hypot(world.player.pos.x - lastNode.pos.x, world.player.pos.z - lastNode.pos.z)
      : 999;
    if (distFromLast > 0.75) {
      world.dashTrailNodes.push({
        id: allocId(world),
        pos: { ...world.player.pos },
        timer: 3.0,
      });
    }
  }

  // 2. Drain Campfire over time (continues even inside NPC truce ring per GDD 3.2!)
  const nightDrainScale = world.runState.currentNight >= 7 ? 1.3 : 1.0;
  const drain = BASE_FIRE_DRAIN_PER_SEC * world.fireDrainMultiplier * nightDrainScale * dt;
  world.runState.fireLevel = Math.max(0, world.runState.fireLevel - drain);
  if (world.runState.fireLevel <= 0) {
    world.isGameOver = true;
    world.gameOverReason = 'Ngọn lửa ranh giới đã tắt lịm (0% Lửa)!';
    return;
  }

  // 3. Check NPC Truce Zone & Timer
  if (world.activeNpc) {
    const distToNpc = Math.hypot(
      world.player.pos.x - world.activeNpc.pos.x,
      world.player.pos.z - world.activeNpc.pos.z,
    );
    world.activeNpc.playerInside = distToNpc <= world.activeNpc.truceRadius;
    world.activeNpc.timer -= dt;
    if (world.activeNpc.timer <= 0) {
      resolveNpcTrade(world, 'LEAVE');
    }
  } else {
    world.npcSpawnTimer -= dt;
    if (world.npcSpawnTimer <= 0) {
      spawnNpcTrader(world);
    }
  }

  const playerProtectedByTruce = Boolean(world.activeNpc?.playerInside);

  // 4. Player Attack (Manual click OR Auto-attack when enemy is near)
  if (world.attackCooldown <= 0 && !playerProtectedByTruce) {
    let shouldSwing = input.attackPressed;
    if (!shouldSwing && input.autoAttack && world.enemies.length > 0) {
      for (const e of world.enemies) {
        const d = Math.hypot(e.pos.x - world.player.pos.x, e.pos.z - world.player.pos.z);
        if (d <= stats.attackRange + e.radius + 0.35) {
          shouldSwing = true;
          break;
        }
      }
    }
    if (shouldSwing) {
      performSlash(world, world.aimAngle);
    }
  }

  // 5. Orbiting Fire Cubes (u_1_3) & Dash Fire Trail (u_0_2)
  if (stats.orbitCount > 0) {
    world.orbitAngle += dt * 3.6;
    for (const idStr of Object.keys(world.orbitHitCooldowns)) {
      const id = Number(idStr);
      world.orbitHitCooldowns[id] -= dt;
      if (world.orbitHitCooldowns[id] <= 0) {
        delete world.orbitHitCooldowns[id];
      }
    }
    const orbCount = 2;
    const orbDist = 2.15;
    for (let o = 0; o < orbCount; o++) {
      const a = world.orbitAngle + o * Math.PI;
      const ox = world.player.pos.x + Math.cos(a) * orbDist;
      const oz = world.player.pos.z + Math.sin(a) * orbDist;
      for (let i = world.enemies.length - 1; i >= 0; i--) {
        const enemy = world.enemies[i];
        if (world.orbitHitCooldowns[enemy.id]) continue;
        if (Math.hypot(enemy.pos.x - ox, enemy.pos.z - oz) <= enemy.radius + 0.45) {
          world.orbitHitCooldowns[enemy.id] = 0.45;
          const pushA = Math.atan2(enemy.pos.z - world.player.pos.z, enemy.pos.x - world.player.pos.x);
          damageEnemy(world, i, 18 * stats.orbitCount, pushA, 4.5, stats.woodValueMult);
        }
      }
    }
  }

  for (let n = world.dashTrailNodes.length - 1; n >= 0; n--) {
    const node = world.dashTrailNodes[n];
    node.timer -= dt;
    if (node.timer <= 0) {
      world.dashTrailNodes.splice(n, 1);
      continue;
    }
    for (let i = world.enemies.length - 1; i >= 0; i--) {
      const enemy = world.enemies[i];
      if (Math.hypot(enemy.pos.x - node.pos.x, enemy.pos.z - node.pos.z) <= enemy.radius + 0.55) {
        enemy.hp -= 22 * dt;
        if (enemy.hp <= 0) {
          damageEnemy(world, i, 1, 0, 0, stats.woodValueMult);
        }
      }
    }
  }

  // 6. Periodic Enemy Spawning
  world.enemySpawnTimer -= dt;
  if (world.enemySpawnTimer <= 0 && world.enemies.length < 24) {
    const count = 1 + Math.floor(world.runState.currentNight * 0.5);
    spawnEnemyWave(world, count, false);
    world.enemySpawnTimer = Math.max(1.8, 3.6 - world.runState.currentNight * 0.22);
  }

  // 7. Step Enemies AI, Knockback, Truce Exclusion & Collisions
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const enemy = world.enemies[i];
    enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);

    // Fire-thief targets the central campfire (0, 0); others chase the player
    const targetPos: Vec2 = enemy.kind === 'thief' ? { x: 0, z: 0 } : world.player.pos;
    const dx = targetPos.x - enemy.pos.x;
    const dz = targetPos.z - enemy.pos.z;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 1e-4 ? dx / dist : 0;
    const dirZ = dist > 1e-4 ? dz / dist : 0;

    const moveSpd = enemy.speed * world.enemySpeedMultiplier;
    enemy.pos.x += (dirX * moveSpd + enemy.knockbackVel.x) * dt;
    enemy.pos.z += (dirZ * moveSpd + enemy.knockbackVel.z) * dt;

    // Decay knockback smoothly
    const kbDecay = Math.exp(-9 * dt);
    enemy.knockbackVel.x *= kbDecay;
    enemy.knockbackVel.z *= kbDecay;

    // Keep enemies outside NPC Yellow Truce Zone when active!
    if (world.activeNpc) {
      const edx = enemy.pos.x - world.activeNpc.pos.x;
      const edz = enemy.pos.z - world.activeNpc.pos.z;
      const edist = Math.hypot(edx, edz);
      const minAllowed = world.activeNpc.truceRadius + enemy.radius;
      if (edist < minAllowed) {
        const nx = edist > 1e-4 ? edx / edist : 1;
        const nz = edist > 1e-4 ? edz / edist : 0;
        enemy.pos.x = world.activeNpc.pos.x + nx * minAllowed;
        enemy.pos.z = world.activeNpc.pos.z + nz * minAllowed;
      }
    }

    // Clamp to arena outer wall
    const centerDist = Math.hypot(enemy.pos.x, enemy.pos.z);
    if (centerDist > ARENA_RADIUS - enemy.radius) {
      const s = (ARENA_RADIUS - enemy.radius) / centerDist;
      enemy.pos.x *= s;
      enemy.pos.z *= s;
    }

    // Fire-thief steals fire if reaching central campfire!
    if (enemy.kind === 'thief' && centerDist <= CAMPFIRE_COLLISION_RADIUS + enemy.radius + 0.25) {
      world.runState.fireLevel = Math.max(0, world.runState.fireLevel - 8);
      world.screenShake = Math.max(world.screenShake, 0.22);
      setBanner(world, '⚠️ Kẻ Trộm Than vừa lao vào hút mất 8% Lửa Trại!', 2.5);
      world.enemies.splice(i, 1);
      if (world.runState.fireLevel <= 0) {
        world.isGameOver = true;
        world.gameOverReason = 'Kẻ Trộm Than đã dập tắt ngọn lửa cuối cùng!';
        return;
      }
      continue;
    }

    // Keep regular enemies from standing inside the fire pit core
    if (centerDist < CAMPFIRE_COLLISION_RADIUS + enemy.radius) {
      const nx = centerDist > 1e-4 ? enemy.pos.x / centerDist : 0;
      const nz = centerDist > 1e-4 ? enemy.pos.z / centerDist : 1;
      enemy.pos.x = nx * (CAMPFIRE_COLLISION_RADIUS + enemy.radius);
      enemy.pos.z = nz * (CAMPFIRE_COLLISION_RADIUS + enemy.radius);
    }

    // Check contact damage against Player (ignored while dashing, i-frame, or inside Truce Circle)
    const pDist = Math.hypot(
      enemy.pos.x - world.player.pos.x,
      enemy.pos.z - world.player.pos.z,
    );
    if (
      pDist <= enemy.radius + PLAYER_RADIUS &&
      !playerProtectedByTruce &&
      world.player.dashTimer <= 0 &&
      world.iframeTimer <= 0
    ) {
      world.runState.hp = Math.max(0, world.runState.hp - 1);
      world.iframeTimer = PLAYER_IFRAME_DURATION;
      world.screenShake = Math.max(world.screenShake, 0.32);

      // Push enemy away slightly on hit
      const pushAngle = Math.atan2(
        enemy.pos.z - world.player.pos.z,
        enemy.pos.x - world.player.pos.x,
      );
      enemy.knockbackVel.x += Math.cos(pushAngle) * 8;
      enemy.knockbackVel.z += Math.sin(pushAngle) * 8;

      if (world.runState.hp <= 0) {
        world.isGameOver = true;
        world.gameOverReason = 'Kẻ Gác Đèn đã gục ngã (Hết 4 Tim máu)!';
        return;
      }
    }
  }

  // 8. Soul Wood Magnet Pickup & Campfire Delivery
  for (let i = world.woods.length - 1; i >= 0; i--) {
    const wood = world.woods[i];
    const dx = world.player.pos.x - wood.pos.x;
    const dz = world.player.pos.z - wood.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist <= 0.65) {
      world.carryingWoodCount += 1;
      world.carryingWoodValue += wood.value;
      world.woods.splice(i, 1);
    } else if (dist <= stats.woodPickupRadius) {
      const pullSpeed = 9.5;
      wood.pos.x += (dx / dist) * pullSpeed * dt;
      wood.pos.z += (dz / dist) * pullSpeed * dt;
    }
  }

  // Deliver carried Soul Wood when player steps close to the central campfire!
  const playerDistToFire = Math.hypot(world.player.pos.x, world.player.pos.z);
  if (world.carryingWoodCount > 0 && playerDistToFire <= CAMPFIRE_DELIVERY_RADIUS) {
    const gained = Math.round(world.carryingWoodValue);
    world.runState.fireLevel = Math.min(100, world.runState.fireLevel + world.carryingWoodValue);
    setBanner(
      world,
      `🔥 Đã ném ${world.carryingWoodCount} Củi Hồn vào đống lửa (+${gained}% Lửa)!`,
      2.2,
    );
    world.carryingWoodCount = 0;
    world.carryingWoodValue = 0;
    triggerShockwave(world, { x: 0, z: 0 }, 3.4, 'fire');
  }

  // 9. Decay Visual Effects
  for (let i = world.slashes.length - 1; i >= 0; i--) {
    world.slashes[i].timer -= dt;
    if (world.slashes[i].timer <= 0) {
      world.slashes.splice(i, 1);
    }
  }
  for (let i = world.shockwaves.length - 1; i >= 0; i--) {
    world.shockwaves[i].timer -= dt;
    if (world.shockwaves[i].timer <= 0) {
      world.shockwaves.splice(i, 1);
    }
  }
}
