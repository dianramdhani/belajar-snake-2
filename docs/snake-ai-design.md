# Design Specification: Snake AI dengan Q-Learning

**Project**: Belajar-Snack  
**Document Type**: Technical Design Specification  
**Version**: 1.0  
**Tanggal**: 22 Maret 2026  
**Status**: Ready for Implementation  

**Related Documents**:
- PRD: `prd.md`
- Glossary: `docs/glossary-log.md`

---

## 1. Executive Summary

Dokumen ini menjelaskan desain teknis implementasi Snake AI dengan Q-Learning. Desain ini menerjemahkan requirements dari PRD menjadi spesifikasi teknis yang siap diimplementasi.

---

## 2. Architecture Overview

### 2.1 System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Frontend (Browser)                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────┐         ┌──────────────────┐             │
│  │   React UI       │         │   Game Engine    │             │
│  │   Components     │◄───────►│   (gameLogic)    │             │
│  │                  │         │                  │             │
│  │  - GameBoard     │         │  - Update loop   │             │
│  │  - Snake         │         │  - Collision     │             │
│  │  - Food          │         │  - Scoring       │             │
│  │  - GameStats     │         │                  │             │
│  └──────────────────┘         └──────────────────┘             │
│           │                           │                         │
│           │                           ▼                         │
│           │                  ┌──────────────────┐               │
│           │                  │   AI Engine      │               │
│           │                  │   (QLearning)    │               │
│           │                  │                  │               │
│           │                  │  - State encode  │               │
│           │                  │  - Q-table lookup│               │
│           │                  │  - Action select │               │
│           │                  └──────────────────┘               │
│           │                           │                         │
│           ▼                           ▼                         │
│  ┌──────────────────────────────────────────────────┐           │
│  │              Dev Logger (Async)                  │           │
│  │              → .dev/ai.log                       │           │
│  └──────────────────────────────────────────────────┘           │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                              ▲
                              │ Load q-table.json
                              │
┌─────────────────────────────┴─────────────────────────────────┐
│                    Build/Dev Tools                            │
├───────────────────────────────────────────────────────────────┤
│  ┌──────────────────┐         ┌──────────────────┐            │
│  │  Training Script │         │  Q-Table JSON    │            │
│  │  (Node.js)       │  ──────►│  (Generated)     │            │
│  │                  │         │                  │            │
│  │  - 10 min train  │         │  src/ai/         │            │
│  │  - Validation    │         │  q-table.json    │            │
│  └──────────────────┘         └──────────────────┘            │
└───────────────────────────────────────────────────────────────┘
```

### 2.2 Component Diagram

```
┌─────────────────────────────────────────────────────────────┐
│ src/                                                        │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│ ai/                                                         │
│ ├── QLearningAgent.ts    # Core AI logic                   │
│ ├── stateEncoder.ts      # State → hash encoding           │
│ └── q-table.json         # Pre-trained Q-table             │
│                                                             │
│ components/                                                 │
│ ├── GameBoard.tsx        # Grid 15×15 renderer             │
│ ├── Snake.tsx            # Snake body renderer             │
│ ├── Food.tsx             # Food renderer                   │
│ ├── GameStats.tsx        # Score, mode, stats display      │
│ └── GameControls.tsx     # Buttons: Start, Toggle, Restart │
│                                                             │
│ game/                                                       │
│ ├── types.ts             # TypeScript interfaces            │
│ └── gameLogic.ts         # Core game mechanics             │
│                                                             │
│ logger/                                                     │
│ └── devLogger.ts         # Async file logger               │
│                                                             │
│ App.tsx                # Main container, state management  │
│ main.tsx               # React entry point                 │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 2.3 Data Flow

```
User Input (Arrow Keys)
        │
        ▼
┌──────────────────┐
│ App.tsx          │
│ (State Manager)  │
└────────┬─────────┘
         │
         ├──► gameLogic.update() ──► New game state
         │
         ├──► QLearningAgent.getAction() ──► AI move
         │
         └──► devLogger.log() ──► .dev/ai.log
```

---

## 3. Core Design Decisions

### 3.1 State Representation

**Decision**: Full state encoding dengan 6 komponen

```typescript
interface GameState {
  headX: number;      // 0-14
  headY: number;      // 0-14
  direction: number;  // 0-3 (up/right/down/left)
  foodX: number;      // 0-14
  foodY: number;      // 0-14
  dangerMask: number; // 0-255 (8-bit binary)
}
```

**Rationale**:
- Full state memberikan informasi lengkap untuk AI belajar
- Danger mask 8-bit efisien (satu integer untuk 8 directions)
- Total ~50.000-100.000 reachable states (manageable)

**State Hash Function**:
```typescript
function encodeState(state: GameState): string {
  return `${state.headX},${state.headY},${state.direction},${state.foodX},${state.foodY},${state.dangerMask}`;
}
```

### 3.2 Q-Table Structure

**Decision**: Hash map dengan JSON serialization

```typescript
interface QTable {
  metadata: {
    trainingDate: string;
    episodes: number;
    gridSize: number;
    trainingDuration: string;
    validationResults?: ValidationResults;
  };
  qTable: Record<string, [number, number, number, number]>;
  // Key = state hash, Value = [Q(up), Q(right), Q(down), Q(left)]
}
```

