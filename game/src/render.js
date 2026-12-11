// When the Mountain Calls — render.js
// Canvas 2D drawing only; no logic. Screens: title, play, help, over.
// The map is drawn cell by cell in one monospace font; the panel on the
// right names the seed, region, quest, clue and gear, so every required
// element is legible at a glance — and at thumbnail size.

import { VIEW, CELL, MAP_COLS, MAP_ROWS, PANEL_X, HEADER_H, PALETTE, FONT, GEAR } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_HELP = 2;
export const SCREEN_OVER = 3;

function wrapText(text, maxChars) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars && line !== '') {
      lines.push(line.trim());
      line = word;
    } else {
      line = `${line} ${word}`.trim();
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

function bar(current, max, width) {
  const filled = Math.max(0, Math.round((current / max) * width));
  return '█'.repeat(filled) + '░'.repeat(Math.max(0, width - filled));
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function text(value, x, y, size, color, align = 'left', bold = false) {
    ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function cellGlyph(ch, x, y, color, bold = false) {
    ctx.font = `${bold ? 'bold ' : ''}16px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, x * CELL + CELL / 2, HEADER_H + y * CELL + CELL / 2 + 1);
  }

  function glyphColor(ch) {
    switch (ch) {
      case '@': return PALETTE.player;
      case '#': return PALETTE.wall;
      case '.': return PALETTE.floorDot;
      case ',': return '#5a7a5a';
      case 'T': return PALETTE.tree;
      case '^': return PALETTE.trap;
      case '~': return PALETTE.chasm;
      case '=': return PALETTE.ice;
      case '+': return PALETTE.gold;
      case '<':
      case '>': return PALETTE.gold;
      case '[':
      case '!': return PALETTE.pickup;
      case '*': return PALETTE.gold;
      case '?': return PALETTE.clue;
      case '$':
      case 'O': return PALETTE.objective;
      case 'G': return PALETTE.beast;
      case 'w':
      case 'g':
      case 'b':
      case 's': return PALETTE.enemy;
      default: return PALETTE.text;
    }
  }

  function drawHeader(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, VIEW.width, HEADER_H);
    ctx.fillStyle = PALETTE.panelLine;
    ctx.fillRect(0, HEADER_H - 1, VIEW.width, 1);
    text('WHEN THE MOUNTAIN CALLS', 16, 38, 22, PALETTE.title, 'left', true);
    const region = state.region;
    const regionLabel = region
      ? `Region ${state.regionIndex}/9 — ${region.name}${state.returning ? '  [CHANGED]' : ''}`
      : '';
    text(regionLabel, VIEW.width / 2, 38, 18, state.returning ? PALETTE.beast : PALETTE.text, 'center', true);
    text(`Seed ${state.seed}`, VIEW.width - 16, 38, 18, PALETTE.muted, 'right');
  }

  function drawMap(state, dimmed) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, HEADER_H, PANEL_X, VIEW.height - HEADER_H);
    const p = state.player;
    const sight = state.sight;
    for (let y = 0; y < MAP_ROWS; y += 1) {
      for (let x = 0; x < MAP_COLS; x += 1) {
        const ch = state.cells[y][x];
        const dist = Math.abs(x - p.x) + Math.abs(y - p.y);
        const seen = state.region.hazard !== 'dark' || dist <= sight;
        if (!seen) {
          if (ch === '#') cellGlyph('#', x, y, '#2a3040');
          continue;
        }
        if (ch === '.' || ch === ',') {
          if (ch === '.') cellGlyph('.', x, y, PALETTE.floorDot);
          else cellGlyph(',', x, y, '#5a7a5a');
          continue;
        }
        cellGlyph(ch, x, y, dimmed ? '#3a4152' : glyphColor(ch), ch === '$' || ch === 'O' || ch === 'G');
      }
    }
    // Items, then enemies, then the player — the brightest cells last.
    const drawEntity = (x, y, ch, color, bold) => {
      const dist = Math.abs(x - p.x) + Math.abs(y - p.y);
      if (state.region.hazard === 'dark' && dist > sight) return;
      cellGlyph(ch, x, y, dimmed ? '#3a4152' : color, bold);
    };
    for (const it of state.items) {
      if (it.taken) continue;
      const glyph = { gear: '[', clue: '?', rumour: '?', food: '!', torch: '*', objective: state.quest.objectiveGlyph }[it.kind] || '?';
      drawEntity(it.x, it.y, glyph, glyphColor(glyph), it.kind === 'objective');
    }
    for (const e of state.enemies) {
      if (!e.alive) continue;
      drawEntity(e.x, e.y, e.type, glyphColor(e.type), e.type === 'G');
    }
    cellGlyph('@', p.x, p.y, dimmed ? '#8a7a4a' : PALETTE.player, true);
    // Map border.
    ctx.strokeStyle = PALETTE.panelLine;
    ctx.strokeRect(0.5, HEADER_H + 0.5, PANEL_X - 1, VIEW.height - HEADER_H - 1);
  }

  function drawPanel(state, choice) {
    const x0 = PANEL_X + 18;
    const w = VIEW.width - PANEL_X - 36;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(PANEL_X, HEADER_H, VIEW.width - PANEL_X, VIEW.height - HEADER_H);
    let y = HEADER_H + 28;
    const line = (str, size, color, bold = false) => {
      text(str, x0, y, size, color, 'left', bold);
      y += size + 8;
    };
    const para = (str, size, color, bold = false) => {
      for (const l of wrapText(str, 46)) {
        text(l, x0, y, size, color, 'left', bold);
        y += size + 6;
      }
      y += 4;
    };

    line(`QUEST: ${state.quest.title}`, 16, PALETTE.objective, true);
    para(state.quest.objectiveLine, 14, PALETTE.text);
    if (state.clueFound) para(`CLUE: ${state.quest.clue}`, 14, PALETTE.clue);
    else if (state.rumourFound) para(`CLUE: not yet found. A sign lied once — trust the carved stone.`, 14, PALETTE.muted);
    else para('CLUE: not yet found — seek the carved stone in Region 2.', 14, PALETTE.muted);
    const gearLine = GEAR.map((g) => `${g.name} ${state.gear[g.id] ? '✓' : '—'}`).join(' · ');
    line(`GEAR: ${gearLine}`, 15, PALETTE.text, true);
    line(`HP [${bar(state.player.hp, 10, 10)}] ${state.player.hp}/10`, 15, state.player.hp <= 3 ? PALETTE.enemy : PALETTE.text);
    const warmMax = state.gear.cloak ? 12 : 10;
    line(`Warmth [${bar(state.player.warmth, warmMax, 10)}] ${state.player.warmth}/${warmMax}`, 15, state.player.warmth <= 2 ? PALETTE.enemy : PALETTE.text);
    line(`Torches: ${state.player.torches}   Turns: ${state.turns}   Foes: ${state.foesSlain}`, 15, PALETTE.text);
    y += 6;
    for (const msg of state.messages) {
      para(msg, 14, PALETTE.muted);
    }
    if (choice) {
      y += 4;
      line('F fight · T burn torch · R fall back', 16, PALETTE.gold, true);
    }
    // Footer: controls + credits, pinned to the bottom of the panel.
    // Three short lines — a 13 px monospace line fits ~46 chars here.
    const fy = VIEW.height - 72;
    ctx.fillStyle = PALETTE.panelLine;
    ctx.fillRect(PANEL_X + 12, fy - 16, VIEW.width - PANEL_X - 24, 1);
    text('Arrows/WASD move · . wait · G get · T torch', x0, fy + 6, 13, PALETTE.muted);
    text('R retreat · ? help', x0, fy + 26, 13, PALETTE.muted);
    text('Original ASCII roguelike — built for make.fun.', x0, fy + 46, 13, PALETTE.muted);
    return y;
  }

  function drawTitle(state) {
    drawMap(state, true);
    ctx.fillStyle = 'rgba(10, 13, 18, 0.82)';
    ctx.fillRect(0, HEADER_H, VIEW.width, VIEW.height - HEADER_H);
    const cx = VIEW.width / 2;
    text('WHEN THE MOUNTAIN CALLS', cx, 150, 44, PALETTE.title, 'center', true);
    text('An ASCII roguelike — one @, nine regions, one quest per seed', cx, 186, 17, PALETTE.text, 'center');
    text(`Seed ${state.seed} — ${state.quest.title}`, cx, 216, 17, PALETTE.objective, 'center', true);
    text('Quests: recover the relic · break the curse · drive out the beast', cx, 248, 15, PALETTE.muted, 'center');
    text('Legend: @ you · w wolf · g goat · b bat · s snake · G beast', cx, 276, 15, PALETTE.text, 'center');
    text('[ gear · * torch · ! food · ? clue · $ relic · O bell · > < passes', cx, 300, 15, PALETTE.text, 'center');
    text('Gear gates danger: rope crosses the chasm, torch lights the dark,', cx, 330, 15, PALETTE.muted, 'center');
    text('crampons climb the ice, cloak beats the blizzard. Death ends the run.', cx, 352, 15, PALETTE.muted, 'center');
    text('Press ENTER to climb — Seed ' + state.seed, cx, 404, 19, PALETTE.gold, 'center', true);
    text('Original ASCII roguelike. No borrowed art. Built for make.fun.', cx, 436, 13, PALETTE.muted, 'center');
  }

  function drawOver(state) {
    drawMap(state, true);
    ctx.fillStyle = 'rgba(10, 13, 18, 0.88)';
    ctx.fillRect(0, HEADER_H, VIEW.width, VIEW.height - HEADER_H);
    const cx = VIEW.width / 2;
    const over = state.over;
    text(over.won ? 'THE PASS IS YOURS' : 'THE MOUNTAIN KEEPS YOU', cx, 140, 36, over.won ? PALETTE.pickup : PALETTE.enemy, 'center', true);
    text(over.cause, cx, 176, 17, PALETTE.text, 'center');
    text(`Seed ${state.seed} · ${state.quest.title}`, cx, 208, 16, PALETTE.objective, 'center', true);
    const gearHeld = GEAR.filter((g) => state.gear[g.id]).map((g) => g.name).join(', ') || 'none';
    const report = [
      `Clue found: ${state.clueFound ? 'yes' : 'no'}   ·   Regions reached: ${state.regionsVisited.length}/9`,
      `Gear carried: ${gearHeld}`,
      `Turns: ${state.turns}   ·   Foes slain: ${state.foesSlain}   ·   Torches left: ${state.player.torches}`,
      `Quest: ${state.questComplete ? 'COMPLETE' : 'unfinished'}   ·   Return: ${state.returning ? 'the pass had changed' : 'never reached'}`,
    ];
    let y = 248;
    for (const r of report) {
      text(r, cx, y, 16, PALETTE.text, 'center');
      y += 28;
    }
    text('R new seed · Q back to title', cx, 396, 18, PALETTE.gold, 'center', true);
    text('Original ASCII roguelike. No borrowed art. Built for make.fun.', cx, 436, 13, PALETTE.muted, 'center');
  }

  function drawHelp(state) {
    drawMap(state, true);
    ctx.fillStyle = 'rgba(10, 13, 18, 0.88)';
    ctx.fillRect(0, HEADER_H, VIEW.width, VIEW.height - HEADER_H);
    const cx = VIEW.width / 2;
    text('HOW TO CLIMB', cx, 140, 32, PALETTE.title, 'center', true);
    const lines = [
      'Arrows / WASD / HJKL — move one turn (bump a foe to fight)',
      '. — wait a turn · G — take what is underfoot · T — burn a torch, rout beasts',
      'R — fall back toward the way down · ? — this help · Enter — start',
      '',
      'One quest per seed. Read the carved stone — it tells the truth.',
      'Gear gates danger: rope, torch, crampons, cloak. Each is also a weapon.',
      'Finish the quest and the mountain answers: the pass behind you changes.',
      'Death ends the run. There is no reload.',
    ];
    let y = 190;
    for (const l of lines) {
      text(l, cx, y, 16, PALETTE.text, 'center');
      y += 28;
    }
    text('Press ? or Enter to return', cx, 420, 16, PALETTE.gold, 'center', true);
  }

  function draw(state, screen, choice) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawHeader(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_OVER) drawOver(state);
    else if (screen === SCREEN_HELP) drawHelp(state);
    else {
      drawMap(state, false);
      drawPanel(state, choice);
    }
  }

  return { draw };
}
