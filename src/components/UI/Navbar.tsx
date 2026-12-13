'use client';

import React from 'react';
import { Sparkles, Footprints, Info, Sliders, Sun, Moon, RefreshCw } from 'lucide-react';
import { SearchBar } from '@/components/SearchBar/SearchBar';
import { Building } from '@/types/campus';
import { SolarState } from '@/utils/solarTime';

interface NavbarProps {
  buildings: Building[];
  solarState: SolarState;
  isSyncWithErode: boolean;
  onSelectBuilding: (id: string) => void;
  onOpenNavigation: (destinationId?: string) => void;
  onStartTour: () => void;
  onOpenAbout: () => void;
  onToggleTime: () => void;
  onResetToRealTimeSunlight: () => void;
  modeToggleSlot?: React.ReactNode;
}

export const Navbar: React.FC<NavbarProps> = ({
  buildings,
  solarState,
  isSyncWithErode,
  onSelectBuilding,
  onOpenNavigation,
  onStartTour,
  onOpenAbout,
  onToggleTime,
  onResetToRealTimeSunlight,
  modeToggleSlot,
}) => {
  return (
    <header className="fixed top-0 inset-x-0 z-30 pointer-events-none p-2.5 sm:p-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand Logo & College Title */}
        <div className="pointer-events-auto flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-slate-950/85 backdrop-blur-xl border border-slate-800/80 shadow-2xl">
          {/* Institutional Crest Shield */}
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-700 via-indigo-700 to-slate-900 border border-blue-400/30 flex items-center justify-center font-black text-white text-xs tracking-wider shadow-md">
            VCET
          </div>
          <div className="hidden lg:block">
            <h1 className="text-xs font-bold text-white tracking-wide leading-tight">
              Velalar College of Engineering & Technology
            </h1>
            <p className="text-[10px] text-slate-400 font-medium">
              3D Digital Twin • Erode, Tamil Nadu
            </p>
          </div>
        </div>

        {/* Central Search Bar */}
        <div className="pointer-events-auto flex-1 flex justify-center max-w-sm sm:max-w-md lg:max-w-lg">
          <SearchBar
            buildings={buildings}
            onSelectBuilding={onSelectBuilding}
            onOpenNavigation={onOpenNavigation}
          />
        </div>

        {/* Action Controls & Live Erode Clock */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          {modeToggleSlot}
          {/* Return to Real-Time Sunlight Button (shown when in manual scrub mode) */}
          {!isSyncWithErode && (
            <button
              onClick={onResetToRealTimeSunlight}
              title="Click to return to Live Erode Real-Time Sunlight View"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-amber-500 text-slate-950 hover:bg-amber-400 font-black text-xs shadow-lg shadow-amber-500/30 transition transform active:scale-95 animate-pulse"
            >
              <Sun className="w-3.5 h-3.5 text-slate-950" />
              <span className="hidden md:inline text-[11px]">Real-Time Sun</span>
            </button>
          )}

          {/* Live Erode Solar Time Badge */}
          <button
            onClick={onToggleTime}
            title="Erode Local Solar Time (Click to open time controller)"
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 text-xs font-bold backdrop-blur-md transition shadow-md group"
          >
            {solarState.isNight ? (
              <Moon className="w-3.5 h-3.5 text-sky-300 animate-pulse" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span className="hidden sm:inline font-mono text-[11px]">
              {solarState.formattedTime}
            </span>
          </button>

          {/* Virtual Campus Tour */}
          <button
            onClick={onStartTour}
            className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs shadow-lg transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tour</span>
          </button>

          {/* Directions Button */}
          <button
            onClick={() => onOpenNavigation()}
            className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-200 border border-slate-800 text-xs font-semibold backdrop-blur-md transition"
          >
            <Footprints className="w-3.5 h-3.5 text-blue-400" />
            <span>Directions</span>
          </button>

          {/* About / Attribution */}
          <button
            onClick={onOpenAbout}
            className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs backdrop-blur-md transition"
            title="Institutional Information"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
