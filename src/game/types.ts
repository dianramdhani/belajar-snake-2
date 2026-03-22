export interface Position {
  x: number
  y: number
}

export type Direction = 0 | 1 | 2 | 3

export const Direction = {
  UP: 0 as Direction,
  RIGHT: 1 as Direction,
  DOWN: 2 as Direction,
  LEFT: 3 as Direction,
}

export interface Snake {
  body: Position[] // Index 0 = head
  direction: Direction
}

export interface GameState {
  snake: Snake
  food: Position
  score: number
  isGameOver: boolean
  moves: number
}

export interface QTableData {
  metadata: {
    trainingDate: string
    episodes: number
    gridSize: number
    trainingDuration: string
    validationResults?: ValidationResults
  }
  qTable: Record<string, [number, number, number, number]>
}

export interface ValidationResults {
  averageScore: number
  maxScore: number
  averageGameLength: number
  deathCauses: {
    wall: number
    self: number
    timeout: number
  }
}

export interface LogEntry {
  episode: number
  headPos: Position
  foodPos: Position
  direction: Direction
  action: Direction
  stateHash: string
  qValueBefore: number
  qValueAfter: number
  reward: number
  isExploring: boolean
  distanceToFood: number
  dangerLevel: number
  gameLength: number
}
