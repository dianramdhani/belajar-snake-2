import React from 'react';

import type { GameState } from '../game/types';
import { Food } from './Food';
import { Snake } from './Snake';

const GRID_SIZE = 15;

interface GameBoardProps {
  gameState: GameState;
}

export const GameBoard: React.FC<GameBoardProps> = ({ gameState }) => {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-md overflow-hidden rounded-xl border border-slate-700/50 bg-slate-900 shadow-2xl"
         style={{
           backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'20\' height=\'20\' viewBox=\'0 0 20 20\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cpath d=\'M20 0L0 0 0 20\' fill=\'none\' stroke=\'rgba(255,255,255,0.03)\' stroke-width=\'1\'/%3E%3C/svg%3E")',
           backgroundSize: `${100/GRID_SIZE}% ${100/GRID_SIZE}%`
         }}>
      
      <Food food={gameState.food} gridSize={GRID_SIZE} />
      <Snake snake={gameState.snake} gridSize={GRID_SIZE} />
      
      {gameState.isGameOver && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="animate-in fade-in text-center duration-300">
            <h2 className="mb-2 text-4xl font-bold tracking-wider text-white drop-shadow-lg">GAME OVER</h2>
            <p className="text-lg font-medium text-slate-300">Score: <span className="ml-1 font-bold text-emerald-400">{gameState.score}</span></p>
          </div>
        </div>
      )}
    </div>
  );
};
