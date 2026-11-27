import {
  ENDING_DEFINITIONS,
  resolveEnding,
  ULTIMATE_BY_NPC,
  ULTIMATE_DEFINITIONS,
} from '../data/contractsAndEndings.ts';
import { pickNpcBark, pickRandomReceipt } from '../data/receipts.ts';
import {
  ARENA_RADIUS,
  BASE_ATTACK_ARC,
  BASE_ATTACK_COOLDOWN,
  BASE_ATTACK_DAMAGE,
  BASE_ATTACK_RANGE,
  BASE_FIRE_DRAIN_PER_SEC,
  BASE_KNOCKBACK,
  BOSS_BASE_SPEED,
  BOSS_MAX_HP,
  BOSS_RADIUS,
  BOSS_SELL_FIRE_RADIUS,
  CAMPFIRE_COLLISION_RADIUS,
  CAMPFIRE_DELIVERY_RADIUS,
  CONTRACT_RING_INTERACT_RADIUS,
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
  SOLO_FIRE_INTERACT_RADIUS,
  WOOD_BASE_FIRE_VALUE,
  WOOD_PICKUP_RADIUS,
} from './constants.ts';
import {
  createInitialPlayerBody,
  createInitialRunState,
  stepPlayerMovement,
  triggerDash,
} from './movement.ts';
import {
  loadMetaProgression,
  recordCompletedEnding,
  recordDiscoveredUpgrade,
  recordEndlessNightProgress,
  type StorageBackend,
} from './persistence.ts';
import type {
  BargainPenaltyKind,
  ContractCandidate,
  EndlessLoadout,
  EnemyEntity,
  EnemyKind,
  GameWorldState,
  PartnerNpcId,
  TradeChoice,
  TraderNpcId,
  UltimateId,
  Vec2,
  WorldInput,
} from './types.ts';
import {
  countUpgrade,
  getSoloUpgrades,
  getUpgradeById,
  pickThreeOtherNpcUpgrades,
  pickUpgradeOffer,
} from './upgrades.ts';

export function isEmberFrenzy(fireLevel: number): boolean {
  return fireLevel > 0 && fireLevel < EMBER_FRENZY_THRESHOLD;
}

export function getLightRadiusForFire(
  fireLevel: number,
  lanternCount = 0,
  lightRadiusPenalty = 0,
  salvationLightTimer = 0,
): number {
  const effectiveFire = salvationLightTimer > 0 ? 100 : fireLevel;
  const ratio = Math.max(0, Math.min(1, effectiveFire / 100));
  const base = 4.2 + ratio * 9.8;
  const penMult = Math.max(0.45, 1 - lightRadiusPenalty);
  return base * (1 + lanternCount * 0.3) * penMult;
}

