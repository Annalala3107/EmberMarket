import { pickNpcBark, pickRandomReceipt } from '../data/receipts.ts';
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
import { countUpgrade, getUpgradeById, pickUpgradeOffer } from './upgrades.ts';

export function isEmberFrenzy(fireLevel: number): boolean {
  return fireLevel > 0 && fireLevel < EMBER_FRENZY_THRESHOLD;
}

export function getLightRadiusForFire(fireLevel: number, lanternCount = 0): number {
  const ratio = Math.max(0, Math.min(1, fireLevel / 100));
  const base = 4.2 + ratio * 9.8;
  return base * (1 + lanternCount * 0.3);
}

export function createInitialWorld(): GameWorldState {
  const world: GameWorldState = {
    phase: 'COMBAT',
    runState: createInitialRunState(),
    player: createInitialPlayerBody(),
    enemies: [],
    projectiles: [],
    woods: [],
    carryingWoodCount: 0,
    carryingWoodValue: 0,
    activeNpc: null,
    npcBark: null,
    slashes: [],
    shockwaves: [],
    shadowZones: [],
    aimAngle: 0,
    attackCooldown: 0,
    iframeTimer: 0,
    screenShake: 0,
    elapsedTime: 0,
    nightTimer: 0,
    nightDuration: NIGHT_DURATION_SECONDS,
    nightKillsCount: 0,
    receiptState: null,
    enemySpawnTimer: 1.2,
    npcSpawnTimer: 8.0,
    enemySpeedMultiplier: 1.0,
    fireDrainMultiplier: 1.0,
    playerSpeedPenalty: 0,
    dashCooldownBonus: 0,
    smallWoodPenaltyCount: 0,
    woodBlockTimer: 0,
    willpowerCooldown: 0,
    reviveUsed: false,
    skipStreak: 0,
    nightModifiers: {
      rangeMult: 1.0,
      damageMult: 1.0,
      enemySpeedMult: 1.0,
    },
    orbitAngle: 0,
    orbitHitCooldowns: {},
    dashTrailNodes: [],
    killsCount: 0,
    godMode: false,
    isGameOver: false,
    gameOverReason: null,
    bannerText: 'Đêm 1 (Sương Mù Xanh): Bảo vệ Lửa Cam • Đánh Quái Đỏ • Giao dịch NPC Vàng!',
    bannerTimer: 5.0,
    nextEntityId: 1,
  };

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
  let attackTimer = 2.0;

  if (kind === 'thief') {
    hp = 30 + (world.runState.currentNight - 1) * 6;
    speed = 3.6;
    radius = 0.42;
  } else if (kind === 'ranged') {
    hp = 38 + (world.runState.currentNight - 1) * 8;
    speed = 2.15;
    radius = 0.5;
    attackTimer = 1.8;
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
    attackTimer,
    slowTimer: 0,
  };
  world.enemies.push(enemy);
  return enemy;
}

export function spawnEnemyWave(
  world: GameWorldState,
  count: number,
  includeElite = false,
  includeRanged = world.runState.currentNight >= 3,
): void {
  const baseAngle = (world.elapsedTime * 1.37) % (Math.PI * 2);
  for (let i = 0; i < count; i++) {
    const angle = baseAngle + (i / Math.max(1, count)) * Math.PI * 2;
    let kind: EnemyKind = 'grunt';
    if (includeRanged && i % 4 === 2) {
      kind = 'ranged';
    } else if (i % 4 === 3) {
      kind = 'thief';
    }
    spawnEnemy(world, kind, angle);
  }
  if (includeElite) {
    spawnEnemy(world, 'elite', baseAngle + 0.6);
  }
}

