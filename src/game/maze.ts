import { Direction, TileCoord, TileType } from './types';

export const MAZE_COLS = 21;
export const MAZE_ROWS = 22;
export const TUNNEL_ROW = 10;

const RAW_MAZE: readonly string[] = [
  '#####################', // 00
  '#.........#.........#', // 01
  '#O##.###..#..###.##O#', // 02
  '#...................#', // 03
  '#.##.#.#######.#.##.#', // 04
  '#....#....#....#....#', // 05
  '####.#.#######.#.####', // 06
  '####.#         #.####', // 07
  '####.# ###-### #.####', // 08
  '####.# #GGGGG# #.####', // 09
  '    .  #GGGGG#  .    ', // 10 (warp tunnel row)
  '####.# ####### #.####', // 11
  '####.#    F    #.####', // 12 (fruit spawn row)
  '####.#.#######.#.####', // 13
  '#.........#.........#', // 14
  '#.##.###..#..###.##.#', // 15
  '#O.#......P......#.O#', // 16 (Pac-Man spawn row)
  '##.#.#.##.#.##.#.#.##', // 17
  '#......#..#..#......#', // 18
  '#.######..#..######.#', // 19
  '#...................#', // 20
  '#####################', // 21
];

export const PLAYER_SPAWN: TileCoord = { col: 10, row: 16 };
export const FRUIT_SPAWN: TileCoord = { col: 10, row: 12 };
export const GHOST_DOOR_EXIT: TileCoord = { col: 10, row: 7 };
export const GHOST_HOUSE_CENTER: TileCoord = { col: 10, row: 9 };

export const DIRECTION_VECTORS: Record<Direction, { dx: number; dy: number }> = {
  UP: { dx: 0, dy: -1 },
  DOWN: { dx: 0, dy: 1 },
  LEFT: { dx: -1, dy: 0 },
  RIGHT: { dx: 1, dy: 0 },
  NONE: { dx: 0, dy: 0 },
};

export const OPPOSITE_DIR: Record<Direction, Direction> = {
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
  NONE: 'NONE',
};

export const ALL_CARDINAL_DIRS: readonly Direction[] = ['UP', 'LEFT', 'DOWN', 'RIGHT'];

export function cloneMazeGrid(): { grid: TileType[][]; totalPellets: number } {
  let totalPellets = 0;
  const grid: TileType[][] = RAW_MAZE.map((rowStr) => {
    const row = rowStr.split('') as TileType[];
    for (const tile of row) {
      if (tile === '.' || tile === 'O') {
        totalPellets++;
      }
    }
    return row;
  });
  return { grid, totalPellets };
}

export function wrapCol(col: number): number {
  if (col < 0) return MAZE_COLS - 1;
  if (col >= MAZE_COLS) return 0;
  return col;
}

export function wrapX(x: number): number {
  if (x < -0.5) return x + MAZE_COLS;
  if (x >= MAZE_COLS - 0.5) return x - MAZE_COLS;
  return x;
}

export function getTile(grid: TileType[][], col: number, row: number): TileType {
  if (row < 0 || row >= MAZE_ROWS) return '#';
  const wrapped = wrapCol(col);
  return grid[row][wrapped];
}

export function isPlayerWalkable(grid: TileType[][], col: number, row: number): boolean {
  if (row < 0 || row >= MAZE_ROWS) return false;
  if (col < 0 || col >= MAZE_COLS) {
    return row === TUNNEL_ROW;
  }
  const tile = grid[row][col];
  return tile !== '#' && tile !== '-' && tile !== 'G';
}

export function isGhostWalkable(
  grid: TileType[][],
  col: number,
  row: number,
  canUseDoor: boolean
): boolean {
  if (row < 0 || row >= MAZE_ROWS) return false;
  if (col < 0 || col >= MAZE_COLS) {
    return row === TUNNEL_ROW;
  }
  const tile = grid[row][col];
  if (tile === '#') return false;
  if (tile === '-') return canUseDoor;
  return true;
}

export function isTunnelTile(col: number, row: number): boolean {
  return row === TUNNEL_ROW && (col <= 2 || col >= MAZE_COLS - 3);
}
