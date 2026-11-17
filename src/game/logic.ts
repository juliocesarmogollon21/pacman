import {
  ALL_CARDINAL_DIRS,
  DIRECTION_VECTORS,
  FRUIT_SPAWN,
  GHOST_DOOR_EXIT,
  GHOST_HOUSE_CENTER,
  MAZE_COLS,
  MAZE_ROWS,
  OPPOSITE_DIR,
  PLAYER_SPAWN,
  TUNNEL_ROW,
  cloneMazeGrid,
  isGhostWalkable,
  isPlayerWalkable,
  isTunnelTile,
  wrapCol,
  wrapX,
} from './maze';
import {
  BonusFruit,
  DifficultyMode,
  Direction,
  GameState,
  GhostEntity,
  GhostId,
  HudSnapshot,
  TileCoord,
  TileType,
} from './types';

const FRUIT_TABLE: Array<{ type: BonusFruit['type']; points: number }> = [
  { type: 'cherry', points: 100 },
  { type: 'strawberry', points: 300 },
  { type: 'orange', points: 500 },
  { type: 'apple', points: 700 },
  { type: 'melon', points: 1000 },
];

const GHOST_COLORS: Record<GhostId, string> = {
  blinky: '#EF4444',
  pinky: '#F472B6',
  inky: '#22D3EE',
  clyde: '#FB923C',
};

const GHOST_NAMES: Record<GhostId, string> = {
  blinky: 'Rojo',
  pinky: 'Rosa',
  inky: 'Cian',
  clyde: 'Naranja',
};

const SCATTER_TARGETS: Record<GhostId, TileCoord> = {
  blinky: { col: MAZE_COLS - 2, row: 1 },
  pinky: { col: 1, row: 1 },
  inky: { col: MAZE_COLS - 2, row: MAZE_ROWS - 2 },
  clyde: { col: 1, row: MAZE_ROWS - 2 },
};

// Classic alternating Scatter / Chase wave durations (seconds)
const MODE_SCHEDULE: ReadonlyArray<{ mode: 'SCATTER' | 'CHASE'; duration: number }> = [
  { mode: 'SCATTER', duration: 7 },
  { mode: 'CHASE', duration: 20 },
  { mode: 'SCATTER', duration: 7 },
  { mode: 'CHASE', duration: 20 },
  { mode: 'SCATTER', duration: 5 },
  { mode: 'CHASE', duration: 20 },
  { mode: 'SCATTER', duration: 5 },
  { mode: 'CHASE', duration: 9999 },
];

export function getLevelConfig(level: number, difficulty: DifficultyMode) {
  const turboFactor = difficulty === 'turbo' ? 1.18 : 1.0;
  const lvlIndex = Math.max(0, level - 1);
  const playerSpeed = Math.min(8.4, 6.2 + lvlIndex * 0.22) * turboFactor;
  const ghostBaseSpeed = Math.min(8.1, 5.45 + lvlIndex * 0.28) * turboFactor;
  const frightenedDuration = Math.max(2.8, (7.5 - lvlIndex * 0.65) / (difficulty === 'turbo' ? 1.1 : 1));
  const scatterMultiplier = Math.max(0.55, 1 - lvlIndex * 0.08);
  const fruitInfo = FRUIT_TABLE[Math.min(FRUIT_TABLE.length - 1, lvlIndex)];

  return {
    playerSpeed,
    ghostBaseSpeed,
    frightenedDuration,
    scatterMultiplier,
    fruitInfo,
  };
}

