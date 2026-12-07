// CLOUD DIVER: PRESSURE FRONT — deterministic graph-traversal engine.
// Pure logic, no DOM: the same module runs in the browser and in Node tests.
// State is a plain JSON object; every action returns { ok, reason?, state }.
// Terminal check order is sacred and runs after EVERY action:
//   1. hull <= 0            -> LOSE (HULL BREACH)
//   2. all win conditions   -> WIN  (EXPEDITION COMPLETE, even at window 0)
//   3. window <= 0          -> LOSE (WINDOW EXPIRED)
//   4. no legal move/action -> LOSE (STRANDED IN SQUALL)

import {
  RESOURCES, NODES, EDGES, MODES, SURVEY_COST, SERVICE, WIN,
  MEDALS, surveyedCount, nodeById, edgeBetween, neighboursOf,
} from './config.js';

export const SITES = NODES.filter((n) => n.discovery).map((n) => n.id);

export function createInitialState() {
  const surveyed = {};
  for (const id of SITES) surveyed[id] = false;
  return {
    loc: 'high-orbit',
    fuel: RESOURCES.fuel,
    hull: RESOURCES.hull,
    charge: RESOURCES.charge,
    window: RESOURCES.window,
    fuelUsed: 0,
    hullDamage: 0,
    surveyed,
    core: false,
    serviceUsed: false,
    usedEjection: false,
    status: 'playing', // 'playing' | 'won' | 'lost'
    endReason: null, // 'EXPEDITION COMPLETE' | 'HULL BREACH' | 'WINDOW EXPIRED' | 'STRANDED IN SQUALL'
    score: 0,
    medals: [],
    route: [], // [{ from, to, mode }] travel history, for the victory panel
    moves: 0,
    log: ['DESCEND THE SQUALL. READ THE CURRENTS. BRING THE CORE HOME.'],
  };
}

export function cloneState(state) {
  // Manual copy: JSON round-trip is 5-10x slower and BFS expands millions.
  return {
    ...state,
    surveyed: { ...state.surveyed },
    medals: [...state.medals],
    route: [...state.route],
    log: [...state.log],
  };
}

function edgeUnlocked(state, edge) {
  if (!edge.lockedBy) return true;
  return state.surveyed[edge.lockedBy] === true;
}

function canAfford(state, cost) {
  return state.fuel >= cost.fuel && state.window >= cost.window && state.charge >= cost.charge;
}

// All legal actions from a state: travel hops, survey, service. Used by the
// stranded check and by the BFS solver. Deterministic order: neighbours in
// config order x 3 modes, then survey, then service.
export function legalActions(state) {
  if (state.status !== 'playing') return [];
  const actions = [];
  for (const { to, edge } of neighboursOf(state.loc)) {
    if (!edgeUnlocked(state, edge)) continue;
    for (const mode of MODES) {
      const cost = edge.costs[mode];
      if (canAfford(state, cost)) actions.push({ type: 'travel', to, mode, edge: edge.id });
    }
  }
  const site = nodeById(state.loc);
  if (site && site.discovery && !state.surveyed[state.loc]
    && state.fuel >= SURVEY_COST.fuel && state.charge >= SURVEY_COST.charge
    && state.window >= SURVEY_COST.window) {
    actions.push({ type: 'survey' });
  }
  if (state.loc === SERVICE.location && !state.serviceUsed && state.window >= SERVICE.window) {
    actions.push({ type: 'service' });
  }
  return actions;
}

// Pure terminal evaluation on a copy (tests + UI previews use this).
export function checkTerminal(state) {
  return applyTerminal(cloneState(state));
}

