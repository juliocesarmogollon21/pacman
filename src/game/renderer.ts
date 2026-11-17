import { DIRECTION_VECTORS, MAZE_COLS, MAZE_ROWS, TUNNEL_ROW } from './maze';
import { BonusFruit, Direction, GameEvent, GameState, GhostEntity, TileType } from './types';

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const MAX_PARTICLES = 128;

export class MazeRenderer {
  private wallCache: HTMLCanvasElement | null = null;
  private cachedTileSize = 0;
  private cachedDpr = 0;
  private particles: PooledParticle[];
  private particleCursor = 0;
  private trauma = 0;

  constructor() {
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 2,
      color: '#FACC15',
    }));
  }

  public addShake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  public spawnBurst(tileX: number, tileY: number, color: string, count: number, speed = 3.6): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;

      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const mag = speed * (0.45 + Math.random() * 0.75);
      p.active = true;
      p.x = tileX;
      p.y = tileY;
      p.vx = Math.cos(angle) * mag;
      p.vy = Math.sin(angle) * mag;
      p.maxLife = 0.25 + Math.random() * 0.22;
      p.life = p.maxLife;
      p.size = 0.08 + Math.random() * 0.08;
      p.color = color;
    }
  }

  public handleEvents(events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.x === undefined || ev.y === undefined) continue;
      switch (ev.type) {
        case 'pellet':
          this.spawnBurst(ev.x, ev.y, '#FDE68A', 4, 2.1);
          break;
        case 'power':
          this.spawnBurst(ev.x, ev.y, '#FACC15', 14, 4.2);
          this.addShake(0.22);
          break;
        case 'ghost_eaten':
          this.spawnBurst(ev.x, ev.y, '#38BDF8', 18, 4.8);
          this.addShake(0.35);
          break;
        case 'fruit_eaten':
          this.spawnBurst(ev.x, ev.y, '#34D399', 14, 4.0);
          break;
        case 'player_hit':
          this.spawnBurst(ev.x, ev.y, '#FACC15', 22, 5.2);
          this.addShake(0.55);
          break;
      }
    }
  }

  public updateEffects(dt: number): void {
    this.trauma = Math.max(0, this.trauma - dt * 2.1);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
  }

  private ensureWallCache(grid: TileType[][], tileSize: number, dpr: number): HTMLCanvasElement {
    if (
      this.wallCache &&
      this.cachedTileSize === tileSize &&
      this.cachedDpr === dpr
    ) {
      return this.wallCache;
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(MAZE_COLS * tileSize * dpr);
    canvas.height = Math.ceil(MAZE_ROWS * tileSize * dpr);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);

    // Subtle dark cabinet grid background
    ctx.fillStyle = '#090D18';
    ctx.fillRect(0, 0, MAZE_COLS * tileSize, MAZE_ROWS * tileSize);

    const isWall = (c: number, r: number): boolean => {
      if (r < 0 || r >= MAZE_ROWS) return false;
      if (c < 0 || c >= MAZE_COLS) return r !== TUNNEL_ROW;
      return grid[r][c] === '#';
    };

    const rCorner = Math.max(3, tileSize * 0.24);

    // Layer 1: Dark cobalt wall body
    for (let r = 0; r < MAZE_ROWS; r++) {
      for (let c = 0; c < MAZE_COLS; c++) {
        if (!isWall(c, r)) continue;
        const x = c * tileSize;
        const y = r * tileSize;

        const up = isWall(c, r - 1);
        const down = isWall(c, r + 1);
        const left = isWall(c - 1, r);
        const right = isWall(c + 1, r);

        ctx.fillStyle = '#0F1C3A';
        ctx.beginPath();
        ctx.roundRect(
          x + (left ? 0 : 1.5),
          y + (up ? 0 : 1.5),
          tileSize - (left ? 0 : 1.5) - (right ? 0 : 1.5),
          tileSize - (up ? 0 : 1.5) - (down ? 0 : 1.5),
          [
            !up && !left ? rCorner : 0,
            !up && !right ? rCorner : 0,
            !down && !right ? rCorner : 0,
            !down && !left ? rCorner : 0,
          ]
        );
        ctx.fill();
      }
    }

    // Layer 2: Crisp arcade blue contour edges only where wall borders open space
    ctx.strokeStyle = '#3B82F6';
    ctx.lineWidth = Math.max(1.8, tileSize * 0.11);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const inset = tileSize * 0.14;
    for (let r = 0; r < MAZE_ROWS; r++) {
      for (let c = 0; c < MAZE_COLS; c++) {
        if (!isWall(c, r)) continue;
        const x = c * tileSize;
        const y = r * tileSize;

        const up = isWall(c, r - 1);
        const down = isWall(c, r + 1);
        const left = isWall(c - 1, r);
        const right = isWall(c + 1, r);

        ctx.beginPath();
        if (!up) {
          ctx.moveTo(x + (left ? 0 : inset), y + inset);
          ctx.lineTo(x + tileSize - (right ? 0 : inset), y + inset);
        }
        if (!down) {
          ctx.moveTo(x + (left ? 0 : inset), y + tileSize - inset);
          ctx.lineTo(x + tileSize - (right ? 0 : inset), y + tileSize - inset);
        }
        if (!left) {
          ctx.moveTo(x + inset, y + (up ? 0 : inset));
          ctx.lineTo(x + inset, y + tileSize - (down ? 0 : inset));
        }
        if (!right) {
          ctx.moveTo(x + tileSize - inset, y + (up ? 0 : inset));
          ctx.lineTo(x + tileSize - inset, y + tileSize - (down ? 0 : inset));
        }
        ctx.stroke();

        // Draw Ghost House pink energy door
        if (r > 0 && grid[r][c] === '-') {
          // Handled below
        }
      }
    }

    // Ghost house door line
    for (let r = 0; r < MAZE_ROWS; r++) {
      for (let c = 0; c < MAZE_COLS; c++) {
        if (grid[r][c] === '-') {
          const x = c * tileSize;
          const y = r * tileSize + tileSize * 0.5;
          ctx.strokeStyle = '#F472B6';
          ctx.lineWidth = Math.max(2.5, tileSize * 0.14);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + tileSize, y);
          ctx.stroke();
        }
      }
    }

    this.wallCache = canvas;
    this.cachedTileSize = tileSize;
    this.cachedDpr = dpr;
    return canvas;
  }

  public render(
    canvas: HTMLCanvasElement,
    state: GameState,
    viewportWidth: number,
    viewportHeight: number
  ): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const tileSize = Math.max(
      14,
      Math.floor(Math.min(viewportWidth / MAZE_COLS, viewportHeight / MAZE_ROWS))
    );
    const boardW = MAZE_COLS * tileSize;
    const boardH = MAZE_ROWS * tileSize;

    const targetW = Math.ceil(boardW * dpr);
    const targetH = Math.ceil(boardH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      canvas.style.width = `${boardW}px`;
      canvas.style.height = `${boardH}px`;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Apply decaying trauma camera shake
    if (this.trauma > 0.005) {
      const shake = this.trauma * this.trauma * tileSize * 0.28;
      ctx.translate((Math.random() * 2 - 1) * shake, (Math.random() * 2 - 1) * shake);
    }

    // 1. Blit pre-rendered maze walls
    const wallCanvas = this.ensureWallCache(state.grid, tileSize, dpr);
    ctx.drawImage(wallCanvas, 0, 0, boardW, boardH);

    // 2. Render Pellets & Power Pellets
    const pulse = 0.8 + 0.25 * Math.sin(state.elapsedTime * 7);
    const pelletRadius = Math.max(2, tileSize * 0.11);
    const powerRadius = Math.max(4.5, tileSize * 0.27 * pulse);

    ctx.fillStyle = '#FDE68A';
    for (let r = 0; r < MAZE_ROWS; r++) {
      for (let c = 0; c < MAZE_COLS; c++) {
        const tile = state.grid[r][c];
        if (tile === '.') {
          const cx = (c + 0.5) * tileSize;
          const cy = (r + 0.5) * tileSize;
          ctx.beginPath();
          ctx.arc(cx, cy, pelletRadius, 0, Math.PI * 2);
          ctx.fill();
        } else if (tile === 'O') {
          const cx = (c + 0.5) * tileSize;
          const cy = (r + 0.5) * tileSize;
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(cx, cy, powerRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(cx, cy, powerRadius * 0.62, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FDE68A';
        }
      }
    }

    // 3. Render Bonus Fruit
    if (state.fruit.active) {
      this.drawFruit(ctx, state.fruit, tileSize, state.elapsedTime);
    }

    // 4. Render Player (Pac-Man)
    if (state.status !== 'gameover') {
      this.drawPlayer(ctx, state, tileSize);
    }

    // 5. Render Ghosts (hidden during death dissolve finale for clarity)
    if (state.deathAnimTimer <= 0.35) {
      for (const ghost of state.ghosts) {
        this.drawGhost(ctx, ghost, state, tileSize);
      }
    }

    // 6. Render Pooled Particles
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc((p.x + 0.5) * tileSize, (p.y + 0.5) * tileSize, p.size * tileSize, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 7. Render Floating Score Popups
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.max(11, Math.round(tileSize * 0.48))}px "JetBrains Mono", monospace`;
    for (const pop of state.popups) {
      const alpha = Math.min(1, pop.timer / (pop.maxTimer * 0.5));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#07090F';
      ctx.fillText(pop.text, (pop.x + 0.5) * tileSize + 1, (pop.y + 0.5) * tileSize + 1);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, (pop.x + 0.5) * tileSize, (pop.y + 0.5) * tileSize);
    }
    ctx.globalAlpha = 1;

    // 8. Diegetic "LISTO!" or "NIVEL SUPERADO!" banner right inside maze center
    if (state.status === 'playing' && state.readyTimer > 0) {
      this.drawCenterBanner(ctx, '¡LISTO!', '#FACC15', boardW, tileSize);
    } else if (state.status === 'playing' && state.levelClearTimer > 0) {
      this.drawCenterBanner(ctx, '¡NIVEL SUPERADO!', '#34D399', boardW, tileSize);
    }

    ctx.restore();
  }

  private drawCenterBanner(
    ctx: CanvasRenderingContext2D,
    label: string,
    color: string,
    boardW: number,
    tileSize: number
  ): void {
    const cy = 12.5 * tileSize;
    ctx.save();
    ctx.font = `700 ${Math.max(14, Math.round(tileSize * 0.68))}px "Chakra Petch", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#07090F';
    ctx.strokeText(label, boardW / 2, cy);
    ctx.fillStyle = color;
    ctx.fillText(label, boardW / 2, cy);
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, state: GameState, tileSize: number): void {
    const p = state.player;
    const cx = (p.x + 0.5) * tileSize;
    const cy = (p.y + 0.5) * tileSize;
    const radius = tileSize * 0.44;

    // Blink briefly when invulnerable after respawn
    if (p.invulnerableTimer > 0 && Math.floor(p.invulnerableTimer * 16) % 2 === 0) {
      return;
    }

    let angleOffset = 0;
    switch (p.dir) {
      case 'RIGHT':
        angleOffset = 0;
        break;
      case 'DOWN':
        angleOffset = Math.PI / 2;
        break;
      case 'LEFT':
        angleOffset = Math.PI;
        break;
      case 'UP':
        angleOffset = -Math.PI / 2;
        break;
    }

    ctx.save();
    ctx.translate(cx, cy);

    if (state.deathAnimTimer > 0) {
      const progress = 1 - state.deathAnimTimer / 0.85;
      const openAngle = Math.min(Math.PI, 0.25 + progress * Math.PI * 0.9);
      const scale = Math.max(0.05, 1 - progress * 0.65);
      ctx.scale(scale, scale);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, openAngle, Math.PI * 2 - openAngle);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    ctx.rotate(angleOffset);
    ctx.scale(p.squashX, p.squashY);

    // Distance-synced smooth mouth aperture
    const chomp = 0.08 + Math.abs(Math.sin(p.mouthPhase * Math.PI)) * 0.68;

    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, chomp, Math.PI * 2 - chomp);
    ctx.closePath();
    ctx.fill();

    // Subtle crisp dark outline for arcade silhouette clarity
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = Math.max(1, tileSize * 0.045);
    ctx.stroke();

    ctx.restore();
  }

  private drawGhost(
    ctx: CanvasRenderingContext2D,
    ghost: GhostEntity,
    state: GameState,
    tileSize: number
  ): void {
    const cx = (ghost.x + 0.5) * tileSize;
    const cy = (ghost.y + 0.5) * tileSize;
    const r = tileSize * 0.43;

    const isFrightened = ghost.mode === 'FRIGHTENED';
    const isEaten = ghost.mode === 'EATEN';
    const isBlinking =
      isFrightened &&
      state.frightenedTimer < 2.2 &&
      Math.floor(state.frightenedTimer * 10) % 2 === 0;

    ctx.save();
    ctx.translate(cx, cy);

    if (!isEaten) {
      const bodyColor = isFrightened ? (isBlinking ? '#F8FAFC' : '#2563EB') : ghost.color;
      ctx.fillStyle = bodyColor;

      // Classic ghost dome + animated 3-wave bottom skirt
      const wavePhase = state.elapsedTime * 10 + (ghost.id === 'blinky' ? 0 : 1.5);
      const bottomY = r * 0.92;

      ctx.beginPath();
      ctx.arc(0, -r * 0.12, r, Math.PI, 0, false);
      ctx.lineTo(r, bottomY);

      const feet = 3;
      const footW = (r * 2) / feet;
      for (let i = 0; i < feet; i++) {
        const rightEdge = r - i * footW;
        const leftEdge = rightEdge - footW;
        const midX = (rightEdge + leftEdge) / 2;
        const waveOffset = Math.sin(wavePhase + i * 1.4) * (r * 0.16);
        ctx.quadraticCurveTo(midX, bottomY - r * 0.34 + waveOffset, leftEdge, bottomY);
      }

      ctx.closePath();
      ctx.fill();
    }

    if (isFrightened) {
      // Frightened expressive eyes & zigzag mouth
      const faceColor = isBlinking ? '#EF4444' : '#FDE68A';
      ctx.fillStyle = faceColor;
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.15, r * 0.14, 0, Math.PI * 2);
      ctx.arc(r * 0.32, -r * 0.15, r * 0.14, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = faceColor;
      ctx.lineWidth = Math.max(1.2, tileSize * 0.06);
      ctx.beginPath();
      const zigY = r * 0.28;
      ctx.moveTo(-r * 0.5, zigY);
      ctx.lineTo(-r * 0.25, zigY - r * 0.14);
      ctx.lineTo(0, zigY);
      ctx.lineTo(r * 0.25, zigY - r * 0.14);
      ctx.lineTo(r * 0.5, zigY);
      ctx.stroke();
    } else {
      // Normal or Eaten directional eyes
      const eyeOffsetX = r * 0.34;
      const eyeY = -r * 0.16;
      const eyeRadius = r * 0.26;
      const pupilRadius = r * 0.13;

      const lookVec = this.dirToOffset(ghost.dir);
      const px = lookVec.dx * r * 0.11;
      const py = lookVec.dy * r * 0.11;

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(-eyeOffsetX, eyeY, eyeRadius * 0.9, eyeRadius * 1.08, 0, 0, Math.PI * 2);
      ctx.ellipse(eyeOffsetX, eyeY, eyeRadius * 0.9, eyeRadius * 1.08, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-eyeOffsetX + px, eyeY + py, pupilRadius, 0, Math.PI * 2);
      ctx.arc(eyeOffsetX + px, eyeY + py, pupilRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawFruit(
    ctx: CanvasRenderingContext2D,
    fruit: BonusFruit,
    tileSize: number,
    elapsedTime: number
  ): void {
    const cx = (fruit.col + 0.5) * tileSize;
    const cy = (fruit.row + 0.5) * tileSize + Math.sin(elapsedTime * 5) * tileSize * 0.06;
    const r = tileSize * 0.26;

    ctx.save();
    ctx.translate(cx, cy);

    // Stem
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = Math.max(1.5, tileSize * 0.07);
    ctx.beginPath();
    ctx.moveTo(-r * 0.35, 0);
    ctx.quadraticCurveTo(0, -r * 1.5, r * 0.45, -r * 1.2);
    ctx.stroke();

    if (fruit.type === 'cherry') {
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(-r * 0.45, r * 0.3, r * 0.58, 0, Math.PI * 2);
      ctx.arc(r * 0.45, r * 0.42, r * 0.58, 0, Math.PI * 2);
      ctx.fill();
    } else if (fruit.type === 'orange') {
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.arc(0, r * 0.15, r * 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (fruit.type === 'melon') {
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(0, r * 0.15, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(0, r * 0.15, r * 0.88, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private dirToOffset(dir: Direction): { dx: number; dy: number } {
    return DIRECTION_VECTORS[dir] ?? { dx: 0, dy: 0 };
  }
}
