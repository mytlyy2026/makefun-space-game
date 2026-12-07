// Every tuning number and colour for Starfall Prospector, in one place.
// The star map is a fixed 1280x720 logical field; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A mission lasts three minutes; the clock is the pressure that makes routes a decision. */
export const TIME_LIMIT = 180;

export const SHIP = {
  radius: 13,
  thrust: 430,
  maxSpeed: 330,
  drag: 0.35,
  fuelMax: 100,
  /** Fuel burned per second of full thrust. */
  thrustFuel: 5,
  /** Fuel trickle-refilled per second while parked at the home station. */
  stationRefuel: 14,
};

export const SCAN = {
  /** How close the ship must be to start scanning a planet. */
  range: 230,
  /** Seconds a scan takes to complete. */
  seconds: 1.4,
};

export const LAND = {
  /** Extra distance beyond a planet's radius inside which landing works. */
  margin: 30,
};

export const SCORE = {
  scan: 100,
  land: 80,
  discovery: 150,
  oreUnit: 10,
  dataUnit: 15,
  winBonus: 200,
};

/** Win at this score even before all five survey targets are done. */
export const WIN_SCORE = 1500;

/** How many survey targets a mission has. */
export const TARGET_COUNT = 5;

export const PALETTE = {
  backdrop: '#05070f',
  nebulaA: '#1a1440',
  nebulaB: '#0a2a33',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelEdge: '#2c3a5e',
  text: '#e8eefc',
  muted: '#93a1c0',
  fuel: '#ffb454',
  ore: '#e8b64c',
  data: '#6fd3ff',
  score: '#ffd76a',
  ship: '#dfe8ff',
  flame: '#ff9a3c',
  scanRing: '#6fd3ff',
  target: '#ffd76a',
  done: '#7be495',
  danger: '#ff6b5e',
  warp: '#c78bff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-prospector.best';
