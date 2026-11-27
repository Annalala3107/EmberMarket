import { describe, expect, it } from 'vitest';
import {
  ARENA_RADIUS,
  CAMPFIRE_COLLISION_RADIUS,
  DASH_COOLDOWN,
  DASH_DURATION,
  DASH_SPEED,
  PLAYER_BASE_SPEED,
  PLAYER_RADIUS,
} from './constants.ts';
import {
  clampPlayerToArena,
  createInitialPlayerBody,
  createInitialRunState,
  normalizeMoveInput,
  rotateMoveInputByCameraYaw,
  stepPlayerMovement,
  triggerDash,
} from './movement.ts';

describe('core/movement', () => {
  it('initializes run state with 4 HP and 100% fire', () => {
    const state = createInitialRunState();
    expect(state.currentNight).toBe(1);
    expect(state.hp).toBe(4);
    expect(state.maxHp).toBe(4);
    expect(state.fireLevel).toBe(100);
    expect(state.contractedNPC).toBeNull();
  });

  it('normalizes diagonal movement input to unit length', () => {
    const dir = normalizeMoveInput({ x: 1, z: 1 });
    expect(Math.hypot(dir.x, dir.z)).toBeCloseTo(1, 5);

    const zero = normalizeMoveInput({ x: 0, z: 0 });
    expect(zero).toEqual({ x: 0, z: 0 });
  });

  it('moves player at PLAYER_BASE_SPEED and updates facingX', () => {
    const start = createInitialPlayerBody();
    const next = stepPlayerMovement(start, { x: -1, z: 0 }, 0.5);

    expect(next.pos.x).toBeCloseTo(start.pos.x - PLAYER_BASE_SPEED * 0.5, 4);
    expect(next.pos.z).toBeCloseTo(start.pos.z, 4);
    expect(next.facingX).toBe(-1);
    expect(next.isMoving).toBe(true);
  });

  it('clamps player inside outer arena circle and outside central campfire core', () => {
    const outside = clampPlayerToArena({ x: ARENA_RADIUS + 10, z: 0 });
    expect(Math.hypot(outside.x, outside.z)).toBeCloseTo(ARENA_RADIUS - PLAYER_RADIUS, 5);

    const insideFire = clampPlayerToArena({ x: 0.2, z: 0 });
    expect(Math.hypot(insideFire.x, insideFire.z)).toBeCloseTo(CAMPFIRE_COLLISION_RADIUS, 5);

    const exactCenter = clampPlayerToArena({ x: 0, z: 0 });
    expect(Math.hypot(exactCenter.x, exactCenter.z)).toBeCloseTo(CAMPFIRE_COLLISION_RADIUS, 5);
  });

  it('triggers dash at DASH_SPEED and enforces cooldown until expired', () => {
    const start = createInitialPlayerBody();
    const first = triggerDash(start, { x: 0, z: 1 });
    expect(first.triggered).toBe(true);
    expect(first.body.dashTimer).toBe(DASH_DURATION);
    expect(first.body.dashCooldown).toBe(DASH_COOLDOWN);

    // Cannot re-trigger immediately while on cooldown
    const blocked = triggerDash(first.body, { x: 1, z: 0 });
    expect(blocked.triggered).toBe(false);

    // Moves at DASH_SPEED while dashing
    const midDash = stepPlayerMovement(first.body, { x: 0, z: 0 }, 0.1);
    expect(midDash.pos.z).toBeCloseTo(start.pos.z + DASH_SPEED * 0.1, 4);
    expect(midDash.dashTimer).toBeCloseTo(DASH_DURATION - 0.1, 5);

    // After cooldown finishes, dash becomes available again
    const cooled = stepPlayerMovement(midDash, { x: 0, z: 0 }, DASH_COOLDOWN);
    expect(cooled.dashTimer).toBe(0);
    expect(cooled.dashCooldown).toBe(0);

    const second = triggerDash(cooled, { x: 0, z: 0 });
    expect(second.triggered).toBe(true);
    expect(second.body.dashDir).toEqual({ x: cooled.facingX, z: 0 });
  });

  it('rotates WASD movement relative to camera yaw so W always moves straight up on screen', () => {
    const w = { x: 0, z: -1 };
    const d = { x: 1, z: 0 };

    const at0 = rotateMoveInputByCameraYaw(w, 0);
    expect(at0.x).toBeCloseTo(0, 5);
    expect(at0.z).toBeCloseTo(-1, 5);

    const wAt90 = rotateMoveInputByCameraYaw(w, Math.PI / 2);
    expect(wAt90.x).toBeCloseTo(-1, 5);
    expect(wAt90.z).toBeCloseTo(0, 5);

    const dAt90 = rotateMoveInputByCameraYaw(d, Math.PI / 2);
    expect(dAt90.x).toBeCloseTo(0, 5);
    expect(dAt90.z).toBeCloseTo(-1, 5);

    const wAt45 = rotateMoveInputByCameraYaw(w, Math.PI / 4);
    expect(Math.hypot(wAt45.x, wAt45.z)).toBeCloseTo(1, 5);
    expect(wAt45.x).toBeCloseTo(-Math.SQRT1_2, 5);
    expect(wAt45.z).toBeCloseTo(-Math.SQRT1_2, 5);

    const wAtNeg45 = rotateMoveInputByCameraYaw(w, -Math.PI / 4);
    expect(wAtNeg45.x).toBeCloseTo(Math.SQRT1_2, 5);
    expect(wAtNeg45.z).toBeCloseTo(-Math.SQRT1_2, 5);

    const wAt180 = rotateMoveInputByCameraYaw(w, Math.PI);
    expect(wAt180.x).toBeCloseTo(0, 5);
    expect(wAt180.z).toBeCloseTo(1, 5);
  });
});
