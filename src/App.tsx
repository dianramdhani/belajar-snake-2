import React, { useCallback, useEffect, useRef, useState } from 'react';

import { QLearningAgent } from './ai/QLearningAgent';
import { encodeState } from './ai/stateEncoder';
import { GameBoard } from './components/GameBoard';
import { GameControls } from './components/GameControls';
import { GameStats } from './components/GameStats';
import { createInitialGameState, updateGame } from './game/gameLogic';
import { Direction, type GameState, type LogEntry } from './game/types';
import { devLogger } from './logger/devLogger';

const GAME_SPEED = 500; // 30 FPS = ~33ms

export const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(createInitialGameState());
  const [mode, setMode] = useState<'manual' | 'ai'>('manual');
  const [isRunning, setIsRunning] = useState(false);
  const [episode, setEpisode] = useState(1);
  const [agentReady, setAgentReady] = useState(false);
  
  const agentRef = useRef<QLearningAgent | null>(null);
  
  // Initialize AI agent
  useEffect(() => {
    const initAgent = async () => {
      const agent = new QLearningAgent();
      await agent.loadQTable();
      agentRef.current = agent;
      setAgentReady(true);
    };
    initAgent();
  }, []);
  
  // Handle keyboard input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (mode !== 'manual' || !isRunning) return;
      
      const keyMap: Record<string, Direction> = {
        'ArrowUp': Direction.UP,
        'ArrowRight': Direction.RIGHT,
        'ArrowDown': Direction.DOWN,
        'ArrowLeft': Direction.LEFT,
        'w': Direction.UP,
        'd': Direction.RIGHT,
        's': Direction.DOWN,
        'a': Direction.LEFT,
      };
      
      const action = keyMap[e.key];
      if (action !== undefined) {
        // Prevent default scrolling
        e.preventDefault();
        setGameState(prev => updateGame(prev, action));
      }
    };
    
    window.addEventListener('keydown', handleKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, isRunning]);
  
  // Game loop
  useEffect(() => {
    if (!isRunning) return;
    
    const gameLoop = setInterval(() => {
      setGameState(prev => {
        if (prev.isGameOver) {
          setEpisode(e => e + 1);
          return createInitialGameState();
        }
        
        let action: Direction;
        
        if (mode === 'ai' && agentRef.current) {
          action = agentRef.current.selectAction(prev, false);
        } else {
          action = prev.snake.direction; // Continue current direction
        }
        
        // Log AI moves
        if (mode === 'ai') {
          const encoded = encodeState(prev);
          const qValues = agentRef.current?.getQValues(encoded.hash) || [0, 0, 0, 0];
          
          const logEntry: LogEntry = {
            episode,
            headPos: prev.snake.body[0],
            foodPos: prev.food,
            direction: prev.snake.direction,
            action,
            stateHash: encoded.hash,
            qValueBefore: qValues[action],
            qValueAfter: qValues[action], // Will be updated after move
            reward: 0, // Calculate after move
            isExploring: false,
            distanceToFood: Math.abs(prev.snake.body[0].x - prev.food.x) + 
                           Math.abs(prev.snake.body[0].y - prev.food.y),
            dangerLevel: encoded.dangerMask.toString(2).split('1').length - 1,
            gameLength: prev.moves,
          };
          
          devLogger.log(logEntry);
        }
        
        return updateGame(prev, action);
      });
    }, GAME_SPEED);
    
    return () => clearInterval(gameLoop);
  }, [isRunning, mode, episode]);
  
  const handleToggleMode = useCallback(() => {
    setMode(prev => prev === 'manual' ? 'ai' : 'manual');
  }, []);
  
  const handleStartRestart = useCallback(() => {
    setGameState(createInitialGameState());
    setIsRunning(prev => !prev);
    if (!isRunning) {
        setEpisode(1);
    }
  }, [isRunning]);
  
  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-slate-950 p-4 font-sans">
      {/* Decorative background elements */}
      <div className="pointer-events-none absolute top-[-20%] left-[-10%] h-[50%] w-[50%] rounded-full bg-emerald-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute right-[-10%] bottom-[-20%] h-[50%] w-[50%] rounded-full bg-violet-600/10 blur-[120px]" />
      
      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center">
        <div className="mb-10 text-center">
          <h1 className="mb-3 bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-center text-5xl font-extrabold tracking-tight text-transparent drop-shadow-sm md:text-6xl">
            Snake AI
          </h1>
          <p className="flex w-full items-center justify-center gap-2 text-center font-medium tracking-wide text-slate-400">
            Q-Learning Auto-Pilot
            {!agentReady && mode === 'ai' && (
              <span className="ml-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-violet-400 border-t-transparent" />
            )}
          </p>
        </div>
        
        <div className="w-full">
          <GameStats 
            score={gameState.score}
            mode={mode}
            gameLength={gameState.moves}
          />
          
          <GameBoard gameState={gameState} />
          
          <GameControls
            mode={mode}
            isRunning={isRunning}
            onToggleMode={handleToggleMode}
            onStartRestart={handleStartRestart}
          />
        </div>
      </div>
    </div>
  );
};

export default App;
