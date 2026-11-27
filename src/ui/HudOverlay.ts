import { DASH_COOLDOWN } from '../core/constants.ts';
import type { PlayerBody, PlayerRunState } from '../core/types.ts';
import { getAtmosphereForNight } from '../data/atmosphere.ts';

/**
 * Minimal Day 1 HUD showing current night atmosphere, fire gauge, dash cooldown, and controls.
 */
export class HudOverlay {
  private readonly root: HTMLDivElement;
  private readonly nightLabelEl: HTMLDivElement;
  private readonly fireValueEl: HTMLSpanElement;
  private readonly fireBarEl: HTMLDivElement;
  private readonly dashValueEl: HTMLSpanElement;
  private readonly dashBarEl: HTMLDivElement;
  private readonly hpValueEl: HTMLSpanElement;

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'hud-root';
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-badge">
          <div class="hud-title">Chợ Đêm Ranh Giới</div>
          <div class="hud-subtitle" data-night-label>Đêm 1 — Sương Mù Xanh</div>
        </div>
        <div class="hud-badge hud-stats">
          <div>
            <div class="stat-row">
              <span>Lửa Trại</span>
              <span data-fire-val>100%</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill bar-fill--fire" data-fire-bar style="width: 100%"></div>
            </div>
          </div>
          <div>
            <div class="stat-row">
              <span>Lướt (Shift)</span>
              <span data-dash-val>Sẵn sàng</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill bar-fill--dash" data-dash-bar style="width: 100%"></div>
            </div>
          </div>
          <div class="stat-row">
            <span>Sinh Lực (Tim)</span>
            <span data-hp-val>♥ ♥ ♥ ♥</span>
          </div>
        </div>
      </div>
      <div class="hud-bottom">
        <div class="controls-hint">
          <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Di chuyển &nbsp;•&nbsp;
          <kbd>Shift</kbd> Lướt (Dash)
        </div>
      </div>
    `;
    container.appendChild(this.root);

    this.nightLabelEl = this.root.querySelector('[data-night-label]')!;
    this.fireValueEl = this.root.querySelector('[data-fire-val]')!;
    this.fireBarEl = this.root.querySelector('[data-fire-bar]')!;
    this.dashValueEl = this.root.querySelector('[data-dash-val]')!;
    this.dashBarEl = this.root.querySelector('[data-dash-bar]')!;
    this.hpValueEl = this.root.querySelector('[data-hp-val]')!;
  }

  public update(body: PlayerBody, runState: PlayerRunState): void {
    const preset = getAtmosphereForNight(runState.currentNight);
    this.nightLabelEl.textContent = preset.label;

    const firePct = Math.max(0, Math.min(100, Math.round(runState.fireLevel)));
    this.fireValueEl.textContent = `${firePct}%`;
    this.fireBarEl.style.width = `${firePct}%`;

    const dashReadyPct = Math.max(
      0,
      Math.min(100, ((DASH_COOLDOWN - body.dashCooldown) / DASH_COOLDOWN) * 100),
    );
    this.dashBarEl.style.width = `${dashReadyPct}%`;
    this.dashValueEl.textContent =
      body.dashCooldown <= 0 ? 'Sẵn sàng' : `${body.dashCooldown.toFixed(1)}s`;

    this.hpValueEl.textContent = Array.from({ length: runState.maxHp }, (_, idx) =>
      idx < runState.hp ? '♥' : '♡',
    ).join(' ');
  }
}