**Rationale**:
- O(1) lookup untuk state → action
- JSON mudah di-load di browser dan Node.js
- Metadata untuk tracking training history

### 3.3 Reward System

**Decision**: Dense rewards dengan shaping

| Event | Reward | Rationale |
|-------|--------|-----------|
| Eat food | +10 | Major positive reinforcement |
| Die | -10 | Major negative reinforcement |
| Move closer to food | +0.5 | Guide AI toward food |
| Move away from food | -0.5 | Discourage wrong direction |
| Normal move | -0.1 | Encourage quick decisions |

**Distance Calculation**:
```typescript
function manhattanDistance(a: Position, b: Position): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function getReward(prevDist: number, currDist: number, ate: boolean, died: boolean): number {
  if (died) return -10;
  if (ate) return +10;
  if (currDist < prevDist) return +0.5;  // Closer
  if (currDist > prevDist) return -0.5;  // Farther
  return -0.1;  // Neutral
}
```

### 3.4 Exploration Strategy

**Decision**: ε-greedy dengan linear decay

```typescript
interface ExplorationConfig {
  epsilonStart: 0.3;      // 30% random moves at start
  epsilonEnd: 0.05;       // 5% random moves at end
  decayDuration: 600;     // 10 minutes = 600 seconds
}

function getEpsilon(elapsedSeconds: number): number {
  const decay = elapsedSeconds / 600;
  return 0.3 - (decay * (0.3 - 0.05));
}
```

**Rationale**:
- High exploration awal untuk discover states
- Gradual shift to exploitation untuk optimize
- Linear decay sederhana dan efektif

### 3.5 Training Approach

**Decision**: Time-based training (10 menit) dengan batch updates

```typescript
async function train() {
  const startTime = Date.now();
  const duration = 10 * 60 * 1000; // 10 menit
  
  let episodes = 0;
  let batch = 0;
  
  while (Date.now() - startTime < duration) {
    // Run episode
    await runEpisode();
    episodes++;
    
    // Batch update setiap 1000 episodes
    if (episodes % 1000 === 0) {
      batch++;
      saveCheckpoint(batch);
      logProgress(episodes);
    }
  }
  
  // Validation
  const results = await runValidation(100);
  
  // Export
  exportQTable(results);
}
```

**Rationale**:
- Time-based lebih predictable daripada episode-based
- Batch updates mengurangi I/O overhead
- Checkpoint untuk recovery jika crash

---

## 4. Component Design

### 4.1 Game Types (`src/game/types.ts`)

```typescript
export interface Position {
  x: number;
  y: number;
}

export type Direction = 0 | 1 | 2 | 3; // up, right, down, left

export const Direction = {
  UP: 0 as Direction,
  RIGHT: 1 as Direction,
  DOWN: 2 as Direction,
  LEFT: 3 as Direction,
};

export interface Snake {
  body: Position[]; // Index 0 = head
  direction: Direction;
}

export interface GameState {
  snake: Snake;
  food: Position;
  score: number;
  isGameOver: boolean;
  moves: number;
}

export interface QTableData {
  metadata: {
    trainingDate: string;
    episodes: number;
    gridSize: number;
    trainingDuration: string;
    validationResults?: ValidationResults;
  };
  qTable: Record<string, [number, number, number, number]>;
}

export interface ValidationResults {
  averageScore: number;
  maxScore: number;
  averageGameLength: number;
  deathCauses: {
    wall: number;
    self: number;
    timeout: number;
  };
}

export interface LogEntry {
  episode: number;
  headPos: Position;
  foodPos: Position;
  direction: Direction;
  action: Direction;
  stateHash: string;
  qValueBefore: number;
  qValueAfter: number;
  reward: number;
  isExploring: boolean;
  distanceToFood: number;
  dangerLevel: number;
  gameLength: number;
}
```

### 4.2 Game Logic (`src/game/gameLogic.ts`)

