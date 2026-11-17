import React from 'react';
import { DifficultyMode } from '../game/types';

interface TitleOverlayProps {
  highScore: number;
  difficulty: DifficultyMode;
  onSelectDifficulty: (mode: DifficultyMode) => void;
  onStart: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  highScore,
  difficulty,
  onSelectDifficulty,
  onStart,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col items-center justify-between px-4 py-4 sm:py-5 pointer-events-none"
      style={{ backgroundColor: 'rgba(5, 8, 16, 0.45)' }}
    >
      {/* Top safe spacer / quiet high score readout */}
      <div className="w-full max-w-xl flex items-center justify-center min-h-[24px]">
        {highScore > 0 && (
          <div className="text-xs font-medium tracking-wider text-[#94A3B8] uppercase">
            <span>Mejor puntuación</span>
            <span className="mx-2 text-[#475569]" aria-hidden="true">
              ·
            </span>
            <span className="font-mono-nums font-bold text-[#FACC15]">
              {Math.round(highScore).toLocaleString('es-ES')}
            </span>
          </div>
        )}
      </div>

      {/* Central focal title lockup */}
      <div
        className="pointer-events-auto w-full max-w-md rounded-2xl border border-[#2563EB]/45 px-6 py-7 sm:px-8 sm:py-8 text-center shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
        style={{ backgroundColor: 'rgba(8, 12, 24, 0.96)' }}
      >
        {/* Bespoke SVG Arcade Crest Emblem */}
        <div className="mx-auto mb-5 flex items-center justify-center">
          <svg
            viewBox="0 0 260 64"
            className="w-60 h-14 overflow-visible"
            role="img"
            aria-label="Emblema de Laberinto Arcade"
          >
            {/* Maze corridor lines */}
            <rect
              x="4"
              y="6"
              width="252"
              height="52"
              rx="12"
              fill="#0B1120"
              stroke="#2563EB"
              strokeWidth="2.5"
            />
            {/* Pac-Man icon */}
            <path
              d="M 48 32 L 62 22 A 16 16 0 1 0 62 42 Z"
              fill="#FACC15"
              stroke="#CA8A04"
              strokeWidth="1.5"
            />
            {/* Pellets */}
            <circle cx="82" cy="32" r="3" fill="#FDE68A" />
            <circle cx="98" cy="32" r="3" fill="#FDE68A" />
            <circle cx="114" cy="32" r="5" fill="#FEF08A" />
            {/* 4 Ghost silhouettes */}
            {[
              { cx: 142, fill: '#EF4444' },
              { cx: 170, fill: '#F472B6' },
              { cx: 198, fill: '#22D3EE' },
              { cx: 226, fill: '#FB923C' },
            ].map((g) => (
              <g key={g.cx} transform={`translate(${g.cx}, 32)`}>
                <path
                  d="M -10 10 L -10 -2 A 10 10 0 0 1 10 -2 L 10 10 L 5 6 L 0 10 L -5 6 Z"
                  fill={g.fill}
                />
                <circle cx="-3.5" cy="-2" r="2.3" fill="#FFFFFF" />
                <circle cx="3.5" cy="-2" r="2.3" fill="#FFFFFF" />
                <circle cx="-4.2" cy="-2" r="1.2" fill="#0F172A" />
                <circle cx="2.8" cy="-2" r="1.2" fill="#0F172A" />
              </g>
            ))}
          </svg>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC] leading-none">
          LABERINTO ARCADE
        </h1>
        <p className="mt-2.5 text-sm text-[#94A3B8] max-w-xs mx-auto">
          Limpia el tablero, esquiva a los cuatro fantasmas y aprovecha las esferas de poder.
        </p>

        {/* Speed / Mode Selector */}
        <div
          className="mt-6 inline-flex items-center gap-1 rounded-lg p-1 border border-[#1E293B]"
          style={{ backgroundColor: '#0F172A' }}
          role="group"
          aria-label="Modo de velocidad"
        >
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onSelectDifficulty('classic');
            }}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              difficulty === 'classic'
                ? 'bg-[#2563EB] text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Clásico
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onSelectDifficulty('turbo');
            }}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              difficulty === 'turbo'
                ? 'bg-[#2563EB] text-white'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Turbo
          </button>
        </div>

        {/* Primary CTA */}
        <div className="mt-6">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="w-full py-3 px-6 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] active:translate-y-px text-[#07090F] font-display font-bold text-lg tracking-wide transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15]"
          >
            Jugar
          </button>
        </div>
      </div>

      {/* Flat single-line control hint */}
      <p className="text-xs sm:text-sm text-[#94A3B8] font-medium tracking-wide text-center">
        Flechas / WASD Mover <span aria-hidden="true">·</span> P / Esc Pausar{' '}
        <span aria-hidden="true">·</span> M Silenciar
      </p>
    </div>
  );
};
