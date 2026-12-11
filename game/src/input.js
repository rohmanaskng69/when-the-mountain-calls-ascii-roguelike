// When the Mountain Calls — input.js
// Keyboard input only (this is a keyboard-turns roguelike). One keypress
// queues one action; the game loop consumes it as one turn. Holding a
// key repeats through the OS, which is how a player walks fast — each
// repeat is still one turn.

export const ACTION_CONFIRM = 1;
export const ACTION_HELP = 2;

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
};

export function createInput() {
  const queue = [];
  let flags = 0;

  function onKey(event) {
    if (MOVES[event.key]) {
      const [dx, dy] = MOVES[event.key];
      queue.push({ kind: 'move', dx, dy });
      event.preventDefault();
      return;
    }
    if (event.key === '.' || event.key === ' ') {
      queue.push({ kind: 'wait' });
      event.preventDefault();
      return;
    }
    if (event.key === 'g' || event.key === 'G') queue.push({ kind: 'get' });
    else if (event.key === 't' || event.key === 'T') queue.push({ kind: 'torch' });
    else if (event.key === 'r' || event.key === 'R') queue.push({ kind: 'retreat' });
    else if (event.key === 'Enter') flags |= ACTION_CONFIRM;
    else if (event.key === '?') flags |= ACTION_HELP;
    else if (event.key === 'q' || event.key === 'Q') flags |= ACTION_CONFIRM;
  }

  window.addEventListener('keydown', onKey);

  return {
    /** Take and clear the queued turn actions (at most one per frame). */
    takeAction() {
      return queue.shift() || null;
    },
    takeFlags() {
      const f = flags;
      flags = 0;
      return f;
    },
  };
}
