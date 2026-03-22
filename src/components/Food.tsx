import React from 'react';

import type { Position } from '../game/types';

interface FoodProps {
  food: Position;
  gridSize: number;
}

export const Food: React.FC<FoodProps> = ({ food, gridSize }) => {
  const size = `${100 / gridSize}%`;
  
  return (
    <div
      className="absolute z-10 animate-pulse rounded-full bg-rose-500 shadow-[0_0_15px_rgba(244,63,94,0.6)]"
      style={{
        left: `${(food.x / gridSize) * 100}%`,
        top: `${(food.y / gridSize) * 100}%`,
        width: size,
        height: size,
        transform: 'scale(0.8)',
      }}
    >
      <div className="absolute top-0 right-1 h-2 w-2 rounded-full bg-white/40 blur-[1px]" />
    </div>
  );
};
