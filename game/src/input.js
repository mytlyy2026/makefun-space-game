// Keyboard and mouse input, translated into the shapes world.step expects.
// WASD / arrows thrust, mouse click scans (or lands when hugging a planet), E lands,
// Q warps, Enter/Space confirms, P pauses. Clicks are reported in logical field
// coordinates so the game never depends on the window size.

import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_LAND = 4;
export const ACTION_WARP = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === 'Enter' || event.key === ' ') actions |= ACTION_CONFIRM;
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions |= ACTION_PAUSE;
    if (event.key === 'e' || event.key === 'E') actions |= ACTION_LAND;
    if (event.key === 'q' || event.key === 'Q') actions |= ACTION_WARP;
  }

  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  function onClick(event) {
    click = toField(event);
    actions |= ACTION_CONFIRM;
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);
  window.addEventListener('blur', onBlur);

  function direction() {
    let tx = 0;
    let ty = 0;
    if (keys.has('a') || keys.has('arrowleft')) tx -= 1;
    if (keys.has('d') || keys.has('arrowright')) tx += 1;
    if (keys.has('w') || keys.has('arrowup')) ty -= 1;
    if (keys.has('s') || keys.has('arrowdown')) ty += 1;
    return { tx, ty };
  }

  /** One-shot actions since the last call; also hands over the latest click. */
  function takeActions() {
    const taken = actions;
    actions = 0;
    const takenClick = click;
    click = null;
    return { actions: taken, click: takenClick };
  }

  return { direction, takeActions };
}