```typescript
import { GameState, Position, Direction, Snake } from './types';

const GRID_SIZE = 15;

export function createInitialGameState(): GameState {
  return {
    snake: {
      body: [{ x: 7, y: 7 }],
      direction: Direction.UP,
    },
    food: spawnFood([{ x: 7, y: 7 }]),
    score: 0,
    isGameOver: false,
    moves: 0,
  };
}

export function spawnFood(snakeBody: Position[]): Position {
  let position: Position;
  do {
    position = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
    };
  } while (snakeBody.some(seg => seg.x === position.x && seg.y === position.y));
  return position;
}

export function getNextHeadPosition(snake: Snake): Position {
  const head = snake.body[0];
  switch (snake.direction) {
    case Direction.UP:
      return { x: head.x, y: head.y - 1 };
    case Direction.RIGHT:
      return { x: head.x + 1, y: head.y };
    case Direction.DOWN:
      return { x: head.x, y: head.y + 1 };
    case Direction.LEFT:
      return { x: head.x - 1, y: head.y };
  }
}

export function checkCollision(position: Position, snake: Snake): boolean {
  // Wall collision
  if (position.x < 0 || position.x >= GRID_SIZE || 
      position.y < 0 || position.y >= GRID_SIZE) {
    return true;
  }
  // Self collision (exclude tail if not growing)
  return snake.body.some((seg, index) => 
    index !== snake.body.length - 1 && seg.x === position.x && seg.y === position.y
  );
}

export function moveSnake(gameState: GameState, grow: boolean): GameState {
  const newHead = getNextHeadPosition(gameState.snake);
  const newBody = [newHead, ...gameState.snake.body];
  
  if (!grow) {
    newBody.pop();
  }
  
  return {
    ...gameState,
    snake: {
      ...gameState.snake,
      body: newBody,
    },
    moves: gameState.moves + 1,
  };
}

export function updateGame(gameState: GameState, action: Direction): GameState {
  // Prevent 180-degree turns
  const oppositeDirections = [
    [Direction.UP, Direction.DOWN],
    [Direction.RIGHT, Direction.LEFT],
  ];
  
  const isOpposite = oppositeDirections.some(
    [a, b] => (a === gameState.snake.direction && b === action) ||
              (b === gameState.snake.direction && a === action)
  );
  
  const newDirection = isOpposite ? gameState.snake.direction : action;
  
  let newGameState: GameState = {
    ...gameState,
    snake: {
      ...gameState.snake,
      direction: newDirection,
    },
  };
  
  const newHead = getNextHeadPosition(newGameState.snake);
  const collision = checkCollision(newHead, newGameState.snake);
  
  if (collision) {
    return {
      ...newGameState,
      isGameOver: true,
    };
  }
  
  const ateFood = newHead.x === gameState.food.x && newHead.y === gameState.food.y;
  
  newGameState = moveSnake(newGameState, ateFood);
  
  if (ateFood) {
    newGameState.score += 1;
    newGameState.food = spawnFood(newGameState.snake.body);
  }
  
  return newGameState;
}

export function getDangerMask(snake: Snake): number {
  let mask = 0;
  const head = snake.body[0];
  const directions = [
    { x: 0, y: -1 },  // N
    { x: 1, y: -1 },  // NE
    { x: 1, y: 0 },   // E
    { x: 1, y: 1 },   // SE
    { x: 0, y: 1 },   // S
    { x: -1, y: 1 },  // SW
    { x: -1, y: 0 },  // W
    { x: -1, y: -1 }, // NW
  ];
  
  directions.forEach((dir, index) => {
    const checkPos = { x: head.x + dir.x, y: head.y + dir.y };
    if (checkCollision(checkPos, snake) || 
        checkPos.x < 0 || checkPos.x >= GRID_SIZE ||
        checkPos.y < 0 || checkPos.y >= GRID_SIZE) {
      mask |= (1 << index);
    }
  });
  
  return mask;
}
```

### 4.3 Q-Learning Agent (`src/ai/QLearningAgent.ts`)

```typescript
import { GameState, Direction, QTableData, Position } from '../game/types';
import { getDangerMask } from '../game/gameLogic';

interface QLearningConfig {
  learningRate: number;      // α (alpha)
  discountFactor: number;    // γ (gamma)
  epsilonStart: number;      // Initial exploration rate
  epsilonEnd: number;        // Final exploration rate
  trainingDuration: number;  // ms
}

const DEFAULT_CONFIG: QLearningConfig = {
  learningRate: 0.1,
  discountFactor: 0.9,
  epsilonStart: 0.3,
  epsilonEnd: 0.05,
  trainingDuration: 10 * 60 * 1000, // 10 minutes
};

export class QLearningAgent {
  private qTable: Record<string, [number, number, number, number]> = {};
  private config: QLearningConfig;
  private trainingStartTime: number | null = null;
  
  constructor(config: Partial<QLearningConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }
  
  async loadQTable(): Promise<void> {
    try {
      const response = await fetch('/ai/q-table.json');
      const data: QTableData = await response.json();
      this.qTable = data.qTable;
      console.log(`Loaded Q-table with ${Object.keys(this.qTable).length} entries`);
    } catch (error) {
      console.warn('Failed to load Q-table, starting empty:', error);
      this.qTable = {};
    }
  }
  
  encodeState(gameState: GameState): string {
    const head = gameState.snake.body[0];
    const dangerMask = getDangerMask(gameState.snake);
    
    return `${head.x},${head.y},${gameState.snake.direction},${gameState.food.x},${gameState.food.y},${dangerMask}`;
  }
  
  getQValues(stateHash: string): [number, number, number, number] {
    return this.qTable[stateHash] || [0, 0, 0, 0];
  }
  
  getEpsilon(): number {
    if (!this.trainingStartTime) return this.config.epsilonEnd;
    
    const elapsed = Date.now() - this.trainingStartTime;
    const progress = Math.min(elapsed / this.config.trainingDuration, 1);
    
    return this.config.epsilonStart - progress * (this.config.epsilonStart - this.config.epsilonEnd);
  }
  
  selectAction(gameState: GameState, isTraining: boolean = false): Direction {
    const stateHash = this.encodeState(gameState);
    const qValues = this.getQValues(stateHash);
    
    // Exploration: random action
    if (isTraining && Math.random() < this.getEpsilon()) {
      return Math.floor(Math.random() * 4) as Direction;
    }
    
    // Exploitation: best Q-value
    let bestAction: Direction = Direction.UP;
    let bestValue = qValues[0];
    
    for (let i = 1; i < 4; i++) {
      if (qValues[i] > bestValue) {
        bestValue = qValues[i];
        bestAction = i as Direction;
      }
    }
    
    return bestAction;
  }
  
  update(stateHash: string, action: Direction, reward: number, nextStateHash: string): void {
    const qValues = this.getQValues(stateHash);
    const nextQValues = this.getQValues(nextStateHash);
    const maxNextQ = Math.max(...nextQValues);
    
    // Q-Learning update formula
    const oldQ = qValues[action];
    const newQ = oldQ + this.config.learningRate * (reward + this.config.discountFactor * maxNextQ - oldQ);
    
    qValues[action] = newQ;
    this.qTable[stateHash] = qValues;
  }
  
  getQTableData(): QTableData {
    return {
      metadata: {
        trainingDate: new Date().toISOString(),
        episodes: 0, // Will be set by training script
        gridSize: 15,
        trainingDuration: '10m',
      },
      qTable: this.qTable,
    };
  }
  
  getQTableSize(): number {
    return Object.keys(this.qTable).length;
  }
}
```

