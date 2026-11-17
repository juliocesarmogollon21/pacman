export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'NONE';

export type GameStatus = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type DifficultyMode = 'classic' | 'turbo';

export type GhostId = 'blinky' | 'pinky' | 'inky' | 'clyde';

export type GhostMode = 'HOUSE' | 'EXITING' | 'SCATTER' | 'CHASE' | 'FRIGHTENED' | 'EATEN';

export type TileType = '#' | '.' | 'O' | ' ' | '-' | 'G' | 'P' | 'F';

export interface Vec2 {
  x: number;
  y: number;
}

export interface TileCoord {
  col: number;
  row: number;
}

export interface GhostEntity {
  id: GhostId;
  name: string;
  color: string;
  x: number;
  y: number;
  dir: Direction;
  mode: GhostMode;
  houseTimer: number;
  scatterTarget: TileCoord;
  homeTile: TileCoord;
  eatenFlash: number;
}

export interface PlayerEntity {
  x: number;
  y: number;
  dir: Direction;
  queuedDir: Direction;
  mouthPhase: number;
  distanceMoved: number;
  squashX: number;
  squashY: number;
  invulnerableTimer: number;
}

export interface BonusFruit {
  active: boolean;
  type: 'cherry' | 'strawberry' | 'orange' | 'apple' | 'melon';
  points: number;
  col: number;
  row: number;
  timer: number;
  spawnedAtPellets: number;
}

export interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  timer: number;
  maxTimer: number;
}

export interface GameEvent {
  type:
    | 'pellet'
    | 'power'
    | 'ghost_eaten'
    | 'fruit_eaten'
    | 'player_hit'
    | 'level_clear'
    | 'game_over';
  x?: number;
  y?: number;
  color?: string;
  points?: number;
  combo?: number;
}

export interface GameState {
  status: GameStatus;
  difficulty: DifficultyMode;
  level: number;
  score: number;
  highScore: number;
  lives: number;
  pelletsRemaining: number;
  totalPellets: number;
  pelletsEatenThisLevel: number;
  grid: TileType[][];
  player: PlayerEntity;
  ghosts: GhostEntity[];
  fruit: BonusFruit;
  frightenedTimer: number;
  frightenedDuration: number;
  ghostCombo: number;
  globalMode: 'SCATTER' | 'CHASE';
  modeTimer: number;
  modeCycleIndex: number;
  hitstopTimer: number;
  deathAnimTimer: number;
  levelClearTimer: number;
  readyTimer: number;
  elapsedTime: number;
  popups: FloatingPopup[];
  nextPopupId: number;
  ghostsEatenTotal: number;
  fruitsEatenTotal: number;
  events: GameEvent[];
}

export interface HudSnapshot {
  status: GameStatus;
  difficulty: DifficultyMode;
  score: number;
  highScore: number;
  lives: number;
  level: number;
  pelletsRemaining: number;
  totalPellets: number;
  frightenedTimer: number;
  frightenedDuration: number;
  fruitActive: boolean;
  fruitType: BonusFruit['type'];
  readyTimer: number;
  ghostsEatenTotal: number;
  fruitsEatenTotal: number;
  elapsedTime: number;
  isNewRecord: boolean;
}
