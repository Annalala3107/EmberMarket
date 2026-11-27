import './style.css';
import { rotateMoveInputByCameraYaw } from './core/movement.ts';
import type { EndlessLoadout, TradeChoice, Vec2 } from './core/types.ts';
import { getSoloUpgrades } from './core/upgrades.ts';
import {
  chooseNight6SoloUpgrade,
  createInitialWorld,
  enterNightReceipt,
  grantUltimateForDebug,
  grantUpgradeForDebug,
  jumpToNight,
  openNight6SoloChoice,
  resolveNpcTrade,
  resolvePendingRecycleChoice,
  sellFinalFireToBoss,
  signNight6Contract,
  skipNightReceipt,
  spawnEnemy,
  spawnNpcTrader,
  stepWorld,
  tryActivateUltimate,
  tryPlayerDash,
} from './core/world.ts';
import { ArenaScene } from './render/ArenaScene.ts';
import { GamepadPoller } from './ui/gamepad.ts';
import { HudOverlay } from './ui/HudOverlay.ts';

function bootstrap(): void {
  const app = document.getElementById('app');
  if (!app) {
    throw new Error('Missing #app root element');
  }

  let world = createInitialWorld();
  const arenaScene = new ArenaScene(app);
  const gamepad = new GamepadPoller();

  let mouseClientX = window.innerWidth * 0.6;
  let mouseClientY = window.innerHeight * 0.5;
  let mouseHeld = false;
  let singleAttackQueued = false;

  const pressedKeys = new Set<string>();

  const readKeyboardMoveInput = (): Vec2 => {
    const left = pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft') ? 1 : 0;
    const right = pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight') ? 1 : 0;
    const up = pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp') ? 1 : 0;
    const down = pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown') ? 1 : 0;
    return rotateMoveInputByCameraYaw({ x: right - left, z: down - up }, arenaScene.getCameraYaw());
  };

  const handleTrade = (choice: TradeChoice): void => {
    if (world.activeNpc?.playerInside) {
      resolveNpcTrade(world, choice);
    }
  };

  const restartRun = (): void => {
    world = createInitialWorld();
  };

  const startEndlessRun = (loadout: EndlessLoadout): void => {
    world = createInitialWorld({ isEndless: true, loadout });
  };

  const hud = new HudOverlay(app, {
    onTradeChoice: handleTrade,
    onSkipReceipt: () => skipNightReceipt(world),
    onSignContract: (npcId) => signNight6Contract(world, npcId),
    onOpenSoloChoice: () => openNight6SoloChoice(world),
    onChooseSoloUpgrade: (upgradeId) => chooseNight6SoloUpgrade(world, upgradeId),
    onChooseRecycleUpgrade: (upgradeId) => resolvePendingRecycleChoice(world, upgradeId),
    onSellFinalFireToBoss: () => sellFinalFireToBoss(world),
    onActivateUltimate: () => tryActivateUltimate(world),
    onStartEndlessRun: startEndlessRun,
    onJumpNight: (night) => jumpToNight(world, night),
    onSpawnNpc: (npcId) => {
      if (world.activeNpc) {
        world.activeNpc = null;
      }
      spawnNpcTrader(world, npcId);
    },
    onSpawnEnemy: (kind) => {
      spawnEnemy(world, kind);
    },
    onTriggerReceipt: () => enterNightReceipt(world),
    onToggleFrenzy: () => {
      world.runState.fireLevel = world.runState.fireLevel < 30 ? 85 : 25;
    },
    onRefuelFire: () => {
      world.runState.fireLevel = Math.min(100, world.runState.fireLevel + 30);
    },
    onToggleGodMode: () => {
      world.godMode = !world.godMode;
    },
    onGrantUpgrade: (id) => {
      grantUpgradeForDebug(world, id);
    },
    onGrantUltimate: (ultId) => {
      grantUltimateForDebug(world, ultId);
    },
    onAddFireSold: (amount) => {
      world.runState.totalFireSold += amount;
    },
    onUnlockAllMeta: () => {
      // Meta already updated in storage by HudOverlay
    },
    onRestart: restartRun,
  });

  const onKeyDown = (event: KeyboardEvent): void => {
    pressedKeys.add(event.code);
    if (event.repeat) return;

    if (event.code === 'F1') {
      event.preventDefault();
      hud.toggleDebugDrawer();
      return;
    }

    if (event.code === 'Tab') {
      event.preventDefault();
      hud.toggleCodexModal();
      return;
    }

    if (event.code === 'KeyR') {
      restartRun();
      return;
    }

    if (hud.isBlockingModalOpen()) return;

    if (event.code === 'KeyQ') {
      arenaScene.rotateCamera(-1);
      return;
    }

    if (event.code === 'KeyE') {
      arenaScene.rotateCamera(1);
      return;
    }

    if (world.phase === 'NIGHT_RECEIPT' && event.code === 'Space') {
      event.preventDefault();
      skipNightReceipt(world);
      return;
    }

    if (world.phase === 'NIGHT_6_CONTRACT' && world.contractState) {
      if (world.contractState.choosingSoloUpgrade) {
        const soloList = getSoloUpgrades();
        if (event.code === 'Digit1' && soloList[0]) chooseNight6SoloUpgrade(world, soloList[0].id);
        else if (event.code === 'Digit2' && soloList[1])
          chooseNight6SoloUpgrade(world, soloList[1].id);
        else if (event.code === 'Digit3' && soloList[2])
          chooseNight6SoloUpgrade(world, soloList[2].id);
        else if (event.code === 'Digit4' && soloList[3])
          chooseNight6SoloUpgrade(world, soloList[3].id);
        return;
      } else {
        const cands = world.contractState.candidates;
        const soloDigit = `Digit${cands.length + 1}`;
        if (event.code === 'Digit1' && cands[0]) {
          signNight6Contract(world, cands[0].npcId);
          return;
        } else if (event.code === 'Digit2' && cands[1]) {
          signNight6Contract(world, cands[1].npcId);
          return;
        } else if (event.code === 'Digit3' && cands[2]) {
          signNight6Contract(world, cands[2].npcId);
          return;
        } else if (event.code === soloDigit) {
          openNight6SoloChoice(world);
          return;
        }
      }
    }

    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      tryPlayerDash(world, readKeyboardMoveInput());
    } else if (event.code === 'Space') {
      event.preventDefault();
      tryActivateUltimate(world);
    } else if (event.code === 'KeyF') {
      sellFinalFireToBoss(world);
    } else if (event.code === 'Digit1') {
      handleTrade('BUY');
    } else if (event.code === 'Digit2') {
      handleTrade('BARGAIN');
    } else if (event.code === 'Digit3') {
      handleTrade('LEAVE');
    }
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    pressedKeys.delete(event.code);
  };

  const onMouseMove = (event: MouseEvent): void => {
    mouseClientX = event.clientX;
    mouseClientY = event.clientY;
  };

  const onMouseDown = (event: MouseEvent): void => {
    if (event.button === 0 && (event.target as HTMLElement)?.tagName === 'CANVAS') {
      mouseHeld = true;
      singleAttackQueued = true;
    }
  };

  const onMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) {
      mouseHeld = false;
    }
  };

  const onBlur = (): void => {
    pressedKeys.clear();
    mouseHeld = false;
  };

  const onResize = (): void => {
    arenaScene.resize(app.clientWidth, app.clientHeight);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('resize', onResize);

  let lastTime = performance.now();
  let rafId = 0;

  const tick = (now: number): void => {
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;

    const gp = gamepad.poll();
    const yaw = arenaScene.getCameraYaw();
    const kbMove = readKeyboardMoveInput();
    const gpMove = rotateMoveInputByCameraYaw(gp.move, yaw);
    const move: Vec2 = Math.hypot(gp.move.x, gp.move.z) > 0.1 ? gpMove : kbMove;

    if (!hud.isBlockingModalOpen()) {
      if (gp.dashJustPressed) tryPlayerDash(world, move);
      if (gp.ultimateJustPressed) tryActivateUltimate(world);
      if (gp.quitBossJustPressed) sellFinalFireToBoss(world);
      if (gp.tradeChoiceJustPressed) handleTrade(gp.tradeChoiceJustPressed);
    }

    const gpAimWorld = gp.aimAngle !== null ? gp.aimAngle - yaw : null;
    const aimAngle =
      gpAimWorld ??
      arenaScene.computeAimAngleFromMouse(mouseClientX, mouseClientY, world.player.pos) ??
      world.aimAngle;

    if (!hud.isBlockingModalOpen()) {
      stepWorld(
        world,
        {
          move,
          aimAngle,
          attackPressed: mouseHeld || singleAttackQueued || gp.attackHeld,
          autoAttack: true,
        },
        rawDt,
      );
    }
    singleAttackQueued = false;

    arenaScene.update(world, Math.min(rawDt, 0.05));
    hud.update(
      world,
      arenaScene.getNpcScreenCoords(world),
      arenaScene.getBarkScreenCoords(world),
      gp.connected,
    );

    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);

  window.addEventListener('beforeunload', () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('resize', onResize);
    arenaScene.dispose();
  });
}

bootstrap();