### 4.4 State Encoder (`src/ai/stateEncoder.ts`)

```typescript
import { GameState, Position } from '../game/types';
import { getDangerMask } from '../game/gameLogic';

export interface EncodedState {
  hash: string;
  headX: number;
  headY: number;
  direction: number;
  foodX: number;
  foodY: number;
  dangerMask: number;
}

export function encodeState(gameState: GameState): EncodedState {
  const head = gameState.snake.body[0];
  const dangerMask = getDangerMask(gameState.snake);
  
  const hash = `${head.x},${head.y},${gameState.snake.direction},${gameState.food.x},${gameState.food.y},${dangerMask}`;
  
  return {
    hash,
    headX: head.x,
    headY: head.y,
    direction: gameState.snake.direction,
    foodX: gameState.food.x,
    foodY: gameState.food.y,
    dangerMask,
  };
}

export function decodeState(hash: string): EncodedState {
  const [headX, headY, direction, foodX, foodY, dangerMask] = hash.split(',').map(Number);
  
  return {
    hash,
    headX,
    headY,
    direction,
    foodX,
    foodY,
    dangerMask,
  };
}

export function getShortHash(hash: string): string {
  // Convert to short hex for logging
  let num = 0;
  for (let i = 0; i < hash.length; i++) {
    num = ((num << 5) - num) + hash.charCodeAt(i);
    num |= 0;
  }
  return '0x' + Math.abs(num).toString(16).toUpperCase().padStart(4, '0');
}
```

### 4.5 Dev Logger (`src/logger/devLogger.ts`)

```typescript
import { LogEntry, Position, Direction } from '../game/types';
import { getShortHash } from '../ai/stateEncoder';

export interface DevLoggerConfig {
  logPath: string;
  flushInterval: number; // ms
  maxFileSize: number;   // bytes
}

const DEFAULT_CONFIG: DevLoggerConfig = {
  logPath: '.dev/ai.log',
  flushInterval: 100,    // Flush every 100ms
  maxFileSize: 10 * 1024 * 1024, // 10MB
};

export class DevLogger {
  private config: DevLoggerConfig;
  private buffer: string[] = [];
  private flushTimer: NodeJS.Timeout | null = null;
  private isDev: boolean;
  
  constructor(config: Partial<DevLoggerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.isDev = import.meta.env.DEV;
    
    if (this.isDev) {
      this.startFlushTimer();
    }
  }
  
  private startFlushTimer(): void {
    this.flushTimer = setInterval(() => this.flush(), this.config.flushInterval);
  }
  
  log(entry: LogEntry): void {
    if (!this.isDev) return;
    
    const line = this.formatLogEntry(entry);
    this.buffer.push(line);
    
    // Immediate flush for important events
    if (entry.reward === 10 || entry.reward === -10) {
      this.flush();
    }
  }
  
  private formatLogEntry(entry: LogEntry): string {
    const shortHash = getShortHash(entry.stateHash);
    
    return `[EP:${entry.episode}] ` +
      `a(${entry.headPos.x},${entry.headPos.y}) ` +
      `b(${entry.foodPos.x},${entry.foodPos.y}) ` +
      `c:${entry.direction} ` +
      `d:${entry.action} ` +
      `e:${shortHash} ` +
      `f:${entry.qValueBefore.toFixed(2)} ` +
      `g:${entry.qValueAfter.toFixed(2)} ` +
      `h:${entry.reward} ` +
      `i:${entry.isExploring ? 1 : 0} ` +
      `j:${entry.distanceToFood} ` +
      `k:${entry.dangerLevel} ` +
      `l:${entry.gameLength}`;
  }
  
  private async flush(): Promise<void> {
    if (this.buffer.length === 0) return;
    
    const lines = this.buffer.join('\n');
    this.buffer = [];
    
    try {
      // In Vite dev mode, we use a custom endpoint or WebSocket
      // For simplicity, we'll use console.log as fallback
      console.log('[DEV LOG]', lines);
      
      // In production, this would write to file via Vite plugin
      // await fetch('/__log', { method: 'POST', body: lines });
    } catch (error) {
      console.error('Failed to flush log:', error);
    }
  }
  
  stop(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flush();
    }
  }
}

// Singleton instance
export const devLogger = new DevLogger();
```

