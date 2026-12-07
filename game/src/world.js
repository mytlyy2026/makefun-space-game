// The star map and the mission rules: one seeded world, fixed-step updates, and the
// events the renderer and the screenshot autopilot react to.
//
// A mission: survey five target worlds in three minutes. Scanning a world takes time
// and a steady position; landing on one harvests what it holds. Discoveries change the
// map itself — charting a fuel world reveals a hidden cache, and waking an ancient
// ruin switches on a warp gate to the far side of the map. Fuel is the other clock:
// thrust burns it, the station and fuel worlds refill it, and running dry ends the run.

import { FIELD, LAND, SCAN, SCORE, SHIP, TARGET_COUNT, TIME_LIMIT, WIN_SCORE } from './config.js';

export const EVENT_SCAN = 1;
export const EVENT_LAND = 2;
export const EVENT_DISCOVER = 4;
export const EVENT_OVER = 8;

export const KIND = {
  STATION: 'station',
  FUEL: 'fuel',
  ORE: 'ore',
  DATA: 'data',
  RUIN: 'ruin',
  BARREN: 'barren',
};

const NAMES = {
  ore: ['Ferrum Prime', 'Copper Hollow', 'Aurora Cache', 'Basalt Vein'],
  fuel: ['Ember Wells', 'Methane Drift', 'Helium Reach'],
  data: ['Vela Archive', 'Signal Bloom', 'Quiet Array'],
  ruin: ['Old Relic', 'Silent Monolith'],
  barren: ['Grey Rock', 'Dust Pebble'],
};

const KIND_COLORS = {
  station: '#9fb4d8',
  fuel: '#ff9a3c',
  ore: '#e8b64c',
  data: '#6fd3ff',
  ruin: '#c78bff',
  barren: '#8a8f9a',
};

function pickName(random, kind, used) {
  if (kind === KIND.STATION) return 'Haven Station';
  const pool = (NAMES[kind] ?? []).filter((n) => !used.has(n));
  const name = pool.length > 0 ? pool[Math.floor(random() * pool.length)] : `${kind}-${Math.floor(random() * 90 + 10)}`;
  used.add(name);
  return name;
}

function makePlanet(random, used, kind, x, y, radius, target, ring) {
  return {
    kind,
    name: pickName(random, kind, used),
    x: x + (random() - 0.5) * 36,
    y: y + (random() - 0.5) * 36,
    radius,
    color: KIND_COLORS[kind],
    target,
    ring: ring ?? random() < 0.3,
    scanned: false,
    harvested: false,
    scanFlash: 0,
  };
}