export function spawnNpcTrader(
  world: GameWorldState,
  forcedNpcId?: 'solo' | 'npc_ash' | 'npc_shadow',
): void {
  if (world.activeNpc || world.isGameOver || world.phase !== 'COMBAT') return;

  const offer = pickUpgradeOffer(world, forcedNpcId);
  const lanternCount = countUpgrade(world.runState.ownedUpgrades, 'u_0_3');
  const lightR = Math.min(
    11.0,
    Math.max(5.5, getLightRadiusForFire(world.runState.fireLevel, lanternCount) * 0.75),
  );
  const angle = (world.nextEntityId * 1.85) % (Math.PI * 2);
  const pos: Vec2 = {
    x: Math.cos(angle) * lightR,
    z: Math.sin(angle) * lightR,
  };

  world.activeNpc = {
    id: allocId(world),
    npcId: offer.npcId,
    pos,
    truceRadius: NPC_TRUCE_RADIUS,
    timer: NPC_WAIT_DURATION,
    maxTimer: NPC_WAIT_DURATION,
    offer,
    playerInside: false,
  };

  setBanner(
    world,
    `🔔 ${offer.npcName} vừa xuất hiện! Bước vào vòng vàng để xem giao kèo.`,
    4.0,
  );
}

export function triggerShockwave(
  world: GameWorldState,
  origin: Vec2,
  maxRadius = NPC_SHOCKWAVE_RADIUS,
  color: 'gold' | 'fire' | 'crimson' = 'gold',
): void {
  world.shockwaves.push({
    id: allocId(world),
    pos: { ...origin },
    maxRadius,
    timer: 0.36,
    maxTimer: 0.36,
    color,
  });

  if (color === 'gold') {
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
    world.screenShake = Math.max(world.screenShake, 0.24);
  }
}

export function resolveNpcTrade(world: GameWorldState, choice: TradeChoice): boolean {
  const npc = world.activeNpc;
  if (!npc || world.isGameOver) return false;

  const { offer } = npc;

  if (choice === 'BUY') {
    world.runState.fireLevel = Math.max(1, world.runState.fireLevel - offer.fireCost);
    world.runState.totalFireSold += offer.fireCost;
    world.runState.ownedUpgrades.push(offer.id);
    if (offer.npcId !== 'solo') {
      world.runState.npcTradeCount[offer.npcId] =
        (world.runState.npcTradeCount[offer.npcId] ?? 0) + 1;
    }
    world.skipStreak = 0;
    world.npcBark = {
      text: pickNpcBark(offer.npcId, 'BUY', world.nextEntityId),
      pos: { ...npc.pos },
      timer: 2.2,
    };
    setBanner(world, `Đã mua [${offer.name}] (-${offer.fireCost}% Lửa)!`, 3.4);
  } else if (choice === 'BARGAIN') {
    world.runState.ownedUpgrades.push(offer.id);
    if (offer.npcId !== 'solo') {
      world.runState.npcTradeCount[offer.npcId] =
        (world.runState.npcTradeCount[offer.npcId] ?? 0) + 1;
    }
    world.skipStreak = 0;
    applyBargainPenalty(world, offer.bargainPenalty);
    world.npcBark = {
      text: pickNpcBark(offer.npcId, 'BARGAIN', world.nextEntityId),
      pos: { ...npc.pos },
      timer: 2.2,
    };
    setBanner(world, `Mặc cả [${offer.name}]! Bất lợi: ${offer.bargainText}`, 3.8);
  } else {
    world.skipStreak += 1;
    world.npcBark = {
      text: pickNpcBark(offer.npcId, 'LEAVE', world.nextEntityId),
      pos: { ...npc.pos },
      timer: 2.0,
    };
    setBanner(
      world,
      world.skipStreak >= 2
        ? '🔥 Từ chối liên tiếp! Ngọn lửa Độc Hành sắp đáp lời bạn.'
        : `Từ chối ${offer.npcName}. Sóng xung kích đẩy văng quái!`,
      2.8,
    );
  }

  const origin = { ...npc.pos };
  world.activeNpc = null;
  world.npcSpawnTimer = NPC_SPAWN_INTERVAL;
  triggerShockwave(world, origin, NPC_SHOCKWAVE_RADIUS, 'gold');
  return true;
}

