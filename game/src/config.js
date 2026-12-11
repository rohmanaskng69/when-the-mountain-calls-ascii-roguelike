// When the Mountain Calls — config.js
// Every tuning number, colour and region definition in one place.
// The playfield is a fixed 1280x480 logical area; the renderer scales
// it to the window, so no rule below depends on the screen size.
// Map: 40 columns x 21 rows of 20 px cells on the left (800 px wide),
// panel: the remaining 480 px on the right. Header bar: 60 px.

export const VIEW = { width: 1280, height: 480 };
export const CELL = 20;
export const MAP_COLS = 40;
export const MAP_ROWS = 21;
export const PANEL_X = 800;
export const HEADER_H = 60;
export const DEFAULT_SEED = 1042;

export const TUNING = {
  maxHp: 10,
  maxWarmth: 10,
  startTorches: 1,
  startFood: 0,
  sightTorch: 5,
  sightDark: 2,
  foodHeal: 4,
  torchRoutDamage: 4,
  windEveryTurns: 3,
  blizzardDrain: 1,
};

export const PALETTE = {
  backdrop: '#14181f',
  panel: '#1b2029',
  panelLine: '#2a3040',
  text: '#eef1f5',
  muted: '#8b93a3',
  player: '#f2c94c',
  enemy: '#e5534b',
  beast: '#ff7a5c',
  wall: '#6b7280',
  floorDot: '#4a5568',
  floor: '#232936',
  pickup: '#7bc47f',
  objective: '#6ec6d8',
  clue: '#6ec6d8',
  gold: '#f2c94c',
  trap: '#e5534b',
  ice: '#7fb3d5',
  chasm: '#3b6ea5',
  tree: '#5a8a5a',
  rubble: '#8a7a5a',
  title: '#f2c94c',
};

// One region, one terrain signature that changes play (not just colour).
// hazard: none | traps | wind | ice | dark | chasm | blizzard
export const REGIONS = [
  { name: 'Pine Gate', terrain: 'pine', hazard: 'none', desc: 'Pine trees crowd the trail. Goats graze between the trunks.' },
  { name: 'Stone Steps', terrain: 'steps', hazard: 'traps', desc: 'Old steps, loose stones. Watch for spike traps (^).' },
  { name: 'Goat Track', terrain: 'track', hazard: 'none', desc: 'A narrow track. Wolves den in the crags here.' },
  { name: 'Wind Shelf', terrain: 'wind', hazard: 'wind', desc: 'An open shelf. Gusts shove you sideways every 3rd turn.' },
  { name: 'Ice Fall', terrain: 'ice', hazard: 'ice', desc: 'Frozen falls. Ice (=) slides you one tile further.' },
  { name: 'Crag Hollow', terrain: 'dark', hazard: 'dark', desc: 'A lightless hollow. Without a torch you can barely see.' },
  { name: 'Shrine Ruin', terrain: 'chasm', hazard: 'chasm', desc: 'A chasm (~) cuts the pass. A rope carries you across.' },
  { name: 'Beast Lair', terrain: 'blizzard', hazard: 'blizzard', desc: 'Blizzard country. Warmth drains in the open without a cloak.' },
  { name: 'Summit Vault', terrain: 'summit', hazard: 'none', desc: 'The summit. The mountain keeps its answer here.' },
];

// One quest per seed: seed % 3. Each names its objective region.
export const QUESTS = [
  {
    id: 'relic',
    title: 'Recover the Sun Relic',
    objectiveRegion: 9,
    objectiveGlyph: '$',
    objectiveLine: 'Carry the Sun Relic ($) from Region 9 back to Region 1',
    clue: 'The relic sleeps where the ice sings — the Summit Vault, Region 9.',
    rumour: 'A scratched sign says: "Relic in the Shrine Ruin, Region 7." It lies.',
  },
  {
    id: 'curse',
    title: 'Break the Frost Curse',
    objectiveRegion: 8,
    objectiveGlyph: 'O',
    objectiveLine: 'Ring the shrine bell (O) in Region 8 — it answers only the rope',
    clue: 'The bell answers only the rope, not the hammer — ring it in Region 8.',
    rumour: 'A scratched sign says: "The bell is buried in Region 6." It lies.',
  },
  {
    id: 'beast',
    title: 'Drive Out the Beast',
    objectiveRegion: 9,
    objectiveGlyph: 'G',
    objectiveLine: 'Slay the beast (G) in Region 9 — it fears fire, not blades',
    clue: 'It fears fire — bring a torch, not a blade. It waits in Region 9.',
    rumour: 'A scratched sign says: "The beast dens in Region 5." It lies.',
  },
];

// Gear: each gates a danger AND is a combat verb. Found in this region.
export const GEAR = [
  { id: 'torch', name: 'Torch', region: 2, gate: 'lights the dark hollow (Region 6)', verb: 'burn a torch (T) to rout beasts' },
  { id: 'rope', name: 'Rope', region: 3, gate: 'crosses the chasm (Region 7)', verb: 'rope lets you ring the bell; retreat (R) safely' },
  { id: 'crampons', name: 'Crampons', region: 4, gate: 'climbs the ice fall (Region 5)', verb: 'stand firm on ice — no slide when hit' },
  { id: 'cloak', name: 'Cloak', region: 5, gate: 'survives the blizzard (Region 8)', verb: '+2 max warmth in the open' },
];

export const ENEMIES = {
  g: { name: 'goat', hp: 3, dmg: [1, 1], fleesAt: 0, glyph: 'g' },
  b: { name: 'bat', hp: 2, dmg: [1, 1], fleesAt: 0, glyph: 'b' },
  w: { name: 'crag wolf', hp: 4, dmg: [1, 2], fleesAt: 1, glyph: 'w' },
  s: { name: 'cave snake', hp: 3, dmg: [1, 2], fleesAt: 0, glyph: 's' },
  G: { name: 'the beast', hp: 12, dmg: [2, 3], fleesAt: 0, glyph: 'G' },
};

// Enemies per region (types, in spawn order along the corridor).
export const REGION_ENEMIES = {
  1: ['g'],
  2: ['b', 'b'],
  3: ['w', 'w'],
  4: ['w', 'g'],
  5: ['w', 'w'],
  6: ['b', 's', 'b'],
  7: ['w', 's'],
  8: ['w', 'w'],
  9: ['w'],
};

export const FONT = '"DejaVu Sans Mono", Menlo, Consolas, monospace';