export function createWorld(random) {
  const state = {
    ship: { x: 0, y: 0, vx: 0, vy: 0, angle: 0, thrusting: false },
    planets: [],
    stars: [],
    nebulas: [],
    warpGate: { x: 905, y: 130, active: false, cooldown: 0 },
    warpExit: { x: 170, y: 600 },
    fuel: SHIP.fuelMax,
    ore: 0,
    data: 0,
    score: 0,
    timeLeft: TIME_LIMIT,
    targetsDone: 0,
    targetsTotal: TARGET_COUNT,
    discoveries: 0,
    log: [],
    floats: [],
    ripples: [],
    status: 'playing',
    reason: '',
    scan: null,
    fuelGrace: 0,
    hiddenRevealed: false,
    elapsed: 0,
  };

  function log(text) {
    state.log.push({ t: state.elapsed, text });
    if (state.log.length > 30) state.log.shift();
  }

  function floatText(x, y, text, color) {
    state.floats.push({ x, y, text, color: color ?? '#e8eefc', life: 1.6 });
  }

  function reset() {
    const used = new Set();
    state.ship = { x: 215, y: 360, vx: 0, vy: 0, angle: 0, thrusting: false };
    state.planets = [
      makePlanet(random, used, KIND.STATION, 150, 360, 34, false),
      makePlanet(random, used, KIND.ORE, 430, 180, 40, true),
      makePlanet(random, used, KIND.FUEL, 700, 120, 36, false),
      makePlanet(random, used, KIND.DATA, 880, 300, 30, true),
      makePlanet(random, used, KIND.RUIN, 620, 520, 32, true),
      makePlanet(random, used, KIND.ORE, 350, 560, 38, true),
      makePlanet(random, used, KIND.FUEL, 880, 580, 34, false),
      makePlanet(random, used, KIND.BARREN, 520, 360, 26, false),
      makePlanet(random, used, KIND.DATA, 185, 140, 28, true),
    ];
    state.stars = [];
    for (let i = 0; i < 150; i += 1) {
      state.stars.push({
        x: random() * FIELD.width,
        y: random() * FIELD.height,
        r: 0.6 + random() * 1.6,
        phase: random() * Math.PI * 2,
        speed: 0.5 + random() * 1.5,
      });
    }
    state.nebulas = [];
    for (let i = 0; i < 5; i += 1) {
      state.nebulas.push({
        x: random() * FIELD.width,
        y: random() * FIELD.height,
        r: 120 + random() * 160,
        hue: random() < 0.5 ? '26,20,64' : '10,42,51',
      });
    }
    state.warpGate = { x: 905, y: 130, active: false, cooldown: 0 };
    state.fuel = SHIP.fuelMax;
    state.ore = 0;
    state.data = 0;
    state.score = 0;
    state.timeLeft = TIME_LIMIT;
    state.targetsDone = 0;
    state.discoveries = 0;
    state.log = [];
    state.floats = [];
    state.ripples = [];
    state.status = 'playing';
    state.reason = '';
    state.scan = null;
    state.fuelGrace = 0;
    state.hiddenRevealed = false;
    state.elapsed = 0;
    log('Mission start: survey 5 worlds in 3:00. Haven Station refuels you.');
    log('WASD / arrows thrust — watch your fuel. Click a world to scan it.');
  }

  function nearestPlanet(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const p of state.planets) {
      const d = Math.hypot(p.x - x, p.y - y) - p.radius;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function finishScan(planet) {
    planet.scanned = true;
    planet.scanFlash = 1;
    state.ripples.push({ x: planet.x, y: planet.y, r: planet.radius, life: 1 });
    state.data += 5;
    state.score += SCORE.scan + SCORE.dataUnit * 5;
    let events = EVENT_SCAN;
    if (planet.target) {
      state.targetsDone += 1;
      log(`Surveyed ${planet.name} — target ${state.targetsDone}/${state.targetsTotal}.`);
    } else {
      log(`Scanned ${planet.name}: ${planet.kind} world charted. +${SCORE.scan} pts`);
    }
    floatText(planet.x, planet.y - planet.radius - 14, `+${SCORE.scan}`, '#6fd3ff');
    if (planet.kind === KIND.FUEL && !state.hiddenRevealed) {
      state.hiddenRevealed = true;
      const cache = makePlanet(random, new Set(state.planets.map((p) => p.name)), KIND.ORE, 880, 470, 30, false);
      cache.name = 'Aurora Cache';
      state.planets.push(cache);
      state.discoveries += 1;
      state.score += SCORE.discovery;
      events |= EVENT_DISCOVER;
      log(`Discovery! ${planet.name} hid a route — Aurora Cache revealed to the east.`);
      floatText(planet.x, planet.y - planet.radius - 38, 'NEW ROUTE!', '#ffd76a');
    }
    if (planet.kind === KIND.RUIN && !state.warpGate.active) {
      state.warpGate.active = true;
      state.discoveries += 1;
      state.score += SCORE.discovery;
      events |= EVENT_DISCOVER;
      log('Discovery! The Old Relic woke a warp gate (top right). Press Q near it to jump.');
      floatText(planet.x, planet.y - planet.radius - 38, 'WARP GATE ONLINE', '#c78bff');
    }
    return events;
  }

  function landOn(planet) {
    let events = EVENT_LAND;
    if (planet.kind === KIND.ORE) {
      if (planet.harvested) {
        log(`${planet.name} is already mined out.`);
        return events;
      }
      planet.harvested = true;
      state.ore += 8;
      state.score += SCORE.land + SCORE.oreUnit * 8;
      log(`Landed on ${planet.name}: mined 8 ore. +${SCORE.land + SCORE.oreUnit * 8} pts`);
      floatText(planet.x, planet.y - planet.radius - 14, '+8 ORE', '#e8b64c');
    } else if (planet.kind === KIND.FUEL) {
      state.fuel = SHIP.fuelMax;
      state.score += SCORE.land;
      log(`Landed on ${planet.name}: tanks refilled to ${SHIP.fuelMax}.`);
      floatText(planet.x, planet.y - planet.radius - 14, 'FUEL FULL', '#ffb454');
    } else if (planet.kind === KIND.DATA || planet.kind === KIND.RUIN) {
      state.data += 4;
      state.score += SCORE.land + SCORE.dataUnit * 4;
      log(`Landed on ${planet.name}: recovered 4 data cores.`);
      floatText(planet.x, planet.y - planet.radius - 14, '+4 DATA', '#6fd3ff');
    } else if (planet.kind === KIND.STATION) {
      state.fuel = SHIP.fuelMax;
      log('Docked at Haven Station: tanks refilled.');
      floatText(planet.x, planet.y - planet.radius - 14, 'DOCKED', '#9fb4d8');
    } else {
      state.score += 20;
      log(`Landed on ${planet.name}: nothing but dust. +20 pts`);
    }
    return events;
  }

  function end(status, reason) {
    if (state.status !== 'playing') return EVENT_OVER;
    state.status = status;
    state.reason = reason;
    if (status === 'won') {
      state.score += SCORE.winBonus;
      log(`Mission complete! ${reason} +${SCORE.winBonus} pts`);
    } else {
      log(`Mission failed: ${reason}`);
    }
    return EVENT_OVER;
  }

  /**
   * Advance the world one fixed step.
   * `input` is { tx, ty } thrust (-1..1 each), plus optional one-shot flags:
   * scanAt {x,y} (mouse click), land (E key), warp (Q key).
   * Returns an event bitmask.
   */
  function step(dt, input, attract) {
    if (state.status !== 'playing') return 0;
    let events = 0;
    state.elapsed += dt;
    state.timeLeft -= dt;

    const ship = state.ship;
    const mag = Math.hypot(input.tx, input.ty);
    const thrusting = mag > 0.1 && state.fuel > 0;
    ship.thrusting = thrusting;
    if (thrusting) {
      const nx = input.tx / (mag || 1);
      const ny = input.ty / (mag || 1);
      ship.vx += nx * SHIP.thrust * dt;
      ship.vy += ny * SHIP.thrust * dt;
      ship.angle = Math.atan2(ny, nx);
      state.fuel = Math.max(0, state.fuel - SHIP.thrustFuel * dt);
    }
    // Drag keeps the drift readable instead of endless.
    ship.vx *= Math.max(0, 1 - SHIP.drag * dt);
    ship.vy *= Math.max(0, 1 - SHIP.drag * dt);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The map edge is a soft wall: bounce back in, slowly.
    if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > FIELD.width - 16) { ship.x = FIELD.width - 16; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < 16) { ship.y = 16; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > FIELD.height - 16) { ship.y = FIELD.height - 16; ship.vy = -Math.abs(ship.vy) * 0.4; }
    // Planets are solid: slide around them instead of passing through.
    for (const p of state.planets) {
      const dx = ship.x - p.x;
      const dy = ship.y - p.y;
      const d = Math.hypot(dx, dy);
      const min = p.radius + SHIP.radius;
      if (d < min && d > 0.01) {
        ship.x = p.x + (dx / d) * min;
        ship.y = p.y + (dy / d) * min;
        const push = (ship.vx * dx + ship.vy * dy) / d;
        if (push < 0) {
          ship.vx -= (dx / d) * push;
          ship.vy -= (dy / d) * push;
        }
      }
    }

    // Station trickle-refuel while parked close.
    const station = state.planets[0];
    if (Math.hypot(ship.x - station.x, ship.y - station.y) < station.radius + 46) {
      state.fuel = Math.min(SHIP.fuelMax, state.fuel + SHIP.stationRefuel * dt);
    }

    // Scanning: a click names a planet; staying in range fills the ring.
    if (input.scanAt) {
      const target = nearestPlanet(input.scanAt.x, input.scanAt.y, 70);
      if (target && !target.scanned) state.scan = { planet: target, progress: 0 };
      else if (target && target.scanned) log(`${target.name} already scanned.`);
    }
    if (state.scan) {
      const p = state.scan.planet;
      const d = Math.hypot(ship.x - p.x, ship.y - p.y) - p.radius;
      if (d <= SCAN.range) {
        state.scan.progress += dt / SCAN.seconds;
        if (state.scan.progress >= 1) {
          state.scan = null;
          events |= finishScan(p);
        }
      } else {
        state.scan = null;
        log('Scan lost — moved out of range.');
      }
    }

    // Landing: E (or a click on a planet you are already hugging) harvests it.
    if (input.land) {
      const p = nearestPlanet(ship.x, ship.y, LAND.margin);
      if (p) events |= landOn(p);
    }

    // Warp: Q near an active gate jumps the ship to the far cluster.
    if (state.warpGate.cooldown > 0) state.warpGate.cooldown -= dt;
    if (input.warp && state.warpGate.active && state.warpGate.cooldown <= 0) {
      const d = Math.hypot(ship.x - state.warpGate.x, ship.y - state.warpGate.y);
      if (d < 60) {
        ship.x = state.warpExit.x;
        ship.y = state.warpExit.y;
        ship.vx = 0;
        ship.vy = 0;
        state.warpGate.cooldown = 3;
        log('Warp jump! Arrived at the far cluster.');
        floatText(ship.x, ship.y - 24, 'WARP!', '#c78bff');
      }
    }

    // Floating text and scan ripples age out.
    for (const f of state.floats) { f.y -= 22 * dt; f.life -= dt; }
    state.floats = state.floats.filter((f) => f.life > 0);
    for (const r of state.ripples) { r.r += 260 * dt; r.life -= dt * 0.9; }
    state.ripples = state.ripples.filter((r) => r.life > 0);
    for (const p of state.planets) if (p.scanFlash > 0) p.scanFlash = Math.max(0, p.scanFlash - dt * 1.5);

    // Fuel: four seconds of grace to reach a refill, then the run ends.
    if (state.fuel <= 0) {
      state.fuelGrace += dt;
      if (state.fuelGrace > 4) events |= end('lost', 'fuel exhausted');
    } else {
      state.fuelGrace = 0;
    }

    // Win and time checks.
    if (state.targetsDone >= state.targetsTotal) events |= end('won', 'all 5 survey targets complete');
    else if (state.score >= WIN_SCORE) events |= end('won', `score ${state.score} reached`);
    else if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      events |= end('lost', `time up — ${state.targetsDone}/${state.targetsTotal} targets surveyed`);
    }
    if (attract) {
      // Title-screen drift: the ship idles near the station while the map lives.
      state.timeLeft = TIME_LIMIT;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