function applyBargainPenalty(
  world: GameWorldState,
  penalty: GameWorldState['activeNpc'] extends infer T
    ? T extends { offer: { bargainPenalty: infer P } }
      ? P
      : never
    : never,
): void {
  switch (penalty) {
    case 'spawn_elite':
      spawnEnemy(world, 'elite');
      break;
    case 'spawn_ranged':
      spawnEnemy(world, 'ranged');
      spawnEnemy(world, 'ranged');
      break;
    case 'enemy_haste_night':
      world.nightModifiers.enemySpeedMult *= 1.2;
      break;
    case 'enemy_haste_perm':
      world.enemySpeedMultiplier *= 1.15;
      break;
    case 'fire_drain_perm':
      world.fireDrainMultiplier *= 1.1;
      break;
    case 'range_down_night':
      world.nightModifiers.rangeMult *= 0.85;
      break;
    case 'damage_down_night':
      world.nightModifiers.damageMult *= 0.85;
      break;
    case 'wood_block_20s':
      world.woodBlockTimer = 20.0;
      break;
    case 'small_wood_pickup':
      world.smallWoodPenaltyCount += 1;
      break;
    case 'dash_cd_up':
      world.dashCooldownBonus += 1.5;
      break;
    case 'move_speed_down':
      world.playerSpeedPenalty += 0.1;
      break;
    case 'lose_hp_1':
      world.runState.hp = Math.max(1, world.runState.hp - 1);
      checkWillpowerTrigger(world);
      break;
  }
}

function checkWillpowerTrigger(world: GameWorldState): void {
  if (
    world.runState.hp === 1 &&
    countUpgrade(world.runState.ownedUpgrades, 'u_0_4') > 0 &&
    world.willpowerCooldown <= 0
  ) {
    world.iframeTimer = Math.max(world.iframeTimer, 4.0);
    world.willpowerCooldown = 60.0;
    setBanner(world, '🛡️ Ý Chí Kẻ Trả Nợ kích hoạt: Bất tử 4 giây!', 3.2);
  }
}

export function tryApplyPlayerDamage(world: GameWorldState, dodgeRoll = Math.random()): boolean {
  if (
    world.isGameOver ||
    world.godMode ||
    world.player.dashTimer > 0 ||
    world.iframeTimer > 0 ||
    world.activeNpc?.playerInside
  ) {
    return false;
  }

  // u_2_4: +25% dodge chance during Ember Frenzy
  const needleCount = countUpgrade(world.runState.ownedUpgrades, 'u_2_4');
  if (needleCount > 0 && isEmberFrenzy(world.runState.fireLevel)) {
    const dodgeChance = Math.min(0.65, needleCount * 0.25);
    if (dodgeRoll < dodgeChance) {
      world.iframeTimer = 0.35;
      setBanner(world, '📌 Kim Khâu Tàn Tro: Né đòn hoàn toàn!', 1.8);
      return false;
    }
  }

  world.runState.hp = Math.max(0, world.runState.hp - 1);
  world.iframeTimer = PLAYER_IFRAME_DURATION;
  world.screenShake = Math.max(world.screenShake, 0.32);

  checkWillpowerTrigger(world);

  // u_2_3: Búp Bê Thế Mạng — block 1 fatal hit & revive once per run
  if (
    world.runState.hp <= 0 &&
    countUpgrade(world.runState.ownedUpgrades, 'u_2_3') > 0 &&
    !world.reviveUsed
  ) {
    world.reviveUsed = true;
    world.runState.hp = Math.max(1, Math.ceil(world.runState.maxHp * 0.5));
    world.runState.fireLevel = Math.max(world.runState.fireLevel, 30);
    world.iframeTimer = 2.5;
    triggerShockwave(world, world.player.pos, 7.5, 'gold');
    setBanner(world, '🎎 Búp Bê Thế Mạng vỡ tan! Hồi sinh với 50% Máu & 30% Lửa!', 4.0);
    return true;
  }

  if (world.runState.hp <= 0) {
    world.isGameOver = true;
    world.gameOverReason = 'Kẻ Gác Đèn đã gục ngã (Hết Sinh Lực)!';
  }
  return true;
}

