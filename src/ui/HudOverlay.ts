import { DASH_COOLDOWN } from '../core/constants.ts';
import type { GameWorldState, TradeChoice } from '../core/types.ts';
import { GRAYBOX_UPGRADE_POOL } from '../core/upgrades.ts';
import { isEmberFrenzy } from '../core/world.ts';
import { getAtmosphereForNight } from '../data/atmosphere.ts';
import type { ScreenProjection } from '../render/ArenaScene.ts';

export interface HudCallbacks {
  onTradeChoice: (choice: TradeChoice) => void;
  onSpawnNpc: () => void;
  onSpawnWave: () => void;
  onToggleFrenzy: () => void;
  onRefuelFire: () => void;
  onRestart: () => void;
}

/**
 * Interactive Graybox HUD + Floating NPC Visual Trade Card + Quick Sandbox Test Bar.
 */
export class HudOverlay {
  private readonly vignetteEl: HTMLDivElement;
  private readonly root: HTMLDivElement;
  private readonly nightLabelEl: HTMLDivElement;
  private readonly fireValueEl: HTMLSpanElement;
  private readonly fireBarEl: HTMLDivElement;
  private readonly frenzyPillEl: HTMLDivElement;
  private readonly dashValueEl: HTMLSpanElement;
  private readonly dashBarEl: HTMLDivElement;
  private readonly hpValueEl: HTMLSpanElement;
  private readonly killsValueEl: HTMLSpanElement;
  private readonly woodCarryEl: HTMLDivElement;
  private readonly upgradesRowEl: HTMLDivElement;
  private readonly bannerEl: HTMLDivElement;

  private readonly npcPopupEl: HTMLDivElement;
  private readonly npcNameEl: HTMLSpanElement;
  private readonly npcTimerEl: HTMLSpanElement;
  private readonly npcEquationEl: HTMLDivElement;
  private readonly npcDescEl: HTMLDivElement;
  private readonly npcHintEl: HTMLDivElement;
  private readonly npcActionsEl: HTMLDivElement;
  private readonly buyBtnEl: HTMLButtonElement;
  private readonly bargainBtnEl: HTMLButtonElement;

  private readonly gameOverEl: HTMLDivElement;
  private readonly gameOverReasonEl: HTMLParagraphElement;
  private lastUpgradeCount = -1;

