import React from 'react';
import { HudSnapshot } from '../game/types';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  hud,
  onResume,
  onRestart,
  onReturnTitle,
}) => {
  if (hud.status !== 'paused' && hud.status !== 'gameover') {
    return null;
  }

  const isPaused = hud.status === 'paused';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(5, 8, 16, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[#2563EB]/45 p-6 sm:p-7 text-center shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
        style={{ backgroundColor: '#0B1020' }}
      >
        <h2
          id="modal-title"
          className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]"
        >
          {isPaused ? 'Juego en Pausa' : hud.isNewRecord ? '¡Nuevo Récord!' : 'Juego Terminado'}
        </h2>

        <p className="mt-1.5 text-sm text-[#94A3B8]">
          {isPaused
            ? 'Tómate un respiro antes de volver al laberinto.'
            : `Alcanzaste el nivel ${hud.level} en modo ${hud.difficulty === 'turbo' ? 'Turbo' : 'Clásico'}.`}
        </p>

        {/* Stat Tiles */}
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] px-2.5 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Puntos
            </div>
            <div className="mt-0.5 font-mono-nums text-base sm:text-lg font-bold text-[#F8FAFC]">
              {hud.score.toLocaleString('es-ES')}
            </div>
          </div>

          <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] px-2.5 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Récord
            </div>
            <div className="mt-0.5 font-mono-nums text-base sm:text-lg font-bold text-[#FACC15]">
              {hud.highScore.toLocaleString('es-ES')}
            </div>
          </div>

          <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] px-2.5 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              {isPaused ? 'Nivel' : 'Fantasmas'}
            </div>
            <div className="mt-0.5 font-mono-nums text-base sm:text-lg font-bold text-[#38BDF8]">
              {isPaused ? hud.level : hud.ghostsEatenTotal}
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="mt-6 flex flex-col gap-2.5">
          {isPaused ? (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onResume();
              }}
              className="w-full py-3 px-5 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#07090F] font-display font-bold text-base tracking-wide transition-colors cursor-pointer whitespace-nowrap"
            >
              Reanudar
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-full py-3 px-5 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#07090F] font-display font-bold text-base tracking-wide transition-colors cursor-pointer whitespace-nowrap"
            >
              Jugar de nuevo
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            {isPaused && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="py-2.5 px-4 rounded-xl border border-[#334155] bg-[#111827] hover:border-[#3B82F6] text-[#E2E8F0] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Reiniciar
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onReturnTitle();
              }}
              className={`${
                isPaused ? '' : 'col-span-2'
              } py-2.5 px-4 rounded-xl border border-[#334155] bg-[#111827] hover:border-[#3B82F6] text-[#E2E8F0] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap`}
            >
              Volver al inicio
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
