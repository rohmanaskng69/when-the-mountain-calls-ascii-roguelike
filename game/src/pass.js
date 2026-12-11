// When the Mountain Calls — pass.js
// Seeded generation of one region of the nine-region mountain pass.
// Spine + branches, then a connectivity proof: a flood fill from the
// up-pass must reach the down-pass and every item, enemy and objective.
// Each region is a room (40x21) with a main corridor (row y=10) from
// the up-pass '<' (left) to the down-pass '>' (right). In changed mode
// (the return journey) rockfall seals the main corridor and a detour
// row (y=4, joined by '+' doors) becomes the only way through.

import { MAP_COLS, MAP_ROWS, REGIONS, GEAR, REGION_ENEMIES, QUESTS } from './config.js';
import { createRandom, int } from './random.js';

const W = MAP_COLS;
const H = MAP_ROWS;
const CORRIDOR_Y = 10;
const DETOUR_Y = 4;

/** True when the tile can be walked on (gear-aware for the chasm). */
export function isWalkableTile(ch, gear) {
  if (ch === '#' || ch === 'T') return false;
  if (ch === '~') return !!(gear && gear.rope);
  return true;
}

/** Flood fill from (sx, sy) over walkable tiles; returns a Set of "x,y". */
export function floodFill(grid, sx, sy, gear) {
  const seen = new Set();
  const stack = [[sx, sy]];
  while (stack.length > 0) {
    const [x, y] = stack.pop();
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const key = `${x},${y}`;
    if (seen.has(key)) continue;
    if (!isWalkableTile(grid[y][x], gear)) continue;
    seen.add(key);
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return seen;
}

function emptyGrid() {
  const grid = [];
  for (let y = 0; y < H; y += 1) {
    const row = [];
    for (let x = 0; x < W; x += 1) {
      row.push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? '#' : '.');
    }
    grid.push(row);
  }
  return grid;
}

function onCorridor(x, y) {
  if (y === CORRIDOR_Y) return true;
  if (y === DETOUR_Y && x >= 6 && x <= 34) return true;
  if ((x === 6 || x === 34) && y >= DETOUR_Y && y <= CORRIDOR_Y) return true;
  return false;
}

/**
 * Nearest tile to (x, y) that can actually hold an item ('.', '=' or ',').
 * Items must never land on a wall: an unreachable item is a lie in the
 * connectivity proof and an invisible pickup in the game.
 */
function findFloor(grid, x, y) {
  const ok = (cx, cy) => grid[cy] && (grid[cy][cx] === '.' || grid[cy][cx] === '=' || grid[cy][cx] === ',');
  if (ok(x, y)) return { x, y };
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [0, -2], [0, 2], [-2, 0], [2, 0]]) {
    if (ok(x + dx, y + dy)) return { x: x + dx, y: y + dy };
  }
  for (let cx = 2; cx < W - 2; cx += 1) if (ok(cx, CORRIDOR_Y)) return { x: cx, y: CORRIDOR_Y };
  return { x, y };
}

/**
 * Generate region `index` (1..9) for a run of `seed` and quest `questId`.
 * `changed` builds the return-journey version: rockfall on the main
 * corridor, detour row open, extra enemies.
 */