function applyTerminal(state) {
  if (state.status !== 'playing') return state;
  // 1. Hull breach.
  if (state.hull <= 0) {
    state.status = 'lost';
    state.endReason = 'HULL BREACH';
    state.log.push('HULL BREACH — pressure hull failed. ASTR-01 is lost.');
    return state;
  }
  // 2. Win: at High Orbit, >=4 sites, Storm Eye + Dynamo Trench surveyed.
  const s = surveyedCount(state);
  if (state.loc === 'high-orbit' && s >= WIN.minSites
    && state.surveyed['storm-eye'] && state.surveyed['dynamo-trench'] && state.core) {
    state.status = 'won';
    state.endReason = 'EXPEDITION COMPLETE';
    state.score = computeScore(state);
    state.medals = MEDALS.filter((m) => m.test(state)).map((m) => m.name);
    state.log.push(`EXPEDITION COMPLETE — Dynamo Core home. Score ${state.score.toLocaleString('en-US')}.`);
    return state;
  }
  // 3. Window expired (not at High Orbit — the win check above already ran).
  if (state.window <= 0) {
    state.status = 'lost';
    state.endReason = 'WINDOW EXPIRED';
    state.log.push('WINDOW EXPIRED — the dive window closed outside orbit.');
    return state;
  }
  // 4. Stranded: no legal move or action left, or fuel gone outside orbit.
  // Fast path: fuel >= 11 and window >= 5 always affords some RIDE hop from
  // every node (cheapest RIDE anywhere is 11F/5W out of Dynamo Trench).
  if (state.fuel <= 0 && state.loc !== 'high-orbit') {
    state.status = 'lost';
    state.endReason = 'STRANDED IN SQUALL';
    state.log.push('STRANDED IN SQUALL — no fuel to move. ASTR-01 drifts.');
    return state;
  }
  if (state.fuel < 11 || state.window < 5) {
    if (legalActions(state).length === 0) {
      state.status = 'lost';
      state.endReason = 'STRANDED IN SQUALL';
      state.log.push('STRANDED IN SQUALL — no legal move left.');
      return state;
    }
  }
  return state;
}

// Score: 100S + 250C + 150R + 2F + H + 10Q + 5W + B.
// R = 1 on win, B = 50 on win with fuelUsed <= 80 and hullDamage <= 25.
export function computeScore(state) {
  const s = surveyedCount(state);
  const c = state.core ? 1 : 0;
  const r = state.status === 'won' ? 1 : 0;
  const b = (state.status === 'won' && state.fuelUsed <= 80 && state.hullDamage <= 25) ? 50 : 0;
  return 100 * s + 250 * c + 150 * r + 2 * state.fuel + state.hull
    + 10 * state.charge + 5 * state.window + b;
}

// Displayed score: 0 until the expedition is won, then the exact formula.
export function displayScore(state) {
  return state.status === 'won' ? computeScore(state) : 0;
}

export function travel(state, to, mode) {
  if (state.status !== 'playing') return { ok: false, reason: 'expedition over', state };
  if (!MODES.includes(mode)) return { ok: false, reason: 'bad mode', state };
  const edge = edgeBetween(state.loc, to);
  if (!edge) return { ok: false, reason: 'no current to ' + to, state };
  if (!edgeUnlocked(state, edge)) return { ok: false, reason: 'current locked — survey first', state };
  const cost = edge.costs[mode];
  if (!canAfford(state, cost)) return { ok: false, reason: 'cannot afford ' + mode, state };
  const next = cloneState(state);
  const from = next.loc;
  next.fuel -= cost.fuel;
  next.fuelUsed += cost.fuel;
  next.window -= cost.window;
  next.hull -= cost.hull;
  next.hullDamage += cost.hull;
  next.charge -= cost.charge;
  next.loc = to;
  next.moves += 1;
  if (edge.id === 'ejection') next.usedEjection = true;
  next.route.push({ from, to, mode });
  next.log.push(`${mode} ${nodeById(from).name} -> ${nodeById(to).name}  (-${cost.fuel}F -${cost.window}W${cost.hull ? ` -${cost.hull}H` : ''}${cost.charge ? ` -${cost.charge}Q` : ''})`);
  if (edge.id === 'ejection') next.log.push('CORE EJECTION — emergency ascent burn!');
  return { ok: true, state: applyTerminal(next) };
}

export function survey(state) {
  if (state.status !== 'playing') return { ok: false, reason: 'expedition over', state };
  const site = nodeById(state.loc);
  if (!site || !site.discovery) return { ok: false, reason: 'nothing to survey here', state };
  if (state.surveyed[state.loc]) return { ok: false, reason: 'already surveyed', state };
  if (!canAfford(state, SURVEY_COST)) return { ok: false, reason: 'cannot afford survey', state };
  const next = cloneState(state);
  next.fuel -= SURVEY_COST.fuel;
  next.fuelUsed += SURVEY_COST.fuel;
  next.charge -= SURVEY_COST.charge;
  next.window -= SURVEY_COST.window;
  next.surveyed[state.loc] = true;
  next.moves += 1;
  const d = site.discovery;
  next.log.push(`SURVEY ${site.name}: ${d.name} — ${d.text}`);
  if (state.loc === 'quartz-canopy') {
    next.log.push('NEW CURRENT UNLOCKED — Quartz Canopy <-> Amber Sea.');
  }
  if (state.loc === 'dynamo-trench') {
    next.core = true;
    next.log.push('DYNAMO CORE RECOVERED — emergency ejection lane open.');
  }
  return { ok: true, state: applyTerminal(next) };
}

