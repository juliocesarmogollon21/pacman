import React from 'react';
import { Direction, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onTouchDirection: (dir: Direction) => void;
}

const MAX_LIVES_PIPS = 3;

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onTogglePause,
  onRestart,
  onTouchDirection,
}) => {
  const isPowerActive = hud.frightenedTimer > 0;
  const powerPct =
    hud.frightenedDuration > 0
      ? Math.max(0, Math.min(100, (hud.frightenedTimer / hud.frightenedDuration) * 100))
      : 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-3">
      {/* Top Perimeter HUD Bar */}
      <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Left Readouts: Score & High Score */}
        <div
          className="flex items-center gap-2.5 sm:gap-6 px-2.5 sm:px-3.5 py-1.5 rounded-xl border border-[#1E293B]"
          style={{ backgroundColor: 'rgba(10, 15, 30, 0.92)' }}
        >
          <div>
            <div className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-widest text-[#94A3B8]">
              Puntos
            </div>
            <div
              data-testid="hud-score"
              className="font-mono-nums text-base sm:text-xl font-bold text-[#F8FAFC] leading-tight"
            >
              {hud.score.toLocaleString('es-ES')}
            </div>
          </div>

          <div className="h-6 w-px bg-[#1E293B]" aria-hidden="true" />

          <div>
            <div className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-widest text-[#94A3B8]">
              Récord
            </div>
            <div
              data-testid="hud-highscore"
              className="font-mono-nums text-base sm:text-xl font-bold text-[#FACC15] leading-tight"
            >
              {hud.highScore.toLocaleString('es-ES')}
            </div>
          </div>
        </div>

        {/* Center Status: Level, Power Timer or Pellets */}
        <div
          className="hidden sm:flex items-center gap-5 px-4 py-1.5 rounded-xl border border-[#1E293B]"
          style={{ backgroundColor: 'rgba(10, 15, 30, 0.92)' }}
        >
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-widest text-[#94A3B8]">
              Nivel
            </div>
            <div
              data-testid="hud-level"
              className="font-mono-nums text-lg font-bold text-[#F8FAFC] leading-tight"
            >
              {hud.level}
            </div>
          </div>

          <div className="h-6 w-px bg-[#1E293B]" aria-hidden="true" />

          <div>
            <div className="text-[10px] font-semibold uppercase tracking-widest text-[#94A3B8]">
              {isPowerActive ? 'Poder activo' : 'Puntos restantes'}
            </div>
            {isPowerActive ? (
              <div className="flex items-center gap-2 mt-1">
                <div className="w-20 h-2 rounded-full bg-[#1E293B] overflow-hidden">
                  <div
                    className="h-full bg-[#38BDF8]"
                    style={{ width: `${powerPct}%` }}
                  />
                </div>
                <span className="font-mono-nums text-xs font-bold text-[#38BDF8]">
                  {hud.frightenedTimer.toFixed(1)}s
                </span>
              </div>
            ) : (
              <div className="font-mono-nums text-lg font-bold text-[#93C5FD] leading-tight">
                {hud.pelletsRemaining}
              </div>
            )}
          </div>
        </div>

        {/* Right Cluster: Lives SVG Pips + Utility Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Lives Pips */}
          <div
            className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2 rounded-xl border border-[#1E293B]"
            style={{ backgroundColor: 'rgba(10, 15, 30, 0.92)' }}
            aria-label={`Vidas restantes: ${hud.lives}`}
          >
            <span className="hidden sm:inline text-[10px] font-semibold uppercase tracking-widest text-[#94A3B8] mr-1">
              Vidas
            </span>
            <div className="flex items-center gap-1 sm:gap-1.5" data-testid="hud-lives">
              {Array.from({ length: MAX_LIVES_PIPS }).map((_, idx) => {
                const filled = idx < hud.lives;
                return (
                  <svg
                    key={idx}
                    viewBox="0 0 24 24"
                    className="w-4 h-4 sm:w-5 sm:h-5"
                    aria-hidden="true"
                  >
                    {filled ? (
                      <path
                        d="M 12 12 L 20 7 A 9.5 9.5 0 1 0 20 17 Z"
                        fill="#FACC15"
                        stroke="#CA8A04"
                        strokeWidth="1.2"
                      />
                    ) : (
                      <circle
                        cx="12"
                        cy="12"
                        r="8"
                        fill="none"
                        stroke="#334155"
                        strokeWidth="1.8"
                        strokeDasharray="3 2"
                      />
                    )}
                  </svg>
                );
              })}
            </div>
          </div>

          {/* Utility Icon Buttons */}
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Activar sonido (M)' : 'Silenciar sonido (M)'}
              title={muted ? 'Activar sonido (M)' : 'Silenciar sonido (M)'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border border-[#1E293B] text-[#E2E8F0] hover:border-[#3B82F6] hover:text-white transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(10, 15, 30, 0.88)' }}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill={muted ? 'none' : 'currentColor'} fillOpacity="0.2" />
                {muted ? (
                  <>
                    <line x1="22" y1="9" x2="16" y2="15" />
                    <line x1="16" y1="9" x2="22" y2="15" />
                  </>
                ) : (
                  <>
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </>
                )}
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pausar juego (P)"
              title="Pausar juego (P)"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border border-[#1E293B] text-[#E2E8F0] hover:border-[#3B82F6] hover:text-white transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(10, 15, 30, 0.88)' }}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Reiniciar partida (R)"
              title="Reiniciar partida (R)"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border border-[#1E293B] text-[#E2E8F0] hover:border-[#3B82F6] hover:text-white transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(10, 15, 30, 0.88)' }}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Touch D-Pad (hidden on desktop md+) */}
      <div className="md:hidden w-full flex items-end justify-between pointer-events-none pb-1">
        <div className="text-xs font-mono-nums text-[#94A3B8] px-2 py-1 rounded-lg bg-[#0A0F1E]/90 border border-[#1E293B]">
          Nv.{hud.level} · {hud.pelletsRemaining} pts
        </div>

        <div className="pointer-events-auto grid grid-cols-3 gap-1.5 w-36">
          <div />
          <button
            type="button"
            aria-label="Mover arriba"
            onPointerDown={() => onTouchDirection('UP')}
            className="h-11 rounded-lg border border-[#2563EB]/40 bg-[#0F172A]/95 text-[#F8FAFC] flex items-center justify-center active:bg-[#2563EB]"
          >
            ▲
          </button>
          <div />
          <button
            type="button"
            aria-label="Mover izquierda"
            onPointerDown={() => onTouchDirection('LEFT')}
            className="h-11 rounded-lg border border-[#2563EB]/40 bg-[#0F172A]/95 text-[#F8FAFC] flex items-center justify-center active:bg-[#2563EB]"
          >
            ◀
          </button>
          <button
            type="button"
            aria-label="Mover abajo"
            onPointerDown={() => onTouchDirection('DOWN')}
            className="h-11 rounded-lg border border-[#2563EB]/40 bg-[#0F172A]/95 text-[#F8FAFC] flex items-center justify-center active:bg-[#2563EB]"
          >
            ▼
          </button>
          <button
            type="button"
            aria-label="Mover derecha"
            onPointerDown={() => onTouchDirection('RIGHT')}
            className="h-11 rounded-lg border border-[#2563EB]/40 bg-[#0F172A]/95 text-[#F8FAFC] flex items-center justify-center active:bg-[#2563EB]"
          >
            ▶
          </button>
        </div>
      </div>
    </div>
  );
};
