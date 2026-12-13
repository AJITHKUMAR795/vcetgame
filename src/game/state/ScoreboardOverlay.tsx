'use client';

import React from 'react';
import { useGame } from './GameContext';
import { MatchStanding } from '../types';
import { networkManager } from '../network/NetworkManager';

function formatKd(kills: number, deaths: number): string {
  if (deaths === 0) return kills > 0 ? kills.toFixed(1) : '0.0';
  return (kills / deaths).toFixed(2);
}

const PlayerRowsTable: React.FC<{
  title: string;
  accentClass: string;
  rows: MatchStanding[];
  selfId: string;
}> = ({ title, accentClass, rows, selfId }) => (
  <div className="rounded-2xl bg-slate-900/75 border border-slate-800 overflow-hidden">
    <div
      className={`px-4 py-2 text-xs font-black uppercase tracking-wider border-b border-slate-800 flex items-center justify-between ${accentClass}`}
    >
      <span>{title}</span>
      <span className="font-mono text-[11px] text-slate-300">
        {rows.length} {rows.length === 1 ? 'Player' : 'Players'}
      </span>
    </div>
    <table className="w-full text-xs">
      <thead>
        <tr className="text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-800/80">
          <th className="text-left py-2 px-3">Cadet</th>
          <th className="text-right py-2 px-2">K</th>
          <th className="text-right py-2 px-2">D</th>
          <th className="text-right py-2 px-2">K/D</th>
          <th className="text-right py-2 px-2">Score</th>
          <th className="text-right py-2 px-3">Ping</th>
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 ? (
          <tr>
            <td colSpan={6} className="py-4 text-center text-slate-500 italic">
              Waiting for players...
            </td>
          </tr>
        ) : (
          rows.map((p) => {
            const isSelf = p.id === selfId;
            return (
              <tr
                key={p.id}
                className={`border-b border-slate-800/40 last:border-b-0 ${
                  isSelf ? 'bg-emerald-500/10' : ''
                }`}
              >
                <td className="py-2 px-3 font-semibold text-white">
                  {p.name}
                  {isSelf && (
                    <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-black uppercase">
                      You
                    </span>
                  )}
                </td>
                <td className="py-2 px-2 text-right font-mono font-bold text-emerald-400">
                  {p.kills}
                </td>
                <td className="py-2 px-2 text-right font-mono text-rose-400">
                  {p.deaths}
                </td>
                <td className="py-2 px-2 text-right font-mono text-slate-300">
                  {formatKd(p.kills, p.deaths)}
                </td>
                <td className="py-2 px-2 text-right font-mono font-bold text-amber-300">
                  {p.score}
                </td>
                <td className="py-2 px-3 text-right font-mono text-slate-300">
                  {p.pingMs !== null ? `${p.pingMs}ms` : '--'}
                </td>
              </tr>
            );
          })
        )}
      </tbody>
    </table>
  </div>
);

export const ScoreboardOverlay: React.FC = () => {
  const {
    playerStats,
    remotePlayers,
    selfTeam,
    pingMs,
    matchSnapshot,
  } = useGame();

  const selfId = networkManager.getLocalPlayerId();

  const allStandings: MatchStanding[] = [
    {
      id: selfId,
      name: playerStats.name,
      team: selfTeam,
      kills: playerStats.kills,
      deaths: playerStats.deaths,
      score: playerStats.score,
      pingMs,
    },
    ...remotePlayers.map((p) => ({
      id: p.id,
      name: p.name,
      team: p.team,
      kills: p.kills,
      deaths: p.deaths,
      score: p.score,
      pingMs: p.pingMs,
    })),
  ].sort((a, b) => b.kills - a.kills || b.score - a.score || a.deaths - b.deaths);

  const isTdm = matchSnapshot.gameMode === 'tdm';
  const isInvasion = matchSnapshot.gameMode === 'invasion';
  const alphaRows = allStandings.filter((p) => p.team === 'alpha');
  const omegaRows = allStandings.filter((p) => p.team === 'omega');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm pointer-events-none">
      <div className="w-full max-w-3xl rounded-3xl bg-slate-950/92 border border-slate-700/80 shadow-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
              Room {matchSnapshot.roomId} •{' '}
              {isInvasion
                ? 'Bot / Invasion Mode (Co-op)'
                : isTdm
                ? 'Team Deathmatch (Alpha vs. Omega)'
                : 'Free-For-All'}
            </div>
            <h3 className="text-lg font-black text-white">Live Match Scoreboard</h3>
          </div>
          <div className="text-xs font-mono text-slate-300">
            {isInvasion ? (
              <span>Survive Infinite AI Waves</span>
            ) : (
              <>
                First to{' '}
                <span className="text-amber-400 font-bold">
                  {matchSnapshot.scoreLimit}
                </span>{' '}
                Eliminations
              </>
            )}
          </div>
        </div>

        {isTdm ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <PlayerRowsTable
              title={`Team Alpha (${matchSnapshot.teamScores.alpha})`}
              accentClass="bg-sky-500/15 text-sky-300"
              rows={alphaRows}
              selfId={selfId}
            />
            <PlayerRowsTable
              title={`Team Omega (${matchSnapshot.teamScores.omega})`}
              accentClass="bg-orange-500/15 text-orange-300"
              rows={omegaRows}
              selfId={selfId}
            />
          </div>
        ) : (
          <PlayerRowsTable
            title={
              isInvasion
                ? 'Co-op Defenders Standings'
                : 'Free-For-All Standings'
            }
            accentClass={
              isInvasion
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-fuchsia-500/15 text-fuchsia-300'
            }
            rows={allStandings}
            selfId={selfId}
          />
        )}
      </div>
    </div>
  );
};
