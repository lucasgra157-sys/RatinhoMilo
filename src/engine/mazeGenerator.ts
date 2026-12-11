import { CrumbItem, HazardItem, HazardType, MazeCell, MazeLayoutId } from '../types/maze';

export interface GeneratedMaze {
  grid: MazeCell[][];
  path: [number, number][];
  crumbs: CrumbItem[];
  hazards: HazardItem[];
}

function createEmptyGrid(rows: number, cols: number): MazeCell[][] {
  const grid: MazeCell[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: MazeCell[] = [];
    for (let c = 0; c < cols; c++) {
      row.push({ n: true, e: true, s: true, w: true, visited: false });
    }
    grid.push(row);
  }
  return grid;
}

function carve(grid: MazeCell[][], r: number, c: number, dir: 'n' | 's' | 'e' | 'w', nr: number, nc: number) {
  if (dir === 'n') {
    grid[r][c].n = false;
    grid[nr][nc].s = false;
  } else if (dir === 's') {
    grid[r][c].s = false;
    grid[nr][nc].n = false;
  } else if (dir === 'w') {
    grid[r][c].w = false;
    grid[nr][nc].e = false;
  } else if (dir === 'e') {
    grid[r][c].e = false;
    grid[nr][nc].w = false;
  }
}

function getUnvisitedNeighbors(grid: MazeCell[][], r: number, c: number, rows: number, cols: number) {
  const opts: Array<{ dir: 'n' | 's' | 'e' | 'w'; nr: number; nc: number }> = [];
  if (r > 0 && !grid[r - 1][c].visited) opts.push({ dir: 'n', nr: r - 1, nc: c });
  if (r < rows - 1 && !grid[r + 1][c].visited) opts.push({ dir: 's', nr: r + 1, nc: c });
  if (c > 0 && !grid[r][c - 1].visited) opts.push({ dir: 'w', nr: r, nc: c - 1 });
  if (c < cols - 1 && !grid[r][c + 1].visited) opts.push({ dir: 'e', nr: r, nc: c + 1 });
  return opts;
}

function generateDFS(rows: number, cols: number): MazeCell[][] {
  const grid = createEmptyGrid(rows, cols);
  const stack: [number, number][] = [[0, 0]];
  grid[0][0].visited = true;

  while (stack.length > 0) {
    const [r, c] = stack[stack.length - 1];
    const opts = getUnvisitedNeighbors(grid, r, c, rows, cols);
    if (opts.length === 0) {
      stack.pop();
      continue;
    }
    const pick = opts[(Math.random() * opts.length) | 0];
    carve(grid, r, c, pick.dir, pick.nr, pick.nc);
    grid[pick.nr][pick.nc].visited = true;
    stack.push([pick.nr, pick.nc]);
  }
  return grid;
}

function generatePrim(rows: number, cols: number): MazeCell[][] {
  const grid = createEmptyGrid(rows, cols);
  const active: [number, number][] = [[0, 0]];
  grid[0][0].visited = true;

  while (active.length > 0) {
    // Pick biased toward recent or random to create dense branching
    const idx = Math.random() < 0.45 ? active.length - 1 : (Math.random() * active.length) | 0;
    const [r, c] = active[idx];
    const opts = getUnvisitedNeighbors(grid, r, c, rows, cols);
    if (opts.length === 0) {
      active.splice(idx, 1);
      continue;
    }
    const pick = opts[(Math.random() * opts.length) | 0];
    carve(grid, r, c, pick.dir, pick.nr, pick.nc);
    grid[pick.nr][pick.nc].visited = true;
    active.push([pick.nr, pick.nc]);
  }
  return grid;
}

function generateSpiralBiased(rows: number, cols: number): MazeCell[][] {
  const grid = createEmptyGrid(rows, cols);
  const stack: Array<{ r: number; c: number; lastDir: string | null }> = [{ r: 0, c: 0, lastDir: null }];
  grid[0][0].visited = true;

  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const opts = getUnvisitedNeighbors(grid, cur.r, cur.c, rows, cols);
    if (opts.length === 0) {
      stack.pop();
      continue;
    }
    // 72% chance to keep walking in the same direction for sweeping corridors
    let pick = opts[(Math.random() * opts.length) | 0];
    if (cur.lastDir && Math.random() < 0.72) {
      const same = opts.find((o) => o.dir === cur.lastDir);
      if (same) pick = same;
    }
    carve(grid, cur.r, cur.c, pick.dir, pick.nr, pick.nc);
    grid[pick.nr][pick.nc].visited = true;
    stack.push({ r: pick.nr, c: pick.nc, lastDir: pick.dir });
  }
  return grid;
}

function generateBraided(rows: number, cols: number): MazeCell[][] {
  const grid = generateDFS(rows, cols);
  // Open ~22% of dead-ends into loops for multi-path exploration feel
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      const wallCount = (cell.n ? 1 : 0) + (cell.s ? 1 : 0) + (cell.e ? 1 : 0) + (cell.w ? 1 : 0);
      if (wallCount === 3 && Math.random() < 0.35) {
        const candidates: Array<{ dir: 'n' | 's' | 'e' | 'w'; nr: number; nc: number }> = [];
        if (r > 0 && cell.n) candidates.push({ dir: 'n', nr: r - 1, nc: c });
        if (r < rows - 1 && cell.s) candidates.push({ dir: 's', nr: r + 1, nc: c });
        if (c > 0 && cell.w) candidates.push({ dir: 'w', nr: r, nc: c - 1 });
        if (c < cols - 1 && cell.e) candidates.push({ dir: 'e', nr: r, nc: c + 1 });
        if (candidates.length > 0) {
          const pick = candidates[(Math.random() * candidates.length) | 0];
          carve(grid, r, c, pick.dir, pick.nr, pick.nc);
        }
      }
    }
  }
  return grid;
}

