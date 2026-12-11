// When the Mountain Calls — world.js
// The game's rules and state only: movement, turns, combat, warmth,
// gear gates, the rockfall return, death and victory. No drawing, no
// browser in it. step() advances one turn and returns event flags, so
// the caller can react without the world knowing about screens.

import { MAP_COLS, MAP_ROWS, TUNING, QUESTS, ENEMIES } from './config.js';
import { genRegion, isWalkableTile } from './pass.js';
import { createRandom } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_QUEST = 4;
export const EVENT_OVER = 8;
export const EVENT_REGION = 16;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

/** BFS path over walkable tiles; enemy tiles are blocked unless the target. */
export function findPath(state, tx, ty) {
  const { cells, gear } = state;
  const start = [state.player.x, state.player.y];
  const blocked = new Set(state.enemies.filter((e) => e.alive).map((e) => `${e.x},${e.y}`));
  blocked.delete(`${tx},${ty}`);
  const prev = new Map();
  const queue = [start];
  prev.set(`${start[0]},${start[1]}`, null);
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    if (x === tx && y === ty) {
      const path = [];
      let cx = x;
      let cy = y;
      while (prev.get(`${cx},${cy}`) !== null) {
        const [px, py] = prev.get(`${cx},${cy}`);
        path.unshift([cx - px, cy - py]);
        cx = px;
        cy = py;
      }
      return path;
    }
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_COLS || ny >= MAP_ROWS) continue;
      const key = `${nx},${ny}`;
      if (prev.has(key) || blocked.has(key)) continue;
      if (!isWalkableTile(cells[ny][nx], gear)) continue;
      // Never step on a pass tile by accident: it changes region. Only
      // the target itself may be a pass ('>' / '<').
      if ((cells[ny][nx] === '<' || cells[ny][nx] === '>') && !(nx === tx && ny === ty)) continue;
      prev.set(key, [x, y]);
      queue.push([nx, ny]);
    }
  }
  return null;
}