export function createInitialWorld(options?: {
  isEndless?: boolean;
  loadout?: EndlessLoadout;
}): GameWorldState {
  const runState = createInitialRunState(options);
  const comp = runState.endlessLoadout.companionNpcId;
  const isNoirBag = runState.endlessLoadout.startingWeaponId === 'weapon_unstable_bag';
  const fireDrainMultiplier = isNoirBag ? 1.2 : 1.0;

  const world: GameWorldState = {
    phase: 'COMBAT',
    runState,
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
    meteors: [],
    aimAngle: 0,
    attackCooldown: 0,
    ultimateCooldown: 0,
    ultimateMaxCooldown: 26,
    iframeTimer: 0,
    screenShake: 0,
    elapsedTime: 0,
    nightTimer: 0,
    nightDuration: NIGHT_DURATION_SECONDS,
    nightKillsCount: 0,
    receiptState: null,
    contractState: null,
    pendingRecycleChoices: null,
    boss: null,
    canSellFinalFire: false,
    endingResult: null,
    enemySpawnTimer: 1.2,
    npcSpawnTimer: 8.0,
    enemySpeedMultiplier: 1.0,
    tempEnemyHasteTimer: 0,
    fireDrainMultiplier,
    playerSpeedPenalty: 0,
    dashCooldownBonus: 0,
    dashSpeedMultiplier: 1.0,
    smallWoodPenaltyCount: 0,
    woodBlockTimer: 0,
    willpowerCooldown: 0,
    reviveUsed: false,
    skipStreak: 0,
    nightModifiers: {
      rangeMult: 1.0,
      damageMult: 1.0,
      enemySpeedMult: 1.0,
      playerSpeedMult: 1.0,
      noDash: false,
    },
    gamblerDmgBoostTimer: 0,
    gamblerSpeedBoostTimer: 0,
    gamblerBrickCount: 0,
    gamblerJackpotCount: 0,
    hideHpBar: false,
    doubleNextWave: false,
    enemyDodgeChance: 0,
    nextHitDoubleRisk: false,
    lightRadiusPenalty: 0,
    enemyAttackSpeedMult: 1.0,
    bloodPenBonusDmg: 0,
    noKnockback: false,
    baseDamagePenalty: 0,
    soulShieldCooldown: 0,
    soulShieldReady: false,
    salvationLightTimer: 0,
    crowFlockTimer: 0,
    crowFlockTickTimer: 0,
    crowTalonStacks: 0,
    vultureBuffStacks: 0,
    vultureBuffTimer: 0,
    extraDamageRiskChance: 0,
    skipNextReceiptFlag: false,
    companionPos: comp === 'npc_ash' || comp === 'npc_shadow' || comp === 'npc_soul' ? { x: 1.8, z: -1.4 } : { x: -1.4, z: 3.5 },
    companionActionTimer: comp === 'npc_ash' ? 6.0 : comp === 'npc_shadow' ? 8.0 : comp === 'npc_gambler' ? 10.0 : 2.5,
    companionAtkBoostTimer: 0,
    companionShieldCooldown: 0,
    companionShieldReady: comp === 'npc_soul',
    orbitAngle: 0,
    orbitHitCooldowns: {},
    dashTrailNodes: [],
    killsCount: 0,
    godMode: false,
    isGameOver: false,
    gameOverReason: null,
    bannerText: runState.isEndless
      ? `♾️ CHẾ ĐỘ BẤT TẬN — Đêm 1! Stack đồ không giới hạn & Đánh Boss mỗi 8 đêm.`
      : 'Đêm 1 (Sương Mù Xanh): Bảo vệ Lửa Cam • Đánh Quái Đỏ • Giao dịch NPC Vàng!',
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

  const nightScale = world.runState.currentNight - 1;
  let hp = 45 + nightScale * 10;
  let speed = 2.65;
  let radius = 0.52;
  let attackTimer = 2.0;

  if (kind === 'thief') {
    hp = 30 + nightScale * 6;
    speed = 3.6;
    radius = 0.42;
  } else if (kind === 'ranged') {
    hp = 38 + nightScale * 8;
    speed = 2.15;
    radius = 0.5;
    attackTimer = 1.8;
  } else if (kind === 'stealth') {
    hp = 36 + nightScale * 7;
    speed = 3.35;
    radius = 0.46;
  } else if (kind === 'elite') {
    hp = 140 + nightScale * 28;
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
    freezeTimer: 0,
    stealthPhase: (world.nextEntityId * 0.9) % (Math.PI * 2),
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
  const actualCount = world.doubleNextWave ? count * 2 : count;
  world.doubleNextWave = false;
  const baseAngle = (world.elapsedTime * 1.37) % (Math.PI * 2);
  for (let i = 0; i < actualCount; i++) {
    const angle = baseAngle + (i / Math.max(1, actualCount)) * Math.PI * 2;
    let kind: EnemyKind = 'grunt';
    if (includeRanged && i % 4 === 2) {
      kind = 'ranged';
    } else if (i % 4 === 3) {
      kind = 'thief';
    } else if (world.runState.currentNight >= 5 && i % 7 === 5) {
      kind = 'stealth';
    }
    spawnEnemy(world, kind, angle);
  }
  if (includeElite) {
    spawnEnemy(world, 'elite', baseAngle + 0.6);
  }
}

export function spawnNpcTrader(
  world: GameWorldState,
  forcedNpcId?: TraderNpcId,
  unlockedNpcsOverride?: PartnerNpcId[],
): void {
  if (world.activeNpc || world.isGameOver || world.phase !== 'COMBAT') return;

  const offer = pickUpgradeOffer(world, forcedNpcId, unlockedNpcsOverride);
  const lanternCount = countUpgrade(world.runState.ownedUpgrades, 'u_0_3');
  const lightR = Math.min(
    11.0,
    Math.max(
      5.5,
      getLightRadiusForFire(
        world.runState.fireLevel,
        lanternCount,
        world.lightRadiusPenalty,
        world.salvationLightTimer,
      ) * 0.75,
    ),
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
  color: 'gold' | 'fire' | 'crimson' | 'purple' = 'gold',
): void {
  world.shockwaves.push({
    id: allocId(world),
    pos: { ...origin },
    maxRadius,
    timer: 0.38,
    maxTimer: 0.38,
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

export function onAcquireUpgrade(
  world: GameWorldState,
  upgradeId: string,
  rngRoll = Math.random(),
): string | null {
  recordDiscoveredUpgrade(upgradeId);

  switch (upgradeId) {
    case 'u_3_1': {
      if (rngRoll < 0.5) {
        world.gamblerJackpotCount += 1;
        return '🎁 Hộp Mù nổ CỰC PHẨM (+100% Sát thương)!';
      }
      world.gamblerBrickCount += 1;
      return '🧱 Hộp Mù ra CỤC GẠCH (+1 ST, -5% tốc chạy)!';
    }
    case 'u_3_4':
      world.hideHpBar = true;
      return '🃏 Đã nhận Gói Nợ May Rủi (+50% ST, +30% tốc đánh, ẩn thanh máu)!';
    case 'u_4_1':
      world.fireDrainMultiplier *= 1.25;
      return '💳 Thẻ Tín Dụng Ma: 0% Lửa, +40% ST, lửa cạn nhanh +25%!';
    case 'u_4_2': {
      const excessHearts = Math.max(0, world.runState.hp - 1);
      if (excessHearts > 0) {
        world.runState.hp = 1;
        world.runState.fireLevel = Math.min(100, world.runState.fireLevel + excessHearts * 25);
      }
      world.iframeTimer = Math.max(world.iframeTimer, 3.0);
      return `📜 Đánh Tráo ${excessHearts} Tim dư thành +${excessHearts * 25}% Lửa!`;
    }
    case 'u_4_4': {
      world.fireDrainMultiplier *= 1.15;
      const extras = pickThreeOtherNpcUpgrades('npc_notary', world.nextEntityId + 3).slice(0, 2);
      for (const extra of extras) {
        world.runState.ownedUpgrades.push(extra.id);
        onAcquireUpgrade(world, extra.id, rngRoll);
      }
      return `🧾 Thế Chấp: Nhận thêm ${extras.map((e) => e.name).join(' & ')}!`;
    }
    case 'u_5_1':
      world.runState.hp = world.runState.maxHp;
      return '🤍 Ơn Nghĩa Linh Hồn: Hồi đầy Tim máu & +10% tốc chạy!';
    case 'u_5_3':
      world.soulShieldReady = true;
      world.soulShieldCooldown = 0;
      return '🔰 Lá Chắn Vong Linh: Sẵn sàng chặn 1 đòn (CD 20s)!';
    case 'u_5_4':
      world.fireDrainMultiplier *= 0.85;
      return '🕯️ Lửa Sưởi Ấm: Giảm 15% tốc độ tắt lửa & hồi 1 Tim mỗi đêm!';
    case 'u_6_1': {
      const idxToRecycle = world.runState.ownedUpgrades.findIndex((id) => id !== 'u_6_1');
      if (idxToRecycle !== -1) {
        world.runState.ownedUpgrades.splice(idxToRecycle, 1);
      }
      world.runState.fireLevel = Math.min(100, world.runState.fireLevel + 60);
      return '♻️ Thanh Lý Tài Sản: Hủy 1 đồ cũ ➔ +60% Lửa & +20% ST vĩnh viễn!';
    }
    case 'u_6_4': {
      const idxToRecycle = world.runState.ownedUpgrades.findIndex((id) => id !== 'u_6_4');
      if (idxToRecycle !== -1) {
        world.runState.ownedUpgrades.splice(idxToRecycle, 1);
      }
      world.pendingRecycleChoices = pickThreeOtherNpcUpgrades('npc_crow', world.nextEntityId + 11);
      return '🗃️ Đống Tro Tàn Đổi Đời: Chọn miễn phí 1 trong 3 nâng cấp!';
    }
    default:
      return null;
  }
}

export function resolvePendingRecycleChoice(world: GameWorldState, upgradeId: string): boolean {
  if (!world.pendingRecycleChoices) return false;
  const chosen = world.pendingRecycleChoices.find((u) => u.id === upgradeId);
  if (!chosen) return false;
  world.runState.ownedUpgrades.push(chosen.id);
  world.pendingRecycleChoices = null;
  const msg = onAcquireUpgrade(world, chosen.id);
  setBanner(world, msg ?? `🗃️ Đã đổi lấy [${chosen.icon} ${chosen.name}] miễn phí!`, 3.6);
  return true;
}

export function resolveNpcTrade(
  world: GameWorldState,
  choice: TradeChoice,
  rngRoll = Math.random(),
): boolean {
  const npc = world.activeNpc;
  if (!npc || world.isGameOver) return false;

  const { offer } = npc;

  if (choice === 'BUY') {
    if (offer.requiresRecycle && world.runState.ownedUpgrades.length === 0) {
      setBanner(world, '⚠️ Chưa có đồ cũ để thanh lý! Hãy Mặc Cả hoặc Bỏ Đi.', 3.0);
      return false;
    }
    world.runState.fireLevel = Math.max(1, world.runState.fireLevel - offer.fireCost);
    world.runState.totalFireSold += offer.fireCost;
    world.runState.ownedUpgrades.push(offer.id);
    if (offer.npcId !== 'solo') {
      world.runState.npcTradeCount[offer.npcId] =
        (world.runState.npcTradeCount[offer.npcId] ?? 0) + 1;
    }
    world.skipStreak = 0;
    const specialNote = onAcquireUpgrade(world, offer.id, rngRoll);
    world.npcBark = {
      text: pickNpcBark(offer.npcId, 'BUY', world.nextEntityId),
      pos: { ...npc.pos },
      timer: 2.2,
    };
    setBanner(
      world,
      specialNote ?? `Đã mua [${offer.name}] (-${offer.fireCost}% Lửa)!`,
      3.5,
    );
  } else if (choice === 'BARGAIN') {
    world.runState.ownedUpgrades.push(offer.id);
    if (offer.npcId !== 'solo') {
      world.runState.npcTradeCount[offer.npcId] =
        (world.runState.npcTradeCount[offer.npcId] ?? 0) + 1;
    }
    world.skipStreak = 0;
    const specialNote = onAcquireUpgrade(world, offer.id, rngRoll);
    applyBargainPenalty(world, offer.bargainPenalty);
    world.npcBark = {
      text: pickNpcBark(offer.npcId, 'BARGAIN', world.nextEntityId),
      pos: { ...npc.pos },
      timer: 2.2,
    };
    setBanner(
      world,
      specialNote
        ? `${specialNote} (Bất lợi: ${offer.bargainText})`
        : `Mặc cả [${offer.name}]! Bất lợi: ${offer.bargainText}`,
      3.8,
    );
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

function applyBargainPenalty(world: GameWorldState, penalty: BargainPenaltyKind): void {
  switch (penalty) {
    case 'spawn_elite':
      spawnEnemy(world, 'elite');
      break;
    case 'spawn_ranged':
      spawnEnemy(world, 'ranged');
      spawnEnemy(world, 'ranged');
      break;
    case 'spawn_stealth':
      spawnEnemy(world, 'stealth');
      spawnEnemy(world, 'stealth');
      break;
    case 'enemy_haste_night':
      world.nightModifiers.enemySpeedMult *= 1.2;
      break;
    case 'enemy_haste_perm':
      world.enemySpeedMultiplier *= 1.15;
      break;
    case 'enemy_haste_30s':
      world.tempEnemyHasteTimer = 30.0;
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
    case 'move_speed_down_night':
      world.nightModifiers.playerSpeedMult *= 0.9;
      break;
    case 'lose_hp_1':
      world.runState.hp = Math.max(1, world.runState.hp - 1);
      checkWillpowerTrigger(world);
      break;
    case 'double_next_wave':
      world.doubleNextWave = true;
      break;
    case 'enemy_dodge_10':
      world.enemyDodgeChance = Math.min(0.45, world.enemyDodgeChance + 0.1);
      break;
    case 'next_hit_double_50':
      world.nextHitDoubleRisk = true;
      break;
    case 'light_down_20':
      world.lightRadiusPenalty = Math.min(0.5, world.lightRadiusPenalty + 0.2);
      break;
    case 'light_down_15':
      world.lightRadiusPenalty = Math.min(0.5, world.lightRadiusPenalty + 0.15);
      break;
    case 'max_hp_down_1':
      world.runState.maxHp = Math.max(1, world.runState.maxHp - 1);
      world.runState.hp = Math.min(world.runState.hp, world.runState.maxHp);
      break;
    case 'enemy_attack_fast_20':
      world.enemyAttackSpeedMult *= 1.2;
      break;
    case 'no_dash_night':
      world.nightModifiers.noDash = true;
      break;
    case 'no_knockback':
      world.noKnockback = true;
      break;
    case 'base_dmg_down_10':
      world.baseDamagePenalty = Math.min(0.45, world.baseDamagePenalty + 0.1);
      break;
    case 'dash_speed_down_15':
      world.dashSpeedMultiplier *= 0.85;
      break;
    case 'vuln_extra_10':
      world.extraDamageRiskChance = Math.min(0.5, world.extraDamageRiskChance + 0.1);
      break;
    case 'skip_next_receipt':
      world.skipNextReceiptFlag = true;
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
    world.phase === 'ENDING' ||
    world.phase === 'NIGHT_6_CONTRACT' ||
    world.godMode ||
    world.player.dashTimer > 0 ||
    world.iframeTimer > 0 ||
    world.activeNpc?.playerInside
  ) {
    return false;
  }

  // u_5_3: Lá Chắn Vong Linh blocks 1 full hit (CD 20s)
  if (world.soulShieldReady && countUpgrade(world.runState.ownedUpgrades, 'u_5_3') > 0) {
    world.soulShieldReady = false;
    world.soulShieldCooldown = 20.0;
    world.iframeTimer = 0.6;
    triggerShockwave(world, world.player.pos, 4.2, 'purple');
    setBanner(world, '🔰 Lá Chắn Vong Linh chặn hoàn toàn đòn đánh!', 2.2);
    return false;
  }

  // Endless Companion: npc_soul blocks 1 hit every 12s
  if (
    world.runState.isEndless &&
    world.runState.endlessLoadout.companionNpcId === 'npc_soul' &&
    world.companionShieldReady
  ) {
    world.companionShieldReady = false;
    world.companionShieldCooldown = 12.0;
    world.iframeTimer = 0.6;
    triggerShockwave(world, world.player.pos, 4.0, 'gold');
    setBanner(world, '🤍 Trợ Thủ Linh Hồn chặn giúp 1 đòn đánh!', 2.2);
    return false;
  }

  // u_3_3: Đồng Xu Hai Mặt — 50% dodge + +50% speed for 2s
  if (countUpgrade(world.runState.ownedUpgrades, 'u_3_3') > 0 && dodgeRoll < 0.5) {
    world.iframeTimer = 0.45;
    world.gamblerSpeedBoostTimer = 2.0;
    setBanner(world, '🪙 Đồng Xu Hai Mặt: Né đòn & +50% Tốc chạy 2s!', 2.0);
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

  let hpLost = 1;
  if (world.nextHitDoubleRisk) {
    world.nextHitDoubleRisk = false;
    if (dodgeRoll >= 0.5) {
      hpLost = 2;
      setBanner(world, '🪙 Xui xẻo! Bất lợi Đồng Xu: Mất 2 Tim máu!', 2.4);
    }
  } else if (world.extraDamageRiskChance > 0 && dodgeRoll < world.extraDamageRiskChance) {
    hpLost = 2;
  }

  world.runState.hp = Math.max(0, world.runState.hp - hpLost);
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
  if (
    world.isGameOver ||
    world.nightModifiers.noDash ||
    (world.phase !== 'COMBAT' &&
      world.phase !== 'BOSS_FIGHT' &&
      world.phase !== 'NIGHT_6_CONTRACT')
  ) {
    return false;
  }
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
  const weapon = world.runState.endlessLoadout.startingWeaponId;

  const frenzyRageCount = countUpgrade(owned, 'u_0_1');
  const dashFireCount = countUpgrade(owned, 'u_0_2');
  const lanternCount = countUpgrade(owned, 'u_0_3');
  const swordCount = countUpgrade(owned, 'u_1_1');
  const explosionCount = countUpgrade(owned, 'u_1_2');
  const orbitCount = countUpgrade(owned, 'u_1_3');
  const shovelCount = countUpgrade(owned, 'u_1_4');
  const debtPackCount = countUpgrade(owned, 'u_3_4');
  const creditCardCount = countUpgrade(owned, 'u_4_1');
  const soulGraceCount = countUpgrade(owned, 'u_5_1');
  const soulWispCount = countUpgrade(owned, 'u_5_2');
  const crowLiquidateCount = countUpgrade(owned, 'u_6_1');
  const vultureWingCount = countUpgrade(owned, 'u_6_3');

  let frenzyDmgMult = 1.0;
  if (frenzy) {
    frenzyDmgMult =
      frenzyRageCount > 0 ? 2.5 + (frenzyRageCount - 1) * 0.5 : EMBER_FRENZY_DMG_MULT;
    if (weapon === 'weapon_noir_frenzy') {
      frenzyDmgMult += 0.25;
    }
  }

  const speedMult =
    Math.max(0.5, 1 - world.playerSpeedPenalty - world.gamblerBrickCount * 0.05) *
    (1 + soulGraceCount * 0.1 + vultureWingCount * 0.2) *
    world.nightModifiers.playerSpeedMult *
    (world.gamblerSpeedBoostTimer > 0 ? 1.5 : 1.0) *
    (frenzy ? EMBER_FRENZY_SPEED_MULT : 1.0);

  const gamblerWheelMult = world.gamblerDmgBoostTimer > 0 ? 3.0 : 1.0;
  const weaponDmgMult = weapon === 'weapon_unstable_bag' ? 1.55 : 1.0;

  const damageMult =
    (1 +
      swordCount * 0.8 +
      world.gamblerJackpotCount * 1.0 +
      debtPackCount * 0.5 +
      creditCardCount * 0.4 +
      world.bloodPenBonusDmg +
      crowLiquidateCount * 0.2 +
      world.vultureBuffStacks * 0.02 -
      world.baseDamagePenalty) *
    weaponDmgMult *
    world.nightModifiers.damageMult *
    frenzyDmgMult *
    gamblerWheelMult;

  const damage = Math.max(5, BASE_ATTACK_DAMAGE * damageMult + world.gamblerBrickCount);

  const atkSpeedBonus =
    shovelCount * 0.2 +
    debtPackCount * 0.3 +
    creditCardCount * 0.3 +
    world.crowTalonStacks * 0.15 +
    (world.companionAtkBoostTimer > 0 ? 0.5 : 0);

  const attackCooldown = BASE_ATTACK_COOLDOWN / Math.max(0.4, 1 + atkSpeedBonus);
  const attackRange =
    BASE_ATTACK_RANGE * (1 + swordCount * 0.15) * world.nightModifiers.rangeMult;
  const attackArc = BASE_ATTACK_ARC * (swordCount > 0 ? 1.25 : 1.0);
  const knockback = world.noKnockback
    ? 0
    : BASE_KNOCKBACK *
      (1 + shovelCount * 0.5) *
      (weapon === 'weapon_cup' ? 1.8 : 1.0) *
      (frenzy && frenzyRageCount > 0 ? 1.45 : 1.0);

  const notaryCompanionMult =
    world.runState.isEndless && world.runState.endlessLoadout.companionNpcId === 'npc_notary'
      ? 2.2
      : 1.0;
  const woodPickupRadius =
    WOOD_PICKUP_RADIUS *
    Math.max(0.45, 1 - world.smallWoodPenaltyCount * 0.25) *
    (soulWispCount > 0 ? 2.6 : 1.0) *
    notaryCompanionMult;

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

export function performSlash(world: GameWorldState, angle: number, roll = Math.random()): void {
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
        if (world.enemyDodgeChance > 0 && roll < world.enemyDodgeChance) {
          continue;
        }
        hitAny = true;
        damageEnemyById(world, enemy.id, stats.damage, angleToEnemy, stats.knockback, 0);
      }
    }
  }

  if (world.boss) {
    const bdx = world.boss.pos.x - world.player.pos.x;
    const bdz = world.boss.pos.z - world.player.pos.z;
    const bdist = Math.hypot(bdx, bdz);
    if (bdist <= stats.attackRange + world.boss.radius) {
      const angleToBoss = Math.atan2(bdz, bdx);
      const angleDiff = normalizeAngleDiff(angleToBoss, angle);
      if (angleDiff <= stats.attackArc * 0.5 || bdist < 1.35) {
        hitAny = true;
        damageBoss(world, stats.damage, angleToBoss, stats.knockback * 0.22);
      }
    }
  }

  if (hitAny) {
    world.screenShake = Math.max(world.screenShake, 0.14);
    if (stats.swordCount > 0) {
      world.runState.fireLevel = Math.max(1, world.runState.fireLevel - 0.5);
    }
    if (countUpgrade(world.runState.ownedUpgrades, 'u_6_2') > 0 && roll < 0.2) {
      world.crowTalonStacks = Math.min(4, world.crowTalonStacks + 1);
    }
  }
}

export function damageBoss(
  world: GameWorldState,
  damage: number,
  pushAngle: number,
  knockback: number,
): void {
  const boss = world.boss;
  if (!boss || world.endingResult) return;

  boss.hp -= damage;
  boss.hitFlashTimer = 0.11;
  boss.knockbackVel.x += Math.cos(pushAngle) * knockback;
  boss.knockbackVel.z += Math.sin(pushAngle) * knockback;

  if (boss.phase === 1 && boss.hp > 0 && boss.hp <= boss.maxHp * 0.5) {
    boss.phase = 2;
    boss.intent = 'BARRAGE';
    boss.intentTimer = 0.35;
    triggerShockwave(world, boss.pos, 9.5, 'purple');
    world.screenShake = Math.max(world.screenShake, 0.36);
    setBanner(world, '⚡ THANH TRA NỢ NỔI ĐIÊN (PHASE 2): Kiểm Toán Khẩn Cấp!', 3.8);
  }

  while (boss.hp > 0 && boss.hp / boss.maxHp <= boss.nextWoodThresholdPct) {
    for (let k = 0; k < 2; k++) {
      const a = k * Math.PI + boss.nextWoodThresholdPct * 5;
      world.woods.push({
        id: allocId(world),
        pos: {
          x: boss.pos.x + Math.cos(a) * 1.3,
          z: boss.pos.z + Math.sin(a) * 1.3,
        },
        value: WOOD_BASE_FIRE_VALUE + 2,
      });
    }
    boss.nextWoodThresholdPct -= 0.2;
  }

  if (boss.hp <= 0) {
    const deathPos = { ...boss.pos };
    world.boss = null;
    world.canSellFinalFire = false;
    world.killsCount += 1;
    world.nightKillsCount += 1;
    triggerShockwave(world, deathPos, 12.0, 'gold');
    world.screenShake = 0.45;

    if (world.runState.isEndless) {
      // Endless Boss defeated -> reward fire & advance to next Endless Night
      world.runState.fireLevel = Math.min(100, world.runState.fireLevel + 35);
      world.runState.currentNight += 1;
      recordEndlessNightProgress(world.runState.currentNight);
      world.phase = 'COMBAT';
      world.nightTimer = 0;
      world.nightKillsCount = 0;
      setBanner(
        world,
        `🏆 Hạ Thanh Tra Bất Tận! +35% Lửa — Tiến vào Đêm ${world.runState.currentNight}!`,
        4.0,
      );
      spawnEnemyWave(world, 4 + Math.min(6, Math.floor(world.runState.currentNight / 2)), true, true);
      return;
    }

    completeRunWithEnding(world);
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

    // u_4_3: Bút Ký Bằng Máu — killing Elite grants +10% perm DMG & drains 5% fire
    if (enemy.kind === 'elite' && countUpgrade(world.runState.ownedUpgrades, 'u_4_3') > 0) {
      world.bloodPenBonusDmg += 0.1;
      world.runState.fireLevel = Math.max(1, world.runState.fireLevel - 5);
    }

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
        .filter(
          (other) =>
            Math.hypot(other.pos.x - deathPos.x, other.pos.z - deathPos.z) <=
            explosionRadius + other.radius,
        )
        .map((other) => other.id);

      for (const targetId of nearbyIds) {
        const target = world.enemies.find((e) => e.id === targetId);
        if (!target) continue;
        const a = Math.atan2(target.pos.z - deathPos.z, target.pos.x - deathPos.x);
        damageEnemyById(world, targetId, explosionDamage, a, 5.5, explosionDepth + 1);
      }

      if (
        world.boss &&
        Math.hypot(world.boss.pos.x - deathPos.x, world.boss.pos.z - deathPos.z) <=
          explosionRadius + world.boss.radius
      ) {
        const ba = Math.atan2(world.boss.pos.z - deathPos.z, world.boss.pos.x - deathPos.x);
        damageBoss(world, explosionDamage, ba, 2.0);
      }
    }
  }
}

// ============================================================================
// NIGHT 6 EXCLUSIVE CONTRACT (TOP 3 UNLOCKED NPCS), 6 ULTIMATES, BOSS & ENDINGS
// ============================================================================

export function enterNight6Contract(
  world: GameWorldState,
  unlockedNpcsOverride?: PartnerNpcId[],
): void {
  if (world.isGameOver) return;

  world.phase = 'NIGHT_6_CONTRACT';
  world.runState.currentNight = 6;
  world.enemies = [];
  world.projectiles = [];
  world.meteors = [];
  world.activeNpc = null;
  world.receiptState = null;
  world.boss = null;
  world.canSellFinalFire = false;

  const metaUnlocked =
    unlockedNpcsOverride && unlockedNpcsOverride.length > 0
      ? [...unlockedNpcsOverride]
      : [...loadMetaProgression().unlockedNpcs];

  metaUnlocked.sort(
    (a, b) => (world.runState.npcTradeCount[b] ?? 0) - (world.runState.npcTradeCount[a] ?? 0),
  );
  const topPool = metaUnlocked.slice(0, 3);

  const positions: Vec2[] =
    topPool.length >= 3
      ? [
          { x: -5.2, z: -3.2 },
          { x: 0, z: -5.6 },
          { x: 5.2, z: -3.2 },
        ]
      : [
          { x: -4.8, z: -3.6 },
          { x: 4.8, z: -3.6 },
        ];

  const candidates: ContractCandidate[] = topPool.map((npcId, idx) => {
    const ult = ULTIMATE_BY_NPC[npcId];
    return {
      npcId,
      npcName: ult.npcName,
      pos: positions[idx] ?? { x: 0, z: -5.2 },
      pitch: ult.contractPitch,
      ultimateId: ult.id,
      ultimateName: ult.name,
      ultimateIcon: ult.icon,
      ultimateDesc: ult.shortDesc,
      tradeCount: world.runState.npcTradeCount[npcId] ?? 0,
      playerNear: false,
    };
  });

  world.contractState = {
    candidates,
    playerNearSolo: false,
    choosingSoloUpgrade: false,
  };

  setBanner(
    world,
    '📜 CUỐI ĐÊM 6 — KÝ HỢP ĐỒNG ĐỘC QUYỀN: Lửa tạm ngừng cạn! Chọn 1 Đối Tác hoặc Độc Hành!',
    5.0,
  );
}

export function signNight6Contract(world: GameWorldState, npcId: PartnerNpcId): boolean {
  if (world.phase !== 'NIGHT_6_CONTRACT' || !world.contractState) return false;

  const ult = ULTIMATE_BY_NPC[npcId];
  if (!ult) return false;

  world.runState.contractedNPC = npcId;
  world.runState.activeUltimateId = ult.id;
  world.ultimateCooldown = 0;
  world.ultimateMaxCooldown = ult.cooldown;
  world.contractState = null;

  startNight7AfterContract(world);
  triggerShockwave(world, { x: 0, z: 0 }, 9.5, 'gold');
  setBanner(
    world,
    `📜 Đã ký với ${ult.npcName}! Nhận [${ult.icon} ${ult.name}] (Phím E) — Bước vào Đêm 7 Nhật Thực Tím!`,
    4.5,
  );
  return true;
}

export function openNight6SoloChoice(world: GameWorldState): boolean {
  if (world.phase !== 'NIGHT_6_CONTRACT' || !world.contractState) return false;
  world.contractState.choosingSoloUpgrade = true;
  return true;
}

export function chooseNight6SoloUpgrade(world: GameWorldState, upgradeId = 'u_0_1'): boolean {
  if (world.phase !== 'NIGHT_6_CONTRACT' || !world.contractState) return false;

  const soloPool = getSoloUpgrades();
  const chosen = soloPool.find((u) => u.id === upgradeId) ?? soloPool[0];
  if (!chosen) return false;

  world.runState.contractedNPC = null;
  world.runState.activeUltimateId = null;
  world.ultimateCooldown = 0;
  world.runState.ownedUpgrades.push(chosen.id);
  onAcquireUpgrade(world, chosen.id);
  world.contractState = null;

  startNight7AfterContract(world);
  triggerShockwave(world, { x: 0, z: 0 }, 9.5, 'fire');
  setBanner(
    world,
    `🔥 ĐỘC HÀNH! Đã xé hợp đồng & nhận miễn phí [${chosen.icon} ${chosen.name}] — Sang Đêm 7!`,
    4.5,
  );
  return true;
}

function applyNewNightHooks(world: GameWorldState): void {
  if (countUpgrade(world.runState.ownedUpgrades, 'u_4_2') > 0) {
    world.iframeTimer = Math.max(world.iframeTimer, 3.0);
  }
  const warmCount = countUpgrade(world.runState.ownedUpgrades, 'u_5_4');
  if (warmCount > 0) {
    world.runState.hp = Math.min(world.runState.maxHp, world.runState.hp + warmCount);
  }
}

function startNight7AfterContract(world: GameWorldState): void {
  world.phase = 'COMBAT';
  world.runState.currentNight = 7;
  world.nightTimer = 0;
  world.nightKillsCount = 0;
  world.npcSpawnTimer = 6.5;
  world.nightModifiers = {
    rangeMult: 1.0,
    damageMult: 1.0,
    enemySpeedMult: 1.0,
    playerSpeedMult: 1.0,
    noDash: false,
  };
  applyNewNightHooks(world);
  spawnEnemyWave(world, 6, true, true);
}

export function tryActivateUltimate(
  world: GameWorldState,
  rngRoll = Math.random(),
): boolean {
  if (
    world.isGameOver ||
    (world.phase !== 'COMBAT' && world.phase !== 'BOSS_FIGHT') ||
    !world.runState.activeUltimateId ||
    world.ultimateCooldown > 0
  ) {
    return false;
  }

  const ultId = world.runState.activeUltimateId as UltimateId;
  const def = ULTIMATE_DEFINITIONS[ultId];
  if (!def) return false;

  world.ultimateCooldown = def.cooldown;
  world.ultimateMaxCooldown = def.cooldown;

  if (ultId === 'ult_ash_meteor') {
    const targets: Vec2[] = [];
    if (world.boss) targets.push({ ...world.boss.pos });
    for (const e of world.enemies) {
      if (targets.length >= 5) break;
      targets.push({ ...e.pos });
    }
    while (targets.length < 5) {
      const a = world.aimAngle + (targets.length / 5) * Math.PI * 2;
      const rawX = world.player.pos.x + Math.cos(a) * 4.6;
      const rawZ = world.player.pos.z + Math.sin(a) * 4.6;
      const d = Math.hypot(rawX, rawZ);
      const clamp = d > ARENA_RADIUS - 1.8 ? (ARENA_RADIUS - 1.8) / d : 1;
      targets.push({ x: rawX * clamp, z: rawZ * clamp });
    }
    for (let i = 0; i < 5; i++) {
      const delay = 0.06 + i * 0.1;
      world.meteors.push({
        id: allocId(world),
        pos: targets[i],
        radius: 3.8,
        delayTimer: delay,
        maxDelay: delay,
        impactTimer: 0.42,
        exploded: false,
      });
    }
    world.screenShake = Math.max(world.screenShake, 0.28);
    setBanner(world, '☄️ MƯA THIÊN THẠCH TRO! 5 cầu lửa địa ngục giáng xuống!', 3.0);
    return true;
  }

  if (ultId === 'ult_shadow_freeze') {
    for (const enemy of world.enemies) {
      enemy.freezeTimer = Math.max(enemy.freezeTimer, 4.0);
      enemy.knockbackVel = { x: 0, z: 0 };
    }
    if (world.boss) {
      world.boss.freezeTimer = Math.max(world.boss.freezeTimer, 3.0);
      world.boss.knockbackVel = { x: 0, z: 0 };
    }
    world.projectiles = [];
    triggerShockwave(world, world.player.pos, 13.5, 'purple');
    world.screenShake = Math.max(world.screenShake, 0.24);
    setBanner(world, '✂️ ĐÓNG BĂNG BÓNG ĐÊM! Khâu chặt bóng toàn bộ kẻ địch 4 giây!', 3.2);
    return true;
  }

  if (ultId === 'ult_gambler_wheel') {
    if (rngRoll < 0.5) {
      world.runState.fireLevel = Math.min(100, world.runState.fireLevel + 40);
      triggerShockwave(world, { x: 0, z: 0 }, 8.0, 'fire');
      setBanner(world, '🎲 VÒNG QUAY TỐ TẤT: Trúng lớn +40% Lửa Trại!', 3.0);
    } else {
      world.gamblerDmgBoostTimer = 6.0;
      triggerShockwave(world, world.player.pos, 8.0, 'gold');
      setBanner(world, '🎲 VÒNG QUAY TỐ TẤT: x3 SÁT THƯƠNG trong 6 giây!', 3.0);
    }
    return true;
  }

  if (ultId === 'ult_notary_seize') {
    let totalGained = 0;
    for (const w of world.woods) {
      totalGained += w.value;
    }
    world.woods = [];

    // Transform up to 3 nearest enemies into Soul Wood
    const sorted = [...world.enemies].sort(
      (a, b) =>
        Math.hypot(a.pos.x - world.player.pos.x, a.pos.z - world.player.pos.z) -
        Math.hypot(b.pos.x - world.player.pos.x, b.pos.z - world.player.pos.z),
    );
    const seizedIds = new Set(sorted.slice(0, 3).map((e) => e.id));
    let seizedCount = 0;
    for (let i = world.enemies.length - 1; i >= 0; i--) {
      if (seizedIds.has(world.enemies[i].id)) {
        world.enemies.splice(i, 1);
        world.killsCount += 1;
        world.nightKillsCount += 1;
        totalGained += WOOD_BASE_FIRE_VALUE;
        seizedCount += 1;
      }
    }
    world.runState.fireLevel = Math.min(100, world.runState.fireLevel + totalGained);
    triggerShockwave(world, world.player.pos, 11.0, 'gold');
    setBanner(
      world,
      `⚖️ TỊCH THU TÀI SẢN: Biến ${seizedCount} quái thành củi & nạp ngay +${Math.round(totalGained)}% Lửa!`,
      3.2,
    );
    return true;
  }

  if (ultId === 'ult_soul_salvation') {
    world.salvationLightTimer = 5.0;
    for (const enemy of world.enemies) {
      const dist = Math.hypot(enemy.pos.x, enemy.pos.z);
      const nx = dist > 1e-4 ? enemy.pos.x / dist : 1;
      const nz = dist > 1e-4 ? enemy.pos.z / dist : 0;
      enemy.pos.x = nx * (ARENA_RADIUS - enemy.radius - 0.5);
      enemy.pos.z = nz * (ARENA_RADIUS - enemy.radius - 0.5);
      enemy.knockbackVel = { x: nx * 10, z: nz * 10 };
    }
    triggerShockwave(world, { x: 0, z: 0 }, ARENA_RADIUS, 'gold');
    setBanner(world, '🕊️ ÁNH SÁNG CỨU RỖI: Sáng 100% 5s & đẩy văng toàn bộ quái!', 3.2);
    return true;
  }

  if (ultId === 'ult_crow_flock') {
    world.crowFlockTimer = 6.0;
    world.crowFlockTickTimer = 0.05;
    triggerShockwave(world, world.player.pos, 7.0, 'crimson');
    setBanner(world, '🐦‍⬛ ĐÀN QUẠ ĐÒI NỢ: Triệu hồi đàn quạ rỉa máu Tinh Anh & Boss 6s!', 3.2);
    return true;
  }

  return false;
}

export function enterBossFight(world: GameWorldState, nightNumber = 8): void {
  if (world.isGameOver) return;

  const bossTier = Math.max(1, Math.floor(nightNumber / 8));
  const scaledHp = Math.round(BOSS_MAX_HP * (1 + (bossTier - 1) * 0.55));

  world.phase = 'BOSS_FIGHT';
  world.runState.currentNight = nightNumber;
  world.receiptState = null;
  world.contractState = null;
  world.activeNpc = null;
  world.enemies = [];
  world.projectiles = [];
  world.nightTimer = 0;
  world.nightKillsCount = 0;
  world.nightModifiers = {
    rangeMult: 1.0,
    damageMult: 1.0,
    enemySpeedMult: 1.0,
    playerSpeedMult: 1.0,
    noDash: false,
  };
  applyNewNightHooks(world);

  world.boss = {
    id: allocId(world),
    name: bossTier > 1 ? `Thanh Tra Nợ Bậc ${bossTier}` : 'Thanh Tra Nợ',
    pos: { x: 0, z: -9.5 },
    knockbackVel: { x: 0, z: 0 },
    hp: scaledHp,
    maxHp: scaledHp,
    radius: BOSS_RADIUS,
    phase: 1,
    intent: 'CHASE',
    intentTimer: 1.8,
    attackCycleIndex: 0,
    chargeDir: { x: 0, z: 1 },
    chargeOrigin: { x: 0, z: -9.5 },
    chargeLength: 11.0,
    hitFlashTimer: 0,
    slowTimer: 0,
    freezeTimer: 0,
    nextWoodThresholdPct: 0.8,
  };
  world.canSellFinalFire = false;

  spawnEnemy(world, 'grunt', -Math.PI * 0.25, 12);
  spawnEnemy(world, 'grunt', -Math.PI * 0.75, 12);

  setBanner(
    world,
    `👔 ĐÊM ${nightNumber} — BOSS ${world.boss.name.toUpperCase()}! Đánh bại hoặc bấm [F] Bán 100% Lửa Cuối!`,
    5.0,
  );
}

export function sellFinalFireToBoss(
  world: GameWorldState,
  storageBackend?: StorageBackend,
): boolean {
  if (
    world.isGameOver ||
    world.phase !== 'BOSS_FIGHT' ||
    !world.boss ||
    !world.canSellFinalFire
  ) {
    return false;
  }

  world.runState.soldFinalFireToBoss = true;
  world.runState.totalFireSold += Math.round(world.runState.fireLevel);
  world.runState.fireLevel = 0;
  world.boss = null;
  world.canSellFinalFire = false;
  world.enemies = [];
  world.projectiles = [];

  completeRunWithEnding(world, storageBackend);
  return true;
}

export function completeRunWithEnding(
  world: GameWorldState,
  storageBackend?: StorageBackend,
): void {
  const endingId = resolveEnding(world.runState);
  const def = ENDING_DEFINITIONS[endingId];
  const { meta, newlyUnlocked, unlockedNewNpcId } = recordCompletedEnding(
    endingId,
    world.runState.totalFireSold,
    storageBackend,
  );
  if (world.runState.isEndless) {
    recordEndlessNightProgress(world.runState.currentNight, storageBackend);
  }

  const unlockedNewNpcName = unlockedNewNpcId
    ? ULTIMATE_BY_NPC[unlockedNewNpcId].npcName
    : null;

  world.phase = 'ENDING';
  world.enemies = [];
  world.projectiles = [];
  world.activeNpc = null;
  world.canSellFinalFire = false;
  world.endingResult = {
    endingId,
    endingNumber: def.endingNumber,
    title: def.title,
    subtitle: def.subtitle,
    story: def.story,
    rewardHint: def.rewardHint,
    isNoir: def.isNoir,
    newlyUnlocked,
    unlockedNewNpcName,
    totalUnlockedCount: meta.unlockedEndings.length,
  };
}

export function enterNightReceipt(world: GameWorldState): void {
  if (world.isGameOver || world.phase === 'NIGHT_RECEIPT' || world.phase === 'ENDING') return;
  if (world.skipNextReceiptFlag) {
    world.skipNextReceiptFlag = false;
    world.phase = 'NIGHT_RECEIPT';
    world.receiptState = {
      completedNight: world.runState.currentNight,
      timer: 0,
      maxTimer: 5.0,
      line: '',
      feeAmount: 0,
      killsThisNight: world.nightKillsCount,
    };
    skipNightReceipt(world);
    return;
  }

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
  const completedNight = world.receiptState?.completedNight ?? world.runState.currentNight;
  world.receiptState = null;

  const nextNight = completedNight + 1;
  if ((!world.runState.isEndless && completedNight >= 7) || (world.runState.isEndless && nextNight % 8 === 0)) {
    enterBossFight(world, nextNight);
    return;
  }

  world.phase = 'COMBAT';
  world.nightTimer = 0;
  world.nightKillsCount = 0;
  world.runState.currentNight = nextNight;
  if (world.runState.isEndless) {
    recordEndlessNightProgress(nextNight);
  }
  world.nightModifiers = {
    rangeMult: 1.0,
    damageMult: 1.0,
    enemySpeedMult: 1.0,
    playerSpeedMult: 1.0,
    noDash: false,
  };
  applyNewNightHooks(world);

  const night = world.runState.currentNight;
  const phaseTitle =
    night <= 2 ? 'Sương Mù Xanh' : night <= 5 ? 'Mưa Tro Đỏ' : 'Nhật Thực Tím';
  setBanner(
    world,
    world.runState.isEndless
      ? `♾️ Bất Tận Đêm ${night} (${phaseTitle})!`
      : `🌙 Bắt đầu Đêm ${night} (${phaseTitle})!`,
    3.5,
  );
  spawnEnemyWave(world, 2 + Math.min(5, night), night >= 4, night >= 3);
}

export function jumpToNight(world: GameWorldState, targetNight: number): void {
  world.endingResult = null;
  world.isGameOver = false;
  world.gameOverReason = null;
  world.activeNpc = null;
  world.npcBark = null;
  world.woods = [];
  world.meteors = [];
  world.dashTrailNodes = [];
  world.shadowZones = [];
  world.pendingRecycleChoices = null;
  if (world.runState.fireLevel <= 0) {
    world.runState.fireLevel = 100;
  }
  if (world.runState.hp <= 0) {
    world.runState.hp = world.runState.maxHp;
  }
  world.runState.soldFinalFireToBoss = false;

  if (targetNight === 6 && !world.runState.isEndless) {
    enterNight6Contract(world);
    return;
  }
  if (targetNight >= 8 && (!world.runState.isEndless || targetNight % 8 === 0)) {
    enterBossFight(world, targetNight);
    return;
  }

  world.phase = 'COMBAT';
  world.receiptState = null;
  world.contractState = null;
  world.boss = null;
  world.canSellFinalFire = false;
  world.runState.currentNight = Math.max(1, targetNight);
  world.nightTimer = 0;
  world.nightKillsCount = 0;
  world.enemies = [];
  world.projectiles = [];
  world.nightModifiers = {
    rangeMult: 1.0,
    damageMult: 1.0,
    enemySpeedMult: 1.0,
    playerSpeedMult: 1.0,
    noDash: false,
  };
  spawnEnemyWave(world, 3 + Math.min(4, targetNight), targetNight >= 4, targetNight >= 3);
  setBanner(world, `🛠️ Debug: Nhảy tới Đêm ${world.runState.currentNight}!`, 2.5);
}

export function grantUpgradeForDebug(world: GameWorldState, upgradeId: string): boolean {
  const up = getUpgradeById(upgradeId);
  if (!up) return false;
  world.runState.ownedUpgrades.push(up.id);
  const note = onAcquireUpgrade(world, up.id);
  setBanner(world, note ?? `🛠️ Debug: Nhận [${up.name}]`, 2.2);
  return true;
}

export function grantUltimateForDebug(world: GameWorldState, ultId: UltimateId): void {
  const def = ULTIMATE_DEFINITIONS[ultId];
  if (!def) return;
  world.runState.contractedNPC = def.npcId;
  world.runState.activeUltimateId = def.id;
  world.ultimateCooldown = 0;
  world.ultimateMaxCooldown = def.cooldown;
  setBanner(world, `🛠️ Debug: Cấp [${def.icon} ${def.name}] (Phím E sẵn sàng)!`, 2.8);
}

function stepEndlessCompanion(world: GameWorldState, dt: number): void {
  const comp = world.runState.endlessLoadout.companionNpcId;
  if (!world.runState.isEndless || !comp) return;

  world.companionAtkBoostTimer = Math.max(0, world.companionAtkBoostTimer - dt);
  world.companionShieldCooldown = Math.max(0, world.companionShieldCooldown - dt);
  if (comp === 'npc_soul' && world.companionShieldCooldown <= 0) {
    world.companionShieldReady = true;
  }

  // Follow player if flying companion, or perch near campfire if stationary companion
  const isStationary = comp === 'npc_ash' || comp === 'npc_shadow' || comp === 'npc_soul';
  const target: Vec2 = isStationary
    ? { x: 1.85, z: -1.35 }
    : { x: world.player.pos.x - 1.4, z: world.player.pos.z - 1.1 };

  const lerp = 1 - Math.exp(-6 * dt);
  world.companionPos.x += (target.x - world.companionPos.x) * lerp;
  world.companionPos.z += (target.z - world.companionPos.z) * lerp;

  world.companionActionTimer -= dt;
  if (world.companionActionTimer > 0) return;

  if (comp === 'npc_ash') {
    world.companionActionTimer = 8.0;
    triggerShockwave(world, { x: 0, z: 0 }, 5.8, 'fire');
    for (let i = world.enemies.length - 1; i >= 0; i--) {
      const e = world.enemies[i];
      if (Math.hypot(e.pos.x, e.pos.z) <= 5.8 + e.radius) {
        damageEnemyById(world, e.id, 65, Math.atan2(e.pos.z, e.pos.x), 7.5, 0);
      }
    }
    if (world.boss && Math.hypot(world.boss.pos.x, world.boss.pos.z) <= 5.8 + world.boss.radius) {
      damageBoss(world, 65, Math.atan2(world.boss.pos.z, world.boss.pos.x), 1.5);
    }
  } else if (comp === 'npc_shadow') {
    world.companionActionTimer = 10.0;
    triggerShockwave(world, { x: 0, z: 0 }, 10.0, 'purple');
    for (const e of world.enemies) {
      e.slowTimer = Math.max(e.slowTimer, 3.0);
    }
    if (world.boss) {
      world.boss.slowTimer = Math.max(world.boss.slowTimer, 2.5);
    }
  } else if (comp === 'npc_gambler') {
    world.companionActionTimer = 15.0;
    if (Math.random() < 0.5) {
      world.runState.fireLevel = Math.min(100, world.runState.fireLevel + 15);
      setBanner(world, '🎲 Trợ Thủ Đánh Cược: Hồi +15% Lửa!', 2.0);
    } else {
      world.companionAtkBoostTimer = 5.0;
      setBanner(world, '🎲 Trợ Thủ Đánh Cược: +50% Tốc đánh trong 5s!', 2.0);
    }
  } else if (comp === 'npc_crow') {
    world.companionActionTimer = 2.5;
    if (world.boss) {
      const dmg = Math.max(25, world.boss.maxHp * 0.04);
      damageBoss(world, dmg, 0, 0);
      triggerShockwave(world, world.boss.pos, 2.0, 'crimson');
    } else {
      const elite = world.enemies.find((e) => e.kind === 'elite') ?? world.enemies[0];
      if (elite) {
        const dmg = Math.max(22, elite.maxHp * 0.25);
        triggerShockwave(world, elite.pos, 1.8, 'crimson');
        damageEnemyById(world, elite.id, dmg, 0, 2.0, 0);
      }
    }
  } else {
    world.companionActionTimer = 5.0;
  }
}

function stepMeteorStrikes(world: GameWorldState, dt: number): void {
  for (let i = world.meteors.length - 1; i >= 0; i--) {
    const m = world.meteors[i];
    if (!m.exploded) {
      m.delayTimer -= dt;
      if (m.delayTimer <= 0) {
        m.exploded = true;
        triggerShockwave(world, m.pos, m.radius, 'fire');
        world.screenShake = Math.max(world.screenShake, 0.32);

        const hitIds = world.enemies
          .filter(
            (e) => Math.hypot(e.pos.x - m.pos.x, e.pos.z - m.pos.z) <= m.radius + e.radius,
          )
          .map((e) => e.id);

        for (const eid of hitIds) {
          const target = world.enemies.find((e) => e.id === eid);
          if (!target) continue;
          const a = Math.atan2(target.pos.z - m.pos.z, target.pos.x - m.pos.x);
          damageEnemyById(world, eid, 220, a, 12.0, 0);
        }

        if (
          world.boss &&
          Math.hypot(world.boss.pos.x - m.pos.x, world.boss.pos.z - m.pos.z) <=
            m.radius + world.boss.radius
        ) {
          const ba = Math.atan2(world.boss.pos.z - m.pos.z, world.boss.pos.x - m.pos.x);
          damageBoss(world, 180, ba, 4.0);
        }
      }
    } else {
      m.impactTimer -= dt;
      if (m.impactTimer <= 0) {
        world.meteors.splice(i, 1);
      }
    }
  }
}

function stepBossAi(world: GameWorldState, dt: number): void {
  const boss = world.boss;
  if (!boss) {
    world.canSellFinalFire = false;
    return;
  }

  boss.hitFlashTimer = Math.max(0, boss.hitFlashTimer - dt);
  boss.slowTimer = Math.max(0, boss.slowTimer - dt);
  boss.freezeTimer = Math.max(0, boss.freezeTimer - dt);

  const dx = world.player.pos.x - boss.pos.x;
  const dz = world.player.pos.z - boss.pos.z;
  const distToPlayer = Math.hypot(dx, dz);
  world.canSellFinalFire = distToPlayer <= BOSS_SELL_FIRE_RADIUS;

  if (boss.freezeTimer > 0) {
    return;
  }

  const slowScale = boss.slowTimer > 0 ? 0.55 : 1.0;
  const phaseSpeedMult = boss.phase === 2 ? 1.28 : 1.0;
  boss.intentTimer -= dt;

  if (boss.intent === 'CHASE') {
    const dirX = distToPlayer > 1e-4 ? dx / distToPlayer : 0;
    const dirZ = distToPlayer > 1e-4 ? dz / distToPlayer : 1;
    const moveSpd = BOSS_BASE_SPEED * phaseSpeedMult * slowScale;
    boss.pos.x += (dirX * moveSpd + boss.knockbackVel.x) * dt;
    boss.pos.z += (dirZ * moveSpd + boss.knockbackVel.z) * dt;

    if (boss.intentTimer <= 0) {
      const slot = boss.attackCycleIndex % 3;
      boss.attackCycleIndex += 1;

      if (slot === 0) {
        boss.intent = 'TELEGRAPH_CHARGE';
        boss.intentTimer = boss.phase === 2 ? 0.62 : 0.85;
        boss.chargeOrigin = { ...boss.pos };
        boss.chargeDir = { x: dirX, z: dirZ };
        boss.chargeLength = 11.5;
      } else if (slot === 1) {
        boss.intent = 'BARRAGE';
        boss.intentTimer = 0.48;
        const count = boss.phase === 2 ? 12 : 8;
        const offset = boss.attackCycleIndex * 0.35;
        for (let b = 0; b < count; b++) {
          const a = offset + (b / count) * Math.PI * 2;
          const spd = boss.phase === 2 ? 7.8 : 6.8;
          world.projectiles.push({
            id: allocId(world),
            pos: { ...boss.pos },
            vel: { x: Math.cos(a) * spd, z: Math.sin(a) * spd },
            radius: 0.3,
            damage: 1,
            life: 3.4,
          });
        }
      } else {
        boss.intent = 'SUMMON';
        boss.intentTimer = 0.55;
        if (world.enemies.length < 8) {
          const addCount = boss.phase === 2 ? 3 : 2;
          for (let s = 0; s < addCount; s++) {
            const a = (s / addCount) * Math.PI * 2 + world.elapsedTime;
            spawnEnemy(world, s === 1 ? 'thief' : 'grunt', a, ARENA_RADIUS - 1.4);
          }
        }
      }
    }
  } else if (boss.intent === 'TELEGRAPH_CHARGE') {
    if (boss.intentTimer <= 0) {
      boss.intent = 'CHARGING';
      boss.intentTimer = 0.58;
      world.screenShake = Math.max(world.screenShake, 0.18);
    }
  } else if (boss.intent === 'CHARGING') {
    const chargeSpeed = (boss.phase === 2 ? 19.5 : 16.8) * slowScale;
    boss.pos.x += boss.chargeDir.x * chargeSpeed * dt;
    boss.pos.z += boss.chargeDir.z * chargeSpeed * dt;
    if (boss.intentTimer <= 0) {
      boss.intent = 'CHASE';
      boss.intentTimer = boss.phase === 2 ? 1.05 : 1.55;
    }
  } else {
    if (boss.intentTimer <= 0) {
      boss.intent = 'CHASE';
      boss.intentTimer = boss.phase === 2 ? 1.1 : 1.6;
    }
  }

  const kbDecay = Math.exp(-9 * dt);
  boss.knockbackVel.x *= kbDecay;
  boss.knockbackVel.z *= kbDecay;

  const centerDist = Math.hypot(boss.pos.x, boss.pos.z);
  if (centerDist > ARENA_RADIUS - boss.radius) {
    const s = (ARENA_RADIUS - boss.radius) / centerDist;
    boss.pos.x *= s;
    boss.pos.z *= s;
  } else if (centerDist < CAMPFIRE_COLLISION_RADIUS + boss.radius) {
    const nx = centerDist > 1e-4 ? boss.pos.x / centerDist : 0;
    const nz = centerDist > 1e-4 ? boss.pos.z / centerDist : -1;
    boss.pos.x = nx * (CAMPFIRE_COLLISION_RADIUS + boss.radius);
    boss.pos.z = nz * (CAMPFIRE_COLLISION_RADIUS + boss.radius);
  }

  const postDist = Math.hypot(
    boss.pos.x - world.player.pos.x,
    boss.pos.z - world.player.pos.z,
  );
  if (postDist <= boss.radius + PLAYER_RADIUS) {
    tryApplyPlayerDamage(world);
  }
}

export function stepWorld(world: GameWorldState, input: WorldInput, rawDt: number): void {
  if (world.isGameOver || world.phase === 'ENDING') return;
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

  // Pause simulation while choosing u_6_4 recycle reward
  if (world.pendingRecycleChoices) {
    return;
  }

  if (world.phase === 'NIGHT_RECEIPT' && world.receiptState) {
    world.receiptState.timer -= dt;
    if (world.receiptState.timer <= 0) {
      skipNightReceipt(world);
    }
    return;
  }

  if (world.phase === 'NIGHT_6_CONTRACT' && world.contractState) {
    const stats = getComputedPlayerStats(world);
    world.aimAngle = input.aimAngle;
    world.player = stepPlayerMovement(
      world.player,
      input.move,
      dt,
      stats.speedMult,
      world.dashSpeedMultiplier,
    );

    for (const cand of world.contractState.candidates) {
      cand.playerNear =
        Math.hypot(world.player.pos.x - cand.pos.x, world.player.pos.z - cand.pos.z) <=
        CONTRACT_RING_INTERACT_RADIUS;
    }
    world.contractState.playerNearSolo =
      Math.hypot(world.player.pos.x, world.player.pos.z) <= SOLO_FIRE_INTERACT_RADIUS;

    for (let i = world.shockwaves.length - 1; i >= 0; i--) {
      world.shockwaves[i].timer -= dt;
      if (world.shockwaves[i].timer <= 0) world.shockwaves.splice(i, 1);
    }
    return;
  }

  world.nightTimer += dt;
  world.aimAngle = input.aimAngle;
  world.attackCooldown = Math.max(0, world.attackCooldown - dt);
  world.ultimateCooldown = Math.max(0, world.ultimateCooldown - dt);
  world.iframeTimer = Math.max(0, world.iframeTimer - dt);
  world.woodBlockTimer = Math.max(0, world.woodBlockTimer - dt);
  world.willpowerCooldown = Math.max(0, world.willpowerCooldown - dt);
  world.tempEnemyHasteTimer = Math.max(0, world.tempEnemyHasteTimer - dt);
  world.gamblerDmgBoostTimer = Math.max(0, world.gamblerDmgBoostTimer - dt);
  world.gamblerSpeedBoostTimer = Math.max(0, world.gamblerSpeedBoostTimer - dt);
  world.salvationLightTimer = Math.max(0, world.salvationLightTimer - dt);

  if (world.vultureBuffTimer > 0) {
    world.vultureBuffTimer = Math.max(0, world.vultureBuffTimer - dt);
    if (world.vultureBuffTimer === 0) world.vultureBuffStacks = 0;
  }

  if (countUpgrade(world.runState.ownedUpgrades, 'u_5_3') > 0 && !world.soulShieldReady) {
    world.soulShieldCooldown = Math.max(0, world.soulShieldCooldown - dt);
    if (world.soulShieldCooldown <= 0) {
      world.soulShieldReady = true;
    }
  }

  if (world.phase === 'COMBAT' && world.nightTimer >= world.nightDuration) {
    if (world.runState.currentNight === 6 && !world.runState.contractedNPC) {
      enterNight6Contract(world);
    } else {
      enterNightReceipt(world);
    }
    return;
  }

  const stats = getComputedPlayerStats(world);

  // 1. Step Player Movement
  const wasDashing = world.player.dashTimer > 0;
  world.player = stepPlayerMovement(
    world.player,
    input.move,
    dt,
    stats.speedMult,
    world.dashSpeedMultiplier,
  );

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

  // 2. Drain Campfire over time (+30% in Nights 7-8; +15% every 5 nights in Endless; -15% with Soul companion)
  if (!world.godMode) {
    const nightDrainScale = !world.runState.isEndless && world.runState.currentNight >= 7 ? 1.3 : 1.0;
    const endlessScale = world.runState.isEndless
      ? 1 + Math.floor((world.runState.currentNight - 1) / 5) * 0.15
      : 1.0;
    const soulCompMult =
      world.runState.isEndless && world.runState.endlessLoadout.companionNpcId === 'npc_soul'
        ? 0.85
        : 1.0;
    const drain =
      BASE_FIRE_DRAIN_PER_SEC *
      world.fireDrainMultiplier *
      nightDrainScale *
      endlessScale *
      soulCompMult *
      dt;
    world.runState.fireLevel = Math.max(0, world.runState.fireLevel - drain);
    if (world.runState.fireLevel <= 0) {
      world.isGameOver = true;
      world.gameOverReason = 'Ngọn lửa ranh giới đã tắt lịm (0% Lửa)!';
      return;
    }
  }

  // 3. NPC Truce Ring
  if (world.phase === 'COMBAT') {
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
  }

  const playerProtectedByTruce = Boolean(world.activeNpc?.playerInside);

  // 4. Player Attack
  if (world.attackCooldown <= 0 && !playerProtectedByTruce) {
    let shouldSwing = input.attackPressed;
    if (!shouldSwing && input.autoAttack) {
      for (const e of world.enemies) {
        const d = Math.hypot(e.pos.x - world.player.pos.x, e.pos.z - world.player.pos.z);
        if (d <= stats.attackRange + e.radius + 0.35) {
          shouldSwing = true;
          break;
        }
      }
      if (!shouldSwing && world.boss) {
        const bd = Math.hypot(
          world.boss.pos.x - world.player.pos.x,
          world.boss.pos.z - world.player.pos.z,
        );
        if (bd <= stats.attackRange + world.boss.radius + 0.35) {
          shouldSwing = true;
        }
      }
    }
    if (shouldSwing) {
      performSlash(world, world.aimAngle);
      if (world.endingResult) return;
    }
  }

  // 5. Ultimates (Meteors, Crow Flock), Companion AI, Orbitals, Trails & Shadow Zones
  stepMeteorStrikes(world, dt);
  if (world.endingResult) return;

  if (world.crowFlockTimer > 0) {
    world.crowFlockTimer = Math.max(0, world.crowFlockTimer - dt);
    world.crowFlockTickTimer -= dt;
    if (world.crowFlockTickTimer <= 0) {
      world.crowFlockTickTimer = 0.45;
      if (world.boss) {
        damageBoss(world, 45, 0, 0);
        triggerShockwave(world, world.boss.pos, 2.2, 'crimson');
        if (world.endingResult) return;
      } else {
        const priority = world.enemies.find((e) => e.kind === 'elite') ?? world.enemies[0];
        if (priority) {
          triggerShockwave(world, priority.pos, 2.0, 'crimson');
          damageEnemyById(world, priority.id, 55, 0, 2.5, 0);
        }
      }
    }
  }

  stepEndlessCompanion(world, dt);
  if (world.endingResult) return;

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
          const pushA = Math.atan2(
            enemy.pos.z - world.player.pos.z,
            enemy.pos.x - world.player.pos.x,
          );
          damageEnemyById(world, enemy.id, 18 * stats.orbitCount, pushA, 4.5, 0);
        }
      }
      if (world.boss && !world.orbitHitCooldowns[world.boss.id]) {
        if (Math.hypot(world.boss.pos.x - ox, world.boss.pos.z - oz) <= world.boss.radius + 0.45) {
          world.orbitHitCooldowns[world.boss.id] = 0.45;
          const pushB = Math.atan2(
            world.boss.pos.z - world.player.pos.z,
            world.boss.pos.x - world.player.pos.x,
          );
          damageBoss(world, 18 * stats.orbitCount, pushB, 1.2);
          if (world.endingResult) return;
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
    if (
      world.boss &&
      Math.hypot(world.boss.pos.x - node.pos.x, world.boss.pos.z - node.pos.z) <=
        world.boss.radius + 0.55
    ) {
      damageBoss(world, 22 * dt, 0, 0);
      if (world.endingResult) return;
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
      if (
        Math.hypot(enemy.pos.x - zone.pos.x, enemy.pos.z - zone.pos.z) <=
        zone.radius + enemy.radius
      ) {
        enemy.slowTimer = Math.max(enemy.slowTimer, 0.25);
      }
    }
    if (
      world.boss &&
      Math.hypot(world.boss.pos.x - zone.pos.x, world.boss.pos.z - zone.pos.z) <=
        zone.radius + world.boss.radius
    ) {
      world.boss.slowTimer = Math.max(world.boss.slowTimer, 0.25);
    }
  }

  // 6. Periodic Enemy Spawning
  if (world.phase === 'COMBAT') {
    world.enemySpawnTimer -= dt;
    if (world.enemySpawnTimer <= 0 && world.enemies.length < 28) {
      const count = 1 + Math.floor(Math.min(12, world.runState.currentNight) * 0.55);
      spawnEnemyWave(
        world,
        count,
        world.runState.currentNight >= 5 && world.nextEntityId % 5 === 0,
        world.runState.currentNight >= 3,
      );
      world.enemySpawnTimer = Math.max(1.5, 3.6 - Math.min(10, world.runState.currentNight) * 0.22);
    }
  }

  if (world.phase === 'BOSS_FIGHT') {
    stepBossAi(world, dt);
    if (world.isGameOver || world.phase !== 'BOSS_FIGHT') return;
  }

  // 7. Step Enemies AI
  const tempHasteMult = world.tempEnemyHasteTimer > 0 ? 1.15 : 1.0;
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const enemy = world.enemies[i];
    if (!enemy) continue;
    enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
    enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
    enemy.freezeTimer = Math.max(0, enemy.freezeTimer - dt);
    enemy.stealthPhase += dt * 3.5;

    if (enemy.freezeTimer > 0) {
      continue;
    }

    const targetPos: Vec2 = enemy.kind === 'thief' ? { x: 0, z: 0 } : world.player.pos;
    const dx = targetPos.x - enemy.pos.x;
    const dz = targetPos.z - enemy.pos.z;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 1e-4 ? dx / dist : 0;
    const dirZ = dist > 1e-4 ? dz / dist : 0;

    const slowScale = enemy.slowTimer > 0 ? 0.5 : 1.0;
    const moveSpd =
      enemy.speed *
      world.enemySpeedMultiplier *
      world.nightModifiers.enemySpeedMult *
      tempHasteMult *
      slowScale;

    if (enemy.kind === 'ranged') {
      let moveSign = 1;
      if (dist < 5.0) moveSign = -0.6;
      else if (dist <= 8.0) moveSign = 0;

      enemy.pos.x += (dirX * moveSpd * moveSign + enemy.knockbackVel.x) * dt;
      enemy.pos.z += (dirZ * moveSpd * moveSign + enemy.knockbackVel.z) * dt;

      enemy.attackTimer -= dt * world.enemyAttackSpeedMult;
      if (enemy.attackTimer <= 0 && dist <= 13.5 && !playerProtectedByTruce) {
        enemy.attackTimer = 2.4;
        const projSpeed = 7.2 * world.enemyAttackSpeedMult;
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

  // 8. Step Projectiles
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

  // 9. Soul Wood Magnet Pickup & Campfire Delivery (with u_3_2 Dice, u_6_3 Vulture, Notary Companion)
  if (world.woodBlockTimer <= 0) {
    const diceCount = countUpgrade(world.runState.ownedUpgrades, 'u_3_2');
    const vultureCount = countUpgrade(world.runState.ownedUpgrades, 'u_6_3');
    const notaryCompMult =
      world.runState.isEndless && world.runState.endlessLoadout.companionNpcId === 'npc_notary'
        ? 1.2
        : 1.0;

    for (let i = world.woods.length - 1; i >= 0; i--) {
      const wood = world.woods[i];
      const dx = world.player.pos.x - wood.pos.x;
      const dz = world.player.pos.z - wood.pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist <= 0.65) {
        let gainedVal = wood.value * notaryCompMult;
        if (diceCount > 0) {
          const r = ((wood.id * 37) % 100) / 100;
          if (r < 0.05) gainedVal = 0;
          else if (r < 0.2) gainedVal *= 3;
        }
        if (vultureCount > 0) {
          world.vultureBuffStacks += vultureCount;
          world.vultureBuffTimer = 5.0;
        }
        world.carryingWoodCount += 1;
        world.carryingWoodValue += gainedVal;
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