### 4.6 React Components

#### GameBoard.tsx

```typescript
import React from 'react';
import { GameState, Position } from '../game/types';

const GRID_SIZE = 15;
const CELL_SIZE = 30;

interface GameBoardProps {
  gameState: GameState;
}

export const GameBoard: React.FC<GameBoardProps> = ({ gameState }) => {
  return (
    <div 
      className="game-board"
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${GRID_SIZE}, ${CELL_SIZE}px)`,
        gridTemplateRows: `repeat(${GRID_SIZE}, ${CELL_SIZE}px)`,
        gap: '1px',
        backgroundColor: '#1a1a2e',
        padding: '10px',
        borderRadius: '8px',
      }}
    >
      {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, index) => {
        const x = index % GRID_SIZE;
        const y = Math.floor(index / GRID_SIZE);
        const isSnakeHead = gameState.snake.body[0].x === x && gameState.snake.body[0].y === y;
        const isSnakeBody = gameState.snake.body.some((seg, i) => i !== 0 && seg.x === x && seg.y === y);
        const isFood = gameState.food.x === x && gameState.food.y === y;
        
        let cellColor = '#16213e'; // Empty cell
        
        if (isSnakeHead) {
          cellColor = '#00ff88';
        } else if (isSnakeBody) {
          cellColor = '#00cc6a';
        } else if (isFood) {
          cellColor = '#ff4757';
        }
        
        return (
          <div
            key={index}
            className="cell"
            style={{
              width: CELL_SIZE,
              height: CELL_SIZE,
              backgroundColor: cellColor,
              borderRadius: isFood ? '50%' : '4px',
              transition: 'background-color 0.1s',
            }}
          />
        );
      })}
    </div>
  );
};
```

#### Snake.tsx

```typescript
import React from 'react';
import { Snake as SnakeType } from '../game/types';

interface SnakeProps {
  snake: SnakeType;
  cellSize: number;
}

export const Snake: React.FC<SnakeProps> = ({ snake, cellSize }) => {
  return (
    <>
      {snake.body.map((segment, index) => (
        <div
          key={index}
          className={`snake-segment ${index === 0 ? 'head' : 'body'}`}
          style={{
            position: 'absolute',
            left: segment.x * cellSize,
            top: segment.y * cellSize,
            width: cellSize,
            height: cellSize,
            backgroundColor: index === 0 ? '#00ff88' : '#00cc6a',
            borderRadius: index === 0 ? '4px' : '2px',
            zIndex: index === 0 ? 2 : 1,
          }}
        />
      ))}
    </>
  );
};
```

#### Food.tsx

```typescript
import React from 'react';
import { Position } from '../game/types';

interface FoodProps {
  food: Position;
  cellSize: number;
}

export const Food: React.FC<FoodProps> = ({ food, cellSize }) => {
  return (
    <div
      className="food"
      style={{
        position: 'absolute',
        left: food.x * cellSize,
        top: food.y * cellSize,
        width: cellSize,
        height: cellSize,
        backgroundColor: '#ff4757',
        borderRadius: '50%',
        animation: 'pulse 0.5s ease-in-out infinite',
      }}
    />
  );
};
```

#### GameStats.tsx

```typescript
import React from 'react';

interface GameStatsProps {
  score: number;
  mode: 'manual' | 'ai';
  gameLength: number;
  isGameOver: boolean;
}

export const GameStats: React.FC<GameStatsProps> = ({ 
  score, 
  mode, 
  gameLength, 
  isGameOver 
}) => {
  return (
    <div className="game-stats">
      <div className="stat">
        <span className="label">Score:</span>
        <span className="value">{score}</span>
      </div>
      <div className="stat">
        <span className="label">Mode:</span>
        <span className="value">{mode.toUpperCase()}</span>
      </div>
      <div className="stat">
        <span className="label">Moves:</span>
        <span className="value">{gameLength}</span>
      </div>
      {isGameOver && (
        <div className="game-over">
          GAME OVER
        </div>
      )}
    </div>
  );
};
```

#### GameControls.tsx

```typescript
import React from 'react';

interface GameControlsProps {
  mode: 'manual' | 'ai';
  isRunning: boolean;
  onToggleMode: () => void;
  onStartRestart: () => void;
}

export const GameControls: React.FC<GameControlsProps> = ({
  mode,
  isRunning,
  onToggleMode,
  onStartRestart,
}) => {
  return (
    <div className="game-controls">
      <button onClick={onToggleMode}>
        Mode: {mode === 'manual' ? 'Manual' : 'AI'}
      </button>
      <button onClick={onStartRestart}>
        {isRunning ? 'Restart' : 'Start'}
      </button>
    </div>
  );
};
```

### 4.7 Main App Component (`App.tsx`)

```typescript
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameState, Direction, LogEntry } from './game/types';
import { createInitialGameState, updateGame } from './game/gameLogic';
import { QLearningAgent } from './ai/QLearningAgent';
import { encodeState } from './ai/stateEncoder';
import { devLogger } from './logger/devLogger';
import { GameBoard } from './components/GameBoard';
import { GameStats } from './components/GameStats';
import { GameControls } from './components/GameControls';

const GAME_SPEED = 33; // 30 FPS = 33ms

