import React from 'react';

interface GameStatsProps {
  score: number;
  mode: 'manual' | 'ai';
  gameLength: number;
}

export const GameStats: React.FC<GameStatsProps> = ({ 
  score, 
  mode, 
  gameLength,
}) => {
  return (
    <div className="relative z-10 mx-auto mb-6 grid max-w-md grid-cols-3 gap-4">
      <div className="flex flex-col justify-center rounded-lg border border-slate-700/50 bg-slate-900 p-4 text-center shadow-lg transition-all">
        <p className="mb-1 text-xs font-semibold tracking-wider text-slate-400 uppercase">Score</p>
        <p className="text-3xl leading-none font-bold tracking-tight text-white">{score}</p>
      </div>
      <div className="flex flex-col justify-center rounded-lg border border-slate-700/50 bg-slate-900 p-4 text-center shadow-lg transition-all">
        <p className="mb-1 text-xs font-semibold tracking-wider text-slate-400 uppercase">Mode</p>
        <p className={`mt-1.5 text-xl leading-none font-bold ${mode === 'ai' ? 'text-violet-400 drop-shadow-[0_0_8px_rgba(167,139,250,0.5)]' : 'text-blue-400'}`}>
          {mode.toUpperCase()}
        </p>
      </div>
      <div className="flex flex-col justify-center rounded-lg border border-slate-700/50 bg-slate-900 p-4 text-center shadow-lg transition-all">
        <p className="mb-1 text-xs font-semibold tracking-wider text-slate-400 uppercase">Moves</p>
        <p className="text-3xl leading-none font-bold tracking-tight text-slate-300">{gameLength}</p>
      </div>
    </div>
  );
};
