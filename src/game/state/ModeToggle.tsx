'use client';

import React from 'react';
import { Crosshair, Compass } from 'lucide-react';
import { useGame } from './GameContext';

interface ModeToggleProps {
  className?: string;
}

export const ModeToggle: React.FC<ModeToggleProps> = ({ className = '' }) => {
  const { mode, setMode } = useGame();

  return (
    <div
      className={`inline-flex items-center p-1 rounded-xl bg-slate-950/90 border border-slate-700/80 backdrop-blur-xl shadow-xl ${className}`}
      role="group"
      aria-label="Application Mode Toggle"
    >
      <button
        type="button"
        onClick={() => setMode('game')}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
          mode === 'game'
            ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/25'
            : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
        }`}
      >
        <Crosshair className="w-3.5 h-3.5" />
        <span>Game Mode</span>
      </button>

      <button
        type="button"
        onClick={() => setMode('explorer')}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
          mode === 'explorer'
            ? 'bg-blue-500 text-white shadow-md shadow-blue-500/25'
            : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
        }`}
      >
        <Compass className="w-3.5 h-3.5" />
        <span>Explorer Mode</span>
      </button>
    </div>
  );
};
