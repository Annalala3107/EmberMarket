export type GamePhase =
  | 'COMBAT'
  | 'NIGHT_RECEIPT'
  | 'NIGHT_6_CONTRACT'
  | 'BOSS_FIGHT'
  | 'ENDING';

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

export type EnemyKind = 'grunt' | 'thief' | 'elite';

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
}

export interface SoulWoodEntity {
  id: number;
  pos: Vec2;
  value: number;
}

export type BargainPenaltyKind = 'spawn_elite' | 'enemy_haste' | 'fire_drain_up';

export interface UpgradeOffer {
  id: string;
  npcId: string;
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
  color: 'gold' | 'fire';
}

export type TradeChoice = 'BUY' | 'BARGAIN' | 'LEAVE';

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
  woods: SoulWoodEntity[];
  carryingWoodCount: number;
  carryingWoodValue: number;
  activeNpc: NpcTraderEntity | null;
  slashes: SlashEffect[];
  shockwaves: ShockwaveEffect[];
  aimAngle: number;
  attackCooldown: number;
  iframeTimer: number;
  screenShake: number;
  elapsedTime: number;
  nightTimer: number;
  nightDuration: number;
  enemySpawnTimer: number;
  npcSpawnTimer: number;
  enemySpeedMultiplier: number;
  fireDrainMultiplier: number;
  orbitAngle: number;
  orbitHitCooldowns: Record<number, number>;
  dashTrailNodes: Array<{ id: number; pos: Vec2; timer: number }>;
  killsCount: number;
  isGameOver: boolean;
  gameOverReason: string | null;
  bannerText: string | null;
  bannerTimer: number;
  nextEntityId: number;
}
