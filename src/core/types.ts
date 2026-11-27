export type GamePhase =
  | 'COMBAT'
  | 'NIGHT_RECEIPT'
  | 'NIGHT_6_CONTRACT'
  | 'BOSS_FIGHT'
  | 'ENDING';

export type PartnerNpcId =
  | 'npc_ash'
  | 'npc_shadow'
  | 'npc_gambler'
  | 'npc_notary'
  | 'npc_soul'
  | 'npc_crow';

export type TraderNpcId = 'solo' | PartnerNpcId;

export type UltimateId =
  | 'ult_ash_meteor'
  | 'ult_shadow_freeze'
  | 'ult_gambler_wheel'
  | 'ult_notary_seize'
  | 'ult_soul_salvation'
  | 'ult_crow_flock';

export type EndingId =
  | 'end_npc_ash'
  | 'end_npc_shadow'
  | 'end_npc_gambler'
  | 'end_npc_notary'
  | 'end_npc_soul'
  | 'end_npc_crow'
  | 'end_solo'
  | 'end_greed'
  | 'end_quit';

export type EndlessWeaponId =
  | 'default'
  | 'weapon_cup'
  | 'weapon_unstable_bag'
  | 'weapon_noir_frenzy';

export interface EndlessLoadout {
  companionNpcId: PartnerNpcId | null;
  startingWeaponId: EndlessWeaponId;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface PlayerRunState {
  currentNight: number;
  fireLevel: number;
  totalFireSold: number;
  hp: number;
  maxHp: number;
  ownedUpgrades: string[];
  npcTradeCount: Record<string, number>;
  contractedNPC: string | null;
  activeUltimateId: string | null;
  soldFinalFireToBoss: boolean;
  isEndless: boolean;
  endlessLoadout: EndlessLoadout;
}

export interface PlayerBody {
  pos: Vec2;
  facingX: 1 | -1;
  dashTimer: number;
  dashCooldown: number;
  dashDir: Vec2;
  isMoving: boolean;
}

export type EnemyKind = 'grunt' | 'thief' | 'ranged' | 'elite' | 'stealth';

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  pos: Vec2;
  knockbackVel: Vec2;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  hitFlashTimer: number;
  attackTimer: number;
  slowTimer: number;
  freezeTimer: number;
  stealthPhase: number;
}

export interface EnemyProjectile {
  id: number;
  pos: Vec2;
  vel: Vec2;
  radius: number;
  damage: number;
  life: number;
}

export interface SoulWoodEntity {
  id: number;
  pos: Vec2;
  value: number;
}

export type BargainPenaltyKind =
  | 'spawn_elite'
  | 'spawn_ranged'
  | 'spawn_stealth'
  | 'enemy_haste_night'
  | 'enemy_haste_perm'
  | 'enemy_haste_30s'
  | 'fire_drain_perm'
  | 'range_down_night'
  | 'damage_down_night'
  | 'wood_block_20s'
  | 'small_wood_pickup'
  | 'dash_cd_up'
  | 'lose_hp_1'
  | 'move_speed_down'
  | 'move_speed_down_night'
  | 'double_next_wave'
  | 'enemy_dodge_10'
  | 'next_hit_double_50'
  | 'light_down_20'
  | 'light_down_15'
  | 'max_hp_down_1'
  | 'enemy_attack_fast_20'
  | 'no_dash_night'
  | 'no_knockback'
  | 'base_dmg_down_10'
  | 'dash_speed_down_15'
  | 'vuln_extra_10'
  | 'skip_next_receipt';

export interface UpgradeOffer {
  id: string;
  npcId: TraderNpcId;
  npcName: string;
  icon: string;
  name: string;
  shortDesc: string;
  fireCost: number;
  requiresRecycle?: boolean;
  bargainText: string;
  bargainPenalty: BargainPenaltyKind;
}

export interface NpcTraderEntity {
  id: number;
  npcId: TraderNpcId;
  pos: Vec2;
  truceRadius: number;
  timer: number;
  maxTimer: number;
  offer: UpgradeOffer;
  playerInside: boolean;
}

export interface SlashEffect {
  id: number;
  pos: Vec2;
  angle: number;
  range: number;
  arcAngle: number;
  timer: number;
  maxTimer: number;
  isFrenzy: boolean;
}

export interface ShockwaveEffect {
  id: number;
  pos: Vec2;
  maxRadius: number;
  timer: number;
  maxTimer: number;
  color: 'gold' | 'fire' | 'crimson' | 'purple';
}

export interface ShadowZone {
  id: number;
  pos: Vec2;
  radius: number;
  timer: number;
}

export interface MeteorStrikeEffect {
  id: number;
  pos: Vec2;
  radius: number;
  delayTimer: number;
  maxDelay: number;
  impactTimer: number;
  exploded: boolean;
}

export interface NightReceiptState {
  completedNight: number;
  timer: number;
  maxTimer: number;
  line: string;
  feeAmount: number;
  killsThisNight: number;
}

