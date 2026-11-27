import { DASH_COOLDOWN } from '../core/constants.ts';
import { loadMetaProgression, unlockAllMetaForDebug } from '../core/persistence.ts';
import type {
  EndlessLoadout,
  EndlessWeaponId,
  EnemyKind,
  GameWorldState,
  PartnerNpcId,
  TradeChoice,
  TraderNpcId,
  UltimateId,
} from '../core/types.ts';
import { getSoloUpgrades, getUpgradeById, UPGRADE_CATALOG } from '../core/upgrades.ts';
import { isEmberFrenzy } from '../core/world.ts';
import { getAtmosphereForNight } from '../data/atmosphere.ts';
import {
  ALL_ENDING_IDS,
  ENDING_DEFINITIONS,
  ENDLESS_WEAPONS,
  NPC_UNLOCK_ORDER,
  TOTAL_ENDINGS_COUNT,
  ULTIMATE_BY_NPC,
  ULTIMATE_DEFINITIONS,
} from '../data/contractsAndEndings.ts';
import type { ScreenProjection } from '../render/ArenaScene.ts';

export interface HudCallbacks {
  onTradeChoice: (choice: TradeChoice) => void;
  onSkipReceipt: () => void;
  onSignContract: (npcId: PartnerNpcId) => void;
  onOpenSoloChoice: () => void;
  onChooseSoloUpgrade: (upgradeId: string) => void;
  onChooseRecycleUpgrade: (upgradeId: string) => void;
  onSellFinalFireToBoss: () => void;
  onActivateUltimate: () => void;
  onStartEndlessRun: (loadout: EndlessLoadout) => void;
  onJumpNight: (night: number) => void;
  onSpawnNpc: (npcId?: TraderNpcId) => void;
  onSpawnEnemy: (kind: EnemyKind) => void;
  onTriggerReceipt: () => void;
  onToggleFrenzy: () => void;
  onRefuelFire: () => void;
  onToggleGodMode: () => void;
  onGrantUpgrade: (id: string) => void;
  onGrantUltimate: (ultId: UltimateId) => void;
  onAddFireSold: (amount: number) => void;
  onUnlockAllMeta: () => void;
  onRestart: () => void;
}

/**
 * Increment 4 Full-Content HUD:
 * - Combat HUD + Ultimate Bar + Hidden HP support (u_3_4) + Gamepad Badge
 * - Night 6 Top-3 NPC Contract Dock + Solo Picker
 * - u_6_4 Recycle 3-Choice Picker Modal
 * - Sổ Nợ (Codex) Modal (9/9 Endings, 6/6 NPCs, 28/28 Upgrades)
 * - Endless Mode Loadout Modal (1 Companion + 1 Starting Weapon)
 * - Expanded F1 Debug Drawer
 */
export class HudOverlay {
  private readonly vignetteEl: HTMLDivElement;
  private readonly root: HTMLDivElement;
  private readonly nightLabelEl: HTMLDivElement;
  private readonly gamepadPillEl: HTMLSpanElement;
  private readonly fireValueEl: HTMLSpanElement;
  private readonly fireBarEl: HTMLDivElement;
  private readonly frenzyPillEl: HTMLDivElement;
  private readonly dashValueEl: HTMLSpanElement;
  private readonly dashBarEl: HTMLDivElement;
  private readonly ultBlockEl: HTMLDivElement;
  private readonly ultLabelEl: HTMLSpanElement;
  private readonly ultValueEl: HTMLSpanElement;
  private readonly ultBarEl: HTMLDivElement;
  private readonly hpValueEl: HTMLSpanElement;
  private readonly killsValueEl: HTMLSpanElement;
  private readonly soldValueEl: HTMLSpanElement;
  private readonly woodCarryEl: HTMLDivElement;
  private readonly upgradesRowEl: HTMLDivElement;
  private readonly bannerEl: HTMLDivElement;

  private readonly bossHudEl: HTMLDivElement;
  private readonly bossTitleEl: HTMLSpanElement;
  private readonly bossHpTextEl: HTMLSpanElement;
  private readonly bossHpFillEl: HTMLDivElement;
  private readonly bossQuitBtnEl: HTMLButtonElement;

  private readonly contractDockEl: HTMLDivElement;
  private readonly contractCardsEl: HTMLDivElement;
  private readonly soloPickerEl: HTMLDivElement;
  private lastContractSignature = '';

  private readonly recycleModalEl: HTMLDivElement;
  private readonly recycleGridEl: HTMLDivElement;
  private lastRecycleSignature = '';

  private readonly codexModalEl: HTMLDivElement;
  private readonly codexBodyEl: HTMLDivElement;
  private codexOpen = false;

  private readonly endlessModalEl: HTMLDivElement;
  private readonly endlessCompanionsEl: HTMLDivElement;
  private readonly endlessWeaponsEl: HTMLDivElement;
  private readonly endlessBtnEl: HTMLButtonElement;
  private endlessOpen = false;
  private selectedCompanion: PartnerNpcId | null = null;
  private selectedWeapon: EndlessWeaponId = 'default';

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

  private readonly endingModalEl: HTMLDivElement;
  private readonly endingCardEl: HTMLDivElement;
  private readonly endingBadgeEl: HTMLDivElement;
  private readonly endingTitleEl: HTMLHeadingElement;
  private readonly endingSubtitleEl: HTMLDivElement;
  private readonly endingStoryEl: HTMLParagraphElement;
  private readonly endingStatsEl: HTMLDivElement;
  private readonly endingRewardEl: HTMLDivElement;

  private readonly debugDrawerEl: HTMLDivElement;
  private readonly godModeBtnEl: HTMLButtonElement;
  private readonly debugMetaEl: HTMLDivElement;
  private debugOpen = false;

