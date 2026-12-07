// CLOUD DIVER: PRESSURE FRONT — HUD + panels (all canvas-drawn).
// Header (resources), right panel (Mission / Route / Current Site / Log or
// result card on expedition end), footer dive computer (controls + last log).
// No modal ever covers the ship: the result card lives in the right panel.
// Panel geometry is absolute frame coordinates (1280x720); input.js reads the
// same rects through computeHitboxes() so clicks always match what is drawn.

import { GAME, LAYOUT, MODES, NODES, nodeById, edgeBetween, surveyedCount } from './config.js';
import { computeScore, displayScore } from './engine.js';

const PANEL = LAYOUT.panel;

// Card frames (absolute).
const MISSION = { x: 932, y: 100, w: 312, h: 92 };
const ROUTE = { x: 932, y: 200, w: 312, h: 188 };
const SITE = { x: 932, y: 396, w: 312, h: 96 };
const LOGC = { x: 932, y: 500, w: 312, h: 116 };
const RESULT = { x: 932, y: 100, w: 312, h: 516 };

function bar(ctx, x, y, w, h, frac, col, label, value) {
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = col;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#DCEFFF';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w, y - 5);
}

function card(ctx, r, title) {
  ctx.fillStyle = 'rgba(10,18,30,0.92)';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = '#1E3A4F';
  ctx.lineWidth = 1;
  ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w, r.h);
  ctx.fillStyle = '#7FE7FF';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, r.x + 12, r.y + 18);
  ctx.strokeStyle = 'rgba(127,231,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(r.x + 12, r.y + 24);
  ctx.lineTo(r.x + r.w - 12, r.y + 24);
  ctx.stroke();
}

function medalBadge(ctx, x, y, name) {
  ctx.fillStyle = '#2A1F08';
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 1.5;
  const w = ctx.measureText(name).width + 24;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 24, 12);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('★ ' + name, x + 12, y + 17);
  return w;
}

export function drawHeader(ctx, state) {
  const { x, y, w, h } = LAYOUT.header;
  ctx.fillStyle = 'rgba(10,18,30,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#1E3A4F';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CLOUD DIVER', x + 14, y + 28);
  ctx.fillStyle = '#7FE7FF';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(GAME.subtitle, x + 14, y + 48);
  const blocks = [
    { label: 'FUEL', value: `${state.fuel}/100`, frac: state.fuel / 100, col: '#F4A261', x0: 560 },
    { label: 'HULL', value: `${state.hull}/100`, frac: state.hull / 100, col: '#64DFDF', x0: 700 },
    { label: 'CHARGE', value: `${state.charge}/7`, frac: state.charge / 7, col: '#E879F9', x0: 840 },
    { label: 'WINDOW', value: `${state.window}/42`, frac: state.window / 42, col: '#FFD166', x0: 980 },
  ];
  for (const b of blocks) bar(ctx, b.x0, y + 34, 110, 12, b.frac, b.col, b.label, b.value);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SCORE', 1130, y + 24);
  ctx.font = 'bold 20px ui-monospace, monospace';
  ctx.fillText(displayScore(state).toLocaleString('en-US'), 1130, y + 48);
}

