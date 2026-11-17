import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { StatusModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import { ArcadeAudio } from './game/audio';
import {
  createInitialState,
  extractHudSnapshot,
  startNewGame,
  stepAttractMode,
  stepSimulation,
} from './game/logic';
import { MazeRenderer } from './game/renderer';
import { DifficultyMode, Direction, GameState, HudSnapshot } from './game/types';

const HIGHSCORE_KEY = 'laberinto_arcade_highscore';

function loadSavedHighScore(): number {
  try {
    const raw = window.localStorage.getItem(HIGHSCORE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(score: number): void {
  try {
    window.localStorage.setItem(HIGHSCORE_KEY, String(Math.round(score)));
  } catch {
    // Ignore storage quota errors
  }
}

function isAutostartEnabled(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const initialHighRef = useRef<number>(loadSavedHighScore());
  const autostartRef = useRef<boolean>(isAutostartEnabled());

  const stateRef = useRef<GameState>(
    createInitialState({
      highScore: initialHighRef.current,
      difficulty: 'classic',
      autostart: autostartRef.current,
    })
  );
  const rendererRef = useRef<MazeRenderer>(new MazeRenderer());
  const audioRef = useRef<ArcadeAudio>(new ArcadeAudio());

  const inputDirRef = useRef<Direction>('NONE');
  const heldDirsRef = useRef<Direction[]>([]);
  const prevHighOnStartRef = useRef<number>(initialHighRef.current);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastHudSignatureRef = useRef<string>('');

  const [hud, setHud] = useState<HudSnapshot>(() =>
    extractHudSnapshot(stateRef.current, prevHighOnStartRef.current)
  );
  const [muted, setMuted] = useState<boolean>(false);

  const syncBodyState = useCallback((status: GameState['status']) => {
    document.body.dataset.state = status === 'victory' ? 'gameover' : status;
  }, []);

  const syncHudIfChanged = useCallback(
    (force = false) => {
      const s = stateRef.current;
      const frightTenth = Math.ceil(s.frightenedTimer * 10);
      const sig = `${s.status}|${s.difficulty}|${s.score}|${s.highScore}|${s.lives}|${s.level}|${s.pelletsRemaining}|${frightTenth}|${s.fruit.active}|${s.readyTimer > 0}|${s.ghostsEatenTotal}`;

      if (force || sig !== lastHudSignatureRef.current) {
        lastHudSignatureRef.current = sig;
        syncBodyState(s.status);
        setHud(extractHudSnapshot(s, prevHighOnStartRef.current));
      }
    },
    [syncBodyState]
  );

  const handleStartGame = useCallback(() => {
    const currentHigh = Math.max(stateRef.current.highScore, loadSavedHighScore());
    prevHighOnStartRef.current = currentHigh;
    const diff = stateRef.current.difficulty;

    stateRef.current = startNewGame(currentHigh, diff);
    inputDirRef.current = 'NONE';
    heldDirsRef.current = [];

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    canvasRef.current?.focus();

    audioRef.current.unlock();
    audioRef.current.playStart();
    syncHudIfChanged(true);
  }, [syncHudIfChanged]);

  const handleSelectDifficulty = useCallback(
    (mode: DifficultyMode) => {
      stateRef.current.difficulty = mode;
      syncHudIfChanged(true);
    },
    [syncHudIfChanged]
  );

  const handleTogglePause = useCallback(() => {
    const s = stateRef.current;
    if (s.status === 'playing') {
      s.status = 'paused';
      heldDirsRef.current = [];
      inputDirRef.current = 'NONE';
      syncHudIfChanged(true);
    } else if (s.status === 'paused') {
      s.status = 'playing';
      canvasRef.current?.focus();
      syncHudIfChanged(true);
    }
  }, [syncHudIfChanged]);

  const handleReturnTitle = useCallback(() => {
    const best = Math.max(stateRef.current.highScore, loadSavedHighScore());
    saveHighScore(best);
    stateRef.current = createInitialState({
      highScore: best,
      difficulty: stateRef.current.difficulty,
      autostart: false,
    });
    inputDirRef.current = 'NONE';
    heldDirsRef.current = [];
    syncHudIfChanged(true);
  }, [syncHudIfChanged]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = audioRef.current.toggleMuted();
    setMuted(nextMuted);
  }, []);

  const handleTouchDirection = useCallback((dir: Direction) => {
    inputDirRef.current = dir;
  }, []);

  // Keep latest callbacks in refs for window event listeners & rAF loop
  const callbacksRef = useRef({
    handleStartGame,
    handleTogglePause,
    handleToggleMute,
    syncHudIfChanged,
  });
  callbacksRef.current = {
    handleStartGame,
    handleTogglePause,
    handleToggleMute,
    syncHudIfChanged,
  };

  // Mount simulation + Canvas2D loop once
  useEffect(() => {
    syncBodyState(stateRef.current.status);

    let rafId = 0;
    let lastTime = performance.now();
    let savedBest = initialHighRef.current;

    const tick = (now: number) => {
      const rawDt = Math.max(0, (now - lastTime) / 1000);
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      const state = stateRef.current;
      const renderer = rendererRef.current;

      if (state.status === 'title') {
        stepAttractMode(state, dt);
      } else if (state.status === 'playing') {
        const activeInput =
          heldDirsRef.current.length > 0
            ? heldDirsRef.current[heldDirsRef.current.length - 1]
            : inputDirRef.current;

        stepSimulation(state, dt, activeInput);
        inputDirRef.current = 'NONE';

        if (state.events.length > 0) {
          renderer.handleEvents(state.events);
          audioRef.current.handleEvents(state.events);
        }

        if (state.highScore > savedBest) {
          savedBest = state.highScore;
          saveHighScore(savedBest);
        }
      }

      renderer.updateEffects(dt);

      const canvas = canvasRef.current;
      const stage = stageRef.current;
      if (canvas && stage) {
        const rect = stage.getBoundingClientRect();
        const availW = Math.max(240, rect.width - 16);
        const availH = Math.max(240, rect.height - 16);
        if (state.status !== 'paused' || canvas.width === 0) {
          renderer.render(canvas, state, availW, availH);
        }
      }

      callbacksRef.current.syncHudIfChanged(false);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [syncBodyState]);

  // Unified Keyboard & Focus Hygiene Listeners
  useEffect(() => {
    const keyToDir = (code: string): Direction | null => {
      switch (code) {
        case 'ArrowUp':
        case 'KeyW':
          return 'UP';
        case 'ArrowDown':
        case 'KeyS':
          return 'DOWN';
        case 'ArrowLeft':
        case 'KeyA':
          return 'LEFT';
        case 'ArrowRight':
        case 'KeyD':
          return 'RIGHT';
        default:
          return null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const state = stateRef.current;
      const dir = keyToDir(e.code);

      if (dir) {
        e.preventDefault();
        if (state.status === 'playing') {
          inputDirRef.current = dir;
          if (!heldDirsRef.current.includes(dir)) {
            heldDirsRef.current.push(dir);
          }
        }
        return;
      }

      if (e.repeat) return;

      if (e.code === 'Enter' || e.code === 'Space') {
        if (state.status === 'title' || state.status === 'gameover') {
          e.preventDefault();
          callbacksRef.current.handleStartGame();
        }
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (state.status === 'playing' || state.status === 'paused') {
          e.preventDefault();
          callbacksRef.current.handleTogglePause();
        }
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        callbacksRef.current.handleToggleMute();
      } else if (e.code === 'KeyR') {
        if (state.status === 'playing' || state.status === 'paused' || state.status === 'gameover') {
          e.preventDefault();
          callbacksRef.current.handleStartGame();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const dir = keyToDir(e.code);
      if (dir) {
        heldDirsRef.current = heldDirsRef.current.filter((d) => d !== dir);
      }
    };

    const clearHeldInputs = () => {
      heldDirsRef.current = [];
      inputDirRef.current = 'NONE';
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        clearHeldInputs();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeldInputs);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeldInputs);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return (
    <main className="relative w-full h-full bg-[#07090F] overflow-hidden select-none flex flex-col">
      {/* Playfield Stage Container: reserves top margin for HUD & bottom margin on mobile for D-pad */}
      <div
        ref={stageRef}
        className={`relative flex-1 w-full h-full flex items-center justify-center px-2 ${
          hud.status === 'title' ? 'pt-10 pb-12' : 'pt-20 pb-36 md:pt-20 md:pb-4'
        }`}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) {
            touchStartRef.current = { x: t.clientX, y: t.clientY };
          }
        }}
        onTouchMove={(e) => {
          if (!touchStartRef.current || stateRef.current.status !== 'playing') return;
          const t = e.touches[0];
          if (!t) return;
          const dx = t.clientX - touchStartRef.current.x;
          const dy = t.clientY - touchStartRef.current.y;
          if (Math.hypot(dx, dy) > 22) {
            if (Math.abs(dx) > Math.abs(dy)) {
              inputDirRef.current = dx > 0 ? 'RIGHT' : 'LEFT';
            } else {
              inputDirRef.current = dy > 0 ? 'DOWN' : 'UP';
            }
            touchStartRef.current = { x: t.clientX, y: t.clientY };
          }
        }}
        onTouchEnd={() => {
          touchStartRef.current = null;
        }}
      >
        <canvas
          ref={canvasRef}
          tabIndex={0}
          data-testid="game-canvas"
          aria-label="Tablero de Laberinto Arcade"
          className="block rounded-lg shadow-[0_0_48px_rgba(37,99,235,0.16)] outline-none"
        />
      </div>

      {hud.status === 'title' && (
        <TitleOverlay
          highScore={hud.highScore}
          difficulty={hud.difficulty}
          onSelectDifficulty={handleSelectDifficulty}
          onStart={handleStartGame}
        />
      )}

      {hud.status !== 'title' && (
        <GameHud
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onRestart={handleStartGame}
          onTouchDirection={handleTouchDirection}
        />
      )}

      <StatusModal
        hud={hud}
        onResume={handleTogglePause}
        onRestart={handleStartGame}
        onReturnTitle={handleReturnTitle}
      />
    </main>
  );
}
