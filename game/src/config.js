// CLOUD DIVER: PRESSURE FRONT — static configuration.
// Single source of truth for every number the engine, renderer and tests use.
// Written fresh from the FASE 2 build specification (Gemini, 7 Dec 2026).
// Planet Coriolis-7, probe ASTR-01, target Dynamo Core.

export const GAME = {
  title: 'CLOUD DIVER: PRESSURE FRONT',
  subtitle: 'PRESSURE FRONT // CORIOLIS-7 EXPEDITION',
  tagline: 'DESCEND THE SQUALL. READ THE CURRENTS. BRING THE CORE HOME.',
  planet: 'Coriolis-7',
  probe: 'ASTR-01',
  width: 1280,
  height: 720,
};

export const RESOURCES = {
  fuel: 100,
  hull: 100,
  charge: 7,
  window: 42,
};

// Canvas (playfield) geometry inside the 1280x720 frame.
export const LAYOUT = {
  header: { x: 24, y: 8, w: 1232, h: 64 },
  canvas: { x: 24, y: 88, w: 872, h: 540 },
  panel: { x: 920, y: 88, w: 336, h: 540 },
  footer: { x: 24, y: 644, w: 1232, h: 60 },
};

// The seven places. x/y are frame coordinates (1280x720).
// depthKm orders the strata top (High Orbit) to bottom (Dynamo Trench).
export const NODES = [
  {
    id: 'high-orbit', name: 'High Orbit', short: 'HIGH ORBIT', depthKm: 0,
    x: 460, y: 128,
    palette: { band: '#070B14', glow: '#7FE7FF', accent: '#9ADFFF' },
    discovery: null,
    blurb: 'Orbital base. Launch here, dock here to win.',
  },
  {
    id: 'cloud-shelf', name: 'Cloud Shelf', short: 'CLOUD SHELF', depthKm: 120,
    x: 300, y: 205,
    palette: { band: '#0E2A33', glow: '#64DFDF', accent: '#CBEAF6' },
    discovery: {
      name: 'SHEAR DECK',
      text: 'Laminar ammonia clouds hold a calm 180-knot entry corridor.',
    },
    blurb: 'Upper Buoy Refit — SERVICE [F] once per run.',
  },
  {
    id: 'quartz-canopy', name: 'Quartz Canopy', short: 'QUARTZ CANOPY', depthKm: 260,
    x: 185, y: 300,
    palette: { band: '#12333B', glow: '#72EFDD', accent: '#B8F2E6' },
    discovery: {
      name: 'LIFT LENS',
      text: 'Suspended silicate prisms bend thermal updrafts into a low-drag lane.',
    },
    blurb: 'Survey opens the Quartz ↔ Amber current.',
  },
  {
    id: 'thunder-belt', name: 'Thunder Belt', short: 'THUNDER BELT', depthKm: 290,
    x: 665, y: 305,
    palette: { band: '#1B1032', glow: '#FFD166', accent: '#2C1E4A' },
    discovery: {
      name: 'ARC SHEATH',
      text: 'Kilometer-wide lightning curtains discharge along metallic dust bands.',
    },
    blurb: 'Fast lane to Storm Eye. High hull risk.',
  },
  {
    id: 'amber-sea', name: 'Amber Sea', short: 'AMBER SEA', depthKm: 450,
    x: 300, y: 415,
    palette: { band: '#3A2410', glow: '#F4A261', accent: '#E9C46A' },
    discovery: {
      name: 'PRESSURE SWELL',
      text: 'Dense sulfur aerosols buoy hulls across the mid-mantle boundary.',
    },
    blurb: 'Low-damage middle corridor toward Storm Eye.',
  },
  {
    id: 'storm-eye', name: 'Storm Eye', short: 'STORM EYE', depthKm: 620,
    x: 560, y: 475,
    palette: { band: '#12233D', glow: '#3A86FF', accent: '#FF6B6B' },
    discovery: {
      name: 'EYE COLUMN',
      text: 'A 40 km calm vortex pierces the squall straight to the core trench.',
    },
    blurb: 'Mandatory mission target. Survey it.',
  },
  {
    id: 'dynamo-trench', name: 'Dynamo Trench', short: 'DYNAMO TRENCH', depthKm: 840,
    x: 460, y: 565,
    palette: { band: '#2A0A3D', glow: '#F72585', accent: '#B5179E' },
    discovery: {
      name: 'DYNAMO CORE',
      text: "Supercritical metallic current sustains Coriolis-7's planetary field.",
    },
    blurb: 'Mandatory target. Recover the core (C = 1).',
  },
];

// Modes: RIDE [1] fuel-cheap, hull risk. CUT [2] faster window, less damage.
// SHIELD [3] costs 1 scan charge + most fuel, zero hull damage.
export const MODES = ['RIDE', 'CUT', 'SHIELD'];

