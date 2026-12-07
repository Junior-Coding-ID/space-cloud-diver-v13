// CLOUD DIVER: PRESSURE FRONT — Canvas 2D renderer.
// Draws the vertical atmosphere cross-section of Coriolis-7: star limb at the
// top, six coloured strata, the seven places, the current lanes, and probe
// ASTR-01 drawn LARGE as a vehicle (never a dot). All decoration is seeded
// and deterministic, so the four ?shot= captures are reproducible.
// Coordinates: the playfield is the 872x540 rect at (24, 88) of the frame;
// node positions come from config in frame coordinates and are shifted here.

import { NODES, EDGES, LAYOUT, nodeById } from './config.js';

const CV = LAYOUT.canvas;
const LX = (x) => x - CV.x; // frame -> canvas-local x
const LY = (y) => y - CV.y;

export const CAMERAS = {
  full: { zoom: 1.0, focus: [436, 270] },
  thunder: { zoom: 1.7, focus: [588, 302] },
  crystal: { zoom: 1.9, focus: [161, 212] },
  orbit: { zoom: 1.25, focus: [436, 90] },
};

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Static decoration, computed once (deterministic).
const STARS = [];
{
  const rnd = mulberry32(4107);
  for (let i = 0; i < 90; i++) {
    STARS.push({ x: rnd() * 872, y: rnd() * 130, r: 0.5 + rnd() * 1.4, a: 0.3 + rnd() * 0.7 });
  }
}
const STREAKS = [];
{
  const rnd = mulberry32(9021);
  for (let i = 0; i < 46; i++) {
    STREAKS.push({ x: rnd() * 872, y: 60 + rnd() * 470, len: 40 + rnd() * 160, a: 0.05 + rnd() * 0.10 });
  }
}
const CRYSTALS = [];
{
  const rnd = mulberry32(7713);
  for (let i = 0; i < 9; i++) {
    CRYSTALS.push({
      x: 60 + rnd() * 220, y: 150 + rnd() * 130,
      w: 18 + rnd() * 34, h: 40 + rnd() * 90, tilt: (rnd() - 0.5) * 0.7,
    });
  }
}

// Strata bands: [y0, y1, flat colour] in canvas-local coords.
// Flat fills on purpose: vertical gradients cost ~80 KiB of PNG each.
const STRATA = [
  [0, 62, '#070B14'],
  [62, 140, '#0E2A33'],
  [140, 232, '#12333B'],
  [232, 302, '#1B1032'],
  [302, 382, '#3A2410'],
  [382, 462, '#12233D'],
  [462, 540, '#2A0A3D'],
];

function quad(p0, pc, p1, t) {
  const u = 1 - t;
  return [
    u * u * p0[0] + 2 * u * t * pc[0] + t * t * p1[0],
    u * u * p0[1] + 2 * u * t * pc[1] + t * t * p1[1],
  ];
}

export function edgeCurve(a, b) {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const bend = Math.min(46, len * 0.22);
  return [[mx - (dy / len) * bend, my + (dx / len) * bend]];
}

function nodePos(id) {
  const n = nodeById(id);
  return [LX(n.x), LY(n.y)];
}

// Probe position: current node, or along the travel curve while animating.
export function probePosition(view) {
  const { state, anim } = view;
  if (!anim) return { pos: nodePos(state.loc), angle: -0.35 };
  const from = nodePos(anim.from);
  const to = nodePos(anim.to);
  const [cx, cy] = edgeCurve(from, to)[0];
  const t = Math.min(1, anim.elapsed / anim.dur);
  const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const pos = quad(from, [cx, cy], to, e);
  const ahead = quad(from, [cx, cy], to, Math.min(1, e + 0.06));
  return { pos, angle: Math.atan2(ahead[1] - pos[1], ahead[0] - pos[0]) };
}