function createInitialGhosts(level: number): GhostEntity[] {
  const releaseScale = Math.max(0.4, 1 - (level - 1) * 0.12);
  return [
    {
      id: 'blinky',
      name: GHOST_NAMES.blinky,
      color: GHOST_COLORS.blinky,
      x: GHOST_DOOR_EXIT.col,
      y: GHOST_DOOR_EXIT.row,
      dir: 'LEFT',
      mode: 'SCATTER',
      houseTimer: 0,
      scatterTarget: SCATTER_TARGETS.blinky,
      homeTile: { col: 10, row: 9 },
      eatenFlash: 0,
    },
    {
      id: 'pinky',
      name: GHOST_NAMES.pinky,
      color: GHOST_COLORS.pinky,
      x: 10,
      y: 9,
      dir: 'UP',
      mode: 'HOUSE',
      houseTimer: 0.4 * releaseScale,
      scatterTarget: SCATTER_TARGETS.pinky,
      homeTile: { col: 10, row: 9 },
      eatenFlash: 0,
    },
    {
      id: 'inky',
      name: GHOST_NAMES.inky,
      color: GHOST_COLORS.inky,
      x: 9,
      y: 9,
      dir: 'UP',
      mode: 'HOUSE',
      houseTimer: 2.4 * releaseScale,
      scatterTarget: SCATTER_TARGETS.inky,
      homeTile: { col: 9, row: 9 },
      eatenFlash: 0,
    },
    {
      id: 'clyde',
      name: GHOST_NAMES.clyde,
      color: GHOST_COLORS.clyde,
      x: 11,
      y: 9,
      dir: 'UP',
      mode: 'HOUSE',
      houseTimer: 4.5 * releaseScale,
      scatterTarget: SCATTER_TARGETS.clyde,
      homeTile: { col: 11, row: 9 },
      eatenFlash: 0,
    },
  ];
}

function createInitialPlayer() {
  return {
    x: PLAYER_SPAWN.col,
    y: PLAYER_SPAWN.row,
    dir: 'LEFT' as Direction, // Spawns in a 13-tile open horizontal corridor facing clear left
    queuedDir: 'NONE' as Direction,
    mouthPhase: 0.25,
    distanceMoved: 0,
    squashX: 1,
    squashY: 1,
    invulnerableTimer: 0,
  };
}

export function createInitialState(options?: {
  highScore?: number;
  difficulty?: DifficultyMode;
  autostart?: boolean;
}): GameState {
  const difficulty = options?.difficulty ?? 'classic';
  const highScore = options?.highScore ?? 0;
  const { grid, totalPellets } = cloneMazeGrid();
  const cfg = getLevelConfig(1, difficulty);

  return {
    status: options?.autostart ? 'playing' : 'title',
    difficulty,
    level: 1,
    score: 0,
    highScore,
    lives: 3,
    pelletsRemaining: totalPellets,
    totalPellets,
    pelletsEatenThisLevel: 0,
    grid,
    player: createInitialPlayer(),
    ghosts: createInitialGhosts(1),
    fruit: {
      active: false,
      type: cfg.fruitInfo.type,
      points: cfg.fruitInfo.points,
      col: FRUIT_SPAWN.col,
      row: FRUIT_SPAWN.row,
      timer: 0,
      spawnedAtPellets: 0,
    },
    frightenedTimer: 0,
    frightenedDuration: cfg.frightenedDuration,
    ghostCombo: 0,
    globalMode: 'SCATTER',
    modeTimer: MODE_SCHEDULE[0].duration,
    modeCycleIndex: 0,
    hitstopTimer: 0,
    deathAnimTimer: 0,
    levelClearTimer: 0,
    readyTimer: options?.autostart ? 0.65 : 0,
    elapsedTime: 0,
    popups: [],
    nextPopupId: 1,
    ghostsEatenTotal: 0,
    fruitsEatenTotal: 0,
    events: [],
  };
}

export function startNewGame(
  prevHighScore: number,
  difficulty: DifficultyMode = 'classic'
): GameState {
  const next = createInitialState({
    highScore: prevHighScore,
    difficulty,
    autostart: true,
  });
  next.readyTimer = 0.6;
  return next;
}

export function resetPositionsAfterDeath(state: GameState): void {
  state.player = createInitialPlayer();
  state.player.invulnerableTimer = 1.2;
  state.ghosts = createInitialGhosts(state.level);
  state.frightenedTimer = 0;
  state.ghostCombo = 0;
  state.globalMode = 'SCATTER';
  state.modeCycleIndex = 0;
  const cfg = getLevelConfig(state.level, state.difficulty);
  state.modeTimer = MODE_SCHEDULE[0].duration * cfg.scatterMultiplier;
  state.readyTimer = 0.85;
}

