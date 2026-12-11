// When the Mountain Calls — shots.js
// The four deterministic ?shot= scenes. Each one plays the real rules
// forward from a fresh world with a fixed seed, steered by a simple
// autopilot (BFS pathfinding to waypoints, bump to fight), so every
// frame is what a real game looks like and the same seed always gives
// the same frame. No hand-placed state the rules cannot reach.

import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Walk the autopilot to (tx, ty) in the current region, up to maxSteps turns. */
function goto(game, tx, ty, maxSteps = 400) {
  const st = game.state;
  const startRegion = st.regionIndex;
  let steps = 0;
  while (steps < maxSteps && !st.over) {
    if (st.player.x === tx && st.player.y === ty) return true;
    if (st.regionIndex !== startRegion) return true; // stepped through a pass
    const foe = game.adjacentEnemy();
    const path = game.findPath(tx, ty);
    if (foe && (!path || path.length > 4)) {
      // A foe is on the way and the detour is long: fight through it —
      // but burn a torch instead of trading blows when nearly dead.
      if (st.player.hp <= 5 && st.player.torches > 0) game.step({ kind: 'torch' });
      else game.step({ kind: 'move', dx: Math.sign(foe.x - st.player.x), dy: Math.sign(foe.y - st.player.y) });
    } else if (!path || path.length === 0) {
      if (foe) {
        if (st.player.hp <= 5 && st.player.torches > 0) game.step({ kind: 'torch' });
        else game.step({ kind: 'move', dx: Math.sign(foe.x - st.player.x), dy: Math.sign(foe.y - st.player.y) });
      } else {
        return false;
      }
    } else {
      const [dx, dy] = path[0];
      game.step({ kind: 'move', dx, dy });
    }
    steps += 1;
    if (st.regionIndex !== startRegion) return true;
    if (st.player.x === tx && st.player.y === ty) return true;
  }
  return st.player.x === tx && st.player.y === ty;
}

/** Current region's item of a kind, or null. */
function itemOf(game, kind) {
  return game.state.items.find((i) => !i.taken && i.kind === kind) || null;
}

/** Walk to the region's down-pass (or objective) and step onto it. */
function leaveRegion(game, maxSteps = 400) {
  const st = game.state;
  const down = st.region.down;
  if (!down) return false;
  return goto(game, down.x, down.y, maxSteps);
}

/**
 * Climb the spine region by region, picking up each region's gear and
 * reading its clue/rumour, until `stopAt` region. Returns false if the
 * run ends on the way.
 */
function climbTo(game, stopAt) {
  const st = game.state;
  while (st.regionIndex < stopAt && !st.over) {
    const gear = itemOf(game, 'gear');
    if (gear) goto(game, gear.x, gear.y);
    const clue = itemOf(game, 'clue');
    if (clue) goto(game, clue.x, clue.y);
    const rumour = itemOf(game, 'rumour');
    if (rumour) goto(game, rumour.x, rumour.y);
    // Eat before leaving when hurt: a cache is worth the detour.
    if (st.player.hp <= 7) {
      const food = itemOf(game, 'food');
      if (food) goto(game, food.x, food.y);
    }
    const before = st.regionIndex;
    leaveRegion(game);
    if (st.regionIndex === before) return false;
  }
  return !st.over;
}

/** The signature ordinary encounter: wolf in the 1-wide Goat Track corridor. */
function stagePlay(game) {
  const st = game.state;
  if (!climbTo(game, 3)) return { screen: SCREEN_OVER };
  const gear = itemOf(game, 'gear');
  if (gear) goto(game, gear.x, gear.y);
  const rumour = itemOf(game, 'rumour');
  if (rumour) goto(game, rumour.x, rumour.y);
  // Stop adjacent to the first corridor wolf, second wolf approaching.
  // Approach one path step at a time and never attack: the shot is the
  // choice, not the kill.
  for (let i = 0; i < 120 && !st.over; i += 1) {
    if (game.adjacentEnemy()) break;
    const wolf = st.enemies.find((e) => e.alive && e.type === 'w');
    if (!wolf) break;
    const spots = [[wolf.x - 1, wolf.y], [wolf.x + 1, wolf.y], [wolf.x, wolf.y - 1], [wolf.x, wolf.y + 1]];
    let stepped = false;
    for (const [sx, sy] of spots) {
      const path = game.findPath(sx, sy);
      if (path && path.length > 0) {
        const [dx, dy] = path[0];
        game.step({ kind: 'move', dx, dy });
        stepped = true;
        break;
      }
    }
    if (!stepped) break;
  }
  return { screen: st.over ? SCREEN_OVER : SCREEN_PLAY };
}