function drawProbe(ctx, pos, angle, state, time) {
  ctx.save();
  ctx.translate(pos[0], pos[1]);
  ctx.rotate(angle);
  ctx.scale(1.35, 1.35); // ASTR-01 reads as a vehicle, never a dot.
  // Heat shield glows hotter with depth and damage.
  const depth = state.loc === 'high-orbit' ? 0 : 1;
  const dmg = 1 - state.hull / 100;
  const shieldCol = dmg > 0.3 ? '#FF6B4A' : depth ? '#F4A261' : '#64DFDF';
  // Headlight beam.
  const beam = ctx.createLinearGradient(18, 0, 120, 0);
  beam.addColorStop(0, 'rgba(255,244,200,0.34)');
  beam.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(16, -7); ctx.lineTo(120, -26); ctx.lineTo(120, 26); ctx.lineTo(16, 7);
  ctx.closePath(); ctx.fill();
  // Thruster glow.
  const th = ctx.createRadialGradient(-26, 0, 2, -26, 0, 20);
  th.addColorStop(0, 'rgba(127,231,255,0.85)');
  th.addColorStop(1, 'rgba(127,231,255,0)');
  ctx.fillStyle = th;
  ctx.beginPath(); ctx.arc(-26, 0, 20, 0, Math.PI * 2); ctx.fill();
  // Hull: pressure capsule.
  ctx.fillStyle = '#D8E6F2';
  ctx.strokeStyle = '#5A7A94';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 12, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#9FC3D8';
  ctx.beginPath();
  ctx.ellipse(-4, -3, 18, 7, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  // Cockpit.
  ctx.fillStyle = '#0B2A3A';
  ctx.beginPath(); ctx.ellipse(10, -3, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7FE7FF';
  ctx.beginPath(); ctx.ellipse(11, -4, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
  // Fins.
  ctx.fillStyle = '#E86A4A';
  ctx.beginPath();
  ctx.moveTo(-14, 8); ctx.lineTo(-24, 18); ctx.lineTo(-10, 10); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-14, -8); ctx.lineTo(-24, -18); ctx.lineTo(-10, -10); ctx.closePath(); ctx.fill();
  // Heat shield underbelly.
  ctx.fillStyle = shieldCol;
  ctx.beginPath();
  ctx.ellipse(0, 10, 20, 4, 0, 0, Math.PI);
  ctx.fill();
  // ID text.
  ctx.rotate(-angle);
  ctx.fillStyle = '#0B2A3A';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ASTR-01', 0, 3);
  ctx.restore();
}

function drawLightning(ctx, time, seed) {
  const rnd = mulberry32(seed);
  const flick = 0.55 + 0.45 * Math.sin(time * 2.1 + seed);
  ctx.save();
  ctx.globalAlpha = flick;
  for (let b = 0; b < 3; b++) {
    let x = 560 + rnd() * 240;
    let y = 232 + rnd() * 40;
    const pts = [[x, y]];
    for (let i = 0; i < 6; i++) {
      x += (rnd() - 0.5) * 44;
      y += 12 + rnd() * 16;
      pts.push([x, y]);
    }
    // Wide soft pass, then a bright core: no shadowBlur (PNG-expensive).
    for (const [width, col] of [[6, 'rgba(255,209,102,0.25)'], [2.2, '#FFD166']]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (const [px, py] of pts.slice(1)) ctx.lineTo(px, py);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCrystals(ctx, time) {
  ctx.save();
  for (const c of CRYSTALS) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.tilt + Math.sin(time * 0.3 + c.x) * 0.02);
    // Two flat facets (no gradient: PNG-cheap) + bright edge.
    ctx.fillStyle = '#72EFDD';
    ctx.strokeStyle = 'rgba(220,255,248,0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -c.h / 2);
    ctx.lineTo(c.w / 2, -c.h * 0.1);
    ctx.lineTo(c.w / 3, c.h / 2);
    ctx.lineTo(-c.w / 3, c.h / 2);
    ctx.lineTo(-c.w / 2, -c.h * 0.1);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#B8F2E6';
    ctx.beginPath();
    ctx.moveTo(0, -c.h / 2);
    ctx.lineTo(c.w / 2, -c.h * 0.1);
    ctx.lineTo(0, c.h * 0.1);
    ctx.lineTo(-c.w / 2, -c.h * 0.1);
    ctx.closePath();
    ctx.fill();
    // Refraction beam.
    ctx.strokeStyle = 'rgba(184,242,230,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(c.w * 1.6, c.h * 0.9);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawStormEye(ctx, time) {
  const [ex, ey] = nodePos('storm-eye');
  ctx.save();
  ctx.translate(ex, ey);
  for (let i = 0; i < 4; i++) {
    const r = 34 + i * 22;
    ctx.strokeStyle = i % 2 ? 'rgba(58,134,255,0.55)' : 'rgba(255,107,107,0.4)';
    ctx.lineWidth = 10 - i * 1.6;
    ctx.beginPath();
    const start = time * (0.12 + i * 0.03);
    ctx.arc(0, 0, r, start, start + Math.PI * 1.5);
    ctx.stroke();
  }
  // Calm column: one flat translucent bar (narrow, low alpha).
  ctx.fillStyle = 'rgba(220,240,255,0.14)';
  ctx.fillRect(-5, -120, 10, 240);
  ctx.restore();
}

function drawDynamo(ctx, time) {
  const [dx, dy] = nodePos('dynamo-trench');
  ctx.save();
  const pulse = 0.6 + 0.4 * Math.sin(time * 1.4);
  // Flat translucent discs instead of a radial gradient (PNG-cheap).
  ctx.fillStyle = `rgba(247,37,133,${0.16 * pulse})`;
  ctx.beginPath(); ctx.arc(dx, dy, 120, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(247,37,133,${0.22 * pulse})`;
  ctx.beginPath(); ctx.arc(dx, dy, 70, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#F72585';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(dx, dy, 60 + i * 26, 16 + i * 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// Discovery overlay card + minimap inset, drawn bottom-left of the
// playfield while a survey flash is active (live: ~1.2 s after SURVEY;
// shot 3: frozen on). This is the moment a discovery "lands": name, text,
// unlock badge, and a tiny map with the newly opened current lit up.
function drawDiscoveryOverlay(ctx, view) {
  const { state, flash } = view;
  if (!flash) return;
  const site = nodeById(flash.node);
  if (!site || !site.discovery) return;
  const d = site.discovery;
  const cx = 16;
  const cy = 540 - 116;
  const cw = 372;
  const ch = 100;
  ctx.save();
  ctx.fillStyle = 'rgba(6,14,24,0.92)';
  ctx.fillRect(cx, cy, cw, ch);
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx + 0.5, cy + 0.5, cw, ch);
  ctx.fillStyle = '#FFD166';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`DISCOVERY — ${site.name.toUpperCase()}`, cx + 12, cy + 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(d.name, cx + 12, cy + 42);
  ctx.fillStyle = '#C7DCEC';
  ctx.font = '12px system-ui, sans-serif';
  const words = d.text.split(' ');
  let line = '';
  let ly = cy + 62;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > 218 && line) {
      ctx.fillText(line, cx + 12, ly);
      line = word;
      ly += 15;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx + 12, ly);
  // Unlock badge.
  const badge = flash.node === 'quartz-canopy'
    ? '★ NEW CURRENT UNLOCKED'
    : flash.node === 'dynamo-trench'
      ? '★ CORE RECOVERED'
      : null;
  if (badge) {
    ctx.fillStyle = '#2A1F08';
    ctx.fillRect(cx + 12, cy + 78, 208, 16);
    ctx.fillStyle = '#FFD166';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(badge, cx + 18, cy + 90);
  }
  // Minimap inset: whole cross-section shrunk, unlocked current lit gold.
  const mx = cx + 244;
  const my = cy + 10;
  const mw = 116;
  const mh = 80;
  ctx.fillStyle = 'rgba(4,10,18,0.85)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = '#1E3A4F';
  ctx.strokeRect(mx + 0.5, my + 0.5, mw, mh);
  const sx = (x) => mx + ((x - 24) / 872) * mw;
  const sy = (y) => my + ((y - 88) / 540) * mh;
  for (const edge of EDGES) {
    const a = nodeById(edge.from);
    const b = nodeById(edge.to);
    const unlocked = !edge.lockedBy || state.surveyed[edge.lockedBy];
    ctx.strokeStyle = unlocked ? 'rgba(140,180,210,0.7)' : 'rgba(120,140,165,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx(a.x), sy(a.y));
    ctx.lineTo(sx(b.x), sy(b.y));
    ctx.stroke();
  }
  const hot = flash.node === 'quartz-canopy'
    ? ['quartz-canopy', 'amber-sea']
    : flash.node === 'dynamo-trench'
      ? ['dynamo-trench', 'high-orbit']
      : null;
  if (hot) {
    const a = nodeById(hot[0]);
    const b = nodeById(hot[1]);
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx(a.x), sy(a.y));
    ctx.lineTo(sx(b.x), sy(b.y));
    ctx.stroke();
  }
  for (const n of NODES) {
    ctx.fillStyle = state.surveyed[n.id] ? '#FFD166' : '#7FE7FF';
    ctx.beginPath();
    ctx.arc(sx(n.x), sy(n.y), n.id === state.loc ? 3.5 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEdges(ctx, state, selectedTo, selectedMode) {
  for (const edge of EDGES) {
    const a = nodePos(edge.from);
    const b = nodePos(edge.to);
    const [c] = edgeCurve(a, b);
    const locked = edge.lockedBy && !state.surveyed[edge.lockedBy];
    const isSelected = selectedTo && ((edge.from === state.loc && edge.to === selectedTo)
      || (!edge.directed && edge.to === state.loc && edge.from === selectedTo));
    if (isSelected) {
      // Three visible mode lanes for the chosen hop.
      const lanes = [
        { mode: 'RIDE', col: '#F4A261', dash: [10, 6], width: 5 },
        { mode: 'CUT', col: '#7FE7FF', dash: [], width: 4 },
        { mode: 'SHIELD', col: '#E879F9', dash: [3, 5], width: 4 },
      ];
      lanes.forEach((lane, i) => {
        const off = (i - 1) * 9;
        const mx = c[0] + off;
        const my = c[1] + off * 0.4;
        ctx.save();
        ctx.strokeStyle = lane.col;
        ctx.globalAlpha = selectedMode === lane.mode ? 1 : 0.45;
        ctx.lineWidth = selectedMode === lane.mode ? lane.width + 1.5 : lane.width;
        ctx.setLineDash(lane.dash);
        ctx.shadowColor = lane.col;
        ctx.shadowBlur = selectedMode === lane.mode ? 10 : 0;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.quadraticCurveTo(mx, my, b[0], b[1]);
        ctx.stroke();
        ctx.restore();
      });
      continue;
    }
    ctx.save();
    ctx.strokeStyle = locked ? 'rgba(120,140,165,0.28)' : 'rgba(140,180,210,0.5)';
    ctx.lineWidth = locked ? 1.5 : 2.5;
    ctx.setLineDash(locked ? [4, 7] : []);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]);
    ctx.stroke();
    ctx.restore();
    if (locked) {
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      ctx.fillStyle = 'rgba(200,215,230,0.75)';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LOCKED', mx, my - 6);
    }
  }
}

function drawNodes(ctx, state, time, visible) {
  for (const n of NODES) {
    const [x, y] = nodePos(n.id);
    const isCurrent = state.loc === n.id;
    const surveyed = state.surveyed[n.id];
    ctx.save();
    // Flat translucent glow disc (no radial gradient: PNG-cheap).
    ctx.fillStyle = n.palette.glow + '22';
    ctx.beginPath(); ctx.arc(x, y, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = n.palette.glow + '30';
    ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
    // Disc.
    ctx.fillStyle = n.id === 'high-orbit' ? '#0A1420' : n.palette.band;
    ctx.strokeStyle = surveyed ? '#FFD166' : n.palette.glow;
    ctx.lineWidth = surveyed ? 3 : 2;
    ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Glyph.
    ctx.fillStyle = n.palette.glow;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const glyphs = {
      'high-orbit': '◉', 'cloud-shelf': '≋', 'quartz-canopy': '◆',
      'thunder-belt': 'ϟ', 'amber-sea': '≈', 'storm-eye': '◎', 'dynamo-trench': '⬢',
    };
    ctx.fillText(glyphs[n.id] || '●', x, y + 0.5);
    if (surveyed) {
      ctx.fillStyle = '#FFD166';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText('✓', x + 15, y - 15);
    }
    if (isCurrent) {
      const pulse = 20 + 3 * Math.sin(time * 3);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, pulse, 0, Math.PI * 2); ctx.stroke();
    }
    // Label: one dark plate covering name + depth, drawn only when the whole
    // plate fits inside the visible camera rect (no half-clipped bars).
    const labelOk = !visible
      || (x - 62 >= visible.x0 && x + 62 <= visible.x1 && y + 22 >= visible.y0 && y + 50 <= visible.y1);
    if (labelOk) {
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(4,10,18,0.72)';
      const ly = y + 34;
      ctx.fillRect(x - 62, ly - 12, 124, 28);
      ctx.fillStyle = isCurrent ? '#FFFFFF' : '#DCEFFF';
      ctx.fillText(n.name.toUpperCase(), x, ly);
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = '#C7DCEC';
      ctx.fillText(`${n.depthKm} km`, x, ly + 13);
    }
    ctx.restore();
  }
}

// view: { state, camera, selectedTo, selectedMode, time, anim, flash }
export function render(ctx, view) {
  const { state, time } = view;
  const cam = CAMERAS[view.camera] || CAMERAS.full;
  ctx.save();
  ctx.clearRect(0, 0, 1280, 720);
  ctx.fillStyle = '#070B14';
  ctx.fillRect(0, 0, 1280, 720);

  // ---- playfield clip + camera transform ----
  ctx.save();
  ctx.beginPath();
  ctx.rect(CV.x, CV.y, CV.w, CV.h);
  ctx.clip();
  ctx.translate(CV.x + CV.w / 2, CV.y + CV.h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.focus[0], -cam.focus[1]);

  // Strata: flat fills + a 2px lighter seam at each boundary.
  for (const [y0, y1, col] of STRATA) {
    ctx.fillStyle = col;
    ctx.fillRect(-60, y0, 992, y1 - y0 + 1);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(-60, y0, 992, 2);
  }
  // Planet limb arc (top): two flat strokes, no shadowBlur.
  ctx.save();
  ctx.strokeStyle = 'rgba(127,231,255,0.30)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(436, -560, 640, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(127,231,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(436, -560, 640, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Limb glow: two flat translucent bands.
  ctx.fillStyle = 'rgba(127,231,255,0.10)';
  ctx.fillRect(-60, 0, 992, 22);
  ctx.fillStyle = 'rgba(127,231,255,0.05)';
  ctx.fillRect(-60, 22, 992, 22);

  // Stars.
  for (const s of STARS) {
    ctx.fillStyle = `rgba(220,240,255,${s.a})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  // Cloud streaks.
  for (const st of STREAKS) {
    ctx.fillStyle = `rgba(200,230,245,${st.a})`;
    ctx.fillRect(st.x, st.y, st.len, 2);
  }

  drawCrystals(ctx, time);
  drawStormEye(ctx, time);
  drawDynamo(ctx, time);
  drawLightning(ctx, time, 31);
  drawEdges(ctx, state, view.selectedTo, view.selectedMode);
  // Visible local rect, for the node-label fit check.
  const visible = {
    x0: cam.focus[0] - CV.w / 2 / cam.zoom,
    x1: cam.focus[0] + CV.w / 2 / cam.zoom,
    y0: cam.focus[1] - CV.h / 2 / cam.zoom,
    y1: cam.focus[1] + CV.h / 2 / cam.zoom,
  };
  drawNodes(ctx, state, time, visible);

  // Survey flash rings (shot 3: quartz survey just landed).
  if (view.flash) {
    const [fx, fy] = nodePos(view.flash.node);
    for (let i = 0; i < 2; i++) {
      const r = view.flash.radius * (0.6 + i * 0.4);
      ctx.strokeStyle = `rgba(127,231,255,${0.8 - i * 0.3})`;
      ctx.lineWidth = 3 - i;
      ctx.beginPath(); ctx.arc(fx, fy, r, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // Probe.
  const { pos, angle } = probePosition(view);
  drawProbe(ctx, pos, angle, state, time);
  ctx.restore(); // un-clip / un-camera

  // Discovery overlay (survey flash): card + minimap inset, in frame space.
  if (view.flash) {
    ctx.save();
    ctx.translate(CV.x, CV.y);
    drawDiscoveryOverlay(ctx, view);
    ctx.restore();
  }

  // Playfield frame.
  ctx.strokeStyle = '#1E3A4F';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(CV.x + 0.5, CV.y + 0.5, CV.w, CV.h);
  ctx.restore();
}