export function advanceToNextLevel(state: GameState): void {
  state.level += 1;
  const { grid, totalPellets } = cloneMazeGrid();
  const cfg = getLevelConfig(state.level, state.difficulty);

  state.grid = grid;
  state.totalPellets = totalPellets;
  state.pelletsRemaining = totalPellets;
  state.pelletsEatenThisLevel = 0;
  state.player = createInitialPlayer();
  state.ghosts = createInitialGhosts(state.level);
  state.frightenedTimer = 0;
  state.frightenedDuration = cfg.frightenedDuration;
  state.ghostCombo = 0;
  state.globalMode = 'SCATTER';
  state.modeCycleIndex = 0;
  state.modeTimer = MODE_SCHEDULE[0].duration * cfg.scatterMultiplier;
  state.levelClearTimer = 0;
  state.readyTimer = 0.9;
  state.fruit = {
    active: false,
    type: cfg.fruitInfo.type,
    points: cfg.fruitInfo.points,
    col: FRUIT_SPAWN.col,
    row: FRUIT_SPAWN.row,
    timer: 0,
    spawnedAtPellets: 0,
  };
}

export function getGhostTargetTile(
  ghost: GhostEntity,
  player: GameState['player'],
  blinky: GhostEntity | undefined,
  globalMode: 'SCATTER' | 'CHASE'
): TileCoord {
  if (ghost.mode === 'EATEN') {
    return GHOST_HOUSE_CENTER;
  }
  if (ghost.mode === 'EXITING') {
    return GHOST_DOOR_EXIT;
  }
  if (ghost.mode === 'SCATTER' || globalMode === 'SCATTER') {
    if (ghost.mode !== 'CHASE') {
      return ghost.scatterTarget;
    }
  }

  const pCol = wrapCol(Math.round(player.x));
  const pRow = Math.round(player.y);
  const pVec = DIRECTION_VECTORS[player.dir];

  switch (ghost.id) {
    case 'blinky':
      // Direct chaser: targets Pac-Man's exact tile
      return { col: pCol, row: pRow };

    case 'pinky':
      // Ambusher: targets 4 tiles ahead of Pac-Man
      return {
        col: pCol + pVec.dx * 4,
        row: pRow + pVec.dy * 4,
      };

    case 'inky': {
      // Flanker: doubles the vector from Blinky to 2 tiles ahead of Pac-Man
      const pivotCol = pCol + pVec.dx * 2;
      const pivotRow = pRow + pVec.dy * 2;
      const bCol = blinky ? Math.round(blinky.x) : pCol;
      const bRow = blinky ? Math.round(blinky.y) : pRow;
      return {
        col: pivotCol + (pivotCol - bCol),
        row: pivotRow + (pivotRow - bRow),
      };
    }

    case 'clyde': {
      // Shy runner: chases when far (> 8 tiles), retreats to scatter corner when close
      const dx = pCol - ghost.x;
      const dy = pRow - ghost.y;
      const distSq = dx * dx + dy * dy;
      if (distSq > 64) {
        return { col: pCol, row: pRow };
      }
      return ghost.scatterTarget;
    }
  }
}

function chooseGhostDirectionAtTile(
  ghost: GhostEntity,
  col: number,
  row: number,
  target: TileCoord,
  grid: TileType[][],
  rng: () => number
): Direction {
  const canUseDoor = ghost.mode === 'EXITING' || ghost.mode === 'EATEN';
  const reverse = OPPOSITE_DIR[ghost.dir];

  const validDirs: Direction[] = [];
  for (const d of ALL_CARDINAL_DIRS) {
    if (d === reverse) continue;
    const { dx, dy } = DIRECTION_VECTORS[d];
    if (isGhostWalkable(grid, col + dx, row + dy, canUseDoor)) {
      validDirs.push(d);
    }
  }

  if (validDirs.length === 0) {
    // Dead-end fallback: allow reverse if walkable
    const { dx, dy } = DIRECTION_VECTORS[reverse];
    if (reverse !== 'NONE' && isGhostWalkable(grid, col + dx, row + dy, canUseDoor)) {
      return reverse;
    }
    return ghost.dir;
  }

  if (ghost.mode === 'FRIGHTENED') {
    const idx = Math.floor(rng() * validDirs.length) % validDirs.length;
    return validDirs[idx];
  }

  let bestDir = validDirs[0];
  let bestDist = Infinity;
  for (const d of validDirs) {
    const { dx, dy } = DIRECTION_VECTORS[d];
    const nextCol = col + dx;
    const nextRow = row + dy;
    const dist = (nextCol - target.col) ** 2 + (nextRow - target.row) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      bestDir = d;
    }
  }
  return bestDir;
}

