export type GamePhase =
  | 'COMBAT'
  | 'NIGHT_RECEIPT'
  | 'NIGHT_6_CONTRACT'
  | 'BOSS_FIGHT'
  | 'ENDING';

export type PartnerNpcId = 'npc_ash' | 'npc_shadow';
export type UltimateId = 'ult_ash_meteor' | 'ult_shadow_freeze';
export type EndingId =
  | 'end_npc_ash'
  | 'end_npc_shadow'
  | 'end_solo'
  | 'end_greed'
  | 'end_quit';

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
}

export interface PlayerBody {
  pos: Vec2;
  facingX: 1 | -1;
  dashTimer: number;
  dashCooldown: number;
  dashDir: Vec2;
  isMoving: boolean;
}

export type EnemyKind = 'grunt' | 'thief' | 'ranged' | 'elite';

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
  | 'enemy_haste_night'
  | 'enemy_haste_perm'
  | 'fire_drain_perm'
  | 'range_down_night'
  | 'damage_down_night'
  | 'wood_block_20s'
  | 'small_wood_pickup'
  | 'dash_cd_up'
  | 'lose_hp_1'
  | 'move_speed_down';

export interface UpgradeOffer {
  id: string;
  npcId: 'solo' | 'npc_ash' | 'npc_shadow';
  npcName: string;
  icon: string;
  name: string;
  shortDesc: string;
  fireCost: number;
  bargainText: string;
  bargainPenalty: BargainPenaltyKind;
}

export interface NpcTraderEntity {
  id: number;
  npcId: 'solo' | 'npc_ash' | 'npc_shadow';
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
  totalUnlockedCount: number;
}

export type TradeChoice = 'BUY' | 'BARGAIN' | 'LEAVE';

export interface NightScopedModifiers {
  rangeMult: number;
  damageMult: number;
  enemySpeedMult: number;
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
  boss: BossEntity | null;
  canSellFinalFire: boolean;
  endingResult: EndingResultState | null;
  enemySpawnTimer: number;
  npcSpawnTimer: number;
  enemySpeedMultiplier: number;
  fireDrainMultiplier: number;
  playerSpeedPenalty: number;
  dashCooldownBonus: number;
  smallWoodPenaltyCount: number;
  woodBlockTimer: number;
  willpowerCooldown: number;
  reviveUsed: boolean;
  skipStreak: number;
  nightModifiers: NightScopedModifiers;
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