// Edge costs: { fuel, window, hull, charge } per mode.
// Directed pairs are separate rows where the table says so (descent vs ascent:
// the climb back to High Orbit pays gravity drag +1 fuel / +1 window).
// Undirected rows (a <-> b) cost the same in both directions.
export const EDGES = [
  {
    id: 'orbit-shelf-down', from: 'high-orbit', to: 'cloud-shelf', directed: true,
    costs: {
      RIDE: { fuel: 6, window: 2, hull: 0, charge: 0 },
      CUT: { fuel: 7, window: 2, hull: 0, charge: 0 },
      SHIELD: { fuel: 10, window: 2, hull: 0, charge: 1 },
    },
  },
  {
    id: 'shelf-orbit-up', from: 'cloud-shelf', to: 'high-orbit', directed: true,
    costs: {
      RIDE: { fuel: 7, window: 3, hull: 0, charge: 0 },
      CUT: { fuel: 8, window: 3, hull: 0, charge: 0 },
      SHIELD: { fuel: 11, window: 3, hull: 0, charge: 1 },
    },
  },
  {
    id: 'shelf-quartz', from: 'cloud-shelf', to: 'quartz-canopy', directed: false,
    costs: {
      RIDE: { fuel: 6, window: 3, hull: 0, charge: 0 },
      CUT: { fuel: 7, window: 2, hull: 0, charge: 0 },
      SHIELD: { fuel: 11, window: 3, hull: 0, charge: 1 },
    },
  },
  {
    id: 'shelf-thunder', from: 'cloud-shelf', to: 'thunder-belt', directed: false,
    costs: {
      RIDE: { fuel: 7, window: 3, hull: 4, charge: 0 },
      CUT: { fuel: 10, window: 2, hull: 2, charge: 0 },
      SHIELD: { fuel: 12, window: 3, hull: 0, charge: 1 },
    },
  },
  {
    id: 'quartz-amber', from: 'quartz-canopy', to: 'amber-sea', directed: false,
    lockedBy: 'quartz-canopy',
    costs: {
      RIDE: { fuel: 5, window: 4, hull: 2, charge: 0 },
      CUT: { fuel: 7, window: 3, hull: 0, charge: 0 },
      SHIELD: { fuel: 10, window: 4, hull: 0, charge: 1 },
    },
  },
  {
    id: 'thunder-amber', from: 'thunder-belt', to: 'amber-sea', directed: false,
    costs: {
      RIDE: { fuel: 7, window: 3, hull: 5, charge: 0 },
      CUT: { fuel: 9, window: 2, hull: 3, charge: 0 },
      SHIELD: { fuel: 12, window: 3, hull: 0, charge: 1 },
    },
  },
  {
    id: 'thunder-eye', from: 'thunder-belt', to: 'storm-eye', directed: false,
    costs: {
      RIDE: { fuel: 9, window: 5, hull: 11, charge: 0 },
      CUT: { fuel: 12, window: 4, hull: 8, charge: 0 },
      SHIELD: { fuel: 14, window: 5, hull: 0, charge: 1 },
    },
  },
  {
    id: 'amber-eye', from: 'amber-sea', to: 'storm-eye', directed: false,
    costs: {
      RIDE: { fuel: 7, window: 4, hull: 5, charge: 0 },
      CUT: { fuel: 9, window: 3, hull: 2, charge: 0 },
      SHIELD: { fuel: 12, window: 4, hull: 0, charge: 1 },
    },
  },
  {
    id: 'eye-trench', from: 'storm-eye', to: 'dynamo-trench', directed: false,
    costs: {
      RIDE: { fuel: 11, window: 5, hull: 10, charge: 0 },
      CUT: { fuel: 14, window: 4, hull: 5, charge: 0 },
      SHIELD: { fuel: 18, window: 5, hull: 0, charge: 1 },
    },
  },
  {
    id: 'ejection', from: 'dynamo-trench', to: 'high-orbit', directed: true,
    lockedBy: 'dynamo-trench',
    label: 'Core Ejection',
    costs: {
      RIDE: { fuel: 28, window: 6, hull: 13, charge: 0 },
      CUT: { fuel: 31, window: 5, hull: 9, charge: 0 },
      SHIELD: { fuel: 34, window: 6, hull: 0, charge: 1 },
    },
  },
];

export const SURVEY_COST = { fuel: 1, window: 2, charge: 1 };
export const SERVICE = { fuel: 20, hull: 15, window: 3, location: 'cloud-shelf' };

export const WIN = { minSites: 4, needEye: true, needCore: true };

export const MEDALS = [
  { id: 'efficient-diver', name: 'Efficient Diver', test: (s) => s.fuelUsed <= 80 && s.hullDamage <= 25 },
  { id: 'safe-return', name: 'Safe Return', test: (s) => s.hull >= 70 },
  { id: 'window-keeper', name: 'Window Keeper', test: (s) => s.window >= 10 },
  { id: 'six-layer', name: 'Six-Layer Survey', test: (s) => surveyedCount(s) === 6 },
];

export function surveyedCount(state) {
  return Object.values(state.surveyed).filter(Boolean).length;
}

export function nodeById(id) {
  return NODES.find((n) => n.id === id);
}

// Find the edge row for a directed hop a -> b (undirected rows match either way).
export function edgeBetween(a, b) {
  return EDGES.find((e) => (e.from === a && e.to === b) || (!e.directed && e.from === b && e.to === a));
}

// Neighbours of a node with their edge rows (for UI + BFS).
export function neighboursOf(id) {
  const out = [];
  for (const e of EDGES) {
    if (e.from === id) out.push({ to: e.to, edge: e });
    else if (!e.directed && e.to === id) out.push({ to: e.from, edge: e });
  }
  return out;
}