export const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(createInitialGameState());
  const [mode, setMode] = useState<'manual' | 'ai'>('ai');
  const [isRunning, setIsRunning] = useState(false);
  const [episode, setEpisode] = useState(1);
  
  const agentRef = useRef<QLearningAgent | null>(null);
  const prevStateRef = useRef<GameState | null>(null);
  const prevActionRef = useRef<Direction | null>(null);
  
  // Initialize AI agent
  useEffect(() => {
    const initAgent = async () => {
      const agent = new QLearningAgent();
      await agent.loadQTable();
      agentRef.current = agent;
    };
    initAgent();
  }, []);
  
  // Handle keyboard input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (mode !== 'manual') return;
      
      const keyMap: Record<string, Direction> = {
        'ArrowUp': Direction.UP,
        'ArrowRight': Direction.RIGHT,
        'ArrowDown': Direction.DOWN,
        'ArrowLeft': Direction.LEFT,
      };
      
      const action = keyMap[e.key];
      if (action !== undefined && isRunning) {
        setGameState(prev => updateGame(prev, action));
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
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
    setEpisode(1);
  }, []);
  
  return (
    <div className="app">
      <h1>Snake AI</h1>
      <GameStats 
        score={gameState.score}
        mode={mode}
        gameLength={gameState.moves}
        isGameOver={gameState.isGameOver}
      />
      <GameBoard gameState={gameState} />
      <GameControls
        mode={mode}
        isRunning={isRunning}
        onToggleMode={handleToggleMode}
        onStartRestart={handleStartRestart}
      />
    </div>
  );
};

export default App;
```

---

## 5. Training Script Design

### 5.1 Training Script (`scripts/train-ai.ts`)

```typescript
import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { QLearningAgent } from '../src/ai/QLearningAgent';
import { createInitialGameState, updateGame } from '../src/game/gameLogic';
import { encodeState } from '../src/ai/stateEncoder';

const __dirname = dirname(fileURLToPath(import.meta.url));

interface TrainingStats {
  episodes: number;
  totalScore: number;
  maxScore: number;
  avgScore: number;
  deathCauses: {
    wall: number;
    self: number;
  };
}

async function runEpisode(agent: QLearningAgent, isTraining: boolean = true): Promise<{
  score: number;
  moves: number;
  deathCause: 'wall' | 'self';
}> {
  let gameState = createInitialGameState();
  let prevEncoded = encodeState(gameState);
  let prevAction: number | null = null;
  
  while (!gameState.isGameOver) {
    const action = agent.selectAction(gameState, isTraining);
    const newState = updateGame(gameState, action);
    const currEncoded = encodeState(newState);
    
    // Calculate reward
    const prevDist = Math.abs(gameState.snake.body[0].x - gameState.food.x) + 
                     Math.abs(gameState.snake.body[0].y - gameState.food.y);
    const currDist = Math.abs(newState.snake.body[0].x - newState.food.x) + 
                     Math.abs(newState.snake.body[0].y - newState.food.y);
    
    let reward = -0.1; // Normal move
    if (newState.score > gameState.score) {
      reward = 10; // Ate food
    } else if (newState.isGameOver) {
      reward = -10; // Died
    } else if (currDist < prevDist) {
      reward = 0.5; // Closer to food
    } else if (currDist > prevDist) {
      reward = -0.5; // Farther from food
    }
    
    // Update Q-table
    if (isTraining) {
      agent.update(prevEncoded.hash, prevAction || action, reward, currEncoded.hash);
    }
    
    gameState = newState;
    prevEncoded = currEncoded;
    prevAction = action;
  }
  
  // Determine death cause
  const head = gameState.snake.body[0];
  const deathCause: 'wall' | 'self' = 
    head.x < 0 || head.x >= 15 || head.y < 0 || head.y >= 15 ? 'wall' : 'self';
  
  return {
    score: gameState.score,
    moves: gameState.moves,
    deathCause,
  };
}

async function runValidation(agent: QLearningAgent, numGames: number = 100) {
  console.log(`\nRunning validation (${numGames} games)...`);
  
  let totalScore = 0;
  let maxScore = 0;
  let totalMoves = 0;
  const deathCauses = { wall: 0, self: 0 };
  
  for (let i = 0; i < numGames; i++) {
    const result = await runEpisode(agent, false);
    totalScore += result.score;
    maxScore = Math.max(maxScore, result.score);
    totalMoves += result.moves;
    deathCauses[result.deathCause]++;
    
    if ((i + 1) % 20 === 0) {
      console.log(`  Validation progress: ${i + 1}/${numGames}`);
    }
  }
  
  return {
    averageScore: totalScore / numGames,
    maxScore,
    averageGameLength: totalMoves / numGames,
    deathCauses: {
      wall: (deathCauses.wall / numGames) * 100,
      self: (deathCauses.self / numGames) * 100,
      timeout: 0,
    },
  };
}