  private readonly gameOverEl: HTMLDivElement;
  private readonly gameOverReasonEl: HTMLParagraphElement;
  private lastUpgradeCount = -1;
  private readonly callbacks: HudCallbacks;

  constructor(container: HTMLElement, callbacks: HudCallbacks) {
    this.callbacks = callbacks;
    this.vignetteEl = document.createElement('div');
    this.vignetteEl.className = 'frenzy-vignette';
    container.appendChild(this.vignetteEl);

    this.root = document.createElement('div');
    this.root.className = 'hud-root';
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-badge">
          <div class="hud-title">Chợ Đêm Ranh Giới — Full Content (2.5D)</div>
          <div class="hud-subtitle" data-night-label>Đêm 1 • Sương Mù Xanh</div>
          <div class="legend-row">
            <span><i class="dot dot--blue"></i>Bạn</span>
            <span><i class="dot dot--red"></i>Quái / Boss</span>
            <span><i class="dot dot--orange"></i>Lửa &amp; Củi</span>
            <span><i class="dot dot--yellow"></i>6 NPC</span>
            <span class="gamepad-pill" data-gamepad-pill style="display: none">🎮 Tay cầm</span>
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
          <div data-ult-block style="display: none">
            <div class="stat-row">
              <span data-ult-label>☄️ Tối Thượng (E)</span>
              <span data-ult-val>Sẵn sàng</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill bar-fill--ult" data-ult-bar style="width: 100%"></div>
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
          <div class="stat-row">
            <span>💸 Tổng Lửa Đã Bán</span>
            <span data-sold-val>0%</span>
          </div>
          <div class="wood-carry-pill" data-wood-carry>
            🪵 Củi Hồn đang vác: 0 (Hạ quái đỏ để nhặt)
          </div>
          <div class="upgrades-row" data-upgrades-row></div>
        </div>
      </div>

      <div class="banner-toast" data-banner style="display: none"></div>

      <div class="boss-hud" data-boss-hud style="display: none">
        <div class="boss-hud-header">
          <span data-boss-title>👔 THANH TRA NỢ — TẬP ĐOÀN ÂM PHỦ</span>
          <span data-boss-hp-text>1350 / 1350</span>
        </div>
        <div class="boss-bar-track">
          <div class="boss-bar-fill" data-boss-hp-fill style="width: 100%"></div>
        </div>
        <button class="boss-quit-btn" data-boss-quit style="display: none">
          🪪 Đang áp sát Boss! Bấm [Phím F] Bán 100% Ngọn Lửa Cuối (Nghỉ Việc Ngang)
        </button>
      </div>

      <div class="hud-bottom">
        <div class="controls-hint">
          <kbd>WASD</kbd> Di chuyển •
          <kbd>Chuột</kbd> Chém •
          <kbd>Shift</kbd> Lướt •
          <kbd>E</kbd>/<kbd>Space</kbd> Tối Thượng •
          <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> Giao kèo
        </div>
        <div class="hud-bottom-actions">
          <button class="debug-toggle-btn codex-btn" data-codex-toggle>📖 Sổ Nợ (Tab)</button>
          <button class="debug-toggle-btn endless-btn" data-endless-toggle>♾️ Bất Tận</button>
          <button class="debug-toggle-btn" data-debug-toggle>🛠️ Debug (F1)</button>
        </div>
      </div>
    `;
    container.appendChild(this.root);

    // Night 6 Exclusive Contract Dock
    this.contractDockEl = document.createElement('div');
    this.contractDockEl.className = 'contract-dock';
    this.contractDockEl.style.display = 'none';
    const soloButtonsHtml = getSoloUpgrades()
      .map(
        (u, idx) => `
          <button class="solo-pick-btn" data-solo-pick="${u.id}">
            <strong>[${idx + 1}] ${u.icon} ${u.name}</strong>
            <span>${u.shortDesc}</span>
          </button>
        `,
      )
      .join('');
    this.contractDockEl.innerHTML = `
      <div class="contract-dock-header">
        📜 SỰ KIỆN CUỐI ĐÊM 6 — KÝ HỢP ĐỒNG ĐỘC QUYỀN
        <span>(Lửa tạm ngừng cạn • Top 3 NPC đã giao dịch nhiều nhất)</span>
      </div>
      <div class="contract-cards" data-contract-cards></div>
      <div class="solo-picker-panel" data-solo-picker style="display: none">
        <div class="solo-picker-title">🔥 ĐỘC HÀNH: Chọn miễn phí 1 nâng cấp Bộ 0 để gánh Đêm 7–8:</div>
        <div class="solo-picker-grid">${soloButtonsHtml}</div>
      </div>
    `;
    container.appendChild(this.contractDockEl);

    // u_6_4 Recycle 3-Choice Modal
    this.recycleModalEl = document.createElement('div');
    this.recycleModalEl.className = 'ending-modal';
    this.recycleModalEl.innerHTML = `
      <div class="ending-card">
        <div class="ending-badge">🗃️ ĐỐNG TRO TÀN ĐỔI ĐỜI (u_6_4)</div>
        <h2>Chọn 1 trong 3 cổ vật miễn phí</h2>
        <div class="solo-picker-grid" data-recycle-grid style="margin-top: 14px"></div>
      </div>
    `;
    container.appendChild(this.recycleModalEl);

    // Sổ Nợ (Codex) Modal
    this.codexModalEl = document.createElement('div');
    this.codexModalEl.className = 'ending-modal';
    this.codexModalEl.innerHTML = `
      <div class="codex-card">
        <div class="codex-header">
          <h2>📖 SỔ NỢ TẬP ĐOÀN ÂM PHỦ (CODEX)</h2>
          <button class="sandbox-btn" data-codex-close>✖ Đóng [Tab]</button>
        </div>
        <div class="codex-body" data-codex-body></div>
      </div>
    `;
    container.appendChild(this.codexModalEl);

    // Endless Mode Loadout Modal
    this.endlessModalEl = document.createElement('div');
    this.endlessModalEl.className = 'ending-modal';
    this.endlessModalEl.innerHTML = `
      <div class="codex-card">
        <div class="codex-header">
          <h2>♾️ CHẾ ĐỘ BẤT TẬN (ENDLESS LOADOUT)</h2>
          <button class="sandbox-btn" data-endless-close>✖ Đóng</button>
        </div>
        <p style="margin: 6px 0 12px; font-size: 12.5px; color: #cbd5e1;">
          Bỏ giới hạn cộng dồn đồ (stack vô hạn) • Mỗi 5 đêm lửa cạn +15% • Boss xuất hiện mỗi 8 đêm.
        </p>
        <div class="debug-section-title">1. Chọn 1 Trợ Thủ (Mở từ Ending 1–6)</div>
        <div class="loadout-grid" data-endless-companions style="margin: 8px 0 14px"></div>
        <div class="debug-section-title">2. Chọn 1 Vũ Khí Khởi Đầu (Mở từ Ending 7–9)</div>
        <div class="loadout-grid" data-endless-weapons style="margin: 8px 0 16px"></div>
        <button class="contract-sign-btn contract-sign-btn--solo" data-endless-start style="width: 100%; padding: 10px; font-size: 13.5px;">
          🚀 BẮT ĐẦU CHẾ ĐỘ BẤT TẬN
        </button>
      </div>
    `;
    container.appendChild(this.endlessModalEl);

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

    this.barkBubbleEl = document.createElement('div');
    this.barkBubbleEl.className = 'npc-bark-bubble';
    this.barkBubbleEl.style.display = 'none';
    container.appendChild(this.barkBubbleEl);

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

    // Ending Dossier / Noir Resignation Modal
    this.endingModalEl = document.createElement('div');
    this.endingModalEl.className = 'ending-modal';
    this.endingModalEl.innerHTML = `
      <div class="ending-card" data-ending-card>
        <div class="ending-badge" data-ending-badge>KẾT THÚC CA TRỰC</div>
        <h2 data-ending-title>Ending</h2>
        <div class="ending-subtitle" data-ending-subtitle></div>
        <p class="ending-story" data-ending-story></p>
        <div class="ending-stats" data-ending-stats></div>
        <div class="ending-reward" data-ending-reward></div>
        <button class="sandbox-btn ending-restart-btn" data-ending-restart>
          🔄 Bắt đầu ca trực mới (Phím R)
        </button>
      </div>
    `;
    container.appendChild(this.endingModalEl);

    // F1 Debug Drawer
    this.debugDrawerEl = document.createElement('div');
    this.debugDrawerEl.className = 'debug-drawer';
    const upgradeButtonsHtml = UPGRADE_CATALOG.map(
      (u) =>
        `<button class="sandbox-btn" data-grant="${u.id}" title="${u.shortDesc}">${u.icon} ${u.id}</button>`,
    ).join('');
    this.debugDrawerEl.innerHTML = `
      <div class="debug-section-title">⏱️ Nhảy Nhanh Đêm &amp; Meta</div>
      <div class="debug-grid">
        <button class="sandbox-btn" data-dbg="night1">Đêm 1</button>
        <button class="sandbox-btn" data-dbg="night3">Đêm 3</button>
        <button class="sandbox-btn" data-dbg="night6">📜 Đêm 6</button>
        <button class="sandbox-btn" data-dbg="night7">🌙 Đêm 7</button>
        <button class="sandbox-btn" data-dbg="night8">👔 Boss 8</button>
        <button class="sandbox-btn" data-dbg="receipt">🧾 Biên Lai</button>
        <button class="sandbox-btn" data-dbg="unlock_all">🔓 Mở khóa All</button>
        <button class="sandbox-btn" data-dbg="endless_now">♾️ Vào Bất Tận</button>
      </div>
      <div class="debug-section-title">⚡ 6 Tối Thượng &amp; Trạng Thái</div>
      <div class="debug-grid">
        <button class="sandbox-btn" data-dbg="ult_ash">☄️ Tro</button>
        <button class="sandbox-btn" data-dbg="ult_shadow">✂️ Bóng</button>
        <button class="sandbox-btn" data-dbg="ult_gambler">🎲 Cược</button>
        <button class="sandbox-btn" data-dbg="ult_notary">⚖️ Công Chứng</button>
        <button class="sandbox-btn" data-dbg="ult_soul">🕊️ Cứu Rỗi</button>
        <button class="sandbox-btn" data-dbg="ult_crow">🐦‍⬛ Quạ</button>
        <button class="sandbox-btn" data-dbg="cast_ult">🚀 Nổ Ult (E)</button>
        <button class="sandbox-btn" data-dbg="frenzy">🔥 25%</button>
        <button class="sandbox-btn" data-dbg="heal">🟠 +30%</button>
        <button class="sandbox-btn" data-dbg="sold100">💸 +100% Bán</button>
        <button class="sandbox-btn" data-dbg="god">🛡️ God</button>
        <button class="sandbox-btn" data-dbg="restart">🔄 Reset</button>
      </div>
      <div class="debug-section-title">🟡 Gọi 6 NPC &amp; 🔴 Gọi Quái</div>
      <div class="debug-grid">
        <button class="sandbox-btn" data-dbg="npc_ash">Buôn Tro</button>
        <button class="sandbox-btn" data-dbg="npc_shadow">Khâu Bóng</button>
        <button class="sandbox-btn" data-dbg="npc_gambler">Đánh Cược</button>
        <button class="sandbox-btn" data-dbg="npc_notary">Công Chứng</button>
        <button class="sandbox-btn" data-dbg="npc_soul">Linh Hồn</button>
        <button class="sandbox-btn" data-dbg="npc_crow">Con Quạ</button>
        <button class="sandbox-btn" data-dbg="npc_solo">Solo</button>
        <button class="sandbox-btn" data-dbg="spawn_ranged">Đánh Xa</button>
        <button class="sandbox-btn" data-dbg="spawn_stealth">Tàng Hình</button>
        <button class="sandbox-btn" data-dbg="spawn_elite">Tinh Anh</button>
      </div>
      <div class="debug-section-title">✨ Nhận nhanh 28 Nâng cấp (Bộ 0–6)</div>
      <div class="debug-grid">${upgradeButtonsHtml}</div>
      <div class="debug-meta-note" data-debug-meta></div>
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
    this.gamepadPillEl = this.root.querySelector('[data-gamepad-pill]')!;
    this.fireValueEl = this.root.querySelector('[data-fire-val]')!;
    this.fireBarEl = this.root.querySelector('[data-fire-bar]')!;
    this.frenzyPillEl = this.root.querySelector('[data-frenzy-pill]')!;
    this.dashValueEl = this.root.querySelector('[data-dash-val]')!;
    this.dashBarEl = this.root.querySelector('[data-dash-bar]')!;
    this.ultBlockEl = this.root.querySelector('[data-ult-block]')!;
    this.ultLabelEl = this.root.querySelector('[data-ult-label]')!;
    this.ultValueEl = this.root.querySelector('[data-ult-val]')!;
    this.ultBarEl = this.root.querySelector('[data-ult-bar]')!;
    this.hpValueEl = this.root.querySelector('[data-hp-val]')!;
    this.killsValueEl = this.root.querySelector('[data-kills-val]')!;
    this.soldValueEl = this.root.querySelector('[data-sold-val]')!;
    this.woodCarryEl = this.root.querySelector('[data-wood-carry]')!;
    this.upgradesRowEl = this.root.querySelector('[data-upgrades-row]')!;
    this.bannerEl = this.root.querySelector('[data-banner]')!;

    this.bossHudEl = this.root.querySelector('[data-boss-hud]')!;
    this.bossTitleEl = this.root.querySelector('[data-boss-title]')!;
    this.bossHpTextEl = this.root.querySelector('[data-boss-hp-text]')!;
    this.bossHpFillEl = this.root.querySelector('[data-boss-hp-fill]')!;
    this.bossQuitBtnEl = this.root.querySelector('[data-boss-quit]')!;

    this.contractCardsEl = this.contractDockEl.querySelector('[data-contract-cards]')!;
    this.soloPickerEl = this.contractDockEl.querySelector('[data-solo-picker]')!;
    this.recycleGridEl = this.recycleModalEl.querySelector('[data-recycle-grid]')!;
    this.codexBodyEl = this.codexModalEl.querySelector('[data-codex-body]')!;
    this.endlessCompanionsEl = this.endlessModalEl.querySelector('[data-endless-companions]')!;
    this.endlessWeaponsEl = this.endlessModalEl.querySelector('[data-endless-weapons]')!;
    this.endlessBtnEl = this.root.querySelector('[data-endless-toggle]')!;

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

    this.endingCardEl = this.endingModalEl.querySelector('[data-ending-card]')!;
    this.endingBadgeEl = this.endingModalEl.querySelector('[data-ending-badge]')!;
    this.endingTitleEl = this.endingModalEl.querySelector('[data-ending-title]')!;
    this.endingSubtitleEl = this.endingModalEl.querySelector('[data-ending-subtitle]')!;
    this.endingStoryEl = this.endingModalEl.querySelector('[data-ending-story]')!;
    this.endingStatsEl = this.endingModalEl.querySelector('[data-ending-stats]')!;
    this.endingRewardEl = this.endingModalEl.querySelector('[data-ending-reward]')!;

    this.godModeBtnEl = this.debugDrawerEl.querySelector('[data-dbg="god"]')!;
    this.debugMetaEl = this.debugDrawerEl.querySelector('[data-debug-meta]')!;
    this.gameOverReasonEl = this.gameOverEl.querySelector('[data-gameover-reason]')!;

    // Bind buttons
    this.root
      .querySelector('[data-debug-toggle]')!
      .addEventListener('click', () => this.toggleDebugDrawer());
    this.root
      .querySelector('[data-codex-toggle]')!
      .addEventListener('click', () => this.toggleCodexModal());
    this.endlessBtnEl.addEventListener('click', () => this.toggleEndlessModal());

    this.codexModalEl
      .querySelector('[data-codex-close]')!
      .addEventListener('click', () => this.toggleCodexModal(false));
    this.endlessModalEl
      .querySelector('[data-endless-close]')!
      .addEventListener('click', () => this.toggleEndlessModal(false));
    this.endlessModalEl
      .querySelector('[data-endless-start]')!
      .addEventListener('click', () => {
        this.toggleEndlessModal(false);
        callbacks.onStartEndlessRun({
          companionNpcId: this.selectedCompanion,
          startingWeaponId: this.selectedWeapon,
        });
      });

    this.receiptSkipBtnEl.addEventListener('click', callbacks.onSkipReceipt);
    this.bossQuitBtnEl.addEventListener('click', callbacks.onSellFinalFireToBoss);
    this.endingModalEl
      .querySelector('[data-ending-restart]')!
      .addEventListener('click', callbacks.onRestart);
    this.gameOverEl
      .querySelector('[data-gameover-restart]')!
      .addEventListener('click', callbacks.onRestart);

    this.contractDockEl.querySelectorAll<HTMLButtonElement>('[data-solo-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const upId = btn.dataset.soloPick;
        if (upId) callbacks.onChooseSoloUpgrade(upId);
      });
    });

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
        else if (act === 'night6') callbacks.onJumpNight(6);
        else if (act === 'night7') callbacks.onJumpNight(7);
        else if (act === 'night8') callbacks.onJumpNight(8);
        else if (act === 'receipt') callbacks.onTriggerReceipt();
        else if (act === 'unlock_all') {
          unlockAllMetaForDebug();
          callbacks.onUnlockAllMeta();
          this.refreshDebugMetaText();
          this.refreshEndlessUnlockButton();
        } else if (act === 'endless_now') {
          this.toggleEndlessModal(true);
        } else if (act === 'ult_ash') callbacks.onGrantUltimate('ult_ash_meteor');
        else if (act === 'ult_shadow') callbacks.onGrantUltimate('ult_shadow_freeze');
        else if (act === 'ult_gambler') callbacks.onGrantUltimate('ult_gambler_wheel');
        else if (act === 'ult_notary') callbacks.onGrantUltimate('ult_notary_seize');
        else if (act === 'ult_soul') callbacks.onGrantUltimate('ult_soul_salvation');
        else if (act === 'ult_crow') callbacks.onGrantUltimate('ult_crow_flock');
        else if (act === 'cast_ult') callbacks.onActivateUltimate();
        else if (act === 'frenzy') callbacks.onToggleFrenzy();
        else if (act === 'heal') callbacks.onRefuelFire();
        else if (act === 'sold100') callbacks.onAddFireSold(100);
        else if (act === 'god') callbacks.onToggleGodMode();
        else if (act === 'restart') callbacks.onRestart();
        else if (act === 'npc_ash') callbacks.onSpawnNpc('npc_ash');
        else if (act === 'npc_shadow') callbacks.onSpawnNpc('npc_shadow');
        else if (act === 'npc_gambler') callbacks.onSpawnNpc('npc_gambler');
        else if (act === 'npc_notary') callbacks.onSpawnNpc('npc_notary');
        else if (act === 'npc_soul') callbacks.onSpawnNpc('npc_soul');
        else if (act === 'npc_crow') callbacks.onSpawnNpc('npc_crow');
        else if (act === 'npc_solo') callbacks.onSpawnNpc('solo');
        else if (act === 'spawn_ranged') callbacks.onSpawnEnemy('ranged');
        else if (act === 'spawn_stealth') callbacks.onSpawnEnemy('stealth');
        else if (act === 'spawn_elite') callbacks.onSpawnEnemy('elite');
      });
    });

    this.debugDrawerEl.querySelectorAll<HTMLButtonElement>('[data-grant]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.grant;
        if (id) callbacks.onGrantUpgrade(id);
      });
    });

    this.refreshEndlessUnlockButton();
  }

  public isBlockingModalOpen(): boolean {
    return this.codexOpen || this.endlessOpen;
  }

  public toggleDebugDrawer(): void {
    this.debugOpen = !this.debugOpen;
    this.debugDrawerEl.classList.toggle('is-open', this.debugOpen);
    if (this.debugOpen) {
      this.refreshDebugMetaText();
    }
  }

  public toggleCodexModal(force?: boolean): void {
    this.codexOpen = force !== undefined ? force : !this.codexOpen;
    if (this.codexOpen) {
      this.endlessOpen = false;
      this.endlessModalEl.classList.remove('is-open');
      this.renderCodexContent();
    }
    this.codexModalEl.classList.toggle('is-open', this.codexOpen);
  }

  public toggleEndlessModal(force?: boolean): void {
    const meta = loadMetaProgression();
    if ((force === undefined || force === true) && meta.unlockedEndings.length === 0) {
      return;
    }
    this.endlessOpen = force !== undefined ? force : !this.endlessOpen;
    if (this.endlessOpen) {
      this.codexOpen = false;
      this.codexModalEl.classList.remove('is-open');
      this.renderEndlessLoadoutContent();
    }
    this.endlessModalEl.classList.toggle('is-open', this.endlessOpen);
  }

  public refreshEndlessUnlockButton(): void {
    const meta = loadMetaProgression();
    const unlocked = meta.unlockedEndings.length > 0;
    this.endlessBtnEl.disabled = !unlocked;
    this.endlessBtnEl.title = unlocked
      ? 'Mở bảng chọn Trợ Thủ & Vũ Khí để chơi Chế độ Bất Tận'
      : 'Hoàn thành 1 Ending bất kỳ (hoặc Mở khóa All trong F1) để mở Endless Mode';
  }

  private renderCodexContent(): void {
    const meta = loadMetaProgression();
    const endingsHtml = ALL_ENDING_IDS.map((eid) => {
      const def = ENDING_DEFINITIONS[eid];
      const unlocked = meta.unlockedEndings.includes(eid);
      return `
        <div class="codex-item ${unlocked ? 'is-unlocked' : 'is-locked'}">
          <strong>${unlocked ? def.title : `Ending #${def.endingNumber} • ???`}</strong>
          <span>${unlocked ? def.rewardHint : 'Chưa mở khóa — Hãy thử nhánh hợp đồng tương ứng.'}</span>
        </div>
      `;
    }).join('');

    const npcsHtml = NPC_UNLOCK_ORDER.map((nid) => {
      const ult = ULTIMATE_BY_NPC[nid];
      const unlocked = meta.unlockedNpcs.includes(nid);
      return `
        <div class="codex-item ${unlocked ? 'is-unlocked' : 'is-locked'}">
          <strong>${unlocked ? `${ult.icon} ${ult.npcName}` : '🔒 NPC Bí Ẩn'}</strong>
          <span>${unlocked ? ult.companionDesc : 'Hoàn thành thêm Ending để mở khóa.'}</span>
        </div>
      `;
    }).join('');

    this.codexBodyEl.innerHTML = `
      <div class="codex-summary">
        <span>🏆 Ending: <strong>${meta.unlockedEndings.length}/${TOTAL_ENDINGS_COUNT}</strong></span>
        <span>🟡 NPC: <strong>${meta.unlockedNpcs.length}/6</strong></span>
        <span>✨ Cổ vật đã gặp: <strong>${meta.discoveredUpgrades.length}/28</strong></span>
        <span>♾️ Kỷ lục Bất Tận: <strong>Đêm ${meta.bestEndlessNight}</strong></span>
      </div>
      <div class="debug-section-title" style="margin-top: 10px">📜 9 Kết Thúc (Endings)</div>
      <div class="codex-grid">${endingsHtml}</div>
      <div class="debug-section-title" style="margin-top: 12px">🟡 6 Đối Tác Chợ Đêm</div>
      <div class="codex-grid">${npcsHtml}</div>
    `;
  }

  private renderEndlessLoadoutContent(): void {
    const meta = loadMetaProgression();

    const noneActive = this.selectedCompanion === null ? 'is-selected' : '';
    const companionsHtml =
      `<button class="loadout-card ${noneActive}" data-pick-comp="">
        <strong>🚫 Không dùng Trợ Thủ</strong>
        <span>Thử thách thuần túy</span>
      </button>` +
      NPC_UNLOCK_ORDER.map((nid) => {
        const metaUlt = ULTIMATE_BY_NPC[nid];
        const endingId = `end_${nid}` as keyof typeof ENDING_DEFINITIONS;
        const unlocked = meta.unlockedEndings.includes(endingId) || meta.unlockedNpcs.includes(nid);
        const sel = this.selectedCompanion === nid ? 'is-selected' : '';
        return `
          <button class="loadout-card ${sel} ${unlocked ? '' : 'is-locked'}" data-pick-comp="${nid}" ${unlocked ? '' : 'disabled'}>
            <strong>${metaUlt.icon} ${metaUlt.npcName}</strong>
            <span>${unlocked ? metaUlt.companionDesc : `Mở bằng Ending #${ENDING_DEFINITIONS[endingId].endingNumber}`}</span>
          </button>
        `;
      }).join('');

    this.endlessCompanionsEl.innerHTML = companionsHtml;
    this.endlessCompanionsEl.querySelectorAll<HTMLButtonElement>('[data-pick-comp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const v = btn.dataset.pickComp;
        this.selectedCompanion = v ? (v as PartnerNpcId) : null;
        this.renderEndlessLoadoutContent();
      });
    });

    this.endlessWeaponsEl.innerHTML = ENDLESS_WEAPONS.map((w) => {
      const unlocked = !w.requiredEnding || meta.unlockedEndings.includes(w.requiredEnding);
      const sel = this.selectedWeapon === w.id ? 'is-selected' : '';
      return `
        <button class="loadout-card ${sel} ${unlocked ? '' : 'is-locked'}" data-pick-weap="${w.id}" ${unlocked ? '' : 'disabled'}>
          <strong>${w.icon} ${w.name}</strong>
          <span>${w.desc}</span>
        </button>
      `;
    }).join('');
    this.endlessWeaponsEl.querySelectorAll<HTMLButtonElement>('[data-pick-weap]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedWeapon = btn.dataset.pickWeap as EndlessWeaponId;
        this.renderEndlessLoadoutContent();
      });
    });
  }

  private refreshDebugMetaText(): void {
    const meta = loadMetaProgression();
    this.debugMetaEl.textContent = `💾 Save: ${meta.unlockedEndings.length}/${TOTAL_ENDINGS_COUNT} Ending • ${meta.unlockedNpcs.length}/6 NPC • Best Bất Tận: Đêm ${meta.bestEndlessNight}`;
  }

  public update(
    world: GameWorldState,
    npcScreen: ScreenProjection | null,
    barkScreen: ScreenProjection | null,
    gamepadConnected = false,
  ): void {
    this.gamepadPillEl.style.display = gamepadConnected ? 'inline-block' : 'none';
    const preset = getAtmosphereForNight(world.runState.currentNight);
    const endlessPrefix = world.runState.isEndless ? '♾️ ' : '';

    if (world.phase === 'NIGHT_6_CONTRACT') {
      this.nightLabelEl.textContent = 'Cuối Đêm 6 • Sự Kiện Ký Hợp Đồng Độc Quyền (Lửa tạm dừng)';
    } else if (world.phase === 'BOSS_FIGHT') {
      this.nightLabelEl.textContent = `${endlessPrefix}Đêm ${world.runState.currentNight} (Boss) • ${world.boss?.name ?? 'Thanh Tra Nợ'}`;
    } else {
      const remainNight = Math.max(0, Math.ceil(world.nightDuration - world.nightTimer));
      this.nightLabelEl.textContent = `${endlessPrefix}Đêm ${world.runState.currentNight} (${remainNight}s) • ${preset.label}`;
    }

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
    this.dashValueEl.textContent = world.nightModifiers.noDash
      ? 'Bị khóa (Đêm này)'
      : world.player.dashCooldown <= 0
        ? 'Sẵn sàng'
        : `${world.player.dashCooldown.toFixed(1)}s`;

    // Ultimate Bar
    if (world.runState.activeUltimateId) {
      const ultDef = ULTIMATE_DEFINITIONS[world.runState.activeUltimateId as UltimateId];
      this.ultBlockEl.style.display = 'block';
      this.ultLabelEl.textContent = `${ultDef?.icon ?? '⚡'} ${ultDef?.name ?? 'Tối Thượng'} (E)`;
      const maxUlt = Math.max(1, world.ultimateMaxCooldown);
      const ultReadyPct = Math.max(
        0,
        Math.min(100, ((maxUlt - world.ultimateCooldown) / maxUlt) * 100),
      );
      this.ultBarEl.style.width = `${ultReadyPct}%`;
      this.ultValueEl.textContent =
        world.ultimateCooldown <= 0 ? 'Sẵn sàng [E]' : `${world.ultimateCooldown.toFixed(1)}s`;
    } else {
      this.ultBlockEl.style.display = 'none';
    }

    this.hpValueEl.textContent = world.hideHpBar
      ? '❓ ❓ ❓ (Ẩn bởi Gói Nợ)'
      : Array.from({ length: world.runState.maxHp }, (_, idx) =>
          idx < world.runState.hp ? '♥' : '♡',
        ).join(' ');
    this.killsValueEl.textContent = String(world.killsCount);
    this.soldValueEl.textContent = `${Math.round(world.runState.totalFireSold)}%`;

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

    // u_6_4 Recycle 3-Choice Modal
    if (world.pendingRecycleChoices) {
      this.recycleModalEl.classList.add('is-open');
      const rSig = world.pendingRecycleChoices.map((u) => u.id).join(',');
      if (rSig !== this.lastRecycleSignature) {
        this.lastRecycleSignature = rSig;
        this.recycleGridEl.innerHTML = world.pendingRecycleChoices
          .map(
            (u) => `
              <button class="solo-pick-btn" data-recycle-pick="${u.id}">
                <strong>${u.icon} ${u.name} (${u.npcName})</strong>
                <span>${u.shortDesc}</span>
              </button>
            `,
          )
          .join('');
        this.recycleGridEl
          .querySelectorAll<HTMLButtonElement>('[data-recycle-pick]')
          .forEach((btn) => {
            btn.addEventListener('click', () => {
              const id = btn.dataset.recyclePick;
              if (id) this.callbacks.onChooseRecycleUpgrade(id);
            });
          });
      }
    } else {
      this.recycleModalEl.classList.remove('is-open');
      this.lastRecycleSignature = '';
    }

    // Night 8+ Boss HUD
    if (world.phase === 'BOSS_FIGHT' && world.boss) {
      this.bossHudEl.style.display = 'flex';
      this.bossTitleEl.textContent =
        world.boss.phase === 2
          ? `⚡ ${world.boss.name.toUpperCase()} (PHASE 2: KIỂM TOÁN KHẨN CẤP)`
          : `👔 ${world.boss.name.toUpperCase()} — TẬP ĐOÀN ÂM PHỦ`;
      const curHp = Math.max(0, Math.ceil(world.boss.hp));
      this.bossHpTextEl.textContent = `${curHp} / ${world.boss.maxHp}`;
      this.bossHpFillEl.style.width = `${Math.max(0, (world.boss.hp / world.boss.maxHp) * 100)}%`;
      this.bossQuitBtnEl.style.display = world.canSellFinalFire ? 'block' : 'none';
    } else {
      this.bossHudEl.style.display = 'none';
    }

    // Night 6 Exclusive Contract Dock (up to 3 NPCs + Solo)
    if (world.phase === 'NIGHT_6_CONTRACT' && world.contractState) {
      this.contractDockEl.style.display = 'flex';
      const sig = JSON.stringify({
        cands: world.contractState.candidates.map((c) => [c.npcId, c.playerNear, c.tradeCount]),
        nearSolo: world.contractState.playerNearSolo,
        choosing: world.contractState.choosingSoloUpgrade,
      });

      if (sig !== this.lastContractSignature) {
        this.lastContractSignature = sig;
        if (world.contractState.choosingSoloUpgrade) {
          this.contractCardsEl.style.display = 'none';
          this.soloPickerEl.style.display = 'block';
        } else {
          this.contractCardsEl.style.display = 'grid';
          this.soloPickerEl.style.display = 'none';

          const cardsHtml = world.contractState.candidates
            .map(
              (c, idx) => `
                <div class="contract-card ${c.playerNear ? 'is-near' : ''}">
                  <div class="contract-card-top">
                    <span>🟡 ${c.npcName}</span>
                    <span class="contract-trades">Giao dịch: ${c.tradeCount}</span>
                  </div>
                  <div class="contract-pitch">"${c.pitch}"</div>
                  <div class="contract-ult">
                    <strong>${c.ultimateIcon} ${c.ultimateName}</strong>
                    <span>${c.ultimateDesc}</span>
                  </div>
                  <button class="contract-sign-btn" data-sign-npc="${c.npcId}">
                    [${idx + 1}] Ký Hợp Đồng Độc Quyền
                  </button>
                </div>
              `,
            )
            .join('');

          const soloKey = world.contractState.candidates.length + 1;
          const soloCardHtml = `
            <div class="contract-card contract-card--solo ${world.contractState.playerNearSolo ? 'is-near' : ''}">
              <div class="contract-card-top">
                <span>🔥 Xé Hợp Đồng (Độc Hành)</span>
                <span class="contract-trades">Tự Do</span>
              </div>
              <div class="contract-pitch">"Không làm tay sai cho ai hết! Tự giữ lấy ngọn lửa của chính mình!"</div>
              <div class="contract-ult">
                <strong>🎁 Thưởng Độc Hành Ngay Lập Tức</strong>
                <span>Chọn miễn phí 1 nâng cấp Bộ 0 Solo • Mở nhánh Ending 7 &amp; 8.</span>
              </div>
              <button class="contract-sign-btn contract-sign-btn--solo" data-open-solo="1">
                [${soloKey}] Xé Hợp Đồng &amp; Chọn Đồ Bộ 0
              </button>
            </div>
          `;

          this.contractCardsEl.innerHTML = cardsHtml + soloCardHtml;
          this.contractCardsEl.style.gridTemplateColumns = `repeat(${world.contractState.candidates.length + 1}, minmax(0, 1fr))`;

          this.contractCardsEl
            .querySelectorAll<HTMLButtonElement>('[data-sign-npc]')
            .forEach((btn) => {
              btn.addEventListener('click', () => {
                const id = btn.dataset.signNpc as PartnerNpcId | undefined;
                if (id) this.callbacks.onSignContract(id);
              });
            });

          this.contractCardsEl
            .querySelector('[data-open-solo]')
            ?.addEventListener('click', () => this.callbacks.onOpenSoloChoice());
        }
      }
    } else {
      this.contractDockEl.style.display = 'none';
      this.lastContractSignature = '';
    }

    // Floating NPC Trade Card + Offscreen Indicator
    if (world.activeNpc && npcScreen && world.phase === 'COMBAT') {
      const { offer, timer, playerInside } = world.activeNpc;

      if (npcScreen.inViewport || playerInside) {
        this.npcPopupEl.style.display = 'block';
        this.npcPopupEl.style.left = `${npcScreen.x}px`;
        this.npcPopupEl.style.top = `${npcScreen.y}px`;

        this.npcNameEl.textContent = `🟡 ${offer.npcName}`;
        this.npcTimerEl.textContent = `⏳ ${timer.toFixed(1)}s`;
        const costText = offer.requiresRecycle
          ? '♻️ Hủy 1 đồ cũ'
          : `🔥 -${offer.fireCost}% Lửa`;
        this.npcEquationEl.textContent = `[${costText}] ➔ [${offer.icon} ${offer.name}]`;
        this.npcDescEl.textContent = offer.shortDesc;

        if (playerInside) {
          this.npcHintEl.textContent = '🛡️ Đang trong Vòng Đình Chiến (An toàn khỏi quái!)';
          this.npcActionsEl.style.display = 'flex';
          this.buyBtnEl.textContent = offer.requiresRecycle
            ? `[1] Thanh lý 1 đồ cũ (${world.runState.ownedUpgrades.length} đang có)`
            : `[1] Mua: -${offer.fireCost}% Lửa`;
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

    if (world.npcBark && barkScreen) {
      this.barkBubbleEl.style.display = 'block';
      this.barkBubbleEl.style.left = `${barkScreen.x}px`;
      this.barkBubbleEl.style.top = `${barkScreen.y}px`;
      this.barkBubbleEl.textContent = `"${world.npcBark.text}"`;
    } else {
      this.barkBubbleEl.style.display = 'none';
    }

    const showReceipt = world.phase === 'NIGHT_RECEIPT' && world.receiptState !== null;
    this.receiptModalEl.classList.toggle('is-open', showReceipt);
    if (showReceipt && world.receiptState) {
      this.receiptNightEl.textContent = `TỔNG KẾT CA ĐÊM ${world.receiptState.completedNight}`;
      this.receiptLineEl.textContent = world.receiptState.line;
      this.receiptKillsEl.textContent = String(world.receiptState.killsThisNight);
      this.receiptFeeEl.textContent = `${world.receiptState.feeAmount} xu (Trừ vào nợ)`;
      this.receiptSoldEl.textContent = `${Math.round(world.runState.totalFireSold)}%`;
      const nextNight = world.receiptState.completedNight + 1;
      const isBossNext =
        (!world.runState.isEndless && world.receiptState.completedNight >= 7) ||
        (world.runState.isEndless && nextNight % 8 === 0);
      const nextLabel = isBossNext ? `Bước vào Trận Boss Đêm ${nextNight}` : `Sang Đêm ${nextNight}`;
      this.receiptSkipBtnEl.textContent = `${nextLabel} (${world.receiptState.timer.toFixed(1)}s) • Bấm [Space]`;
    }

    // Ending Dossier Modal
    const showEnding = world.phase === 'ENDING' && world.endingResult !== null;
    this.endingModalEl.classList.toggle('is-open', showEnding);
    if (showEnding && world.endingResult) {
      const res = world.endingResult;
      this.endingCardEl.classList.toggle('is-noir', res.isNoir);
      const unlockNpcBadge = res.unlockedNewNpcName ? ` • Mở khóa NPC: ${res.unlockedNewNpcName}` : '';
      this.endingBadgeEl.textContent = `${res.newlyUnlocked ? '✨ MỞ KHÓA MỚI • ' : ''}SỔ NỢ: ${res.totalUnlockedCount} / ${TOTAL_ENDINGS_COUNT} ENDING${unlockNpcBadge}`;
      this.endingTitleEl.textContent = res.title;
      this.endingSubtitleEl.textContent = res.subtitle;
      this.endingStoryEl.textContent = res.story;
      const partnerName =
        world.runState.contractedNPC &&
        world.runState.contractedNPC in ULTIMATE_BY_NPC
          ? ULTIMATE_BY_NPC[world.runState.contractedNPC as PartnerNpcId].npcName
          : 'Độc Hành (Solo)';
      this.endingStatsEl.innerHTML = `
        <div><span>Nhánh Hợp Đồng:</span><strong>${partnerName}</strong></div>
        <div><span>Tổng % Lửa Đã Bán:</span><strong>${Math.round(world.runState.totalFireSold)}%</strong></div>
        <div><span>Quái &amp; Thanh Tra Đã Hạ:</span><strong>${world.killsCount}</strong></div>
        <div><span>Cổ Vật Đã Thu Thập:</span><strong>${world.runState.ownedUpgrades.length} món</strong></div>
      `;
      this.endingRewardEl.textContent = `🏆 ${res.rewardHint}`;
      this.refreshEndlessUnlockButton();
    }

    this.gameOverEl.classList.toggle('is-open', world.isGameOver);
    if (world.isGameOver) {
      const endlessHint = world.runState.isEndless ? ' (Chế độ Bất Tận)' : '';
      this.gameOverReasonEl.textContent = `${world.gameOverReason ?? ''} • Sống sót tới Đêm ${world.runState.currentNight}${endlessHint}, hạ ${world.killsCount} quái.`;
    }
  }
}
