import {
  ARENA_RADIUS,
  CAMPFIRE_COLLISION_RADIUS,
  DASH_COOLDOWN,
  DASH_DURATION,
  DASH_SPEED,
  DEFAULT_MAX_HP,
  INITIAL_FIRE_LEVEL,
  PLAYER_BASE_SPEED,
  PLAYER_RADIUS,
} from './constants.ts';
import type { EndlessLoadout, PlayerBody, PlayerRunState, Vec2 } from './types.ts';

/** Creates the initial run state matching GDD v3.0 defaults (supports Endless Mode). */
export function createInitialRunState(options?: {
  isEndless?: boolean;
  loadout?: EndlessLoadout;
}): PlayerRunState {
  return {
    currentNight: 1,
    fireLevel: INITIAL_FIRE_LEVEL,
    totalFireSold: 0,
    hp: DEFAULT_MAX_HP,
    maxHp: DEFAULT_MAX_HP,
    ownedUpgrades: [],
    npcTradeCount: {},
    contractedNPC: null,
    activeUltimateId: null,
    soldFinalFireToBoss: false,
    isEndless: Boolean(options?.isEndless),
    endlessLoadout: options?.loadout ?? {
      companionNpcId: null,
      startingWeaponId: 'default',
    },
  };
}

/** Creates the initial player body positioned slightly south of the campfire. */
export function createInitialPlayerBody(): PlayerBody {
  return {
    pos: { x: 0, z: 3.5 },
    facingX: 1,
    dashTimer: 0,
    dashCooldown: 0,
    dashDir: { x: 1, z: 0 },
    isMoving: false,
  };
}

/** Normalizes 2D movement input so diagonal movement matches cardinal speed. */
export function normalizeMoveInput(input: Vec2): Vec2 {
  const len = Math.hypot(input.x, input.z);
  if (len <= 1e-6) {
    return { x: 0, z: 0 };
  }
  return { x: input.x / len, z: input.z / len };
}

/**
 * Rotates raw screen-space WASD input (W = {0,-1}, D = {+1,0}) into world XZ coordinates
 * relative to the camera's current yaw rotation so pressing W always moves straight up on screen.
 */
export function rotateMoveInputByCameraYaw(raw: Vec2, cameraYaw: number): Vec2 {
  const c = Math.cos(cameraYaw);
  const s = Math.sin(cameraYaw);
  return {
    x: raw.x * c + raw.z * s,
    z: -raw.x * s + raw.z * c,
  };
}

/** Triggers a dash along the current movement vector (or facing direction if idle). */
export function triggerDash(
  body: PlayerBody,
  moveInput: Vec2,
  cooldownBonus = 0,
): { body: PlayerBody; triggered: boolean } {
  if (body.dashCooldown > 0 || body.dashTimer > 0) {
    return { body, triggered: false };
  }

  const normalized = normalizeMoveInput(moveInput);
  const hasDirection = normalized.x !== 0 || normalized.z !== 0;
  const dashDir: Vec2 = hasDirection ? normalized : { x: body.facingX, z: 0 };

  return {
    triggered: true,
    body: {
      ...body,
      dashTimer: DASH_DURATION,
      dashCooldown: DASH_COOLDOWN + Math.max(0, cooldownBonus),
      dashDir,
    },
  };
}

/** Keeps the player inside the circular arena and outside the central campfire core. */
export function clampPlayerToArena(pos: Vec2): Vec2 {
  let { x, z } = pos;
  const distFromCenter = Math.hypot(x, z);

  if (distFromCenter < CAMPFIRE_COLLISION_RADIUS) {
    if (distFromCenter <= 1e-6) {
      return { x: 0, z: CAMPFIRE_COLLISION_RADIUS };
    }
    const scale = CAMPFIRE_COLLISION_RADIUS / distFromCenter;
    x *= scale;
    z *= scale;
  }

  const maxAllowed = ARENA_RADIUS - PLAYER_RADIUS;
  const clampedDist = Math.hypot(x, z);
  if (clampedDist > maxAllowed) {
    const scale = maxAllowed / clampedDist;
    x *= scale;
    z *= scale;
  }

  return { x, z };
}

/** Advances player movement, dash timers, facing direction, and arena bounds by dt seconds. */
export function stepPlayerMovement(
  body: PlayerBody,
  moveInput: Vec2,
  dt: number,
  speedMultiplier = 1.0,
  dashSpeedMultiplier = 1.0,
): PlayerBody {
  const safeDt = Math.max(0, dt);
  const normalized = normalizeMoveInput(moveInput);
  const nextCooldown = Math.max(0, body.dashCooldown - safeDt);
  const isDashing = body.dashTimer > 0;
  const nextDashTimer = Math.max(0, body.dashTimer - safeDt);

  const moveSpeed = PLAYER_BASE_SPEED * speedMultiplier;
  const effectiveDashSpeed = DASH_SPEED * dashSpeedMultiplier;
  const velocity = isDashing
    ? { x: body.dashDir.x * effectiveDashSpeed, z: body.dashDir.z * effectiveDashSpeed }
    : { x: normalized.x * moveSpeed, z: normalized.z * moveSpeed };

  const rawNextPos: Vec2 = {
    x: body.pos.x + velocity.x * safeDt,
    z: body.pos.z + velocity.z * safeDt,
  };

  const clampedPos = clampPlayerToArena(rawNextPos);

  let facingX = body.facingX;
  if (Math.abs(normalized.x) > 0.01) {
    facingX = normalized.x >= 0 ? 1 : -1;
  } else if (isDashing && Math.abs(body.dashDir.x) > 0.01) {
    facingX = body.dashDir.x >= 0 ? 1 : -1;
  }

  const isMoving = isDashing || normalized.x !== 0 || normalized.z !== 0;

  return {
    pos: clampedPos,
    facingX,
    dashTimer: nextDashTimer,
    dashCooldown: nextCooldown,
    dashDir: body.dashDir,
    isMoving,
  };
}