function stepPlayer(state: GameState, dt: number, speed: number, inputDir: Direction): void {
  const p = state.player;
  if (inputDir !== 'NONE') {
    p.queuedDir = inputDir;
  }

  if (p.invulnerableTimer > 0) {
    p.invulnerableTimer = Math.max(0, p.invulnerableTimer - dt);
  }

  // Smoothly recover squash & stretch back to (1, 1)
  const squashRecover = Math.min(1, dt * 14);
  p.squashX += (1 - p.squashX) * squashRecover;
  p.squashY += (1 - p.squashY) * squashRecover;

  // Immediate 180-degree reversal on open corridors
  if (p.queuedDir !== 'NONE' && p.queuedDir === OPPOSITE_DIR[p.dir]) {
    p.dir = p.queuedDir;
    p.queuedDir = 'NONE';
  }

  // If stopped, try starting in queuedDir immediately
  if (p.dir === 'NONE' && p.queuedDir !== 'NONE') {
    const cCol = wrapCol(Math.round(p.x));
    const cRow = Math.round(p.y);
    const qv = DIRECTION_VECTORS[p.queuedDir];
    if (isPlayerWalkable(state.grid, cCol + qv.dx, cRow + qv.dy)) {
      p.x = cCol;
      p.y = cRow;
      p.dir = p.queuedDir;
      p.queuedDir = 'NONE';
    }
  }

  let remainingDist = speed * dt;
  let safety = 0;

  while (remainingDist > 1e-6 && p.dir !== 'NONE' && safety < 4) {
    safety++;
    const col = wrapCol(Math.round(p.x));
    const row = Math.round(p.y);
    const vec = DIRECTION_VECTORS[p.dir];

    // Check if queued perpendicular turn can snap at current tile center
    if (p.queuedDir !== 'NONE' && p.queuedDir !== p.dir) {
      const qv = DIRECTION_VECTORS[p.queuedDir];
      if (isPlayerWalkable(state.grid, col + qv.dx, row + qv.dy)) {
        const distToCenter =
          vec.dx !== 0 ? (col - p.x) * vec.dx : (row - p.y) * vec.dy;

        // Allow generous corner-cutting window around tile center
        if (Math.abs(p.x - col) <= 0.36 && Math.abs(p.y - row) <= 0.36) {
          if (distToCenter <= remainingDist && distToCenter >= -0.36) {
            const consumed = Math.max(0, distToCenter);
            p.x = col;
            p.y = row;
            p.dir = p.queuedDir;
            p.queuedDir = 'NONE';
            p.squashX = qv.dx !== 0 ? 1.14 : 0.88;
            p.squashY = qv.dy !== 0 ? 1.14 : 0.88;
            p.distanceMoved += consumed;
            remainingDist -= consumed;
            continue;
          }
        }
      }
    }

    // Check forward tile walkability
    const nextCol = col + vec.dx;
    const nextRow = row + vec.dy;
    const canMoveForward = isPlayerWalkable(state.grid, nextCol, nextRow);

    if (!canMoveForward) {
      const distToCenter =
        vec.dx !== 0 ? (col - p.x) * vec.dx : (row - p.y) * vec.dy;
      if (distToCenter > 0) {
        const move = Math.min(remainingDist, distToCenter);
        p.x += vec.dx * move;
        p.y += vec.dy * move;
        p.distanceMoved += move;
        remainingDist -= move;
      }
      // Snap cleanly to tile center if blocked ahead
      if (Math.abs(p.x - col) < 0.02) p.x = col;
      if (Math.abs(p.y - row) < 0.02) p.y = row;

      // Try queued direction at this wall stop
      if (p.queuedDir !== 'NONE') {
        const qv = DIRECTION_VECTORS[p.queuedDir];
        if (isPlayerWalkable(state.grid, col + qv.dx, row + qv.dy)) {
          p.x = col;
          p.y = row;
          p.dir = p.queuedDir;
          p.queuedDir = 'NONE';
          continue;
        }
      }
      break;
    }

    // Move freely toward next tile center (or up to remainingDist)
    const step = Math.min(remainingDist, 0.45);
    p.x = wrapX(p.x + vec.dx * step);
    p.y += vec.dy * step;
    p.distanceMoved += step;
    remainingDist -= step;
  }

  // Distance-synced mouth chomp cycle
  p.mouthPhase = (p.distanceMoved * 2.2) % 1;
}

