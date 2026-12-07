// Canvas rendering: the star map, the ship, the HUD and the discovery log, plus the
// title, pause and results screens. Everything is drawn from world state, so a
// screenshot of a staged scene is a screenshot of the real game.

import { FIELD, FONT, PALETTE, SHIP, TIME_LIMIT } from './config.js';
import { KIND } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const KIND_LABEL = {
  [KIND.STATION]: 'STATION',
  [KIND.FUEL]: 'FUEL',
  [KIND.ORE]: 'ORE',
  [KIND.DATA]: 'DATA',
  [KIND.RUIN]: 'RUIN',
  [KIND.BARREN]: 'BARREN',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(canvas.clientWidth * dpr);
    const h = Math.floor(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, (w - FIELD.width * scale) / 2, (h - FIELD.height * scale) / 2);
  }

  function drawBackground(state) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, '#0a0d24');
    g.addColorStop(0.55, PALETTE.backdrop);
    g.addColorStop(1, '#0d0a1e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const n of state.nebulas) {
      const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      rg.addColorStop(0, `rgba(${n.hue},0.35)`);
      rg.addColorStop(1, `rgba(${n.hue},0)`);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of state.stars) {
      const tw = 0.55 + 0.45 * Math.sin(state.elapsed * s.speed + s.phase);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#cdd8f2';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlanet(p, state) {
    // Ringed worlds get a tilted ring first so the planet sits on top of it.
    if (p.ring) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(-0.35);
      ctx.strokeStyle = 'rgba(200, 210, 235, 0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.7, p.radius * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const g = ctx.createRadialGradient(p.x - p.radius * 0.35, p.y - p.radius * 0.35, p.radius * 0.1, p.x, p.y, p.radius);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, p.color);
    g.addColorStop(1, '#0a0c16');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    // Cheap surface detail, seeded by the planet name so it never moves:
    // 2-3 darker same-hue craters / bands, so worlds read as places, not balls.
    let seed = 0;
    for (let i = 0; i < p.name.length; i += 1) seed = (seed * 31 + p.name.charCodeAt(i)) >>> 0;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    ctx.fillStyle = 'rgba(4, 6, 14, 0.28)';
    const craters = p.kind === KIND.DATA ? 2 : 3;
    for (let i = 0; i < craters; i += 1) {
      const a = rnd() * Math.PI * 2;
      const d = rnd() * p.radius * 0.5;
      const cx = p.x + Math.cos(a) * d;
      const cy = p.y + Math.sin(a) * d;
      const cr = p.radius * (0.14 + rnd() * 0.14);
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.kind === KIND.DATA) {
      // Gas giant bands.
      ctx.strokeStyle = 'rgba(4, 6, 14, 0.22)';
      ctx.lineWidth = p.radius * 0.12;
      ctx.beginPath();
      ctx.arc(p.x, p.y + p.radius * 0.25, p.radius * 0.85, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    if (p.kind === KIND.RUIN) {
      // Faint rune ring around ancient worlds.
      ctx.strokeStyle = 'rgba(199, 139, 255, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    // A fresh scan flashes the world bright for a moment.
    if (p.scanFlash > 0) {
      ctx.globalAlpha = p.scanFlash * 0.7;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // Survey targets wear a gold diamond until they are done.
    if (p.target) {
      ctx.save();
      ctx.translate(p.x, p.y - p.radius - 22);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = p.scanned ? PALETTE.done : PALETTE.target;
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();
      if (p.scanned) {
        ctx.fillStyle = PALETTE.done;
        ctx.font = `bold 13px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('✓', p.x, p.y - p.radius - 26);
      }
    }
    // Dark outline so background stars can never bleed into the label.
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(4, 6, 14, 0.9)';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.strokeText(p.name, p.x, p.y + p.radius + 18);
    ctx.fillText(p.name, p.x, p.y + p.radius + 18);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    const kindLabel = KIND_LABEL[p.kind] + (p.harvested ? ' · MINED OUT' : '');
    ctx.strokeText(kindLabel, p.x, p.y + p.radius + 34);
    ctx.fillText(kindLabel, p.x, p.y + p.radius + 34);
  }

  function drawWarpGate(state) {
    const gate = state.warpGate;
    if (!gate.active) return;
    const pulse = 1 + 0.08 * Math.sin(state.elapsed * 3);
    ctx.save();
    ctx.translate(gate.x, gate.y);
    ctx.rotate(state.elapsed * 0.8);
    ctx.strokeStyle = PALETTE.warp;
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      ctx.globalAlpha = 0.9 - i * 0.25;
      ctx.beginPath();
      ctx.arc(0, 0, (26 + i * 9) * pulse, i * 1.2, i * 1.2 + Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.warp;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('WARP GATE', gate.x, gate.y + 62);
  }

  function drawShip(state) {
    const ship = state.ship;
    // Faint always-on halo so the ship reads even in a static frame.
    const halo = ctx.createRadialGradient(ship.x, ship.y, 0, ship.x, ship.y, 42);
    halo.addColorStop(0, 'rgba(255, 215, 106, 0.16)');
    halo.addColorStop(1, 'rgba(255, 215, 106, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 14 + Math.random() * 0 + 10 * Math.sin(state.elapsed * 40);
      const fg = ctx.createLinearGradient(-12, 0, -12 - flick - 14, 0);
      fg.addColorStop(0, '#ffe9a8');
      fg.addColorStop(0.5, PALETTE.flame);
      fg.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(-12 - flick - 12, 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    // Gold nose stripe and twin tail fins for a recognisable silhouette.
    ctx.fillStyle = PALETTE.score;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(2, -2.5);
    ctx.lineTo(2, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(-8, -9);
    ctx.lineTo(-16, -15);
    ctx.lineTo(-12, -6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, 9);
    ctx.lineTo(-16, 15);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b3a5e';
    ctx.beginPath();
    ctx.arc(4, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Drift hint: a faint velocity line so the drift is visible.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 40) {
      ctx.strokeStyle = 'rgba(223, 232, 255, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(ship.x - ship.vx * 0.12, ship.y - ship.vy * 0.12);
      ctx.stroke();
    }
  }

  function drawScan(state) {
    if (state.scan) {
      const p = state.scan.planet;
      ctx.strokeStyle = PALETTE.scanRing;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 12, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.scanRing;
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      const label = `SCANNING ${p.name.toUpperCase()}… ${Math.floor(state.scan.progress * 100)}%`;
      const labelW = ctx.measureText(label).width;
      // Keep the label off the HUD (top worlds) and off the log panel (right worlds).
      let lx = Math.max(labelW / 2 + 8, Math.min(p.x, 978 - labelW / 2));
      let ly = p.y - p.radius - 44;
      if (ly < 66) ly = p.y + p.radius + 52;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 14, 0.9)';
      ctx.strokeText(label, lx, ly);
      ctx.fillText(label, lx, ly);
    }
    for (const r of state.ripples) {
      ctx.globalAlpha = Math.max(0, r.life) * 0.8;
      ctx.strokeStyle = PALETTE.scanRing;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloats(state) {
    ctx.textAlign = 'center';
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.fillStyle = f.color;
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 12, 10, 962, 48, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(ctx, 12, 10, 962, 48, 10);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    // Fuel bar.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('FUEL', 28, 26);
    ctx.fillStyle = '#1c2438';
    roundRect(ctx, 72, 20, 130, 14, 7);
    ctx.fill();
    const fuelFrac = state.fuel / SHIP.fuelMax;
    ctx.fillStyle = state.fuelGrace > 0 ? PALETTE.danger : PALETTE.fuel;
    if (fuelFrac > 0) {
      roundRect(ctx, 72, 20, 130 * fuelFrac, 14, 7);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(`${Math.ceil(state.fuel)}`, 210, 27);
    // Ore / data / score.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('ORE', 268, 26);
    ctx.fillStyle = PALETTE.ore;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(`${state.ore}`, 300, 27);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('DATA', 348, 26);
    ctx.fillStyle = PALETTE.data;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(`${state.data}`, 388, 27);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('SCORE', 448, 26);
    ctx.fillStyle = PALETTE.score;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(`${state.score}`, 498, 27);
    // Targets and clock.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('TARGETS', 592, 26);
    ctx.fillStyle = state.targetsDone >= state.targetsTotal ? PALETTE.done : PALETTE.text;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(`${state.targetsDone}/${state.targetsTotal}`, 652, 27);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('TIME', 716, 26);
    const low = state.timeLeft < 30;
    ctx.fillStyle = low ? PALETTE.danger : PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(fmtTime(state.timeLeft), 756, 27);
    if (state.fuelGrace > 0) {
      ctx.fillStyle = PALETTE.danger;
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(`FUEL EMPTY — ${Math.ceil(4 - state.fuelGrace)}s`, 962, 27);
      ctx.textAlign = 'left';
    }
    ctx.textBaseline = 'alphabetic';
  }

  function drawLog(state) {
    const x = 986;
    const y = 66;
    const w = 282;
    const h = 640;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, h, 10);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('✦ DISCOVERY LOG', x + 14, y + 26);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.moveTo(x + 14, y + 38);
    ctx.lineTo(x + w - 14, y + 38);
    ctx.stroke();
    const entries = state.log.slice(-15);
    ctx.font = `12.5px ${FONT}`;
    let ly = y + 58;
    for (const e of entries) {
      const stamp = fmtTime(TIME_LIMIT - e.t);
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(stamp, x + 14, ly);
      ctx.fillStyle = PALETTE.text;
      // Wrap long lines inside the panel.
      const words = e.text.split(' ');
      let line = '';
      let lines = 0;
      for (const word of words) {
        if (ctx.measureText(line + word).width > w - 66 && line !== '') {
          ctx.fillText(line.trim(), x + 56, ly + lines * 15);
          line = '';
          lines += 1;
        }
        line += `${word} `;
      }
      ctx.fillText(line.trim(), x + 56, ly + lines * 15);
      ly += 17 + lines * 15;
      if (ly > y + h - 20) break;
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText('WASD thrust · click world to scan · E land · Q warp', x + 14, y + h - 12);
  }

  function overlay(dim) {
    ctx.fillStyle = `rgba(4, 6, 14, ${dim})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function centerText(text, y, font, color) {
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.fillText(text, FIELD.width / 2 - 140, y);
  }

  function screenPanel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, h, 14);
    ctx.stroke();
  }

  function drawTitle(state, best) {
    overlay(0.7);
    screenPanel(170, 140, 660, 490);
    centerText('STARFALL', 190, `bold 64px ${FONT}`, PALETTE.text);
    centerText('PROSPECTOR', 250, `bold 64px ${FONT}`, PALETTE.score);
    centerText('A 3-minute survey run across a seeded star map', 296, `20px ${FONT}`, PALETTE.muted);
    const lines = [
      'Survey 5 gold-marked worlds before the clock runs out — or reach 1,500 points.',
      'WASD / arrow keys thrust (it burns fuel — drift is free). Click a world to scan it.',
      'Press E beside a world to land: mine ore, refill fuel, recover data cores.',
      'Discoveries change the map: a fuel world can reveal a hidden cache,',
      'and an ancient ruin can wake a warp gate. Run dry and the mission ends.',
    ];
    lines.forEach((line, i) => centerText(line, 350 + i * 26, `16px ${FONT}`, PALETTE.text));
    centerText('CLICK OR PRESS ENTER TO LAUNCH', 520, `bold 22px ${FONT}`, PALETTE.done);
    if (best > 0) centerText(`Best score: ${best}`, 556, `16px ${FONT}`, PALETTE.muted);
    centerText('Seeded map — the same seed, the same stars.', 600, `13px ${FONT}`, PALETTE.muted);
  }

  function drawPaused() {
    overlay(0.6);
    centerText('PAUSED', 330, `bold 48px ${FONT}`, PALETTE.text);
    centerText('Press P or click to keep flying', 380, `18px ${FONT}`, PALETTE.muted);
  }

  function starsFor(state) {
    if (state.status !== 'won') return state.targetsDone >= 3 ? 1 : 0;
    if (state.score >= 1400) return 3;
    if (state.score >= 900) return 2;
    return 1;
  }

  function drawOver(state, best) {
    overlay(0.7);
    screenPanel(170, 150, 660, 480);
    const won = state.status === 'won';
    centerText(won ? 'MISSION COMPLETE' : 'MISSION FAILED', 200, `bold 52px ${FONT}`, won ? PALETTE.done : PALETTE.danger);
    centerText(state.reason, 246, `20px ${FONT}`, PALETTE.muted);
    const stars = starsFor(state);
    ctx.font = '44px sans-serif';
    ctx.textAlign = 'center';
    let starLine = '';
    for (let i = 0; i < 3; i += 1) starLine += i < stars ? '★' : '☆';
    ctx.fillStyle = PALETTE.score;
    ctx.fillText(starLine, FIELD.width / 2 - 140, 310);
    const rows = [
      ['Score', `${state.score}`],
      ['Best', `${Math.max(best, state.score)}`],
      ['Worlds surveyed', `${state.targetsDone} / ${state.targetsTotal}`],
      ['Ore mined', `${state.ore}`],
      ['Data recovered', `${state.data}`],
      ['Discoveries', `${state.discoveries}`],
      ['Time left', fmtTime(state.timeLeft)],
    ];
    rows.forEach(([label, value], i) => {
      const y = 360 + i * 30;
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `16px ${FONT}`;
      ctx.fillText(label, FIELD.width / 2 - 160, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 16px ${FONT}`;
      ctx.fillText(value, FIELD.width / 2 - 140, y);
    });
    centerText('CLICK OR PRESS ENTER TO FLY AGAIN', 600, `bold 20px ${FONT}`, PALETTE.done);
  }

  function draw(state, screen, best) {
    fit();
    ctx.textBaseline = 'alphabetic';
    drawBackground(state);
    for (const p of state.planets) drawPlanet(p, state);
    drawWarpGate(state);
    drawScan(state);
    drawShip(state);
    drawFloats(state);
    drawHud(state);
    drawLog(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw };
}
