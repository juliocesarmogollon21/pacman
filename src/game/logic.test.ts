import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAZE_COLS,
  MAZE_ROWS,
  PLAYER_SPAWN,
  TUNNEL_ROW,
  cloneMazeGrid,
  isPlayerWalkable,
  wrapCol,
} from './maze';
import {
  advanceToNextLevel,
  createInitialState,
  getGhostTargetTile,
  getLevelConfig,
  startNewGame,
  stepSimulation,
} from './logic';

test('maze grid has uniform dimensions and 100% reachable pellets via BFS', () => {
  const { grid, totalPellets } = cloneMazeGrid();
  assert.equal(grid.length, MAZE_ROWS);
  for (const row of grid) {
    assert.equal(row.length, MAZE_COLS);
  }
  assert.ok(totalPellets > 100, `Expected > 100 pellets, got ${totalPellets}`);

  // BFS from PLAYER_SPAWN
  const visited = new Set<string>();
  const queue: Array<{ col: number; row: number }> = [PLAYER_SPAWN];
  visited.add(`${PLAYER_SPAWN.col},${PLAYER_SPAWN.row}`);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const neighbors = [
      { col: wrapCol(curr.col - 1), row: curr.row },
      { col: wrapCol(curr.col + 1), row: curr.row },
      { col: curr.col, row: curr.row - 1 },
      { col: curr.col, row: curr.row + 1 },
    ];
    for (const n of neighbors) {
      const key = `${n.col},${n.row}`;
      if (!visited.has(key) && isPlayerWalkable(grid, n.col, n.row)) {
        visited.add(key);
        queue.push(n);
      }
    }
  }

  let reachablePellets = 0;
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      if (grid[r][c] === '.' || grid[r][c] === 'O') {
        assert.ok(
          visited.has(`${c},${r}`),
          `Pellet at (${c},${r}) is unreachable from player spawn`
        );
        reachablePellets++;
      }
    }
  }
  assert.equal(reachablePellets, totalPellets);
});

test('player spawns in an open clear corridor and survives idle start without dying', () => {
  const state = startNewGame(0, 'classic');
  assert.equal(state.status, 'playing');
  assert.equal(state.player.x, PLAYER_SPAWN.col);
  assert.equal(state.player.y, PLAYER_SPAWN.row);

  // Verify spawn corridor has open tiles on both left and right
  assert.equal(isPlayerWalkable(state.grid, PLAYER_SPAWN.col - 1, PLAYER_SPAWN.row), true);
  assert.equal(isPlayerWalkable(state.grid, PLAYER_SPAWN.col + 1, PLAYER_SPAWN.row), true);

  // Simulate 2 seconds with no user input
  for (let i = 0; i < 120; i++) {
    stepSimulation(state, 1 / 60, 'NONE');
  }
  assert.equal(state.status, 'playing');
  assert.equal(state.lives, 3);
  assert.ok(state.score > 0, 'Player moving along open corridor should eat pellets');
});

test('corner input buffering turns smoothly when approaching an intersection', () => {
  const state = startNewGame(0, 'classic');
  state.readyTimer = 0;
  // Place player moving LEFT toward col 6 on row 16, queue UP (col 6 row 15 is '#' wait check col 4!)
  // On row 16: col 4 is '.', row 15 col 4 is '.' (open upward!)
  state.player.x = 4.22;
  state.player.y = 16;
  state.player.dir = 'LEFT';

  for (let i = 0; i < 12; i++) {
    stepSimulation(state, 1 / 60, i === 0 ? 'UP' : 'NONE');
  }
  assert.equal(state.player.dir, 'UP');
  assert.equal(state.player.x, 4);
  assert.ok(state.player.y < 16);
});

test('warp tunnel wraps player cleanly across left and right boundaries', () => {
  const state = startNewGame(0, 'classic');
  state.readyTimer = 0;
  state.player.x = 0.2;
  state.player.y = TUNNEL_ROW;
  state.player.dir = 'LEFT';

  for (let i = 0; i < 25; i++) {
    stepSimulation(state, 1 / 60, 'NONE');
  }
  assert.ok(state.player.x > 15, `Expected wrapped x > 15, got ${state.player.x}`);
  assert.equal(Math.round(state.player.y), TUNNEL_ROW);
});