export function genRegion(seed, index, questId, changed = false) {
  const rngs = createRandom(seed * 31 + index * 7919, ['layout', 'spawn']);
  const layout = rngs.layout;
  const spawn = rngs.spawn;
  const def = REGIONS[index - 1];
  const quest = QUESTS.find((q) => q.id === questId);
  const grid = emptyGrid();

  // --- terrain obstacles (never on the corridor, detour or connectors) ---
  const scatter = (glyph, count, avoidCorridor = true) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 400) {
      guard += 1;
      const x = int(layout, 2, W - 3);
      const y = int(layout, 2, H - 3);
      if (avoidCorridor && onCorridor(x, y)) continue;
      if (grid[y][x] !== '.') continue;
      grid[y][x] = glyph;
      placed += 1;
    }
  };

  if (def.terrain === 'pine') scatter('T', 14);
  if (def.terrain === 'steps') {
    scatter('#', 8);
    // Two spike traps sit on the corridor itself: visible, step-around-able.
    grid[CORRIDOR_Y][14] = '^';
    grid[CORRIDOR_Y][26] = '^';
  }
  if (def.terrain === 'track') {
    // The signature 1-wide corridor: walls pinch rows 9 and 11, x 18..26.
    for (let x = 18; x <= 26; x += 1) {
      grid[CORRIDOR_Y - 1][x] = '#';
      grid[CORRIDOR_Y + 1][x] = '#';
    }
    scatter('#', 6);
  }
  if (def.terrain === 'wind') scatter('#', 5);
  if (def.terrain === 'ice') {
    // Ice patches (=) on and around the corridor: sliding ground.
    for (let x = 12; x <= 28; x += 1) {
      for (const y of [CORRIDOR_Y - 1, CORRIDOR_Y, CORRIDOR_Y + 1]) {
        if (layout() < 0.55) grid[y][x] = '=';
      }
    }
    grid[CORRIDOR_Y][12] = '=';
    grid[CORRIDOR_Y][28] = '=';
  }
  if (def.terrain === 'dark') scatter('#', 9);
  if (def.terrain === 'chasm') {
    // A chasm band (~) cuts the whole room; only the corridor crosses it.
    for (let y = 2; y <= H - 3; y += 1) {
      for (let x = 27; x <= 29; x += 1) grid[y][x] = '~';
    }
    scatter('#', 5);
  }
  if (def.terrain === 'blizzard') scatter(',', 10, false);
  if (def.terrain === 'summit') scatter('#', 8);

  // --- changed return journey: rockfall seals the main corridor ---
  if (changed) {
    for (const x of [14, 15, 16, 24, 25, 26]) {
      if (grid[CORRIDOR_Y][x] !== '>' && grid[CORRIDOR_Y][x] !== '<') grid[CORRIDOR_Y][x] = '#';
    }
    // The detour row is the way through; mark its doors.
    grid[CORRIDOR_Y][6] = '+';
    grid[CORRIDOR_Y][34] = '+';
    grid[DETOUR_Y][6] = '+';
    grid[DETOUR_Y][34] = '+';
  }

  // --- passes ---
  const up = index > 1 ? { x: 1, y: CORRIDOR_Y } : null;
  const down = index < 9 ? { x: W - 2, y: CORRIDOR_Y } : null;
  if (up) grid[up.y][up.x] = '<';
  if (down) grid[down.y][down.x] = '>';
  const start = index === 1 ? { x: 2, y: CORRIDOR_Y } : up;

  // --- items ---
  const items = [];
  const addItem = (x, y, kind, extra = {}) => {
    // Gear, food and torches sit just off the corridor; nudge them onto
    // real floor so they are always reachable and visible.
    const spot = kind === 'gear' || kind === 'food' || kind === 'torch' ? findFloor(grid, x, y) : { x, y };
    items.push({ x: spot.x, y: spot.y, kind, ...extra });
    return items[items.length - 1];
  };
  // Gear cache: the region's gear, one per region 2..5, just off the corridor.
  const gearHere = GEAR.find((g) => g.region === index);
  if (gearHere) addItem(12, CORRIDOR_Y - 1, 'gear', { gearId: gearHere.id, label: gearHere.name });
  // True clue (region 2) and false rumour (region 3), on the corridor.
  if (index === 2) addItem(8, CORRIDOR_Y, 'clue', { text: quest.clue });
  if (index === 3) addItem(30, CORRIDOR_Y, 'rumour', { text: quest.rumour });
  // Food and torches at seeded corridor-adjacent spots (two caches a region).
  addItem(int(spawn, 8, 20), CORRIDOR_Y + (spawn() < 0.5 ? -1 : 1), 'food');
  addItem(int(spawn, 22, 34), CORRIDOR_Y + (spawn() < 0.5 ? -1 : 1), 'food');
  if (index === 2 || index === 4 || index === 6) {
    addItem(int(spawn, 20, 33), CORRIDOR_Y - 1, 'torch');
  }
  // Quest objective.
  if (quest.id === 'relic' && index === 9) addItem(37, CORRIDOR_Y, 'objective', { label: 'Sun Relic' });
  if (quest.id === 'curse' && index === 8) addItem(37, CORRIDOR_Y, 'objective', { label: 'Shrine Bell' });
  // Draw items onto the grid (they are picked up by stepping on them).
  // Record the floor underneath each one so the world can restore it.
  const glyphFor = (kind) => ({ gear: '[', clue: '?', rumour: '?', food: '!', torch: '*', objective: quest.objectiveGlyph })[kind] || '?';
  for (const it of items) {
    if (grid[it.y][it.x] === '.' || grid[it.y][it.x] === '=' || grid[it.y][it.x] === ',') {
      it.under = grid[it.y][it.x];
      grid[it.y][it.x] = glyphFor(it.kind);
    } else {
      it.under = '.';
    }
  }

  // --- enemies along the corridor ---
  const enemies = [];
  const types = [...(REGION_ENEMIES[index] || [])];
  if (changed) types.push('w');
  if (quest.id === 'beast' && index === 9) types.push('G');
  let ex = 17;
  for (const type of types) {
    // In changed mode the sealed corridor segment (x 14..26, y=10) is
    // unreachable from either side, so enemies stand just below it.
    const x = type === 'G' ? 34 : ex;
    const y = type === 'G' ? CORRIDOR_Y : (changed ? CORRIDOR_Y + 1 : CORRIDOR_Y + (enemies.length % 2 === 0 ? 0 : 1));
    // Never spawn on a wall (the track's pinch walls eat y=9/11): nudge
    // onto real floor so every listed enemy actually exists.
    const spot = findFloor(grid, x, y);
    if (grid[spot.y][spot.x] === '.' || grid[spot.y][spot.x] === '=') {
      enemies.push({ x: spot.x, y: spot.y, type, under: grid[spot.y][spot.x] });
      grid[spot.y][spot.x] = type;
    }
    ex += 5;
  }

  const rows = grid.map((row) => row.join(''));
  return { index, name: def.name, terrain: def.terrain, hazard: def.hazard, desc: def.desc, rows, up, down, start, items, enemies, changed };
}

/**
 * Connectivity proof for one region: flood fill from the up-pass (or
 * start) must reach the down-pass (or objective) and every item and
 * enemy. `gear` is the gear the player is assumed to hold on arrival.
 */
export function regionReachable(region, gear) {
  const from = region.start;
  const seen = floodFill(region.rows, from.x, from.y, gear);
  const at = (p) => seen.has(`${p.x},${p.y}`);
  const missing = [];
  if (region.down && !at(region.down)) missing.push('down-pass');
  if (region.up && !at(region.up)) missing.push('up-pass');
  for (const it of region.items) if (!at(it)) missing.push(`item:${it.kind}@${it.x},${it.y}`);
  for (const en of region.enemies) if (!at(en)) missing.push(`enemy:${en.type}@${en.x},${en.y}`);
  return { ok: missing.length === 0, missing };
}