export function service(state) {
  if (state.status !== 'playing') return { ok: false, reason: 'expedition over', state };
  if (state.loc !== SERVICE.location) return { ok: false, reason: 'no refit buoy here', state };
  if (state.serviceUsed) return { ok: false, reason: 'refit already used', state };
  if (state.window < SERVICE.window) return { ok: false, reason: 'not enough window', state };
  const next = cloneState(state);
  const fuelBefore = next.fuel;
  const hullBefore = next.hull;
  next.fuel = Math.min(RESOURCES.fuel, next.fuel + SERVICE.fuel);
  next.hull = Math.min(RESOURCES.hull, next.hull + SERVICE.hull);
  next.window -= SERVICE.window;
  next.serviceUsed = true;
  next.moves += 1;
  // Service never touches fuelUsed / hullDamage: the efficiency bonus stays honest.
  next.log.push(`SERVICE Upper Buoy Refit: +${next.fuel - fuelBefore}F +${next.hull - hullBefore}H -${SERVICE.window}W.`);
  return { ok: true, state: applyTerminal(next) };
}

export function reset() {
  return createInitialState();
}

// Apply one action object { type, to?, mode? } — the single entry point the
// UI, the shots driver and the tests share.
export function applyAction(state, action) {
  if (action.type === 'travel') return travel(state, action.to, action.mode);
  if (action.type === 'survey') return survey(state);
  if (action.type === 'service') return service(state);
  return { ok: false, reason: 'unknown action', state };
}

// Run a whole action list from the initial state; stops at the first failure.
export function runScript(actions) {
  let state = createInitialState();
  for (const a of actions) {
    const res = applyAction(state, a);
    if (!res.ok) return { ok: false, reason: res.reason, at: a, state };
    state = res.state;
    if (state.status !== 'playing') break;
  }
  return { ok: true, state };
}

// Reference Route A — Safe Ascent, all CUT, 5 sites.
// Ends F6 H86 Q2 W3, fuelUsed 94, hullDamage 14, S=5, C=1, score 1033.
export const ROUTE_A = [
  { type: 'travel', to: 'cloud-shelf', mode: 'CUT' },
  { type: 'survey' },
  { type: 'travel', to: 'quartz-canopy', mode: 'CUT' },
  { type: 'survey' },
  { type: 'travel', to: 'amber-sea', mode: 'CUT' },
  { type: 'survey' },
  { type: 'travel', to: 'storm-eye', mode: 'CUT' },
  { type: 'survey' },
  { type: 'travel', to: 'dynamo-trench', mode: 'CUT' },
  { type: 'survey' },
  { type: 'travel', to: 'storm-eye', mode: 'CUT' },
  { type: 'travel', to: 'amber-sea', mode: 'CUT' },
  { type: 'travel', to: 'quartz-canopy', mode: 'CUT' },
  { type: 'travel', to: 'cloud-shelf', mode: 'CUT' },
  { type: 'travel', to: 'high-orbit', mode: 'CUT' },
];

// Reference Route B — Core Ejection, 4 sites.
// Ends F25 H75 Q2 W14, fuelUsed 75, hullDamage 25, S=4, C=1, score 1065.
export const ROUTE_B = [
  { type: 'travel', to: 'cloud-shelf', mode: 'RIDE' },
  { type: 'survey' },
  { type: 'travel', to: 'thunder-belt', mode: 'RIDE' },
  { type: 'survey' },
  { type: 'travel', to: 'storm-eye', mode: 'CUT' },
  { type: 'survey' },
  { type: 'travel', to: 'dynamo-trench', mode: 'SHIELD' },
  { type: 'survey' },
  { type: 'travel', to: 'high-orbit', mode: 'RIDE' },
];

// Upper bound on hull damage reachable in legal play, by exhaustive DP over
// travel-only paths (surveys and service only spend window, never damage).
// Locked currents are assumed open here, so this is a true over-approximation:
// if it stays under 100, HULL BREACH is unreachable in real play.
export function maxReachableHullDamage() {
  const memo = new Map();
  function best(loc, window, fuel) {
    const key = `${loc}|${window}|${fuel}`;
    if (memo.has(key)) return memo.get(key);
    let top = 0;
    for (const { to, edge } of neighboursOf(loc)) {
      for (const mode of ['RIDE', 'CUT']) { // SHIELD deals 0 damage, never optimal
        const c = edge.costs[mode];
        if (fuel >= c.fuel && window >= c.window) {
          const v = c.hull + best(to, window - c.window, fuel - c.fuel);
          if (v > top) top = v;
        }
      }
    }
    memo.set(key, top);
    return top;
  }
  return best('high-orbit', RESOURCES.window, RESOURCES.fuel);
}