function stepGhost(
  ghost: GhostEntity,
  state: GameState,
  dt: number,
  baseSpeed: number,
  rng: () => number
): void {
  if (ghost.eatenFlash > 0) {
    ghost.eatenFlash = Math.max(0, ghost.eatenFlash - dt);
  }

  if (ghost.mode === 'HOUSE') {
    ghost.houseTimer -= dt;
    // Gentle vertical bob inside the ghost house
    ghost.y = 9 + Math.sin(state.elapsedTime * 5 + ghost.homeTile.col) * 0.18;
    if (ghost.houseTimer <= 0) {
      ghost.mode = 'EXITING';
      ghost.x = ghost.homeTile.col;
      ghost.y = 9;
      ghost.dir = 'UP';
    }
    return;
  }

  if (ghost.mode === 'EXITING') {
    const exitSpeed = baseSpeed * 0.72;
    const step = exitSpeed * dt;
    // First align horizontally to col 10, then move up to row 7
    const dxToCenter = GHOST_DOOR_EXIT.col - ghost.x;
    if (Math.abs(dxToCenter) > 0.04) {
      const moveX = Math.sign(dxToCenter) * Math.min(step, Math.abs(dxToCenter));
      ghost.x += moveX;
      ghost.dir = dxToCenter > 0 ? 'RIGHT' : 'LEFT';
      return;
    }
    ghost.x = GHOST_DOOR_EXIT.col;
    const dyToExit = GHOST_DOOR_EXIT.row - ghost.y;
    if (Math.abs(dyToExit) > 0.04) {
      const moveY = Math.sign(dyToExit) * Math.min(step, Math.abs(dyToExit));
      ghost.y += moveY;
      ghost.dir = 'UP';
      return;
    }
    ghost.x = GHOST_DOOR_EXIT.col;
    ghost.y = GHOST_DOOR_EXIT.row;
    ghost.mode = state.frightenedTimer > 0 ? 'FRIGHTENED' : state.globalMode;
    ghost.dir = ghost.id === 'pinky' || ghost.id === 'clyde' ? 'RIGHT' : 'LEFT';
    return;
  }

  let speedMult = 1.0;
  if (ghost.mode === 'FRIGHTENED') {
    speedMult = 0.56;
  } else if (ghost.mode === 'EATEN') {
    speedMult = 1.85;
  } else if (isTunnelTile(Math.round(ghost.x), Math.round(ghost.y))) {
    speedMult = 0.55;
  }

  const blinky = state.ghosts.find((g) => g.id === 'blinky');
  let remaining = baseSpeed * speedMult * dt;
  let guard = 0;

  while (remaining > 1e-6 && guard < 4) {
    guard++;
    const vec = DIRECTION_VECTORS[ghost.dir];
    const col = wrapCol(Math.round(ghost.x));
    const row = Math.round(ghost.y);

    // If eaten and reached ghost house door, enter house to revive
    if (ghost.mode === 'EATEN') {
      const distHouse =
        Math.hypot(ghost.x - GHOST_HOUSE_CENTER.col, ghost.y - GHOST_HOUSE_CENTER.row);
      if (distHouse < 0.25) {
        ghost.x = GHOST_HOUSE_CENTER.col;
        ghost.y = GHOST_HOUSE_CENTER.row;
        ghost.mode = 'EXITING';
        ghost.dir = 'UP';
        return;
      }
    }

    // Determine distance to the next tile center ahead along current direction
    const offset = vec.dx !== 0 ? (col - ghost.x) * vec.dx : (row - ghost.y) * vec.dy;

    if (offset > 1e-5) {
      // Moving toward tile center `(col, row)`
      const move = Math.min(remaining, offset);
      ghost.x = wrapX(ghost.x + vec.dx * move);
      ghost.y += vec.dy * move;
      remaining -= move;

      if (Math.abs(move - offset) < 1e-5) {
        // Exactly arrived at tile center `(col, row)`: choose next direction
        ghost.x = col;
        ghost.y = row;
        const target = getGhostTargetTile(ghost, state.player, blinky, state.globalMode);
        ghost.dir = chooseGhostDirectionAtTile(ghost, col, row, target, state.grid, rng);
      }
    } else {
      // At or past tile center: if very close to center, pick direction; otherwise step toward next tile
      if (Math.abs(ghost.x - col) < 1e-4 && Math.abs(ghost.y - row) < 1e-4) {
        ghost.x = col;
        ghost.y = row;
        const target = getGhostTargetTile(ghost, state.player, blinky, state.globalMode);
        ghost.dir = chooseGhostDirectionAtTile(ghost, col, row, target, state.grid, rng);
      }
      const newVec = DIRECTION_VECTORS[ghost.dir];
      const step = Math.min(remaining, 0.45);
      ghost.x = wrapX(ghost.x + newVec.dx * step);
      ghost.y += newVec.dy * step;
      remaining -= step;
    }
  }
}

