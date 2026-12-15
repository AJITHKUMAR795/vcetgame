'use client';

import React, { useState } from 'react';
import { Bot, Crosshair, Play, Shield, Swords, Users, Zap } from 'lucide-react';
import { useGame } from './GameContext';
import { ModeToggle } from './ModeToggle';
import { GameModeType, PreferredTeamOption } from '../types';

export const LobbyOverlay: React.FC = () => {
  const { lobbyOptions, joinMatch, isColliderReady, isTouchDevice } = useGame();

  const [playerName, setPlayerName] = useState(lobbyOptions.playerName);
  const [roomId, setRoomId] = useState(lobbyOptions.roomId);
  const [gameMode, setGameMode] = useState<GameModeType>(lobbyOptions.gameMode);
  const [preferredTeam, setPreferredTeam] = useState<PreferredTeamOption>(
    lobbyOptions.preferredTeam
  );

  const handleDeploy = (e: React.FormEvent) => {
    e.preventDefault();
    joinMatch({
      playerName,
      roomId,
      gameMode,
      preferredTeam,
    });
  };

  const handleQuickJoin = () => {
    joinMatch({
      playerName,
      roomId: 'VCET-ARENA-1',
      gameMode,
      preferredTeam,
    });
  };

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto flex flex-col justify-between p-3 sm:p-6 bg-slate-950/65 backdrop-blur-md pointer-events-auto touch-pan-y">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-slate-950/85 border border-slate-800 shadow-xl">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center font-black text-slate-950 text-xs">
            VCET
          </div>
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-white">
              VCET Campus Arena
            </div>
            <div className="text-[10px] font-semibold text-emerald-400">
              {isColliderReady ? 'Arena Colliders Ready' : 'Compiling Campus BVH...'}
            </div>
          </div>
        </div>

        <ModeToggle />
      </div>

      {/* Center Lobby Card */}
      <div className="flex items-center justify-center my-auto py-4">
        <form
          onSubmit={handleDeploy}
          className="w-full max-w-xl rounded-3xl bg-slate-950/92 border border-slate-700/80 shadow-[0_25px_70px_rgba(0,0,0,0.65)] p-6 sm:p-7 space-y-5"
        >
          <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-black uppercase tracking-widest text-emerald-400 mb-2">
                <Crosshair className="w-3 h-3" />
                Pre-Match Deployment
              </div>
              <h1 className="text-2xl font-black tracking-tight text-white">
                Enter VCET Arena
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                5:00 Match Timer • First to 25 Eliminations Wins
              </p>
            </div>
          </div>

          {/* Callsign & Room Code */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Callsign / Username
              </label>
              <input
                type="text"
                maxLength={20}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="VCET-Cadet"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm font-semibold text-white placeholder:text-slate-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Room Code
              </label>
              <input
                type="text"
                maxLength={24}
                value={roomId}
                onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                placeholder="VCET-ARENA-1"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 focus:border-sky-400 focus:outline-none text-sm font-mono font-bold text-white uppercase placeholder:text-slate-500"
              />
            </div>
          </div>

          {/* Mode Selection */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Match Format
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setGameMode('tdm')}
                className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition ${
                  gameMode === 'tdm'
                    ? 'bg-sky-500/15 border-sky-400 text-white shadow-lg shadow-sky-500/10'
                    : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <Shield className="w-4 h-4 text-sky-400 shrink-0" />
                <div>
                  <div className="text-xs font-extrabold">Alpha vs. Omega</div>
                  <div className="text-[10px] text-slate-400">Team Deathmatch</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setGameMode('ffa')}
                className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition ${
                  gameMode === 'ffa'
                    ? 'bg-fuchsia-500/15 border-fuchsia-400 text-white shadow-lg shadow-fuchsia-500/10'
                    : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <Swords className="w-4 h-4 text-fuchsia-400 shrink-0" />
                <div>
                  <div className="text-xs font-extrabold">Free-For-All</div>
                  <div className="text-[10px] text-slate-400">Every Cadet Solo</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setGameMode('invasion')}
                className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition ${
                  gameMode === 'invasion'
                    ? 'bg-rose-500/15 border-rose-400 text-white shadow-lg shadow-rose-500/10'
                    : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <Bot className="w-4 h-4 text-rose-400 shrink-0" />
                <div>
                  <div className="text-xs font-extrabold">Bot Invasion</div>
                  <div className="text-[10px] text-slate-400">Solo / Co-op Waves</div>
                </div>
              </button>
            </div>
          </div>

          {/* Team Selection (TDM only) */}
          {gameMode === 'tdm' && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                Select Squad
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPreferredTeam('auto')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    preferredTeam === 'auto'
                      ? 'bg-slate-100 text-slate-950 border-white'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Auto</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreferredTeam('alpha')}
                  className={`py-2 px-3 rounded-xl border text-xs font-extrabold transition ${
                    preferredTeam === 'alpha'
                      ? 'bg-sky-500 text-slate-950 border-sky-300 shadow-md shadow-sky-500/25'
                      : 'bg-sky-950/40 text-sky-300 border-sky-800/60 hover:border-sky-500/60'
                  }`}
                >
                  Team Alpha
                </button>

                <button
                  type="button"
                  onClick={() => setPreferredTeam('omega')}
                  className={`py-2 px-3 rounded-xl border text-xs font-extrabold transition ${
                    preferredTeam === 'omega'
                      ? 'bg-orange-500 text-slate-950 border-orange-300 shadow-md shadow-orange-500/25'
                      : 'bg-orange-950/40 text-orange-300 border-orange-800/60 hover:border-orange-500/60'
                  }`}
                >
                  Team Omega
                </button>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="submit"
              className="flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 font-black text-sm tracking-wide shadow-lg shadow-emerald-500/25 transition"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Deploy to Campus</span>
            </button>

            <button
              type="button"
              onClick={handleQuickJoin}
              className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-bold text-xs transition"
            >
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>Quick Join</span>
            </button>
          </div>
        </form>
      </div>

      {/* Footer Hint */}
      <div className="text-center text-[11px] text-slate-400 pb-2">
        {isTouchDevice ? (
          <>
            Touch Controls: <span className="text-slate-200 font-semibold">Left Pad</span> Move/Sprint •{' '}
            <span className="text-slate-200 font-semibold">Right Drag</span> Aim •{' '}
            <span className="text-slate-200 font-semibold">FIRE</span> Shoot
          </>
        ) : (
          <>
            Controls: <span className="text-slate-200 font-semibold">WASD</span> Move •{' '}
            <span className="text-slate-200 font-semibold">LMB / F</span> Fire •{' '}
            <span className="text-slate-200 font-semibold">R</span> Reload •{' '}
            <span className="text-slate-200 font-semibold">Tab</span> Scoreboard •{' '}
            <span className="text-slate-200 font-semibold">P</span> Coords
          </>
        )}
      </div>
    </div>
  );
};
