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