/** Complete the quest, then walk back into the changed pass. */
function stageReturn(game) {
  const st = game.state;
  const target = st.quest.objectiveRegion;
  if (!climbTo(game, target)) return { screen: SCREEN_OVER };
  const gear = itemOf(game, 'gear');
  if (gear) goto(game, gear.x, gear.y);
  if (st.questId === 'beast') {
    // The objective is the beast itself: close in and fight it, burning
    // a torch instead of trading blows when nearly dead.
    for (let i = 0; i < 200 && !st.over && !st.questComplete; i += 1) {
      const beast = st.enemies.find((e) => e.alive && e.type === 'G');
      if (!beast) break;
      const dist = Math.abs(beast.x - st.player.x) + Math.abs(beast.y - st.player.y);
      if (dist === 1) {
        // Fire is the answer to the beast: burn early while it is strong,
        // and whenever hurt — the rout buys free turns.
        if (st.player.torches > 0 && (beast.hp > 6 || st.player.hp <= 6)) game.step({ kind: 'torch' });
        else game.step({ kind: 'move', dx: Math.sign(beast.x - st.player.x), dy: Math.sign(beast.y - st.player.y) });
        continue;
      }
      const spots = [[beast.x - 1, beast.y], [beast.x + 1, beast.y], [beast.x, beast.y - 1], [beast.x, beast.y + 1]];
      let stepped = false;
      for (const [sx, sy] of spots) {
        const path = game.findPath(sx, sy);
        if (path && path.length > 0) {
          const [dx, dy] = path[0];
          game.step({ kind: 'move', dx, dy });
          stepped = true;
          break;
        }
      }
      if (!stepped) break;
    }
  } else {
    // Relic or bell: step onto the objective (auto-takes / auto-rings).
    const objective = itemOf(game, 'objective');
    if (objective) goto(game, objective.x, objective.y);
  }
  if (!st.questComplete) return { screen: SCREEN_OVER };
  // Step back up one region: its map is now the changed version.
  const up = st.region.up;
  if (!up) return { screen: SCREEN_OVER };
  goto(game, up.x, up.y);
  if (st.regionIndex !== target - 1) return { screen: SCREEN_PLAY };
  // Eat before the detour when hurt: the changed pass hits hard.
  if (st.player.hp <= 7) {
    const food = itemOf(game, 'food');
    if (food) goto(game, food.x, food.y);
  }
  // Walk the detour row to its middle: the player stands on the shortcut
  // with the rockfall-sealed corridor visible below, CHANGED in the header.
  goto(game, 20, 4);
  return { screen: st.over ? SCREEN_OVER : SCREEN_PLAY };
}

/** A hurried player: always charges the nearest foe, never heals, never retreats. */
function stageEnd(game) {
  const st = game.state;
  for (let turn = 0; turn < 1500 && !st.over; turn += 1) {
    const foes = st.enemies.filter((e) => e.alive);
    if (foes.length === 0) {
      const down = st.region.down;
      if (!down) break;
      if (!goto(game, down.x, down.y, 60)) break;
      continue;
    }
    // Nearest foe by Manhattan distance.
    let foe = foes[0];
    let best = Math.abs(foe.x - st.player.x) + Math.abs(foe.y - st.player.y);
    for (const e of foes) {
      const d = Math.abs(e.x - st.player.x) + Math.abs(e.y - st.player.y);
      if (d < best) { best = d; foe = e; }
    }
    if (best === 1) {
      game.step({ kind: 'move', dx: Math.sign(foe.x - st.player.x), dy: Math.sign(foe.y - st.player.y) });
      continue;
    }
    // Step to a tile adjacent to the foe.
    const spots = [[foe.x - 1, foe.y], [foe.x + 1, foe.y], [foe.x, foe.y - 1], [foe.x, foe.y + 1]];
    let moved = false;
    for (const [sx, sy] of spots) {
      if (game.findPath(sx, sy)) {
        goto(game, sx, sy, 6);
        moved = true;
        break;
      }
    }
    if (!moved) game.step({ kind: 'wait' });
  }
  return { screen: st.over ? SCREEN_OVER : SCREEN_PLAY };
}

/**
 * Set `game` to the named scene (start, play, return or end) and return
 * the screen to draw and whether the tactical choice line is up.
 */
export function stageShot(name, game) {
  game.reset();
  if (name === 'play') return stagePlay(game);
  if (name === 'return') return stageReturn(game);
  if (name === 'end') return stageEnd(game);
  return { screen: SCREEN_TITLE };
}