function addPopup(state: GameState, x: number, y: number, text: string, color: string): void {
  state.popups.push({
    id: state.nextPopupId++,
    x,
    y,
    text,
    color,
    timer: 0.9,
    maxTimer: 0.9,
  });
}

function awardScore(state: GameState, pts: number): void {
  state.score += pts;
  if (state.score > state.highScore) {
    state.highScore = state.score;
  }
}

export function stepSimulation(
  state: GameState,
  rawDt: number,
  inputDir: Direction = 'NONE',
  rng: () => number = Math.random
): void {
  const dt = Math.min(rawDt, 0.05);
  state.events = [];

  if (state.status !== 'playing') {
    return;
  }

  // Update floating popups in real dt
  for (let i = state.popups.length - 1; i >= 0; i--) {
    state.popups[i].timer -= dt;
    state.popups[i].y -= dt * 0.7;
    if (state.popups[i].timer <= 0) {
      state.popups.splice(i, 1);
    }
  }

  // Sim-level hitstop freeze (e.g., on eating a ghost)
  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  // Ready countdown before entities move
  if (state.readyTimer > 0) {
    state.readyTimer = Math.max(0, state.readyTimer - dt);
    return;
  }

  // Death transition beat
  if (state.deathAnimTimer > 0) {
    state.deathAnimTimer = Math.max(0, state.deathAnimTimer - dt);
    if (state.deathAnimTimer <= 0) {
      if (state.lives <= 0) {
        state.status = 'gameover';
        state.events.push({ type: 'game_over' });
      } else {
        resetPositionsAfterDeath(state);
      }
    }
    return;
  }

  // Level clear celebration beat
  if (state.levelClearTimer > 0) {
    state.levelClearTimer = Math.max(0, state.levelClearTimer - dt);
    if (state.levelClearTimer <= 0) {
      advanceToNextLevel(state);
    }
    return;
  }

  state.elapsedTime += dt;
  const cfg = getLevelConfig(state.level, state.difficulty);

  // Update Scatter / Chase schedule when not frightened
  if (state.frightenedTimer > 0) {
    state.frightenedTimer = Math.max(0, state.frightenedTimer - dt);
    if (state.frightenedTimer <= 0) {
      state.ghostCombo = 0;
      for (const g of state.ghosts) {
        if (g.mode === 'FRIGHTENED') {
          g.mode = state.globalMode;
        }
      }
    }
  } else {
    state.modeTimer -= dt;
    if (state.modeTimer <= 0 && state.modeCycleIndex < MODE_SCHEDULE.length - 1) {
      state.modeCycleIndex += 1;
      const nextPhase = MODE_SCHEDULE[state.modeCycleIndex];
      const prevMode = state.globalMode;
      state.globalMode = nextPhase.mode;
      state.modeTimer =
        nextPhase.mode === 'SCATTER'
          ? nextPhase.duration * cfg.scatterMultiplier
          : nextPhase.duration;

      if (prevMode !== state.globalMode) {
        for (const g of state.ghosts) {
          if (g.mode === 'SCATTER' || g.mode === 'CHASE') {
            g.mode = state.globalMode;
            // Classic Pac-Man mode shift triggers a clean direction reversal
            const rev = OPPOSITE_DIR[g.dir];
            const col = wrapCol(Math.round(g.x));
            const row = Math.round(g.y);
            const rv = DIRECTION_VECTORS[rev];
            if (isGhostWalkable(state.grid, col + rv.dx, row + rv.dy, false)) {
              g.dir = rev;
            }
          }
        }
      }
    }
  }

  // Step Player
  stepPlayer(state, dt, cfg.playerSpeed, inputDir);

  // Check Pellet / Power Pellet consumption at player's tile
  const pCol = wrapCol(Math.round(state.player.x));
  const pRow = Math.round(state.player.y);
  if (pRow >= 0 && pRow < MAZE_ROWS) {
    const tile = state.grid[pRow][pCol];
    if (tile === '.' || tile === 'O') {
      const distToTile = Math.hypot(
        wrapX(state.player.x) - pCol,
        state.player.y - pRow
      );
      if (distToTile < 0.45) {
        state.grid[pRow][pCol] = ' ';
        state.pelletsRemaining -= 1;
        state.pelletsEatenThisLevel += 1;

        if (tile === '.') {
          awardScore(state, 10);
          state.events.push({
            type: 'pellet',
            x: pCol,
            y: pRow,
            color: '#FDE68A',
            points: 10,
          });
        } else {
          // Power pellet!
          awardScore(state, 50);
          state.frightenedTimer = cfg.frightenedDuration;
          state.frightenedDuration = cfg.frightenedDuration;
          state.ghostCombo = 0;
          state.player.squashX = 1.2;
          state.player.squashY = 1.2;
          addPopup(state, pCol, pRow - 0.3, '+50', '#FACC15');
          state.events.push({
            type: 'power',
            x: pCol,
            y: pRow,
            color: '#FACC15',
            points: 50,
          });

          for (const g of state.ghosts) {
            if (g.mode === 'SCATTER' || g.mode === 'CHASE' || g.mode === 'FRIGHTENED') {
              g.mode = 'FRIGHTENED';
              const rev = OPPOSITE_DIR[g.dir];
              const gCol = wrapCol(Math.round(g.x));
              const gRow = Math.round(g.y);
              const rv = DIRECTION_VECTORS[rev];
              if (isGhostWalkable(state.grid, gCol + rv.dx, gRow + rv.dy, false)) {
                g.dir = rev;
              }
            }
          }
        }

        // Spawn bonus fruit at 45 and 110 pellets eaten
        if (
          !state.fruit.active &&
          (state.pelletsEatenThisLevel === 45 || state.pelletsEatenThisLevel === 110) &&
          state.fruit.spawnedAtPellets !== state.pelletsEatenThisLevel
        ) {
          state.fruit.active = true;
          state.fruit.timer = 10.0;
          state.fruit.spawnedAtPellets = state.pelletsEatenThisLevel;
        }

        // Check level clear
        if (state.pelletsRemaining <= 0) {
          state.levelClearTimer = 1.3;
          state.events.push({ type: 'level_clear' });
          return;
        }
      }
    }
  }

  // Update Bonus Fruit timer & collection
  if (state.fruit.active) {
    state.fruit.timer -= dt;
    const distFruit = Math.hypot(
      state.player.x - state.fruit.col,
      state.player.y - state.fruit.row
    );
    if (distFruit < 0.6) {
      const pts = state.fruit.points;
      awardScore(state, pts);
      state.fruitsEatenTotal += 1;
      state.fruit.active = false;
      addPopup(state, state.fruit.col, state.fruit.row - 0.3, `+${pts}`, '#34D399');
      state.events.push({
        type: 'fruit_eaten',
        x: state.fruit.col,
        y: state.fruit.row,
        color: '#34D399',
        points: pts,
      });
    } else if (state.fruit.timer <= 0) {
      state.fruit.active = false;
    }
  }

  // Step Ghosts
  for (const ghost of state.ghosts) {
    stepGhost(ghost, state, dt, cfg.ghostBaseSpeed, rng);
  }

  // Check Player <-> Ghost collisions
  for (const ghost of state.ghosts) {
    if (ghost.mode === 'HOUSE' || ghost.mode === 'EATEN') continue;

    // Account for horizontal tunnel proximity
    let dx = Math.abs(state.player.x - ghost.x);
    if (dx > MAZE_COLS / 2) {
      dx = MAZE_COLS - dx;
    }
    const dy = Math.abs(state.player.y - ghost.y);
    const dist = Math.hypot(dx, dy);

    if (dist < 0.62) {
      if (ghost.mode === 'FRIGHTENED') {
        ghost.mode = 'EATEN';
        ghost.eatenFlash = 0.25;
        state.ghostCombo += 1;
        const pts = 200 * Math.pow(2, Math.min(3, state.ghostCombo - 1));
        awardScore(state, pts);
        state.ghostsEatenTotal += 1;
        state.hitstopTimer = 0.055;
        addPopup(state, ghost.x, ghost.y - 0.35, `+${pts}`, '#38BDF8');
        state.events.push({
          type: 'ghost_eaten',
          x: ghost.x,
          y: ghost.y,
          color: '#38BDF8',
          points: pts,
          combo: state.ghostCombo,
        });
      } else if (state.player.invulnerableTimer <= 0) {
        // Player caught by ghost!
        state.lives = Math.max(0, state.lives - 1);
        state.deathAnimTimer = 0.85;
        state.hitstopTimer = 0.05;
        state.events.push({
          type: 'player_hit',
          x: state.player.x,
          y: state.player.y,
          color: '#FACC15',
        });
        break;
      }
    }
  }
}