export function drawPanel(ctx, view) {
  const { state } = view;
  const { x, y, w } = PANEL;
  ctx.fillStyle = 'rgba(10,18,30,0.92)';
  ctx.fillRect(x, y, w, 540);
  ctx.strokeStyle = '#1E3A4F';
  ctx.strokeRect(x + 0.5, y + 0.5, w, 540);

  if (state.status !== 'playing') {
    drawResultCard(ctx, view);
    return;
  }

  // Mission.
  card(ctx, MISSION, 'MISSION');
  const sites = surveyedCount(state);
  ctx.fillStyle = '#DCEFFF';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Survey ${Math.min(sites, 4)}/4 sites  ·  SITES ${sites}/6`, MISSION.x + 12, MISSION.y + 48);
  const checks = [
    ['Storm Eye surveyed', state.surveyed['storm-eye']],
    ['Dynamo Trench surveyed', state.surveyed['dynamo-trench']],
    ['Return to High Orbit', false],
  ];
  checks.forEach(([label, done], i) => {
    ctx.fillStyle = done ? '#7FE7FF' : '#8FB3C9';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`${done ? '☑' : '☐'}  ${label}`, MISSION.x + 12, MISSION.y + 68 + i * 16);
  });

  // Route.
  card(ctx, ROUTE, 'ROUTE');
  if (view.selectedTo) {
    const edge = edgeBetween(state.loc, view.selectedTo);
    const target = nodeById(view.selectedTo);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`→ ${target.name.toUpperCase()}`, ROUTE.x + 12, ROUTE.y + 44);
    MODES.forEach((mode, i) => {
      const c = edge.costs[mode];
      const cy = ROUTE.y + 52 + i * 34;
      const sel = view.selectedMode === mode;
      ctx.fillStyle = sel ? 'rgba(127,231,255,0.18)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(ROUTE.x + 12, cy, ROUTE.w - 24, 30);
      ctx.strokeStyle = sel ? '#7FE7FF' : 'rgba(255,255,255,0.2)';
      ctx.lineWidth = sel ? 2 : 1;
      ctx.strokeRect(ROUTE.x + 12.5, cy + 0.5, ROUTE.w - 25, 29);
      ctx.fillStyle = sel ? '#FFFFFF' : '#DCEFFF';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`[${i + 1}] ${mode}`, ROUTE.x + 22, cy + 20);
      ctx.textAlign = 'right';
      ctx.fillText(`${c.fuel}F ${c.window}W ${c.hull}H${c.charge ? ` ${c.charge}Q` : ''}`, ROUTE.x + ROUTE.w - 22, cy + 20);
      ctx.textAlign = 'left';
    });
    // TRAVEL button.
    const ty = ROUTE.y + 156;
    ctx.fillStyle = '#7FE7FF';
    ctx.fillRect(ROUTE.x + 12, ty, ROUTE.w - 24, 28);
    ctx.fillStyle = '#06222E';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TRAVEL  [SPACE]', ROUTE.x + ROUTE.w / 2, ty + 19);
    ctx.textAlign = 'left';
  } else {
    ctx.fillStyle = '#DCEFFF';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Click a neighbouring site on the', ROUTE.x + 12, ROUTE.y + 44);
    ctx.fillText('cross-section to plan the hop.', ROUTE.x + 12, ROUTE.y + 62);
    if (state.route.length === 0) {
      ctx.fillStyle = '#8FB3C9';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('RIDE [1] cheap fuel, hull risk.', ROUTE.x + 12, ROUTE.y + 92);
      ctx.fillText('CUT [2] faster window, less damage.', ROUTE.x + 12, ROUTE.y + 110);
      ctx.fillText('SHIELD [3] 1 charge, zero hull damage.', ROUTE.x + 12, ROUTE.y + 128);
    } else {
      ctx.fillStyle = '#8FB3C9';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('Travel history (latest first):', ROUTE.x + 12, ROUTE.y + 92);
      state.route.slice(-3).reverse().forEach((leg, i) => {
        ctx.fillStyle = '#DCEFFF';
        ctx.fillText(`${leg.mode} ${nodeById(leg.from).name} → ${nodeById(leg.to).name}`, ROUTE.x + 12, ROUTE.y + 110 + i * 18);
      });
    }
  }

  // Current site.
  card(ctx, SITE, 'CURRENT SITE');
  const site = nodeById(state.loc);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`${site.name.toUpperCase()}  ·  ${site.depthKm} km`, SITE.x + 12, SITE.y + 44);
  ctx.fillStyle = '#8FB3C9';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(site.blurb, SITE.x + 12, SITE.y + 64);
  let ay = SITE.y + 84;
  if (site.discovery && !state.surveyed[state.loc]) {
    ctx.fillStyle = '#7FE7FF';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('[E] SURVEY — 1F 2W 1Q', SITE.x + 12, ay);
    ay += 16;
  } else if (site.discovery) {
    ctx.fillStyle = '#FFD166';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`✓ ${site.discovery.name}`, SITE.x + 12, ay);
    ay += 16;
  }
  if (state.loc === 'cloud-shelf' && !state.serviceUsed) {
    ctx.fillStyle = '#7FE7FF';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('[F] SERVICE — +20F +15H −3W (once)', SITE.x + 12, ay);
  }

  // Discovery log.
  card(ctx, LOGC, 'DISCOVERY LOG');
  const lines = state.log.slice(-5);
  if (state.log.length <= 1) {
    ctx.fillStyle = '#8FB3C9';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('NO DISCOVERIES YET', LOGC.x + 12, LOGC.y + 48);
    ctx.fillText('Survey a site to read the squall.', LOGC.x + 12, LOGC.y + 66);
  } else {
    lines.forEach((line, i) => {
      ctx.fillStyle = i === lines.length - 1 ? '#DCEFFF' : '#8FB3C9';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('› ' + line.slice(0, 40), LOGC.x + 12, LOGC.y + 46 + i * 15);
    });
  }
}

function drawResultCard(ctx, view) {
  const { state } = view;
  const won = state.status === 'won';
  card(ctx, RESULT, won ? 'EXPEDITION COMPLETE' : 'EXPEDITION LOST');
  const rx = RESULT.x + 12;
  ctx.fillStyle = won ? '#7FE7FF' : '#FF6B6B';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(won ? 'RETURN FROM THE DEEP' : state.endReason, rx, RESULT.y + 58);
  ctx.fillStyle = '#DCEFFF';
  ctx.font = '13px system-ui, sans-serif';
  const sites = surveyedCount(state);
  ctx.fillText(`${sites}/6 SITES  ·  ${state.core ? 'DYNAMO CORE RECOVERED' : 'CORE NOT RECOVERED'}`, rx, RESULT.y + 84);
  ctx.fillText(`ROUTE: ${state.usedEjection ? 'CORE EJECTION' : 'SAFE ASCENT'}`, rx, RESULT.y + 104);
  ctx.fillText(`Fuel ${state.fuel}  ·  Hull ${state.hull}  ·  Charge ${state.charge}  ·  Window ${state.window}`, rx, RESULT.y + 124);
  if (won) {
    ctx.fillStyle = '#8FB3C9';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('SCORE BREAKDOWN', rx, RESULT.y + 154);
    const rows = [
      [`Sites ${sites} × 100`, 100 * sites],
      ['Dynamo Core', state.core ? 250 : 0],
      ['Safe return', 150],
      [`Fuel ${state.fuel} × 2`, 2 * state.fuel],
      [`Hull ${state.hull}`, state.hull],
      [`Charge ${state.charge} × 10`, 10 * state.charge],
      [`Window ${state.window} × 5`, 5 * state.window],
      ['Efficiency bonus', state.fuelUsed <= 80 && state.hullDamage <= 25 ? 50 : 0],
    ];
    ctx.font = '13px ui-monospace, monospace';
    rows.forEach(([label, val], i) => {
      ctx.fillStyle = '#DCEFFF';
      ctx.textAlign = 'left';
      ctx.fillText(label, rx, RESULT.y + 178 + i * 20);
      ctx.textAlign = 'right';
      ctx.fillText(String(val), RESULT.x + RESULT.w - 12, RESULT.y + 178 + i * 20);
      ctx.textAlign = 'left';
    });
    ctx.strokeStyle = 'rgba(127,231,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(rx, RESULT.y + 344);
    ctx.lineTo(RESULT.x + RESULT.w - 12, RESULT.y + 344);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 22px ui-monospace, monospace';
    ctx.fillText(`SCORE  ${computeScore(state).toLocaleString('en-US')}`, rx, RESULT.y + 374);
    let bx = rx;
    let by = RESULT.y + 394;
    for (const medal of state.medals) {
      const mw = medalBadge(ctx, bx, by, medal);
      bx += mw + 8;
      if (bx > RESULT.x + RESULT.w - 90) { bx = rx; by += 32; }
    }
  } else {
    ctx.fillStyle = '#8FB3C9';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('ASTR-01 did not make it home.', rx, RESULT.y + 154);
    ctx.fillText('The squall keeps its secrets —', rx, RESULT.y + 174);
    ctx.fillText('dive again.', rx, RESULT.y + 194);
  }
  ctx.fillStyle = '#7FE7FF';
  ctx.fillRect(rx, RESULT.y + 452, RESULT.w - 24, 36);
  ctx.fillStyle = '#06222E';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLY AGAIN  [R]', RESULT.x + RESULT.w / 2, RESULT.y + 476);
  ctx.textAlign = 'left';
}

export function drawFooter(ctx, state, muted) {
  const { x, y, w, h } = LAYOUT.footer;
  ctx.fillStyle = 'rgba(10,18,30,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#1E3A4F';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#8FB3C9';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('[1/2/3] CURRENT   [SPACE] TRAVEL   [E] SURVEY   [F] SERVICE   [M] MUTE   [R] RESTART', x + 14, y + 24);
  const last = state.log[state.log.length - 1] || '';
  ctx.fillStyle = '#DCEFFF';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('› ' + last.slice(0, 88), x + 14, y + 46);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8FB3C9';
  ctx.fillText(GAME.tagline, x + w - 14, y + 24);
  ctx.fillStyle = muted ? '#FF6B6B' : '#7FE7FF';
  ctx.fillText(muted ? '♪ MUTED — [M]' : '♪ SOUND ON — [M]', x + w - 14, y + 46);
  ctx.textAlign = 'left';
}

// Hitboxes in frame coordinates, matching exactly what drawPanel draws.
// input.js uses this so a click never lands somewhere the eye did not see.
export function computeHitboxes(view) {
  const { state } = view;
  const boxes = {
    nodes: [],
    modes: [],
    travel: null,
    survey: null,
    service: null,
    flyAgain: null,
    mute: { x: 1100, y: 668, w: 156, h: 28 },
  };
  for (const n of NODES) boxes.nodes.push({ id: n.id, x: n.x, y: n.y, r: 30 });
  if (state.status !== 'playing') {
    boxes.flyAgain = { x: RESULT.x + 12, y: RESULT.y + 452, w: RESULT.w - 24, h: 36 };
    return boxes;
  }
  if (view.selectedTo) {
    MODES.forEach((mode, i) => {
      boxes.modes.push({
        mode,
        x: ROUTE.x + 12,
        y: ROUTE.y + 52 + i * 34,
        w: ROUTE.w - 24,
        h: 30,
      });
    });
    boxes.travel = { x: ROUTE.x + 12, y: ROUTE.y + 156, w: ROUTE.w - 24, h: 28 };
  }
  const site = nodeById(state.loc);
  let ay = SITE.y + 84;
  if (site.discovery && !state.surveyed[state.loc]) {
    boxes.survey = { x: SITE.x + 12, y: ay - 13, w: 220, h: 18 };
    ay += 16;
  }
  if (state.loc === 'cloud-shelf' && !state.serviceUsed) {
    boxes.service = { x: SITE.x + 12, y: ay - 13, w: 280, h: 18 };
  }
  return boxes;
}
