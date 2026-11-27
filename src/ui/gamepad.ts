import type { Vec2 } from '../core/types.ts';

export interface GamepadSnapshot {
  connected: boolean;
  move: Vec2;
  aimAngle: number | null;
  attackHeld: boolean;
  dashJustPressed: boolean;
  ultimateJustPressed: boolean;
  quitBossJustPressed: boolean;
  tradeChoiceJustPressed: 'BUY' | 'BARGAIN' | 'LEAVE' | null;
}

const DEADZONE = 0.22;

export class GamepadPoller {
  private prevButtons: boolean[] = [];

  public poll(): GamepadSnapshot {
    const empty: GamepadSnapshot = {
      connected: false,
      move: { x: 0, z: 0 },
      aimAngle: null,
      attackHeld: false,
      dashJustPressed: false,
      ultimateJustPressed: false,
      quitBossJustPressed: false,
      tradeChoiceJustPressed: null,
    };

    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return empty;
    }

    const pads = navigator.getGamepads();
    const pad = Array.from(pads).find((p) => p && p.connected);
    if (!pad) {
      this.prevButtons = [];
      return empty;
    }

    const ax0 = Math.abs(pad.axes[0] ?? 0) > DEADZONE ? pad.axes[0] : 0;
    const ax1 = Math.abs(pad.axes[1] ?? 0) > DEADZONE ? pad.axes[1] : 0;

    // D-Pad fallback (12 up, 13 down, 14 left, 15 right)
    const dUp = pad.buttons[12]?.pressed ? -1 : 0;
    const dDown = pad.buttons[13]?.pressed ? 1 : 0;
    const dLeft = pad.buttons[14]?.pressed ? -1 : 0;
    const dRight = pad.buttons[15]?.pressed ? 1 : 0;

    const move: Vec2 = {
      x: Math.abs(ax0) > 0 ? ax0 : dRight + dLeft,
      z: Math.abs(ax1) > 0 ? ax1 : dDown + dUp,
    };

    const rx = pad.axes[2] ?? 0;
    const rz = pad.axes[3] ?? 0;
    const aimAngle = Math.hypot(rx, rz) > DEADZONE ? Math.atan2(rz, rx) : null;

    const isPressed = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
    const justPressed = (idx: number) => isPressed(idx) && !this.prevButtons[idx];

    const snap: GamepadSnapshot = {
      connected: true,
      move,
      aimAngle,
      attackHeld: isPressed(2) || isPressed(7), // X or RT
      dashJustPressed: justPressed(0) || justPressed(4), // A or LB
      ultimateJustPressed: justPressed(3) || justPressed(5), // Y or RB
      quitBossJustPressed: justPressed(1), // B
      tradeChoiceJustPressed: justPressed(12)
        ? 'BUY'
        : justPressed(13)
          ? 'BARGAIN'
          : justPressed(15)
            ? 'LEAVE'
            : null,
    };

    this.prevButtons = pad.buttons.map((b) => Boolean(b?.pressed));
    return snap;
  }
}