export interface ContractCandidate {
  npcId: PartnerNpcId;
  npcName: string;
  pos: Vec2;
  pitch: string;
  ultimateId: UltimateId;
  ultimateName: string;
  ultimateIcon: string;
  ultimateDesc: string;
  tradeCount: number;
  playerNear: boolean;
}

export interface Night6ContractState {
  candidates: ContractCandidate[];
  playerNearSolo: boolean;
  choosingSoloUpgrade: boolean;
}

export type BossIntent = 'CHASE' | 'TELEGRAPH_CHARGE' | 'CHARGING' | 'BARRAGE' | 'SUMMON';

export interface BossEntity {
  id: number;
  name: string;
  pos: Vec2;
  knockbackVel: Vec2;
  hp: number;
  maxHp: number;
  radius: number;
  phase: 1 | 2;
  intent: BossIntent;
  intentTimer: number;
  attackCycleIndex: number;
  chargeDir: Vec2;
  chargeOrigin: Vec2;
  chargeLength: number;
  hitFlashTimer: number;
  slowTimer: number;
  freezeTimer: number;
  nextWoodThresholdPct: number;
}

export interface EndingResultState {
  endingId: EndingId;
  endingNumber: number;
  title: string;
  subtitle: string;
  story: string;
  rewardHint: string;
  isNoir: boolean;
  newlyUnlocked: boolean;
  unlockedNewNpcName: string | null;
  totalUnlockedCount: number;
}

export type TradeChoice = 'BUY' | 'BARGAIN' | 'LEAVE';

export interface NightScopedModifiers {
  rangeMult: number;
  damageMult: number;
  enemySpeedMult: number;
  playerSpeedMult: number;
  noDash: boolean;
}

export interface WorldInput {
  move: Vec2;
  aimAngle: number;
  attackPressed: boolean;
  autoAttack: boolean;
}

export interface GameWorldState {
  phase: GamePhase;
  runState: PlayerRunState;
  player: PlayerBody;
  enemies: EnemyEntity[];
  projectiles: EnemyProjectile[];
  woods: SoulWoodEntity[];
  carryingWoodCount: number;
  carryingWoodValue: number;
  activeNpc: NpcTraderEntity | null;
  npcBark: { text: string; pos: Vec2; timer: number } | null;
  slashes: SlashEffect[];
  shockwaves: ShockwaveEffect[];
  shadowZones: ShadowZone[];
  meteors: MeteorStrikeEffect[];
  aimAngle: number;
  attackCooldown: number;
  ultimateCooldown: number;
  ultimateMaxCooldown: number;
  iframeTimer: number;
  screenShake: number;
  elapsedTime: number;
  nightTimer: number;
  nightDuration: number;
  nightKillsCount: number;
  receiptState: NightReceiptState | null;
  contractState: Night6ContractState | null;
  pendingRecycleChoices: UpgradeOffer[] | null;
  boss: BossEntity | null;
  canSellFinalFire: boolean;
  endingResult: EndingResultState | null;
  enemySpawnTimer: number;
  npcSpawnTimer: number;
  enemySpeedMultiplier: number;
  tempEnemyHasteTimer: number;
  fireDrainMultiplier: number;
  playerSpeedPenalty: number;
  dashCooldownBonus: number;
  dashSpeedMultiplier: number;
  smallWoodPenaltyCount: number;
  woodBlockTimer: number;
  willpowerCooldown: number;
  reviveUsed: boolean;
  skipStreak: number;
  nightModifiers: NightScopedModifiers;
  gamblerDmgBoostTimer: number;
  gamblerSpeedBoostTimer: number;
  gamblerBrickCount: number;
  gamblerJackpotCount: number;
  hideHpBar: boolean;
  doubleNextWave: boolean;
  enemyDodgeChance: number;
  nextHitDoubleRisk: boolean;
  lightRadiusPenalty: number;
  enemyAttackSpeedMult: number;
  bloodPenBonusDmg: number;
  noKnockback: boolean;
  baseDamagePenalty: number;
  soulShieldCooldown: number;
  soulShieldReady: boolean;
  salvationLightTimer: number;
  crowFlockTimer: number;
  crowFlockTickTimer: number;
  crowTalonStacks: number;
  vultureBuffStacks: number;
  vultureBuffTimer: number;
  extraDamageRiskChance: number;
  skipNextReceiptFlag: boolean;
  companionPos: Vec2;
  companionActionTimer: number;
  companionAtkBoostTimer: number;
  companionShieldCooldown: number;
  companionShieldReady: boolean;
  orbitAngle: number;
  orbitHitCooldowns: Record<number, number>;
  dashTrailNodes: Array<{ id: number; pos: Vec2; timer: number }>;
  killsCount: number;
  godMode: boolean;
  isGameOver: boolean;
  gameOverReason: string | null;
  bannerText: string | null;
  bannerTimer: number;
  nextEntityId: number;
}
