import './style.css';
import {
  createInitialPlayerBody,
  createInitialRunState,
  stepPlayerMovement,
  triggerDash,
} from './core/movement.ts';
import type { Vec2 } from './core/types.ts';
import { ArenaScene } from './render/ArenaScene.ts';
import { HudOverlay } from './ui/HudOverlay.ts';

function bootstrap(): void {
  const app = document.getElementById('app');
  if (!app) {
    throw new Error('Missing #app root element');
  }

  const runState = createInitialRunState();
  let playerBody = createInitialPlayerBody();

  const arenaScene = new ArenaScene(app);
  const hud = new HudOverlay(app);

  const pressedKeys = new Set<string>();

  const readMoveInput = (): Vec2 => {
    const left = pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft') ? 1 : 0;
    const right = pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight') ? 1 : 0;
    const up = pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp') ? 1 : 0;
    const down = pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown') ? 1 : 0;
    return { x: right - left, z: down - up };
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    pressedKeys.add(event.code);

    if ((event.code === 'ShiftLeft' || event.code === 'ShiftRight') && !event.repeat) {
      const result = triggerDash(playerBody, readMoveInput());
      playerBody = result.body;
    }
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    pressedKeys.delete(event.code);
  };

  const onBlur = (): void => {
    pressedKeys.clear();
  };

  const onResize = (): void => {
    arenaScene.resize(app.clientWidth, app.clientHeight);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('resize', onResize);

  let lastTime = performance.now();
  let rafId = 0;

  const tick = (now: number): void => {
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(rawDt, 0.05);

    playerBody = stepPlayerMovement(playerBody, readMoveInput(), dt);
    arenaScene.update(playerBody, runState, dt);
    hud.update(playerBody, runState);

    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);

  window.addEventListener('beforeunload', () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('resize', onResize);
    arenaScene.dispose();
  });
}

bootstrap();
