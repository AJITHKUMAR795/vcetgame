'use client';

import React, { useEffect, useState } from 'react';
import { Award, Crown, LogOut } from 'lucide-react';
import { useGame } from './GameContext';

export const MatchEndOverlay: React.FC = () => {
  const { matchSummary, matchSnapshot, leaveToLobby } = useGame();
  const [countdownSec, setCountdownSec] = useState(10);

  useEffect(() => {
    const update = () => {
      if (!matchSnapshot.nextMatchAt) {
        setCountdownSec(10);
        return;
      }
      const rem = Math.max(0, (matchSnapshot.nextMatchAt - Date.now()) / 1000);
      setCountdownSec(rem);
    };
    update();
    const id = setInterval(update, 100);
    return () => clearInterval(id);
  }, [matchSnapshot.nextMatchAt]);

  if (!matchSummary) return null;

  const isAlphaWin = matchSummary.winnerTeam === 'alpha';
  const isOmegaWin = matchSummary.winnerTeam === 'omega';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md pointer-events-auto">
      <div className="w-full max-w-2xl rounded-3xl bg-slate-950/95 border border-slate-700/80 shadow-2xl p-6 sm:p-7 space-y-5">
        {/* Victory Banner */}
        <div className="text-center border-b border-slate-800 pb-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-[11px] font-black uppercase tracking-widest text-amber-300 mb-2">
            <Crown className="w-3.5 h-3.5" />
            Match Complete
          </div>
          <h2
            className={`text-3xl font-black tracking-tight ${
              isAlphaWin
                ? 'text-sky-400'
                : isOmegaWin
                ? 'text-orange-400'
                : 'text-emerald-400'
            }`}
          >
            {matchSummary.title}
          </h2>
          {matchSnapshot.gameMode === 'tdm' && (
            <div className="mt-2 flex items-center justify-center gap-4 text-sm font-mono font-black">
              <span className="text-sky-400">
                ALPHA {matchSummary.teamScores.alpha}
              </span>
              <span className="text-slate-600">—</span>
              <span className="text-orange-400">
                {matchSummary.teamScores.omega} OMEGA
              </span>
            </div>
          )}
        </div>

        {/* MVP Spotlight */}
        {matchSummary.mvp && (
          <div className="flex items-center justify-between gap-4 px-4 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-slate-900 to-slate-900 border border-amber-500/30">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
                <Award className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <div className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                  Match MVP
                </div>
                <div className="text-base font-extrabold text-white">
                  {matchSummary.mvp.name}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4 font-mono text-xs">
              <div className="text-center">
                <div className="text-slate-400 text-[10px]">KILLS</div>
                <div className="font-black text-emerald-400 text-sm">
                  {matchSummary.mvp.kills}
                </div>
              </div>
              <div className="text-center">
                <div className="text-slate-400 text-[10px]">DEATHS</div>
                <div className="font-black text-rose-400 text-sm">
                  {matchSummary.mvp.deaths}
                </div>
              </div>
              <div className="text-center">
                <div className="text-slate-400 text-[10px]">SCORE</div>
                <div className="font-black text-amber-300 text-sm">
                  {matchSummary.mvp.score}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Top Standings Table */}
        <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden max-h-48 overflow-y-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                <th className="text-left py-2 px-3">#</th>
                <th className="text-left py-2 px-3">Player</th>
                <th className="text-right py-2 px-2">K</th>
                <th className="text-right py-2 px-2">D</th>
                <th className="text-right py-2 px-3">Score</th>
              </tr>
            </thead>
            <tbody>
              {matchSummary.standings.slice(0, 8).map((p, idx) => (
                <tr key={p.id} className="border-b border-slate-800/40 last:border-b-0">
                  <td className="py-1.5 px-3 font-mono text-slate-400">{idx + 1}</td>
                  <td className="py-1.5 px-3 font-semibold text-white">
                    <span
                      className={`inline-block w-2 h-2 rounded-full mr-2 ${
                        p.team === 'omega'
                          ? 'bg-orange-400'
                          : p.team === 'alpha'
                          ? 'bg-sky-400'
                          : 'bg-fuchsia-400'
                      }`}
                    />
                    {p.name}
                  </td>
                  <td className="py-1.5 px-2 text-right font-mono text-emerald-400 font-bold">
                    {p.kills}
                  </td>
                  <td className="py-1.5 px-2 text-right font-mono text-rose-400">
                    {p.deaths}
                  </td>
                  <td className="py-1.5 px-3 text-right font-mono text-amber-300 font-bold">
                    {p.score}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Next Match Countdown + Leave */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs font-mono text-emerald-300 font-bold">
            Next match starting in {countdownSec.toFixed(0)}s...
          </div>
          <button
            type="button"
            onClick={leaveToLobby}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Return to Lobby</span>
          </button>
        </div>
      </div>
    </div>
  );
};