  constructor(container: HTMLElement, callbacks: HudCallbacks) {
    this.vignetteEl = document.createElement('div');
    this.vignetteEl.className = 'frenzy-vignette';
    container.appendChild(this.vignetteEl);

    this.root = document.createElement('div');
    this.root.className = 'hud-root';
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-badge">
          <div class="hud-title">Chợ Đêm Ranh Giới — 2.5D Pixel Billboard</div>
          <div class="hud-subtitle" data-night-label>Đêm 1 • Sương Mù Xanh</div>
          <div class="legend-row">
            <span><i class="dot dot--blue"></i>Bạn (Sprite Xanh)</span>
            <span><i class="dot dot--red"></i>Quái (Sprite Đỏ)</span>
            <span><i class="dot dot--orange"></i>Lửa &amp; Củi (Cam)</span>
            <span><i class="dot dot--yellow"></i>NPC (Sprite Vàng)</span>
          </div>
        </div>

        <div class="hud-badge hud-stats">
          <div>
            <div class="stat-row">
              <span>🟠 Lửa Trại</span>
              <span data-fire-val>100%</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill bar-fill--fire" data-fire-bar style="width: 100%"></div>
            </div>
          </div>
          <div class="frenzy-pill" data-frenzy-pill>
            🔥 EMBER FRENZY (&lt;30% Lửa): x2 Sát thương • x1.5 Tốc chạy!
          </div>
          <div>
            <div class="stat-row">
              <span>💨 Lướt (Shift)</span>
              <span data-dash-val>Sẵn sàng</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill bar-fill--dash" data-dash-bar style="width: 100%"></div>
            </div>
          </div>
          <div class="stat-row">
            <span>❤️ Sinh Lực</span>
            <span data-hp-val>♥ ♥ ♥ ♥</span>
          </div>
          <div class="stat-row">
            <span>⚔️ Quái đã hạ</span>
            <span data-kills-val>0</span>
          </div>
          <div class="wood-carry-pill" data-wood-carry>
            🪵 Củi Hồn đang vác: 0 (Hạ quái đỏ để nhặt)
          </div>
          <div class="upgrades-row" data-upgrades-row></div>
        </div>
      </div>

      <div class="banner-toast" data-banner style="display: none"></div>

      <div class="hud-bottom">
        <div class="controls-hint">
          <kbd>WASD</kbd> Di chuyển •
          <kbd>Chuột</kbd> Nhắm &amp; Tự chém (hoặc Click trái) •
          <kbd>Shift</kbd> Lướt •
          <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> Giao dịch trong vòng vàng
        </div>

        <div class="sandbox-bar">
          <button class="sandbox-btn" data-act="npc">🟡 Gọi NPC (T)</button>
          <button class="sandbox-btn" data-act="wave">🔴 Gọi Quái (G)</button>
          <button class="sandbox-btn" data-act="frenzy">🔥 Test Frenzy 25% (F)</button>
          <button class="sandbox-btn" data-act="heal">🟠 +30% Lửa (H)</button>
          <button class="sandbox-btn" data-act="restart">🔄 Chơi lại (R)</button>
        </div>
      </div>
    `;
    container.appendChild(this.root);

    // Floating NPC Trade Card
    this.npcPopupEl = document.createElement('div');
    this.npcPopupEl.className = 'npc-popup';
    this.npcPopupEl.style.display = 'none';
    this.npcPopupEl.innerHTML = `
      <div class="npc-popup-header">
        <span data-npc-name>🟡 NPC</span>
        <span data-npc-timer>9.0s</span>
      </div>
      <div class="npc-visual-equation" data-npc-eq>🔥 -18% ➔ 🗡️</div>
      <div class="npc-offer-desc" data-npc-desc></div>
      <div class="npc-step-hint" data-npc-hint>👉 Bước vào vòng tròn vàng để giao dịch (Quái không thể vào!)</div>
      <div class="npc-actions" data-npc-actions style="display: none">
        <button class="trade-btn trade-btn--buy" data-trade="BUY">[1] Mua</button>
        <button class="trade-btn trade-btn--bargain" data-trade="BARGAIN">[2] Mặc cả (0% Lửa)</button>
        <button class="trade-btn" data-trade="LEAVE">[3] Bỏ đi (Nổ sóng đẩy quái)</button>
      </div>
    `;
    container.appendChild(this.npcPopupEl);

    // Game Over Overlay
    this.gameOverEl = document.createElement('div');
    this.gameOverEl.className = 'gameover-modal';
    this.gameOverEl.innerHTML = `
      <div class="gameover-card">
        <h2>💀 CA TRỰC THẤT BẠI</h2>
        <p data-gameover-reason></p>
        <button class="sandbox-btn" data-gameover-restart style="padding: 9px 18px; font-size: 14px;">
          🔄 Bắt đầu lại ca trực (Phím R)
        </button>
      </div>
    `;
    container.appendChild(this.gameOverEl);

    this.nightLabelEl = this.root.querySelector('[data-night-label]')!;
    this.fireValueEl = this.root.querySelector('[data-fire-val]')!;
    this.fireBarEl = this.root.querySelector('[data-fire-bar]')!;
    this.frenzyPillEl = this.root.querySelector('[data-frenzy-pill]')!;
    this.dashValueEl = this.root.querySelector('[data-dash-val]')!;
    this.dashBarEl = this.root.querySelector('[data-dash-bar]')!;
    this.hpValueEl = this.root.querySelector('[data-hp-val]')!;
    this.killsValueEl = this.root.querySelector('[data-kills-val]')!;
    this.woodCarryEl = this.root.querySelector('[data-wood-carry]')!;
    this.upgradesRowEl = this.root.querySelector('[data-upgrades-row]')!;
    this.bannerEl = this.root.querySelector('[data-banner]')!;

    this.npcNameEl = this.npcPopupEl.querySelector('[data-npc-name]')!;
    this.npcTimerEl = this.npcPopupEl.querySelector('[data-npc-timer]')!;
    this.npcEquationEl = this.npcPopupEl.querySelector('[data-npc-eq]')!;
    this.npcDescEl = this.npcPopupEl.querySelector('[data-npc-desc]')!;
    this.npcHintEl = this.npcPopupEl.querySelector('[data-npc-hint]')!;
    this.npcActionsEl = this.npcPopupEl.querySelector('[data-npc-actions]')!;
    this.buyBtnEl = this.npcPopupEl.querySelector('[data-trade="BUY"]')!;
    this.bargainBtnEl = this.npcPopupEl.querySelector('[data-trade="BARGAIN"]')!;

    this.gameOverReasonEl = this.gameOverEl.querySelector('[data-gameover-reason]')!;

    // Wire Sandbox & Trade Events
    this.root.querySelector('[data-act="npc"]')!.addEventListener('click', callbacks.onSpawnNpc);
    this.root.querySelector('[data-act="wave"]')!.addEventListener('click', callbacks.onSpawnWave);
    this.root
      .querySelector('[data-act="frenzy"]')!
      .addEventListener('click', callbacks.onToggleFrenzy);
    this.root.querySelector('[data-act="heal"]')!.addEventListener('click', callbacks.onRefuelFire);
    this.root.querySelector('[data-act="restart"]')!.addEventListener('click', callbacks.onRestart);
    this.gameOverEl
      .querySelector('[data-gameover-restart]')!
      .addEventListener('click', callbacks.onRestart);

    this.npcPopupEl.querySelectorAll<HTMLButtonElement>('[data-trade]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const choice = btn.dataset.trade as TradeChoice;
        callbacks.onTradeChoice(choice);
      });
    });
  }

  public update(world: GameWorldState, npcScreen: ScreenProjection | null): void {
    const preset = getAtmosphereForNight(world.runState.currentNight);
    const remainNight = Math.max(0, Math.ceil(world.nightDuration - world.nightTimer));
    this.nightLabelEl.textContent = `Đêm ${world.runState.currentNight} (${remainNight}s) • ${preset.label}`;

    const firePct = Math.max(0, Math.min(100, Math.round(world.runState.fireLevel)));
    const frenzy = isEmberFrenzy(world.runState.fireLevel);
    this.fireValueEl.textContent = `${firePct}%`;
    this.fireBarEl.style.width = `${firePct}%`;
    this.fireBarEl.className = frenzy ? 'bar-fill bar-fill--frenzy' : 'bar-fill bar-fill--fire';
    this.frenzyPillEl.classList.toggle('is-active', frenzy);
    this.vignetteEl.classList.toggle('is-active', frenzy);

    const dashReadyPct = Math.max(
      0,
      Math.min(100, ((DASH_COOLDOWN - world.player.dashCooldown) / DASH_COOLDOWN) * 100),
    );
    this.dashBarEl.style.width = `${dashReadyPct}%`;
    this.dashValueEl.textContent =
      world.player.dashCooldown <= 0 ? 'Sẵn sàng' : `${world.player.dashCooldown.toFixed(1)}s`;

    this.hpValueEl.textContent = Array.from({ length: world.runState.maxHp }, (_, idx) =>
      idx < world.runState.hp ? '♥' : '♡',
    ).join(' ');
    this.killsValueEl.textContent = String(world.killsCount);

    if (world.carryingWoodCount > 0) {
      this.woodCarryEl.textContent = `🪵 Đang vác ${world.carryingWoodCount} Củi (+${Math.round(world.carryingWoodValue)}% Lửa) ➔ Lại gần Lửa Cam để nạp!`;
    } else {
      this.woodCarryEl.textContent = '🪵 Củi Hồn đang vác: 0 (Hạ quái đỏ để nhặt củi)';
    }

    if (world.runState.ownedUpgrades.length !== this.lastUpgradeCount) {
      this.lastUpgradeCount = world.runState.ownedUpgrades.length;
      this.upgradesRowEl.innerHTML = world.runState.ownedUpgrades
        .map((id) => {
          const meta = GRAYBOX_UPGRADE_POOL.find((u) => u.id === id);
          return `<span class="upgrade-chip" title="${meta?.name ?? id}">${meta?.icon ?? '✨'} ${meta?.name ?? id}</span>`;
        })
        .join('');
    }

    if (world.bannerText) {
      this.bannerEl.style.display = 'block';
      this.bannerEl.textContent = world.bannerText;
    } else {
      this.bannerEl.style.display = 'none';
    }

    // Update Floating NPC Trade UI
    if (world.activeNpc && npcScreen) {
      const { offer, timer, playerInside } = world.activeNpc;
      this.npcPopupEl.style.display = 'block';
      this.npcPopupEl.style.left = `${npcScreen.x}px`;
      this.npcPopupEl.style.top = `${npcScreen.y}px`;

      this.npcNameEl.textContent = npcScreen.inViewport
        ? `🟡 ${offer.npcName}`
        : `🧭 Hướng NPC Vàng (${offer.npcName})`;
      this.npcTimerEl.textContent = `⏳ ${timer.toFixed(1)}s`;
      this.npcEquationEl.textContent = `[🔥 -${offer.fireCost}% Lửa] ➔ [${offer.icon} ${offer.name}]`;
      this.npcDescEl.textContent = offer.shortDesc;

      if (playerInside) {
        this.npcHintEl.textContent = '🛡️ Đang trong Vòng Đình Chiến (An toàn khỏi quái!)';
        this.npcActionsEl.style.display = 'flex';
        this.buyBtnEl.textContent = `[1] Mua: -${offer.fireCost}% Lửa ➔ Nhận ${offer.icon}`;
        this.bargainBtnEl.textContent = `[2] Mặc cả (0% Lửa): ${offer.bargainText}`;
      } else {
        this.npcHintEl.textContent = '👉 Bước vào vòng tròn VÀNG để mở giao dịch!';
        this.npcActionsEl.style.display = 'none';
      }
    } else {
      this.npcPopupEl.style.display = 'none';
    }

    // Game Over Modal
    this.gameOverEl.classList.toggle('is-open', world.isGameOver);
    if (world.isGameOver) {
      this.gameOverReasonEl.textContent = `${world.gameOverReason ?? ''} • Sống sót tới Đêm ${world.runState.currentNight}, hạ ${world.killsCount} quái.`;
    }
  }
}
