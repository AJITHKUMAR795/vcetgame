'use client';

import React from 'react';
import { ArrowLeft, Monitor, RotateCcw, Sliders, Volume2 } from 'lucide-react';
import { useGame } from './GameContext';

interface SettingsPanelProps {
  onClose: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({ onClose }) => {
  const { settings, updateSettings, resetSettings } = useGame();

  return (
    <div className="pointer-events-auto max-w-md w-full rounded-2xl bg-slate-950/95 border border-slate-700/80 backdrop-blur-xl p-6 shadow-2xl space-y-5 text-left">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-emerald-400" />
          <h3 className="text-base font-extrabold text-white">Arena Settings</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>
      </div>

      {/* Mouse Sensitivity */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-200">Mouse Sensitivity</span>
          <span className="font-mono font-bold text-emerald-400">
            {settings.mouseSensitivity.toFixed(2)}x
          </span>
        </div>
        <input
          type="range"
          min={0.3}
          max={2.5}
          step={0.05}
          value={settings.mouseSensitivity}
          onChange={(e) =>
            updateSettings({ mouseSensitivity: Number(e.target.value) })
          }
          className="w-full accent-emerald-400 cursor-pointer"
        />
      </div>

      {/* Master Volume */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-bold text-slate-200">
            <Volume2 className="w-3.5 h-3.5 text-sky-400" />
            Master Volume
          </span>
          <span className="font-mono font-bold text-sky-400">
            {Math.round(settings.masterVolume * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={settings.masterVolume}
          onChange={(e) =>
            updateSettings({ masterVolume: Number(e.target.value) })
          }
          className="w-full accent-sky-400 cursor-pointer"
        />
      </div>

      {/* Field of View */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-200">Field of View (FOV)</span>
          <span className="font-mono font-bold text-amber-400">
            {settings.fov}°
          </span>
        </div>
        <input
          type="range"
          min={60}
          max={105}
          step={1}
          value={settings.fov}
          onChange={(e) => updateSettings({ fov: Number(e.target.value) })}
          className="w-full accent-amber-400 cursor-pointer"
        />
      </div>

      {/* Graphics Quality (Shadows & Pixel Ratio) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-bold text-slate-200">
            <Monitor className="w-3.5 h-3.5 text-purple-400" />
            Graphics Preset
          </span>
          <span className="text-[10px] text-slate-400">
            {settings.graphicsQuality === 'high'
              ? 'Shadows ON • HiDPI'
              : 'Shadows OFF • 1x DPR'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => updateSettings({ graphicsQuality: 'low' })}
            className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
              settings.graphicsQuality === 'low'
                ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            Low (Max FPS)
          </button>
          <button
            type="button"
            onClick={() => updateSettings({ graphicsQuality: 'high' })}
            className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
              settings.graphicsQuality === 'high'
                ? 'bg-sky-500 text-slate-950 border-sky-300'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            High (Shadows)
          </button>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between pt-2 border-t border-slate-800">
        <button
          type="button"
          onClick={resetSettings}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold border border-slate-800 transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Defaults</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black transition"
        >
          Done
        </button>
      </div>
    </div>
  );
};
