// When the Mountain Calls — main.js
// Boot + game loop. Turn-based: one queued keypress is one turn, then
// the world steps and the renderer paints. ?seed=N fixes the run;
// ?shot=start|play|return|end stages that scene instead of running the
// loop, paints it twice and sets window.__shotReady for a screenshot.

import { createGame } from './world.js';
import { createInput, ACTION_CONFIRM, ACTION_HELP } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_HELP, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';
import { DEFAULT_SEED } from './config.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : DEFAULT_SEED;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createGame(seed);
const renderer = createRenderer(canvas);

window.__GAME__ = { ready: false, frame: 0, state: 'title' };

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    const choice = scene.screen === SCREEN_PLAY ? !!game.adjacentEnemy() : false;
    renderer.draw(game.state, scene.screen, choice);
    window.__GAME__ = {
      ready: true,
      frame: painted,
      state: scene.screen === SCREEN_TITLE ? 'title' : scene.screen === SCREEN_OVER ? 'over' : 'playing',
    };
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;
  let frame = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    game.reset();
    screen = SCREEN_PLAY;
    announce(`Playing. ${game.state.quest.title}.`);
  }

  function newSeed() {
    const next = Math.floor(Math.random() * 1000000000);
    window.location.search = `?seed=${next}`;
  }

  function frameLoop() {
    requestAnimationFrame(frameLoop);
    frame += 1;
    const flags = input.takeFlags();
    if (screen === SCREEN_TITLE && (flags & ACTION_CONFIRM)) startGame();
    else if (screen === SCREEN_OVER && (flags & ACTION_CONFIRM)) {
      // R / Q on the end screen: R starts a new seed, Q goes to title.
      const key = window.__lastKey;
      if (key === 'r' || key === 'R') newSeed();
      else screen = SCREEN_TITLE;
    } else if (screen === SCREEN_PLAY && (flags & ACTION_HELP)) {
      screen = SCREEN_HELP;
    } else if (screen === SCREEN_HELP && (flags & (ACTION_HELP | ACTION_CONFIRM))) {
      screen = SCREEN_PLAY;
    }

    if (screen === SCREEN_PLAY) {
      const action = input.takeAction();
      if (action) {
        game.step(action);
        if (game.state.over) {
          screen = SCREEN_OVER;
          announce(game.state.over.won ? 'Victory. The pass is yours.' : `Dead. ${game.state.over.cause}`);
        }
      }
    }

    const choice = screen === SCREEN_PLAY ? !!game.adjacentEnemy() : false;
    renderer.draw(game.state, screen, choice);
    window.__GAME__ = {
      ready: true,
      frame,
      state: screen === SCREEN_TITLE ? 'title' : screen === SCREEN_OVER ? 'over' : screen === SCREEN_HELP ? 'help' : 'playing',
    };
  }

  // Remember the last key for the end screen's R / Q choice.
  window.addEventListener('keydown', (event) => {
    window.__lastKey = event.key;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_HELP;
  });

  announce('When the Mountain Calls. Press Enter to climb.');
  requestAnimationFrame(frameLoop);
}

if (shot) runShot(shot);
else runGame();
