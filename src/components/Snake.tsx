import React from 'react';

import type { Snake as SnakeType } from '../game/types';

interface SnakeProps {
  snake: SnakeType;
  gridSize: number;
}

export const Snake: React.FC<SnakeProps> = ({ snake, gridSize }) => {
  const segmentSize = `${100 / gridSize}%`;
  
  return (
    <>
      {snake.body.map((segment, index) => {
        const isHead = index === 0;
        return (
          <div
            key={`${segment.x}-${segment.y}-${index}`}
            className={`absolute transition-all duration-75 ${
              isHead ? 'z-20 bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.5)]' : 'z-10 bg-emerald-500/80'
            }`}
            style={{
              left: `${(segment.x / gridSize) * 100}%`,
              top: `${(segment.y / gridSize) * 100}%`,
              width: segmentSize,
              height: segmentSize,
              borderRadius: isHead ? '8px' : '4px',
              transform: isHead ? 'scale(1.1)' : 'scale(0.9)',
            }}
          >
            {isHead && (
              <div className="relative flex h-full w-full items-center justify-center">
                <div className="absolute h-1.5 w-1.5 rounded-full bg-slate-900" style={getEyeStyle(snake.direction, 1)} />
                <div className="absolute h-1.5 w-1.5 rounded-full bg-slate-900" style={getEyeStyle(snake.direction, 2)} />
              </div>
            )}
          </div>
        );
      })}
    </>
  );
};

function getEyeStyle(direction: number, eyeNum: 1 | 2): React.CSSProperties {
  const offset1 = '20%';
  const offset2 = '60%';
  
  if (direction === 0) { // UP
    return { top: '20%', left: eyeNum === 1 ? offset1 : offset2 };
  } else if (direction === 1) { // RIGHT
    return { right: '20%', top: eyeNum === 1 ? offset1 : offset2 };
  } else if (direction === 2) { // DOWN
    return { bottom: '20%', left: eyeNum === 1 ? offset1 : offset2 };
  } else { // LEFT
    return { left: '20%', top: eyeNum === 1 ? offset1 : offset2 };
  }
}