async function train() {
  console.log('=== Snake AI Training ===\n');
  console.log('Configuration:');
  console.log('  - Grid size: 15×15');
  console.log('  - Training duration: 10 minutes');
  console.log('  - Target speed: Maximize\n');
  
  const agent = new QLearningAgent({
    learningRate: 0.1,
    discountFactor: 0.9,
    epsilonStart: 0.3,
    epsilonEnd: 0.05,
    trainingDuration: 10 * 60 * 1000,
  });
  
  const startTime = Date.now();
  const duration = 10 * 60 * 1000; // 10 minutes
  
  let episodes = 0;
  let totalScore = 0;
  let maxScore = 0;
  const deathCauses = { wall: 0, self: 0 };
  let checkpointCount = 0;
  
  console.log('Starting training...\n');
  
  while (Date.now() - startTime < duration) {
    const batchStart = Date.now();
    let batchEpisodes = 0;
    
    // Run batch of episodes
    while (Date.now() - batchStart < 2000 && Date.now() - startTime < duration) {
      const result = await runEpisode(agent, true);
      episodes++;
      batchEpisodes++;
      totalScore += result.score;
      maxScore = Math.max(maxScore, result.score);
      deathCauses[result.deathCause]++;
    }
    
    // Progress log every 2 seconds
    const elapsed = (Date.now() - startTime) / 1000;
    const epsPerSec = episodes / elapsed;
    const avgScore = totalScore / episodes;
    
    console.log(
      `[${(elapsed / 60).toFixed(1)}m] ` +
      `Episodes: ${episodes.toLocaleString()} | ` +
      `Speed: ${epsPerSec.toFixed(0)} eps/s | ` +
      `Avg Score: ${avgScore.toFixed(2)} | ` +
      `Max Score: ${maxScore}`
    );
    
    // Checkpoint every 2 minutes
    if (Math.floor(elapsed / 120) > checkpointCount) {
      checkpointCount++;
      const checkpointPath = join(__dirname, '../.dev/q-table-checkpoint.json');
      const data = agent.getQTableData();
      data.metadata.episodes = episodes;
      writeFileSync(checkpointPath, JSON.stringify(data));
      console.log(`  ✓ Checkpoint saved (${Object.keys(agent.qTable).length} states)`);
    }
  }
  
  const totalTime = (Date.now() - startTime) / 1000;
  
  console.log('\n=== Training Complete ===\n');
  console.log(`Duration: ${(totalTime / 60).toFixed(2)} minutes`);
  console.log(`Total episodes: ${episodes.toLocaleString()}`);
  console.log(`Average speed: ${(episodes / totalTime).toFixed(0)} episodes/second`);
  console.log(`Final Q-table size: ${Object.keys(agent.qTable).length.toLocaleString()} entries`);
  console.log(`Overall average score: ${(totalScore / episodes).toFixed(2)}`);
  console.log(`Max score achieved: ${maxScore}`);
  
  // Validation
  const validationResults = await runValidation(agent, 100);
  
  console.log('\n=== Validation Results (100 games) ===\n');
  console.log(`Average score: ${validationResults.averageScore.toFixed(2)}`);
  console.log(`Max score: ${validationResults.maxScore}`);
  console.log(`Average game length: ${validationResults.averageGameLength.toFixed(0)} moves`);
  console.log(`Death causes:`);
  console.log(`  - Hit wall: ${validationResults.deathCauses.wall.toFixed(1)}%`);
  console.log(`  - Hit self: ${validationResults.deathCauses.self.toFixed(1)}%`);
  
  // Export Q-table
  const qTableData = agent.getQTableData();
  qTableData.metadata.episodes = episodes;
  qTableData.metadata.trainingDuration = `${(totalTime / 60).toFixed(2)}m`;
  qTableData.metadata.validationResults = validationResults;
  
  const aiDir = join(__dirname, '../src/ai');
  if (!existsSync(aiDir)) {
    mkdirSync(aiDir, { recursive: true });
  }
  
  const qTablePath = join(aiDir, 'q-table.json');
  writeFileSync(qTablePath, JSON.stringify(qTableData, null, 2));
  
  console.log(`\n✓ Q-table saved to: ${qTablePath}`);
  console.log(`  File size: ${(JSON.stringify(qTableData).length / 1024).toFixed(2)} KB`);
  
  console.log('\n=== Training Session Complete ===\n');
}

// Run training
train().catch(console.error);
```

---

## 6. Vite Configuration

### 6.1 Dev Logger Plugin (`vite.config.ts`)

```typescript
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { writeFileSync, mkdirSync, existsSync, appendFileSync } from 'fs';
import { join } from 'path';