export function tryPlayerDash(world: GameWorldState, moveInput: Vec2): boolean {
  if (world.isGameOver || world.phase !== 'COMBAT') return false;
  const res = triggerDash(world.player, moveInput, world.dashCooldownBonus);
  world.player = res.body;

  // u_2_2: Kéo Cắt Không Gian — Dash spawns a shadow slowing zone for 3s
  if (res.triggered && countUpgrade(world.runState.ownedUpgrades, 'u_2_2') > 0) {
    world.shadowZones.push({
      id: allocId(world),
      pos: { ...world.player.pos },
      radius: 2.8,
      timer: 3.0,
    });
  }
  return res.triggered;
}

export function getComputedPlayerStats(world: GameWorldState) {
  const owned = world.runState.ownedUpgrades;
  const frenzy = isEmberFrenzy(world.runState.fireLevel);

  const frenzyRageCount = countUpgrade(owned, 'u_0_1');
  const dashFireCount = countUpgrade(owned, 'u_0_2');
  const lanternCount = countUpgrade(owned, 'u_0_3');
  const swordCount = countUpgrade(owned, 'u_1_1');
  const explosionCount = countUpgrade(owned, 'u_1_2');
  const orbitCount = countUpgrade(owned, 'u_1_3');
  const shovelCount = countUpgrade(owned, 'u_1_4');

  const frenzyDmgMult = frenzy
    ? frenzyRageCount > 0
      ? 2.5 + (frenzyRageCount - 1) * 0.5
      : EMBER_FRENZY_DMG_MULT
    : 1.0;

  const speedMult =
    Math.max(0.55, 1 - world.playerSpeedPenalty) *
    (frenzy ? EMBER_FRENZY_SPEED_MULT : 1.0);
  const damage =
    BASE_ATTACK_DAMAGE *
    (1 + swordCount * 0.8) *
    world.nightModifiers.damageMult *
    frenzyDmgMult;
  const attackCooldown = BASE_ATTACK_COOLDOWN / (1 + shovelCount * 0.2);
  const attackRange =
    BASE_ATTACK_RANGE * (1 + swordCount * 0.15) * world.nightModifiers.rangeMult;
  const attackArc = BASE_ATTACK_ARC * (swordCount > 0 ? 1.25 : 1.0);
  const knockback =
    BASE_KNOCKBACK *
    (1 + shovelCount * 0.5) *
    (frenzy && frenzyRageCount > 0 ? 1.45 : 1.0);
  const woodPickupRadius =
    WOOD_PICKUP_RADIUS * Math.max(0.45, 1 - world.smallWoodPenaltyCount * 0.25);

  return {
    frenzy,
    speedMult,
    damage,
    attackCooldown,
    attackRange,
    attackArc,
    knockback,
    woodPickupRadius,
    lanternCount,
    swordCount,
    explosionCount,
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
    arcAngle: stats.attackArc,
    timer: 0.16,
    maxTimer: 0.16,
    isFrenzy: stats.frenzy,
  });

  let hitAny = false;
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const enemy = world.enemies[i];
    if (!enemy) continue;
    const dx = enemy.pos.x - world.player.pos.x;
    const dz = enemy.pos.z - world.player.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist <= stats.attackRange + enemy.radius) {
      const angleToEnemy = Math.atan2(dz, dx);
      const angleDiff = normalizeAngleDiff(angleToEnemy, angle);

      if (angleDiff <= stats.attackArc * 0.5 || dist < 0.95) {
        hitAny = true;
        damageEnemyById(world, enemy.id, stats.damage, angleToEnemy, stats.knockback, 0);
      }
    }
  }

  if (hitAny) {
    world.screenShake = Math.max(world.screenShake, 0.14);
    if (stats.swordCount > 0) {
      world.runState.fireLevel = Math.max(1, world.runState.fireLevel - 0.5);
    }
  }
}