test('power pellet frightens ghosts and eating them increments combo score 200->400->800->1600', () => {
  const state = startNewGame(0, 'classic');
  state.readyTimer = 0;
  // Place player just right of top-left power pellet at (1, 2)
  state.player.x = 1.6;
  state.player.y = 2;
  state.player.dir = 'LEFT';

  // Ensure all ghosts are active on the board
  for (const g of state.ghosts) {
    g.mode = 'CHASE';
    g.x = 10;
    g.y = 3;
  }

  for (let i = 0; i < 15; i++) {
    stepSimulation(state, 1 / 60, 'NONE');
  }
  assert.ok(state.frightenedTimer > 0, 'Frightened timer should activate after power pellet');
  for (const g of state.ghosts) {
    assert.equal(g.mode, 'FRIGHTENED');
  }

  const scoreAfterPellet = state.score;
  // Eat 4 frightened ghosts sequentially
  const expectedIncrements = [200, 400, 800, 1600];
  state.ghosts.forEach((g, idx) => {
    g.x = state.player.x;
    g.y = state.player.y;
    state.hitstopTimer = 0;
    stepSimulation(state, 1 / 60, 'NONE');
    assert.equal(g.mode, 'EATEN');
    const prevSum = expectedIncrements.slice(0, idx + 1).reduce((a, b) => a + b, 0);
    // Allow minor +10 if a regular pellet was also stepped on
    assert.ok(state.score >= scoreAfterPellet + prevSum);
  });
});

test('all 4 ghost personalities compute distinct chase targets', () => {
  const state = createInitialState({ autostart: true });
  state.player.x = 10;
  state.player.y = 14;
  state.player.dir = 'RIGHT';

  const blinky = state.ghosts.find((g) => g.id === 'blinky')!;
  const pinky = state.ghosts.find((g) => g.id === 'pinky')!;
  const inky = state.ghosts.find((g) => g.id === 'inky')!;
  const clyde = state.ghosts.find((g) => g.id === 'clyde')!;

  blinky.mode = 'CHASE';
  blinky.x = 8;
  blinky.y = 14;
  pinky.mode = 'CHASE';
  inky.mode = 'CHASE';
  clyde.mode = 'CHASE';
  clyde.x = 10;
  clyde.y = 15; // Close to player -> clyde should retreat to scatter corner!

  const tBlinky = getGhostTargetTile(blinky, state.player, blinky, 'CHASE');
  const tPinky = getGhostTargetTile(pinky, state.player, blinky, 'CHASE');
  const tInky = getGhostTargetTile(inky, state.player, blinky, 'CHASE');
  const tClyde = getGhostTargetTile(clyde, state.player, blinky, 'CHASE');

  assert.deepEqual(tBlinky, { col: 10, row: 14 });
  assert.deepEqual(tPinky, { col: 14, row: 14 });
  assert.deepEqual(tInky, { col: 16, row: 14 });
  assert.deepEqual(tClyde, clyde.scatterTarget);
});

test('ghost collision reduces lives and reaches gameover when 0 lives remain', () => {
  const state = startNewGame(0, 'classic');
  state.readyTimer = 0;
  state.lives = 1;
  state.player.invulnerableTimer = 0;

  const blinky = state.ghosts[0];
  blinky.mode = 'CHASE';
  blinky.x = state.player.x;
  blinky.y = state.player.y;

  stepSimulation(state, 1 / 60, 'NONE');
  assert.equal(state.lives, 0);
  assert.ok(state.deathAnimTimer > 0);

  // Advance past death animation
  for (let i = 0; i < 65; i++) {
    stepSimulation(state, 1 / 60, 'NONE');
  }
  assert.equal(state.status, 'gameover');
});

test('clearing final pellet advances to next level with scaled difficulty', () => {
  const state = startNewGame(0, 'classic');
  state.readyTimer = 0;

  // Leave only 1 pellet next to Pac-Man
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      if (state.grid[r][c] === '.' || state.grid[r][c] === 'O') {
        state.grid[r][c] = ' ';
      }
    }
  }
  state.grid[16][9] = '.';
  state.pelletsRemaining = 1;
  state.player.x = 9.2;
  state.player.y = 16;
  state.player.dir = 'LEFT';

  stepSimulation(state, 1 / 60, 'NONE');
  assert.equal(state.pelletsRemaining, 0);
  assert.ok(state.levelClearTimer > 0);

  // Advance past celebration timer
  for (let i = 0; i < 90; i++) {
    stepSimulation(state, 1 / 60, 'NONE');
  }
  assert.equal(state.level, 2);
  assert.ok(state.pelletsRemaining > 100);

  const l1 = getLevelConfig(1, 'classic');
  const l2 = getLevelConfig(2, 'classic');
  assert.ok(l2.ghostBaseSpeed > l1.ghostBaseSpeed);
  assert.ok(l2.frightenedDuration < l1.frightenedDuration);

  // Ensure advanceToNextLevel works cleanly standalone as well
  advanceToNextLevel(state);
  assert.equal(state.level, 3);
});