function devLoggerPlugin(): Plugin {
  const logDir = join(process.cwd(), '.dev');
  const logFile = join(logDir, 'ai.log');
  
  return {
    name: 'dev-logger',
    configureServer(server) {
      // Ensure log directory exists
      if (!existsSync(logDir)) {
        mkdirSync(logDir, { recursive: true });
      }
      
      // Clear log file on start
      writeFileSync(logFile, '');
      
      // Add middleware to handle log requests
      server.middlewares.use('/__log', (req, res) => {
        if (req.method === 'POST') {
          let body = '';
          req.on('data', chunk => {
            body += chunk.toString();
          });
          req.on('end', () => {
            appendFileSync(logFile, body + '\n');
            res.writeHead(200);
            res.end();
          });
        } else {
          res.writeHead(405);
          res.end();
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    devLoggerPlugin(),
  ],
  server: {
    port: 5173,
  },
});
```

---

## 7. Error Handling & Edge Cases

### 7.1 Q-Table Not Found

```typescript
// Fallback: Start with empty Q-table
async loadQTable(): Promise<void> {
  try {
    const response = await fetch('/ai/q-table.json');
    if (!response.ok) throw new Error('Q-table not found');
    const data = await response.json();
    this.qTable = data.qTable;
  } catch (error) {
    console.warn('Q-table not found, starting with empty table');
    this.qTable = {};
  }
}
```

### 7.2 State Not in Q-Table

```typescript
// Fallback: Use default values (all zeros)
getQValues(stateHash: string): [number, number, number, number] {
  return this.qTable[stateHash] || [0, 0, 0, 0];
}
```

### 7.3 Invalid Action (180-degree turn)

```typescript
// Prevent snake from reversing direction
const oppositeDirections = [
  [Direction.UP, Direction.DOWN],
  [Direction.RIGHT, Direction.LEFT],
];

const isOpposite = oppositeDirections.some(
  ([a, b]) => (a === currentDir && b === action) ||
              (b === currentDir && a === action)
);

const newDirection = isOpposite ? currentDir : action;
```

### 7.4 Log File Size Limit

```typescript
// Rotate log file if exceeds max size
private async flush(): Promise<void> {
  const stats = await fs.stat(this.config.logPath);
  if (stats.size > this.config.maxFileSize) {
    await fs.rename(
      this.config.logPath,
      this.config.logPath + '.old'
    );
  }
  // ... write new logs
}
```

---

## 8. Testing Strategy

### 8.1 Unit Tests

```typescript
// gameLogic.test.ts
describe('Game Logic', () => {
  test('snake moves in correct direction', () => {
    // ...
  });
  
  test('collision detection works', () => {
    // ...
  });
  
  test('food spawns in empty position', () => {
    // ...
  });
});

// QLearningAgent.test.ts
describe('QLearningAgent', () => {
  test('state encoding is consistent', () => {
    // ...
  });
  
  test('Q-value update formula is correct', () => {
    // ...
  });
  
  test('exploration rate decays correctly', () => {
    // ...
  });
});
```

### 8.2 Integration Tests

```typescript
// training.test.ts
describe('Training', () => {
  test('training completes within time limit', async () => {
    // ...
  }, 11 * 60 * 1000); // 11 minutes timeout
  
  test('validation achieves minimum score', async () => {
    // ...
  });
});
```

### 8.3 E2E Tests

```typescript
// e2e/game.test.ts
describe('Game E2E', () => {
  test('manual mode responds to keyboard', async () => {
    // ...
  });
  
  test('AI mode plays automatically', async () => {
    // ...
  });
  
  test('game over resets correctly', async () => {
    // ...
  });
});
```

---

## 9. Performance Considerations

### 9.1 Optimization Strategies

| Area | Strategy | Expected Impact |
|------|----------|-----------------|
| Q-table lookup | Hash map (O(1)) | Fast action selection |
| State encoding | String concatenation | Simple, efficient |
| Logging | Async batch writes | No game loop blocking |
| React renders | Memoization | Smooth 30 FPS |
| Training | No rendering, batch updates | 20.000+ eps/s |

### 9.2 Memory Management

```typescript
// Limit Q-table growth if needed
const MAX_Q_TABLE_SIZE = 200000;

update(stateHash: string, action: number, reward: number, nextStateHash: string): void {
  if (Object.keys(this.qTable).length >= MAX_Q_TABLE_SIZE) {
    // Remove lowest-value entries
    this.pruneQTable();
  }
  // ... normal update
}
```

---

## 10. Security Considerations

| Concern | Mitigation |
|---------|------------|
| Q-table injection | Validate JSON schema on load |
| Log file injection | Sanitize log inputs |
| XSS in UI | React escapes by default |
| Dev mode exposure | Logger only active in DEV mode |

---

## 11. Deployment Checklist

- [ ] Run training script: `node scripts/train-ai.ts`
- [ ] Verify `src/ai/q-table.json` is generated
- [ ] Test manual mode
- [ ] Test AI mode
- [ ] Verify logging in `.dev/ai.log`
- [ ] Run build: `yarn build`
- [ ] Test production build
- [ ] Verify no console errors

---

## 12. Changelog

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 22 Mar 2026 | Initial design specification |

---

## 13. Appendix

### A. Q-Learning Formula Reference

```
Q(s,a) ← Q(s,a) + α × [r + γ × max(Q(s',a')) - Q(s,a)]

Where:
- s = current state
- a = action taken
- r = reward received
- s' = next state
- α = learning rate (0.1)
- γ = discount factor (0.9)
```

### B. Direction Constants

```typescript
Direction.UP = 0    // y - 1
Direction.RIGHT = 1 // x + 1
Direction.DOWN = 2  // y + 1
Direction.LEFT = 3  // x - 1
```

### C. Related Files

- `prd.md` - Product Requirements
- `docs/glossary-log.md` - Log Variables Glossary
- `scripts/train-ai.ts` - Training Script
- `src/ai/QLearningAgent.ts` - AI Agent
- `src/game/gameLogic.ts` - Game Mechanics

---

**Next Steps**:
1. Review and approve this design document
2. Create implementation plan with `writing-plans` skill
3. Begin implementation