function damageEnemyById(
  world: GameWorldState,
  enemyId: number,
  damage: number,
  pushAngle: number,
  knockback: number,
  explosionDepth: number,
): void {
  const idx = world.enemies.findIndex((e) => e.id === enemyId);
  if (idx === -1) return;
  const enemy = world.enemies[idx];

  enemy.hp -= damage;
  enemy.hitFlashTimer = 0.11;
  const kbScale = enemy.kind === 'elite' ? 0.45 : 1.0;
  enemy.knockbackVel.x += Math.cos(pushAngle) * knockback * kbScale;
  enemy.knockbackVel.z += Math.sin(pushAngle) * knockback * kbScale;

  if (enemy.hp <= 0) {
    const deathPos = { ...enemy.pos };
    const dropCount = enemy.kind === 'elite' ? 3 : 1;
    for (let d = 0; d < dropCount; d++) {
      const offsetAngle = (d / dropCount) * Math.PI * 2;
      const offsetDist = dropCount > 1 ? 0.45 : 0;
      world.woods.push({
        id: allocId(world),
        pos: {
          x: deathPos.x + Math.cos(offsetAngle) * offsetDist,
          z: deathPos.z + Math.sin(offsetAngle) * offsetDist,
        },
        value: WOOD_BASE_FIRE_VALUE,
      });
    }

    world.enemies.splice(idx, 1);
    world.killsCount += 1;
    world.nightKillsCount += 1;

    // u_0_3: Đèn Lồng Quá Tải — heal +1% fire every 5 kills
    const lanternCount = countUpgrade(world.runState.ownedUpgrades, 'u_0_3');
    if (lanternCount > 0 && world.killsCount % 5 === 0) {
      world.runState.fireLevel = Math.min(100, world.runState.fireLevel + lanternCount);
    }

    // u_2_1: Chỉ Đỏ Hút Hồn — restore 1 HP every 15 kills
    if (
      countUpgrade(world.runState.ownedUpgrades, 'u_2_1') > 0 &&
      world.killsCount % 15 === 0 &&
      world.runState.hp < world.runState.maxHp
    ) {
      world.runState.hp += 1;
      setBanner(world, '🪡 Chỉ Đỏ Hút Hồn: Hạ 15 quái — Hồi +1 Tim máu!', 2.5);
    }

    // u_1_2: Đạn Tro Nổ — killed enemy explodes dealing AoE damage
    const explosionCount = countUpgrade(world.runState.ownedUpgrades, 'u_1_2');
    if (explosionCount > 0 && explosionDepth < 2) {
      const explosionRadius = 2.6;
      const explosionDamage = 24 * explosionCount;
      triggerShockwave(world, deathPos, explosionRadius, 'crimson');

      const nearbyIds = world.enemies
        .filter((other) => Math.hypot(other.pos.x - deathPos.x, other.pos.z - deathPos.z) <= explosionRadius + other.radius)
        .map((other) => other.id);

      for (const targetId of nearbyIds) {
        const target = world.enemies.find((e) => e.id === targetId);
        if (!target) continue;
        const a = Math.atan2(target.pos.z - deathPos.z, target.pos.x - deathPos.x);
        damageEnemyById(world, targetId, explosionDamage, a, 5.5, explosionDepth + 1);
      }
    }
  }
}

export function enterNightReceipt(world: GameWorldState): void {
  if (world.isGameOver || world.phase === 'NIGHT_RECEIPT') return;
  const entry = pickRandomReceipt(world.runState.currentNight, world.killsCount);
  world.phase = 'NIGHT_RECEIPT';
  world.enemies = [];
  world.projectiles = [];
  world.activeNpc = null;
  world.receiptState = {
    completedNight: world.runState.currentNight,
    timer: 5.0,
    maxTimer: 5.0,
    line: entry.line,
    feeAmount: entry.feeAmount,
    killsThisNight: world.nightKillsCount,
  };
}

export function skipNightReceipt(world: GameWorldState): void {
  if (world.phase !== 'NIGHT_RECEIPT') return;
  world.phase = 'COMBAT';
  world.receiptState = null;
  world.nightTimer = 0;
  world.nightKillsCount = 0;
  world.runState.currentNight += 1;
  world.nightModifiers = {
    rangeMult: 1.0,
    damageMult: 1.0,
    enemySpeedMult: 1.0,
  };

  const night = world.runState.currentNight;
  const phaseTitle =
    night <= 2 ? 'Sương Mù Xanh' : night <= 5 ? 'Mưa Tro Đỏ' : 'Nhật Thực Tím';
  setBanner(world, `🌙 Bắt đầu Đêm ${night} (${phaseTitle})!`, 3.5);
  spawnEnemyWave(world, 2 + Math.min(4, night), night >= 4, night >= 3);
}

