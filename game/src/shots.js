// The screenshot scenes behind ?shot=start|play|scan|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (thrust toward the nearest unfinished target, brake into scan range,
// scan, then close in and land), so the frame is what a short game really looks like
// and the same seed always gives the same frame.

import { SCAN, STEP } from './config.js';
import { KIND } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 8;
const SAMPLE = 1 / 30;

/** The world the autopilot is flying to land on after scanning it. */
let pendingLand = null;
/** The world the autopilot is currently scanning, so its completion is noticed. */
let lastScanTarget = null;

/** Steer toward `target` with braking so the ship settles instead of overshooting. */
function steerTo(state, tx, ty) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return { tx: 0, ty: 0 };
  // Desired speed grows with distance; brake when the closing speed is too high.
  const want = Math.min(300, 60 + dist * 0.9);
  const vx = (dx / dist) * want;
  const vy = (dy / dist) * want;
  const ax = vx - ship.vx;
  const ay = vy - ship.vy;
  const mag = Math.hypot(ax, ay);
  if (mag < 12) return { tx: 0, ty: 0 };
  return { tx: ax / mag, ty: ay / mag };
}

function nextTarget(state) {
  // First chart a fuel world: it reveals the hidden cache, which is the run's
  // first discovery and the log's best story beat.
  if (!state.hiddenRevealed) {
    for (const p of state.planets) {
      if (p.kind === KIND.FUEL && !p.scanned) return p;
    }
  }
  for (const p of state.planets) {
    if (p.target && !p.scanned) return p;
  }
  return null;
}

/**
 * One autopilot step: returns the input for this fixed step, steering at the current
 * target, scanning when in range, landing when hugging the world.
 */
function autopilot(state) {
  const ship = state.ship;
  const input = { tx: 0, ty: 0, scanAt: null, land: false, warp: false };
  // A scan that finished since the last step queues its world for landing.
  if (lastScanTarget && lastScanTarget.scanned && !pendingLand) {
    pendingLand = lastScanTarget;
    lastScanTarget = null;
  }
  // Land on the world just scanned before moving on: that is where the ore and
  // data cores are, and it is what makes the end screen show a real harvest.
  if (pendingLand) {
    const p = pendingLand;
    const dist = Math.hypot(p.x - ship.x, p.y - ship.y) - p.radius;
    if (dist <= 26) {
      input.land = true;
      pendingLand = null;
      return input;
    }
    const s = steerTo(state, p.x, p.y);
    input.tx = s.tx;
    input.ty = s.ty;
    return input;
  }
  const target = nextTarget(state);
  if (!target) return input;
  const dist = Math.hypot(target.x - ship.x, target.y - ship.y) - target.radius;
  if (!target.scanned) {
    if (dist <= SCAN.range * 0.8) {
      // Hold station and scan: brake hard, then click the world.
      const hold = steerTo(state, ship.x - ship.vx * 0.4, ship.y - ship.vy * 0.4);
      input.tx = hold.tx;
      input.ty = hold.ty;
      if (!state.scan) {
        input.scanAt = { x: target.x, y: target.y };
        lastScanTarget = target;
      }
      return input;
    }
    // Approach to just inside scan range.
    const approach = { x: target.x, y: target.y };
    const s = steerTo(state, approach.x, approach.y);
    input.tx = s.tx;
    input.ty = s.ty;
    return input;
  }
  // Scanned: close in and land to harvest.
  if (dist <= 26) {
    input.land = true;
    return input;
  }
  const s = steerTo(state, target.x, target.y);
  input.tx = s.tx;
  input.ty = s.ty;
  return input;
}

/**
 * Set `world` to the named scene (start, play, scan or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  pendingLand = null;
  lastScanTarget = null;
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { tx: 0, ty: 0 }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'scan') {
    // Freeze mid-scan (~60%): the ring and percentage are on screen, which
    // shows the scan feedback far better than the just-finished frame.
    for (let i = 0; i < 240 / STEP; i += 1) {
      world.step(STEP, autopilot(world.state), false);
      if (world.state.scan && world.state.scan.progress >= 0.6) break;
      if (world.state.status !== 'playing') break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  const limit = name === 'end' ? 200 : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    world.step(STEP, autopilot(world.state), false);
    if (world.state.status !== 'playing') break;
  }
  const over = world.state.status !== 'playing';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