export function stepAttractMode(state: GameState, rawDt: number): void {
  const dt = Math.min(rawDt, 0.05);
  state.elapsedTime += dt;

  // Move Pac-Man back and forth along row 16 cleanly for visual life on title screen
  const p = state.player;
  const speed = 4.6;
  const vec = DIRECTION_VECTORS[p.dir === 'NONE' ? 'LEFT' : p.dir];
  p.x += vec.dx * speed * dt;
  p.distanceMoved += speed * dt;
  p.mouthPhase = (p.distanceMoved * 2.2) % 1;

  if (p.x <= 4.5) {
    p.x = 4.5;
    p.dir = 'RIGHT';
  } else if (p.x >= 15.5) {
    p.x = 15.5;
    p.dir = 'LEFT';
  }

  // Step ghosts on scatter patrol around the maze
  const cfg = getLevelConfig(1, 'classic');
  for (const ghost of state.ghosts) {
    stepGhost(ghost, state, dt, cfg.ghostBaseSpeed * 0.82, Math.random);
  }
}

export function extractHudSnapshot(state: GameState, prevHighScoreOnStart: number): HudSnapshot {
  return {
    status: state.status,
    difficulty: state.difficulty,
    score: Math.round(state.score),
    highScore: Math.round(state.highScore),
    lives: state.lives,
    level: state.level,
    pelletsRemaining: state.pelletsRemaining,
    totalPellets: state.totalPellets,
    frightenedTimer: state.frightenedTimer,
    frightenedDuration: state.frightenedDuration,
    fruitActive: state.fruit.active,
    fruitType: state.fruit.type,
    readyTimer: state.readyTimer,
    ghostsEatenTotal: state.ghostsEatenTotal,
    fruitsEatenTotal: state.fruitsEatenTotal,
    elapsedTime: Math.round(state.elapsedTime),
    isNewRecord: state.score > 0 && state.score >= state.highScore && state.score > prevHighScoreOnStart,
  };
}