export function jumpToNight(world: GameWorldState, targetNight: number): void {
  world.phase = 'COMBAT';
  world.receiptState = null;
  world.runState.currentNight = Math.max(1, targetNight);
  world.nightTimer = 0;
  world.nightKillsCount = 0;
  world.enemies = [];
  world.projectiles = [];
  world.nightModifiers = { rangeMult: 1.0, damageMult: 1.0, enemySpeedMult: 1.0 };
  spawnEnemyWave(world, 3 + Math.min(3, targetNight), targetNight >= 4, targetNight >= 3);
  setBanner(world, `🛠️ Debug: Nhảy tới Đêm ${world.runState.currentNight}!`, 2.5);
}

export function grantUpgradeForDebug(world: GameWorldState, upgradeId: string): boolean {
  const up = getUpgradeById(upgradeId);
  if (!up) return false;
  world.runState.ownedUpgrades.push(up.id);
  setBanner(world, `🛠️ Debug: Nhận [${up.name}]`, 2.2);
  return true;
}

export function stepWorld(world: GameWorldState, input: WorldInput, rawDt: number): void {
  if (world.isGameOver) return;
  const dt = Math.max(0, Math.min(rawDt, 0.05));

  world.elapsedTime += dt;
  world.screenShake = Math.max(0, world.screenShake - dt * 1.4);

  if (world.bannerTimer > 0) {
    world.bannerTimer = Math.max(0, world.bannerTimer - dt);
    if (world.bannerTimer === 0) world.bannerText = null;
  }
  if (world.npcBark) {
    world.npcBark.timer -= dt;
    if (world.npcBark.timer <= 0) world.npcBark = null;
  }

  // Handle 5-second Debt Receipt break between nights
  if (world.phase === 'NIGHT_RECEIPT' && world.receiptState) {
    world.receiptState.timer -= dt;
    if (world.receiptState.timer <= 0) {
      skipNightReceipt(world);
    }
    return;
  }

  world.nightTimer += dt;
  world.aimAngle = input.aimAngle;
  world.attackCooldown = Math.max(0, world.attackCooldown - dt);
  world.iframeTimer = Math.max(0, world.iframeTimer - dt);
  world.woodBlockTimer = Math.max(0, world.woodBlockTimer - dt);
  world.willpowerCooldown = Math.max(0, world.willpowerCooldown - dt);

  if (world.nightTimer >= world.nightDuration) {
    enterNightReceipt(world);
    return;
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

  // 2. Drain Campfire over time
  if (!world.godMode) {
    const nightDrainScale = world.runState.currentNight >= 7 ? 1.3 : 1.0;
    const drain = BASE_FIRE_DRAIN_PER_SEC * world.fireDrainMultiplier * nightDrainScale * dt;
    world.runState.fireLevel = Math.max(0, world.runState.fireLevel - drain);
    if (world.runState.fireLevel <= 0) {
      world.isGameOver = true;
      world.gameOverReason = 'Ngọn lửa ranh giới đã tắt lịm (0% Lửa)!';
      return;
    }
  }

  // 3. NPC Truce Ring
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

  // 4. Player Attack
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

  // 5. Orbiting Fire Cubes (u_1_3) & Dash Fire Trail (u_0_2) & Shadow Zones (u_2_2)
  if (stats.orbitCount > 0) {
    world.orbitAngle += dt * 3.6;
    for (const idStr of Object.keys(world.orbitHitCooldowns)) {
      const id = Number(idStr);
      world.orbitHitCooldowns[id] -= dt;
      if (world.orbitHitCooldowns[id] <= 0) {
        delete world.orbitHitCooldowns[id];
      }
    }
    const orbDist = 2.15;
    for (let o = 0; o < 2; o++) {
      const a = world.orbitAngle + o * Math.PI;
      const ox = world.player.pos.x + Math.cos(a) * orbDist;
      const oz = world.player.pos.z + Math.sin(a) * orbDist;
      for (let i = world.enemies.length - 1; i >= 0; i--) {
        const enemy = world.enemies[i];
        if (!enemy || world.orbitHitCooldowns[enemy.id]) continue;
        if (Math.hypot(enemy.pos.x - ox, enemy.pos.z - oz) <= enemy.radius + 0.45) {
          world.orbitHitCooldowns[enemy.id] = 0.45;
          const pushA = Math.atan2(enemy.pos.z - world.player.pos.z, enemy.pos.x - world.player.pos.x);
          damageEnemyById(world, enemy.id, 18 * stats.orbitCount, pushA, 4.5, 0);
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
      if (!enemy) continue;
      if (Math.hypot(enemy.pos.x - node.pos.x, enemy.pos.z - node.pos.z) <= enemy.radius + 0.55) {
        damageEnemyById(world, enemy.id, 22 * dt, 0, 0, 0);
      }
    }
  }

  for (let z = world.shadowZones.length - 1; z >= 0; z--) {
    const zone = world.shadowZones[z];
    zone.timer -= dt;
    if (zone.timer <= 0) {
      world.shadowZones.splice(z, 1);
      continue;
    }
    for (const enemy of world.enemies) {
      if (Math.hypot(enemy.pos.x - zone.pos.x, enemy.pos.z - zone.pos.z) <= zone.radius + enemy.radius) {
        enemy.slowTimer = Math.max(enemy.slowTimer, 0.25);
      }
    }
  }

  // 6. Periodic Enemy Spawning
  world.enemySpawnTimer -= dt;
  if (world.enemySpawnTimer <= 0 && world.enemies.length < 24) {
    const count = 1 + Math.floor(world.runState.currentNight * 0.55);
    spawnEnemyWave(world, count, false, world.runState.currentNight >= 3);
    world.enemySpawnTimer = Math.max(1.8, 3.6 - world.runState.currentNight * 0.22);
  }

  // 7. Step Enemies AI, Ranged Shooting, Knockback & Collisions
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const enemy = world.enemies[i];
    if (!enemy) continue;
    enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
    enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);

    const targetPos: Vec2 = enemy.kind === 'thief' ? { x: 0, z: 0 } : world.player.pos;
    const dx = targetPos.x - enemy.pos.x;
    const dz = targetPos.z - enemy.pos.z;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 1e-4 ? dx / dist : 0;
    const dirZ = dist > 1e-4 ? dz / dist : 0;

    const slowScale = enemy.slowTimer > 0 ? 0.5 : 1.0;
    const moveSpd =
      enemy.speed * world.enemySpeedMultiplier * world.nightModifiers.enemySpeedMult * slowScale;

    if (enemy.kind === 'ranged') {
      // Kite at ~7.2m and fire dark-red projectiles periodically
      let moveSign = 1;
      if (dist < 5.0) moveSign = -0.6;
      else if (dist <= 8.0) moveSign = 0;

      enemy.pos.x += (dirX * moveSpd * moveSign + enemy.knockbackVel.x) * dt;
      enemy.pos.z += (dirZ * moveSpd * moveSign + enemy.knockbackVel.z) * dt;

      enemy.attackTimer -= dt;
      if (enemy.attackTimer <= 0 && dist <= 13.5 && !playerProtectedByTruce) {
        enemy.attackTimer = 2.4;
        const projSpeed = 7.2;
        world.projectiles.push({
          id: allocId(world),
          pos: { x: enemy.pos.x, z: enemy.pos.z },
          vel: { x: dirX * projSpeed, z: dirZ * projSpeed },
          radius: 0.26,
          damage: 1,
          life: 3.2,
        });
      }
    } else {
      enemy.pos.x += (dirX * moveSpd + enemy.knockbackVel.x) * dt;
      enemy.pos.z += (dirZ * moveSpd + enemy.knockbackVel.z) * dt;
    }

    const kbDecay = Math.exp(-9 * dt);
    enemy.knockbackVel.x *= kbDecay;
    enemy.knockbackVel.z *= kbDecay;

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

    const centerDist = Math.hypot(enemy.pos.x, enemy.pos.z);
    if (centerDist > ARENA_RADIUS - enemy.radius) {
      const s = (ARENA_RADIUS - enemy.radius) / centerDist;
      enemy.pos.x *= s;
      enemy.pos.z *= s;
    }

    if (enemy.kind === 'thief' && centerDist <= CAMPFIRE_COLLISION_RADIUS + enemy.radius + 0.25) {
      if (!world.godMode) {
        world.runState.fireLevel = Math.max(0, world.runState.fireLevel - 8);
      }
      world.screenShake = Math.max(world.screenShake, 0.22);
      setBanner(world, '⚠️ Kẻ Trộm Than vừa hút mất 8% Lửa Trại!', 2.5);
      world.enemies.splice(i, 1);
      if (world.runState.fireLevel <= 0) {
        world.isGameOver = true;
        world.gameOverReason = 'Kẻ Trộm Than đã dập tắt ngọn lửa cuối cùng!';
        return;
      }
      continue;
    }

    if (centerDist < CAMPFIRE_COLLISION_RADIUS + enemy.radius) {
      const nx = centerDist > 1e-4 ? enemy.pos.x / centerDist : 0;
      const nz = centerDist > 1e-4 ? enemy.pos.z / centerDist : 1;
      enemy.pos.x = nx * (CAMPFIRE_COLLISION_RADIUS + enemy.radius);
      enemy.pos.z = nz * (CAMPFIRE_COLLISION_RADIUS + enemy.radius);
    }

    const pDist = Math.hypot(
      enemy.pos.x - world.player.pos.x,
      enemy.pos.z - world.player.pos.z,
    );
    if (pDist <= enemy.radius + PLAYER_RADIUS) {
      const damaged = tryApplyPlayerDamage(world);
      if (damaged) {
        const pushAngle = Math.atan2(
          enemy.pos.z - world.player.pos.z,
          enemy.pos.x - world.player.pos.x,
        );
        enemy.knockbackVel.x += Math.cos(pushAngle) * 8;
        enemy.knockbackVel.z += Math.sin(pushAngle) * 8;
      }
      if (world.isGameOver) return;
    }
  }

  // 8. Step Enemy Projectiles
  for (let p = world.projectiles.length - 1; p >= 0; p--) {
    const proj = world.projectiles[p];
    proj.pos.x += proj.vel.x * dt;
    proj.pos.z += proj.vel.z * dt;
    proj.life -= dt;

    if (proj.life <= 0 || Math.hypot(proj.pos.x, proj.pos.z) > ARENA_RADIUS) {
      world.projectiles.splice(p, 1);
      continue;
    }

    if (
      world.activeNpc &&
      Math.hypot(proj.pos.x - world.activeNpc.pos.x, proj.pos.z - world.activeNpc.pos.z) <=
        world.activeNpc.truceRadius
    ) {
      world.projectiles.splice(p, 1);
      continue;
    }

    if (
      Math.hypot(proj.pos.x - world.player.pos.x, proj.pos.z - world.player.pos.z) <=
      proj.radius + PLAYER_RADIUS
    ) {
      world.projectiles.splice(p, 1);
      tryApplyPlayerDamage(world);
      if (world.isGameOver) return;
    }
  }

  // 9. Soul Wood Magnet Pickup & Campfire Delivery (respects u_0_4 woodBlockTimer)
  if (world.woodBlockTimer <= 0) {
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
  }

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

  // 10. Decay Visual Effects
  for (let i = world.slashes.length - 1; i >= 0; i--) {
    world.slashes[i].timer -= dt;
    if (world.slashes[i].timer <= 0) world.slashes.splice(i, 1);
  }
  for (let i = world.shockwaves.length - 1; i >= 0; i--) {
    world.shockwaves[i].timer -= dt;
    if (world.shockwaves[i].timer <= 0) world.shockwaves.splice(i, 1);
  }
}