// ---- Search --------------------------------------------------------------
// Two searches over the legal state space.
//
// countReachableStates(maxDepth): raw BFS with the merged reachability key
// (loc, fuel, hull, charge, window, surveyed mask, serviceUsed). The raw
// space explodes combinatorially (158k+ states by depth 7 alone), so callers
// bound the depth and treat the result as a lower bound.
//
// analyzeRoutes(): EXHAUSTIVE search for win existence, made tractable by
// Pareto dominance. Bucket = (loc, surveyed mask, serviceUsed, charge,
// usedEjection). Inside one bucket, a state is pruned when another state in
// the same bucket has fuel >=, hull >= and window >= it: every continuation
// legal from the pruned state is legal from the dominating one (affordability
// is monotone in those three, charge is equal inside the bucket, the win
// condition depends only on loc + mask), so pruning cannot lose a win
// family. This keeps the search complete for the question "which win
// families exist" while the raw space is in the millions.
// Returns { states, wins: { any, ejection, ascent, six }, exhausted }.

function reachKey(s) {
  return [
    s.loc, s.fuel, s.hull, s.charge, s.window,
    Object.values(s.surveyed).map((v) => (v ? 1 : 0)).join(''),
    s.serviceUsed ? 1 : 0,
  ].join('|');
}

export function countReachableStates(maxDepth = 7) {
  const start = createInitialState();
  const seen = new Set([reachKey(start)]);
  let frontier = [start];
  for (let d = 0; d < maxDepth && frontier.length > 0; d++) {
    const next = [];
    for (const state of frontier) {
      for (const action of legalActions(state)) {
        const res = applyAction(state, action);
        if (!res.ok) continue;
        const ns = res.state;
        const k = reachKey(ns);
        if (seen.has(k)) continue;
        seen.add(k);
        if (ns.status === 'playing') next.push(ns);
      }
    }
    frontier = next;
  }
  return seen.size;
}

export function analyzeRoutes(maxStates = 200000) {
  const start = createInitialState();
  const bucketOf = (s) => [
    s.loc,
    Object.values(s.surveyed).map((v) => (v ? 1 : 0)).join(''),
    s.serviceUsed ? 1 : 0,
    s.charge,
    s.usedEjection ? 1 : 0,
  ].join('|');
  const fronts = new Map();
  const dominated = (bucket, fuel, hull, window) => {
    const front = fronts.get(bucket);
    return front ? front.some(([f, h, w]) => f >= fuel && h >= hull && w >= window) : false;
  };
  const insertFront = (bucket, fuel, hull, window) => {
    const front = fronts.get(bucket) || [];
    fronts.set(bucket, front.filter(([f, h, w]) => !(fuel >= f && hull >= h && window >= w))
      .concat([[fuel, hull, window]]));
  };

  // nodes: { state, parent, action }; paths rebuilt from the parent chain.
  const nodes = [{ state: start, parent: -1, action: null }];
  insertFront(bucketOf(start), start.fuel, start.hull, start.window);
  let head = 0;
  let states = 1;
  const wins = { any: null, ejection: null, ascent: null, six: null };
  const pathOf = (idx, lastAction) => {
    const path = lastAction ? [lastAction] : [];
    let i = idx;
    while (i > 0) {
      path.unshift(nodes[i].action);
      i = nodes[i].parent;
    }
    return path;
  };

  while (head < nodes.length && states < maxStates) {
    const idx = head;
    const { state } = nodes[idx];
    head += 1;
    for (const action of legalActions(state)) {
      const res = applyAction(state, action);
      if (!res.ok) continue;
      const next = res.state;
      if (next.status === 'won') {
        const entry = { path: pathOf(idx, action), score: next.score, sites: surveyedCount(next) };
        if (!wins.any) wins.any = entry;
        if (next.usedEjection && !wins.ejection) wins.ejection = entry;
        if (!next.usedEjection && !wins.ascent) wins.ascent = entry;
        if (surveyedCount(next) === 6 && !wins.six) wins.six = entry;
        continue;
      }
      if (next.status !== 'playing') continue;
      const bucket = bucketOf(next);
      if (dominated(bucket, next.fuel, next.hull, next.window)) continue;
      insertFront(bucket, next.fuel, next.hull, next.window);
      next.log = []; // search never reads the log; dropping it saves memory
      next.route = [];
      nodes.push({ state: next, parent: idx, action });
      states += 1;
    }
  }
  return { states, wins, exhausted: head >= nodes.length };
}