export function createGame(seed) {
  const quest = QUESTS[((seed % 3) + 3) % 3];
  const combat = createRandom(seed, ['combat']).combat;
  const state = {
    seed,
    questId: quest.id,
    quest,
    regionIndex: 1,
    region: null,
    cells: [],
    items: [],
    enemies: [],
    player: { x: 2, y: 10, hp: TUNING.maxHp, warmth: TUNING.maxWarmth, torches: TUNING.startTorches, food: 0 },
    gear: { torch: false, rope: false, crampons: false, cloak: false },
    turns: 0,
    foesSlain: 0,
    regionsVisited: [1],
    clueFound: false,
    rumourFound: false,
    questComplete: false,
    returning: false,
    over: null,
    messages: [],
    windDir: seed % 2 === 0 ? 1 : -1,
    windCount: 0,
    sight: TUNING.sightTorch,
  };

  function log(msg) {
    state.messages.push(msg);
    if (state.messages.length > 3) state.messages.shift();
  }

  function loadRegion(index, changed) {
    const region = genRegion(seed, index, quest.id, changed);
    state.region = region;
    state.regionIndex = index;
    // Base terrain: items and enemies restored to the floor beneath them.
    const cells = region.rows.map((row) => row.split(''));
    for (const it of region.items) cells[it.y][it.x] = it.under || '.';
    for (const en of region.enemies) cells[en.y][en.x] = en.under || '.';
    state.cells = cells;
    state.items = region.items.map((it) => ({ ...it, taken: false }));
    state.enemies = region.enemies.map((en) => ({
      ...en, hp: ENEMIES[en.type].hp, alive: true, routed: 0,
    }));
    const spawn = region.start;
    state.player.x = spawn.x;
    state.player.y = spawn.y;
    if (!state.regionsVisited.includes(index)) state.regionsVisited.push(index);
    state.sight = region.hazard === 'dark' && !state.gear.torch ? TUNING.sightDark : TUNING.sightTorch;
  }

  function tileAt(x, y) {
    if (x < 0 || y < 0 || x >= MAP_COLS || y >= MAP_ROWS) return '#';
    return state.cells[y][x];
  }

  function enemyAt(x, y) {
    return state.enemies.find((e) => e.alive && e.x === x && e.y === y) || null;
  }

  function itemAt(x, y) {
    return state.items.find((i) => !i.taken && i.x === x && i.y === y) || null;
  }

  function canWalk(x, y) {
    if (enemyAt(x, y)) return false;
    return isWalkableTile(tileAt(x, y), state.gear);
  }

  function damagePlayer(amount, cause) {
    state.player.hp -= amount;
    if (state.player.hp <= 0) {
      state.player.hp = 0;
      state.over = { won: false, cause };
    }
  }

  function pickup(item) {
    item.taken = true;
    const p = state.player;
    if (item.kind === 'gear') {
      state.gear[item.gearId] = true;
      if (item.gearId === 'cloak') p.warmth = Math.min(TUNING.maxWarmth + 2, p.warmth + 2);
      if (item.gearId === 'torch') state.sight = TUNING.sightTorch;
      log(`Picked up the ${item.label}. ${item.gearId === 'torch' ? 'The dark hollow is lit.' : ''}`);
      return EVENT_PICKUP;
    }
    if (item.kind === 'food') {
      p.hp = Math.min(TUNING.maxHp, p.hp + TUNING.foodHeal);
      log(`Ate trail food. +${TUNING.foodHeal} HP.`);
      return EVENT_PICKUP;
    }
    if (item.kind === 'torch') {
      p.torches += 1;
      log(`Found a torch. Torches: ${p.torches}.`);
      return EVENT_PICKUP;
    }
    if (item.kind === 'clue') {
      state.clueFound = true;
      log('Carved stone — a TRUE clue.');
      return EVENT_PICKUP;
    }
    if (item.kind === 'rumour') {
      state.rumourFound = true;
      log('A scratched sign. It smells like a lie.');
      return EVENT_PICKUP;
    }
    if (item.kind === 'objective') {
      if (quest.id === 'relic') {
        state.questComplete = true;
        log('The Sun Relic is yours! Now get back down.');
      } else if (quest.id === 'curse') {
        if (state.gear.rope) {
          state.questComplete = true;
          log('You ring the bell with the rope. The curse breaks!');
        } else {
          log('The bell answers only the rope. You have none.');
          item.taken = false;
          return EVENT_NONE;
        }
      }
      return EVENT_QUEST;
    }
    return EVENT_NONE;
  }

  function completeQuest() {
    state.returning = true;
    log("THE MOUNTAIN ANSWERS — the pass behind you has changed. Find a new way down.");
  }

  function attackEnemy(enemy) {
    const dmg = 2 + Math.floor(combat() * 2);
    enemy.hp -= dmg;
    const def = ENEMIES[enemy.type];
    if (enemy.hp <= 0) {
      enemy.alive = false;
      state.foesSlain += 1;
      log(`You strike the ${def.name} for ${dmg}. It falls.`);
      if (enemy.type === 'G') {
        state.questComplete = true;
        log('The beast is driven out! Now get back down.');
        return EVENT_QUEST;
      }
      return EVENT_HIT;
    }
    log(`You strike the ${def.name} for ${dmg} (HP ${enemy.hp}).`);
    return EVENT_HIT;
  }

  function enemiesAct() {
    const p = state.player;
    for (const enemy of state.enemies) {
      if (!enemy.alive || state.over) continue;
      if (enemy.routed > 0) {
        enemy.routed -= 1;
        const dx = Math.sign(enemy.x - p.x);
        const dy = Math.sign(enemy.y - p.y);
        const nx = enemy.x + dx;
        const ny = enemy.y + (dx !== 0 ? 0 : dy);
        if (canWalk(nx, ny)) { enemy.x = nx; enemy.y = ny; }
        continue;
      }
      const dist = manhattan(enemy.x, enemy.y, p.x, p.y);
      const def = ENEMIES[enemy.type];
      if (dist === 1) {
        let [lo, hi] = def.dmg;
        if (state.region.hazard === 'dark' && !state.gear.torch) hi += 1;
        // The beast fears fire: it flinches from a lit torch, hitting softer.
        if (enemy.type === 'G' && state.gear.torch) { lo = Math.max(1, lo - 1); hi -= 1; }
        const dmg = lo + Math.floor(combat() * (hi - lo + 1));
        damagePlayer(dmg, `Slain by ${enemy.type === 'G' ? 'the beast' : `a ${def.name}`} in Region ${state.regionIndex} — ${state.region.name}`);
        log(`The ${def.name} hits you for ${dmg}.`);
        continue;
      }
      if (dist > 6) continue;
      if (def.fleesAt > 0 && enemy.hp <= def.fleesAt) {
        const dx = Math.sign(enemy.x - p.x);
        const dy = Math.sign(enemy.y - p.y);
        const nx = enemy.x + dx;
        const ny = enemy.y + dy;
        if (canWalk(nx, ny)) { enemy.x = nx; enemy.y = ny; }
        continue;
      }
      // Step toward the player, larger axis first.
      const dx = p.x - enemy.x;
      const dy = p.y - enemy.y;
      const tries = Math.abs(dx) >= Math.abs(dy)
        ? [[Math.sign(dx), 0], [0, Math.sign(dy)]]
        : [[0, Math.sign(dy)], [Math.sign(dx), 0]];
      for (const [sx, sy] of tries) {
        if (sx === 0 && sy === 0) continue;
        if (canWalk(enemy.x + sx, enemy.y + sy)) {
          enemy.x += sx;
          enemy.y += sy;
          break;
        }
      }
    }
  }

  function terrainEffects() {
    const p = state.player;
    const hazard = state.region.hazard;
    if (hazard === 'wind') {
      state.windCount += 1;
      if (state.windCount % TUNING.windEveryTurns === 0) {
        const nx = p.x + state.windDir;
        if (canWalk(nx, p.y)) {
          p.x = nx;
          log('A gust shoves you sideways.');
        }
      }
    }
    if (hazard === 'blizzard' && !state.gear.cloak) {
      p.warmth -= TUNING.blizzardDrain;
      if (p.warmth <= 0) {
        p.warmth = 0;
        damagePlayer(1, `Froze on the ${state.region.name} in the open cold`);
        log('The cold bites. Warmth gone — HP drains.');
      } else {
        log('Blizzard wind. Warmth falls.');
      }
    }
    if (state.region.hazard === 'dark') {
      state.sight = state.gear.torch ? TUNING.sightTorch : TUNING.sightDark;
    }
  }

  function enterRegion(index) {
    loadRegion(index, state.returning);
    log(`Region ${index}/9 — ${state.region.name}. ${state.region.desc}`);
    if (state.returning) log('CHANGED: rockfall seals the old way. Find the + shortcut.');
    if (state.questComplete && index === 1) {
      state.over = {
        won: true,
        cause: quest.id === 'relic'
          ? 'Relic recovered — the pass is yours'
          : quest.id === 'curse' ? 'Curse broken — the pass is yours' : 'Beast driven out — the pass is yours',
      };
    }
    return EVENT_REGION;
  }

  function movePlayer(dx, dy) {
    const p = state.player;
    let nx = p.x + dx;
    let ny = p.y + dy;
    const foe = enemyAt(nx, ny);
    if (foe) return attackEnemy(foe);
    if (!canWalk(nx, ny)) {
      const ch = tileAt(nx, ny);
      if (ch === '~') log('The chasm needs a rope. You have none.');
      else if (ch === '#' || ch === 'T') log('Rock blocks the way.');
      return EVENT_NONE;
    }
    p.x = nx;
    p.y = ny;
    // Ice slides you one tile further (unless crampons hold you).
    if (tileAt(nx, ny) === '=' && !state.gear.crampons) {
      const sx = nx + dx;
      const sy = ny + dy;
      if (canWalk(sx, sy)) { p.x = sx; p.y = sy; nx = sx; ny = sy; }
    }
    // Spike trap.
    if (tileAt(p.x, p.y) === '^') {
      state.cells[p.y][p.x] = '.';
      damagePlayer(1, `Bled out on a spike trap in Region ${state.regionIndex} — ${state.region.name}`);
      log('A spike trap! -1 HP.');
    }
    // Step onto a pass tile to change region.
    const ch = tileAt(p.x, p.y);
    if (ch === '>' && state.region.down) return enterRegion(state.regionIndex + 1);
    if (ch === '<' && state.region.up) return enterRegion(state.regionIndex - 1);
    // Auto-pickup / auto-read what is underfoot.
    const item = itemAt(p.x, p.y);
    if (item) {
      const ev = pickup(item);
      if (state.questComplete && !state.returning) completeQuest();
      return ev;
    }
    return EVENT_NONE;
  }

  /** One turn. `action` is {kind:'move',dx,dy} | wait | get | torch | retreat. */
  function step(action) {
    if (state.over) return EVENT_OVER;
    let events = EVENT_NONE;
    const p = state.player;
    if (action.kind === 'move') {
      events |= movePlayer(action.dx, action.dy);
    } else if (action.kind === 'wait') {
      // A turn passes; the clock (wind, cold) still ticks.
    } else if (action.kind === 'get') {
      const item = itemAt(p.x, p.y);
      if (item) {
        events |= pickup(item);
        if (state.questComplete && !state.returning) completeQuest();
      } else {
        log('Nothing here to take.');
      }
    } else if (action.kind === 'torch') {
      if (p.torches <= 0) {
        log('No torches left.');
      } else {
        const near = state.enemies.filter((e) => e.alive && manhattan(e.x, e.y, p.x, p.y) <= 1);
        if (near.length === 0) {
          log('No beast close enough to rout.');
        } else {
          p.torches -= 1;
          for (const e of near) {
            e.hp -= TUNING.torchRoutDamage;
            e.routed = 3;
            if (e.hp <= 0) {
              e.alive = false;
              state.foesSlain += 1;
              log(`The torch burns the ${ENEMIES[e.type].name}. It falls.`);
              if (e.type === 'G') {
                state.questComplete = true;
                log('The beast is driven out! Now get back down.');
                events |= EVENT_QUEST;
              }
            } else {
              log(`The torch routs the ${ENEMIES[e.type].name}! It flees.`);
            }
          }
          if (state.questComplete && !state.returning) completeQuest();
        }
      }
    } else if (action.kind === 'retreat') {
      const near = state.enemies.filter((e) => e.alive);
      if (near.length === 0) {
        log('Nothing to retreat from.');
      } else {
        // One step toward the up-pass, away from the nearest enemy.
        const up = state.region.up || { x: 1, y: 10 };
        const path = findPath(state, up.x, up.y);
        if (path && path.length > 0) {
          const [dx, dy] = path[0];
          if (!enemyAt(p.x + dx, p.y + dy) && canWalk(p.x + dx, p.y + dy)) {
            p.x += dx;
            p.y += dy;
            log('You fall back toward the way down.');
          }
        }
      }
    }
    if (state.over) return events | EVENT_OVER;
    state.turns += 1;
    enemiesAct();
    if (state.over) return events | EVENT_OVER;
    terrainEffects();
    if (state.over) return events | EVENT_OVER;
    return events;
  }

  function reset() {
    loadRegion(1, false);
    log(`Seed ${seed}. ${quest.title}.`);
    log(`Region 1/9 — ${state.region.name}. ${state.region.desc}`);
  }

  reset();

  return {
    state,
    step,
    reset,
    loadRegion,
    enterRegion,
    findPath: (tx, ty) => findPath(state, tx, ty),
    enemyAt,
    itemAt,
    tileAt,
    adjacentEnemy() {
      const p = state.player;
      return state.enemies.find((e) => e.alive && manhattan(e.x, e.y, p.x, p.y) === 1) || null;
    },
  };
}
