import { DASH_COOLDOWN } from '../core/constants.ts';
import type { EnemyKind, GameWorldState, TradeChoice } from '../core/types.ts';
import { getUpgradeById, UPGRADE_CATALOG } from '../core/upgrades.ts';
import { isEmberFrenzy } from '../core/world.ts';
import { getAtmosphereForNight } from '../data/atmosphere.ts';
import type { ScreenProjection } from '../render/ArenaScene.ts';

export interface HudCallbacks {
  onTradeChoice: (choice: TradeChoice) => void;
  onSkipReceipt: () => void;
  onJumpNight: (night: number) => void;
  onSpawnNpc: (npcId?: 'solo' | 'npc_ash' | 'npc_shadow') => void;
  onSpawnEnemy: (kind: EnemyKind) => void;
  onTriggerReceipt: () => void;
  onToggleFrenzy: () => void;
  onRefuelFire: () => void;
  onToggleGodMode: () => void;
  onGrantUpgrade: (id: string) => void;
  onRestart: () => void;
}

/**
 * Day 2 HUD:
 * - Clean combat HUD + 12-upgrade chips
 * - Floating NPC Visual Trade Card + Offscreen Directional Arrow + NPC Bark bubble
 * - 5-second Debt Receipt (Biên Lai Đòi Nợ) modal between nights
 * - Toggleable F1 Debug Console Drawer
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

  private readonly barkBubbleEl: HTMLDivElement;
  private readonly offscreenArrowEl: HTMLDivElement;

  private readonly receiptModalEl: HTMLDivElement;
  private readonly receiptNightEl: HTMLDivElement;
  private readonly receiptLineEl: HTMLDivElement;
  private readonly receiptKillsEl: HTMLSpanElement;
  private readonly receiptFeeEl: HTMLSpanElement;
  private readonly receiptSoldEl: HTMLSpanElement;
  private readonly receiptSkipBtnEl: HTMLButtonElement;

  private readonly debugDrawerEl: HTMLDivElement;
  private readonly godModeBtnEl: HTMLButtonElement;
  private debugOpen = false;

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
          <div class="hud-title">Chợ Đêm Ranh Giới — Ngày 2 (2.5D)</div>
          <div class="hud-subtitle" data-night-label>Đêm 1 • Sương Mù Xanh</div>
          <div class="legend-row">
            <span><i class="dot dot--blue"></i>Bạn</span>
            <span><i class="dot dot--red"></i>Quái / Đánh xa</span>
            <span><i class="dot dot--orange"></i>Lửa &amp; Củi</span>
            <span><i class="dot dot--yellow"></i>NPC (Tro / Bóng)</span>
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
            🔥 EMBER FRENZY (&lt;30% Lửa): Tăng mạnh ST &amp; Tốc chạy!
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
          <kbd>Chuột</kbd> Nhắm &amp; Tự chém •
          <kbd>Shift</kbd> Lướt •
          <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> Giao dịch
        </div>
        <button class="debug-toggle-btn" data-debug-toggle>🛠️ Debug (F1)</button>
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
      <div class="npc-visual-equation" data-npc-eq></div>
      <div class="npc-offer-desc" data-npc-desc></div>
      <div class="npc-step-hint" data-npc-hint></div>
      <div class="npc-actions" data-npc-actions style="display: none">
        <button class="trade-btn trade-btn--buy" data-trade="BUY">[1] Mua</button>
        <button class="trade-btn trade-btn--bargain" data-trade="BARGAIN">[2] Mặc cả</button>
        <button class="trade-btn" data-trade="LEAVE">[3] Bỏ đi</button>
      </div>
    `;
    container.appendChild(this.npcPopupEl);

    // Bark Speech Bubble
    this.barkBubbleEl = document.createElement('div');
    this.barkBubbleEl.className = 'npc-bark-bubble';
    this.barkBubbleEl.style.display = 'none';
    container.appendChild(this.barkBubbleEl);

    // Off-screen NPC directional arrow
    this.offscreenArrowEl = document.createElement('div');
    this.offscreenArrowEl.className = 'npc-offscreen-arrow';
    this.offscreenArrowEl.style.display = 'none';
    container.appendChild(this.offscreenArrowEl);

    // 5-second Debt Receipt Modal
    this.receiptModalEl = document.createElement('div');
    this.receiptModalEl.className = 'receipt-modal';
    this.receiptModalEl.innerHTML = `
      <div class="receipt-paper">
        <div class="receipt-corp">TẬP ĐOÀN ÂM PHỦ • BIÊN LAI ĐÒI NỢ</div>
        <div class="receipt-night" data-receipt-night>TỔNG KẾT CA ĐÊM 1</div>
        <div class="receipt-line" data-receipt-line></div>
        <div class="receipt-rows">
          <div class="receipt-row"><span>Quái đã tiêu diệt:</span><strong data-receipt-kills>0</strong></div>
          <div class="receipt-row"><span>Phí phát sinh ca trực:</span><strong data-receipt-fee>0 xu</strong></div>
          <div class="receipt-row"><span>Tổng % Lửa đã bán:</span><strong data-receipt-sold>0%</strong></div>
        </div>
        <button class="receipt-skip-btn" data-receipt-skip>
          Tiếp tục sang đêm mới (5.0s) [Space]
        </button>
      </div>
    `;
    container.appendChild(this.receiptModalEl);

    // F1 Debug Drawer
    this.debugDrawerEl = document.createElement('div');
    this.debugDrawerEl.className = 'debug-drawer';
    const upgradeButtonsHtml = UPGRADE_CATALOG.map(
      (u) => `<button class="sandbox-btn" data-grant="${u.id}" title="${u.shortDesc}">${u.icon} ${u.id}</button>`,
    ).join('');
    this.debugDrawerEl.innerHTML = `
      <div class="debug-section-title">⏱️ Nhịp Đêm &amp; Lửa</div>
      <div class="debug-grid">
        <button class="sandbox-btn" data-dbg="night1">Đêm 1 (Xanh)</button>
        <button class="sandbox-btn" data-dbg="night3">Đêm 3 (Mưa Tro)</button>
        <button class="sandbox-btn" data-dbg="night5">Đêm 5</button>
        <button class="sandbox-btn" data-dbg="receipt">🧾 Test Biên Lai</button>
        <button class="sandbox-btn" data-dbg="frenzy">🔥 Frenzy 25%</button>
        <button class="sandbox-btn" data-dbg="heal">🟠 +30% Lửa</button>
        <button class="sandbox-btn" data-dbg="god">🛡️ God Mode</button>
        <button class="sandbox-btn" data-dbg="restart">🔄 Reset</button>
      </div>
      <div class="debug-section-title">🟡 Gọi NPC &amp; 🔴 Gọi Quái</div>
      <div class="debug-grid">
        <button class="sandbox-btn" data-dbg="npc_ash">NPC Buôn Tro</button>
        <button class="sandbox-btn" data-dbg="npc_shadow">NPC Khâu Bóng</button>
        <button class="sandbox-btn" data-dbg="npc_solo">Bộ 0 Solo</button>
        <button class="sandbox-btn" data-dbg="spawn_ranged">Quái Đánh Xa</button>
        <button class="sandbox-btn" data-dbg="spawn_elite">Quái Tinh Anh</button>
      </div>
      <div class="debug-section-title">✨ Nhận nhanh 12 Nâng cấp (Bộ 0–2)</div>
      <div class="debug-grid">${upgradeButtonsHtml}</div>
    `;
    container.appendChild(this.debugDrawerEl);

    // Game Over Modal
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

    this.receiptNightEl = this.receiptModalEl.querySelector('[data-receipt-night]')!;
    this.receiptLineEl = this.receiptModalEl.querySelector('[data-receipt-line]')!;
    this.receiptKillsEl = this.receiptModalEl.querySelector('[data-receipt-kills]')!;
    this.receiptFeeEl = this.receiptModalEl.querySelector('[data-receipt-fee]')!;
    this.receiptSoldEl = this.receiptModalEl.querySelector('[data-receipt-sold]')!;
    this.receiptSkipBtnEl = this.receiptModalEl.querySelector('[data-receipt-skip]')!;

    this.godModeBtnEl = this.debugDrawerEl.querySelector('[data-dbg="god"]')!;
    this.gameOverReasonEl = this.gameOverEl.querySelector('[data-gameover-reason]')!;

    // Event bindings
    this.root
      .querySelector('[data-debug-toggle]')!
      .addEventListener('click', () => this.toggleDebugDrawer());
    this.receiptSkipBtnEl.addEventListener('click', callbacks.onSkipReceipt);
    this.gameOverEl
      .querySelector('[data-gameover-restart]')!
      .addEventListener('click', callbacks.onRestart);

    this.npcPopupEl.querySelectorAll<HTMLButtonElement>('[data-trade]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks.onTradeChoice(btn.dataset.trade as TradeChoice);
      });
    });

    this.debugDrawerEl.querySelectorAll<HTMLButtonElement>('[data-dbg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.dbg;
        if (act === 'night1') callbacks.onJumpNight(1);
        else if (act === 'night3') callbacks.onJumpNight(3);
        else if (act === 'night5') callbacks.onJumpNight(5);
        else if (act === 'receipt') callbacks.onTriggerReceipt();
        else if (act === 'frenzy') callbacks.onToggleFrenzy();
        else if (act === 'heal') callbacks.onRefuelFire();
        else if (act === 'god') callbacks.onToggleGodMode();
        else if (act === 'restart') callbacks.onRestart();
        else if (act === 'npc_ash') callbacks.onSpawnNpc('npc_ash');
        else if (act === 'npc_shadow') callbacks.onSpawnNpc('npc_shadow');
        else if (act === 'npc_solo') callbacks.onSpawnNpc('solo');
        else if (act === 'spawn_ranged') callbacks.onSpawnEnemy('ranged');
        else if (act === 'spawn_elite') callbacks.onSpawnEnemy('elite');
      });
    });

    this.debugDrawerEl.querySelectorAll<HTMLButtonElement>('[data-grant]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.grant;
        if (id) callbacks.onGrantUpgrade(id);
      });
    });
  }

  public toggleDebugDrawer(): void {
    this.debugOpen = !this.debugOpen;
    this.debugDrawerEl.classList.toggle('is-open', this.debugOpen);
  }

  public update(
    world: GameWorldState,
    npcScreen: ScreenProjection | null,
    barkScreen: ScreenProjection | null,
  ): void {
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

    const maxDashCd = DASH_COOLDOWN + world.dashCooldownBonus;
    const dashReadyPct = Math.max(
      0,
      Math.min(100, ((maxDashCd - world.player.dashCooldown) / maxDashCd) * 100),
    );
    this.dashBarEl.style.width = `${dashReadyPct}%`;
    this.dashValueEl.textContent =
      world.player.dashCooldown <= 0 ? 'Sẵn sàng' : `${world.player.dashCooldown.toFixed(1)}s`;

    this.hpValueEl.textContent = Array.from({ length: world.runState.maxHp }, (_, idx) =>
      idx < world.runState.hp ? '♥' : '♡',
    ).join(' ');
    this.killsValueEl.textContent = String(world.killsCount);

    if (world.woodBlockTimer > 0) {
      this.woodCarryEl.textContent = `🚫 Bị khóa nhặt Củi (${world.woodBlockTimer.toFixed(1)}s)`;
    } else if (world.carryingWoodCount > 0) {
      this.woodCarryEl.textContent = `🪵 Đang vác ${world.carryingWoodCount} Củi (+${Math.round(world.carryingWoodValue)}% Lửa) ➔ Lại gần Lửa Cam!`;
    } else {
      this.woodCarryEl.textContent = '🪵 Củi Hồn đang vác: 0 (Hạ quái đỏ để nhặt)';
    }

    if (world.runState.ownedUpgrades.length !== this.lastUpgradeCount) {
      this.lastUpgradeCount = world.runState.ownedUpgrades.length;
      this.upgradesRowEl.innerHTML = world.runState.ownedUpgrades
        .map((id) => {
          const meta = getUpgradeById(id);
          return `<span class="upgrade-chip" title="${meta?.shortDesc ?? id}">${meta?.icon ?? '✨'} ${meta?.name ?? id}</span>`;
        })
        .join('');
    }

    if (world.bannerText) {
      this.bannerEl.style.display = 'block';
      this.bannerEl.textContent = world.bannerText;
    } else {
      this.bannerEl.style.display = 'none';
    }

    this.godModeBtnEl.classList.toggle('is-active', world.godMode);

    // Floating NPC Trade Card + Offscreen Indicator
    if (world.activeNpc && npcScreen && world.phase === 'COMBAT') {
      const { offer, timer, playerInside } = world.activeNpc;

      if (npcScreen.inViewport || playerInside) {
        this.npcPopupEl.style.display = 'block';
        this.npcPopupEl.style.left = `${npcScreen.x}px`;
        this.npcPopupEl.style.top = `${npcScreen.y}px`;

        this.npcNameEl.textContent = `🟡 ${offer.npcName}`;
        this.npcTimerEl.textContent = `⏳ ${timer.toFixed(1)}s`;
        this.npcEquationEl.textContent = `[🔥 -${offer.fireCost}% Lửa] ➔ [${offer.icon} ${offer.name}]`;
        this.npcDescEl.textContent = offer.shortDesc;

        if (playerInside) {
          this.npcHintEl.textContent = '🛡️ Đang trong Vòng Đình Chiến (An toàn khỏi quái!)';
          this.npcActionsEl.style.display = 'flex';
          this.buyBtnEl.textContent = `[1] Mua: -${offer.fireCost}% Lửa`;
          this.bargainBtnEl.textContent = `[2] Mặc cả: ${offer.bargainText}`;
        } else {
          this.npcHintEl.textContent = '👉 Bước vào vòng tròn VÀNG để giao dịch!';
          this.npcActionsEl.style.display = 'none';
        }
        this.offscreenArrowEl.style.display = 'none';
      } else {
        this.npcPopupEl.style.display = 'none';
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 2;
        const rX = window.innerWidth * 0.41;
        const rY = window.innerHeight * 0.37;
        const ax = cx + Math.cos(npcScreen.edgeAngle) * rX;
        const ay = cy + Math.sin(npcScreen.edgeAngle) * rY;
        const deg = (npcScreen.edgeAngle * 180) / Math.PI;
        const dirGlyph =
          deg >= -45 && deg < 45
            ? '➡'
            : deg >= 45 && deg < 135
              ? '⬇'
              : deg >= -135 && deg < -45
                ? '⬆'
                : '⬅';
        this.offscreenArrowEl.style.display = 'block';
        this.offscreenArrowEl.style.left = `${ax}px`;
        this.offscreenArrowEl.style.top = `${ay}px`;
        this.offscreenArrowEl.textContent = `${dirGlyph} 🟡 ${offer.npcName} (${timer.toFixed(0)}s)`;
      }
    } else {
      this.npcPopupEl.style.display = 'none';
      this.offscreenArrowEl.style.display = 'none';
    }

    // NPC Barking Bubble
    if (world.npcBark && barkScreen) {
      this.barkBubbleEl.style.display = 'block';
      this.barkBubbleEl.style.left = `${barkScreen.x}px`;
      this.barkBubbleEl.style.top = `${barkScreen.y}px`;
      this.barkBubbleEl.textContent = `"${world.npcBark.text}"`;
    } else {
      this.barkBubbleEl.style.display = 'none';
    }

    // 5-second Debt Receipt Modal
    const showReceipt = world.phase === 'NIGHT_RECEIPT' && world.receiptState !== null;
    this.receiptModalEl.classList.toggle('is-open', showReceipt);
    if (showReceipt && world.receiptState) {
      this.receiptNightEl.textContent = `TỔNG KẾT CA ĐÊM ${world.receiptState.completedNight}`;
      this.receiptLineEl.textContent = world.receiptState.line;
      this.receiptKillsEl.textContent = String(world.receiptState.killsThisNight);
      this.receiptFeeEl.textContent = `${world.receiptState.feeAmount} xu (Trừ vào nợ)`;
      this.receiptSoldEl.textContent = `${world.runState.totalFireSold}%`;
      this.receiptSkipBtnEl.textContent = `Sang Đêm ${world.receiptState.completedNight + 1} (${world.receiptState.timer.toFixed(1)}s) • Bấm [Space]`;
    }

    this.gameOverEl.classList.toggle('is-open', world.isGameOver);
    if (world.isGameOver) {
      this.gameOverReasonEl.textContent = `${world.gameOverReason ?? ''} • Sống sót tới Đêm ${world.runState.currentNight}, hạ ${world.killsCount} quái.`;
    }
  }
}