export function solveMazeBFS(grid: MazeCell[][], rows: number, cols: number): [number, number][] {
  const prev = new Map<string, [number, number] | null>();
  const q: [number, number][] = [[0, 0]];
  let head = 0;
  const seen = new Set<string>(['0,0']);
  prev.set('0,0', null);

  while (head < q.length) {
    const [r, c] = q[head++];
    if (r === rows - 1 && c === cols - 1) break;
    const cell = grid[r][c];
    const moves: [number, number][] = [];
    if (!cell.n) moves.push([r - 1, c]);
    if (!cell.s) moves.push([r + 1, c]);
    if (!cell.w) moves.push([r, c - 1]);
    if (!cell.e) moves.push([r, c + 1]);

    for (const [nr, nc] of moves) {
      const key = `${nr},${nc}`;
      if (!seen.has(key)) {
        seen.add(key);
        prev.set(key, [r, c]);
        q.push([nr, nc]);
      }
    }
  }

  const path: [number, number][] = [];
  let cur: [number, number] | null = [rows - 1, cols - 1];
  while (cur) {
    path.unshift(cur);
    cur = prev.get(`${cur[0]},${cur[1]}`) ?? null;
  }
  return path;
}

function placeCrumbs(path: [number, number][]): CrumbItem[] {
  const crumbs: CrumbItem[] = [];
  if (path.length < 4) return crumbs;
  const targetCount = path.length > 150 ? 55 : 8;
  const step = Math.max(3, Math.floor(path.length / targetCount));
  for (let i = 2; i < path.length - 1; i += step) {
    const [row, col] = path[i];
    crumbs.push({
      row,
      col,
      collectedAt: null,
      type: i % 2 === 0 ? 'crumb' : 'star',
    });
  }
  return crumbs;
}

function placeHazards(
  grid: MazeCell[][],
  rows: number,
  cols: number,
  path: [number, number][]
): HazardItem[] {
  const pathSet = new Set<string>(path.map(([r, c]) => `${r},${c}`));
  const used = new Set<string>();
  const hazards: HazardItem[] = [];
  const types: HazardType[] = [
    'cat_paw',
    'poison',
    'green_cheese',
    'mousetrap',
    'spikes',
    'bomb',
  ];

  const computeOpenAngle = (r: number, c: number): number => {
    const cell = grid[r][c];
    if (!cell.e) return 0;
    if (!cell.s) return Math.PI / 2;
    if (!cell.w) return Math.PI;
    if (!cell.n) return -Math.PI / 2;
    return 0;
  };

  let typeIdx = 0;
  const pushHazard = (r: number, c: number) => {
    const key = `${r},${c}`;
    if (pathSet.has(key) || used.has(key)) return;
    used.add(key);
    const type = types[typeIdx % types.length];
    typeIdx++;
    hazards.push({
      row: r,
      col: c,
      type,
      phase: Math.random() * Math.PI * 2,
      angle: computeOpenAngle(r, c),
    });
  };

  // 1. Prioritize wrong-turn branches directly visible from Milo's path
  for (const [r, c] of path) {
    const cell = grid[r][c];
    const neighbors: [number, number][] = [];
    if (!cell.n && r > 0) neighbors.push([r - 1, c]);
    if (!cell.s && r < rows - 1) neighbors.push([r + 1, c]);
    if (!cell.w && c > 0) neighbors.push([r, c - 1]);
    if (!cell.e && c < cols - 1) neighbors.push([r, c + 1]);

    for (const [nr, nc] of neighbors) {
      if (!pathSet.has(`${nr},${nc}`) && Math.random() < 0.72) {
        pushHazard(nr, nc);
      }
    }
  }

  // 2. Also populate off-path dead-ends across the labyrinth
  const deadEndChance = rows * cols > 1000 ? 0.25 : 0.45;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (pathSet.has(`${r},${c}`) || used.has(`${r},${c}`)) continue;
      const cell = grid[r][c];
      const wallCount = (cell.n ? 1 : 0) + (cell.s ? 1 : 0) + (cell.e ? 1 : 0) + (cell.w ? 1 : 0);
      if (wallCount === 3 && Math.random() < deadEndChance) {
        pushHazard(r, c);
      }
    }
  }

  return hazards;
}

export function generateMazeScenario(rows: number, cols: number, layoutMode: MazeLayoutId): GeneratedMaze {
  let grid: MazeCell[][];
  if (layoutMode === 'prim') {
    grid = generatePrim(rows, cols);
  } else if (layoutMode === 'spiral') {
    grid = generateSpiralBiased(rows, cols);
  } else if (layoutMode === 'braid') {
    grid = generateBraided(rows, cols);
  } else {
    grid = generateDFS(rows, cols);
  }

  const path = solveMazeBFS(grid, rows, cols);
  const crumbs = placeCrumbs(path);
  const hazards = placeHazards(grid, rows, cols, path);
  return { grid, path, crumbs, hazards };
}
