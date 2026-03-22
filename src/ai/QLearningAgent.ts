import { getDangerMask } from "../game/gameLogic.ts"
import { Direction, type GameState, type QTableData } from "../game/types.ts"

interface QLearningConfig {
  learningRate: number // α (alpha)
  discountFactor: number // γ (gamma)
  epsilonStart: number // Initial exploration rate
  epsilonEnd: number // Final exploration rate
  trainingDuration: number // ms
}

const DEFAULT_CONFIG: QLearningConfig = {
  learningRate: 0.1,
  discountFactor: 0.9,
  epsilonStart: 0.3,
  epsilonEnd: 0.05,
  trainingDuration: 10 * 60 * 1000, // 10 minutes
}

export class QLearningAgent {
  public qTable: Record<string, [number, number, number, number]> = {}
  private config: QLearningConfig
  private trainingStartTime: number | null = null

  constructor(config: Partial<QLearningConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  async loadQTable(): Promise<void> {
    try {
      if (typeof window === "undefined") {
        return // Skip loading in Node.js (training script)
      }
      const response = await fetch("/ai/q-table.json")
      if (!response.ok) throw new Error("Q-table not found")
      const data: QTableData = await response.json()
      this.qTable = data.qTable
      console.log(
        `Loaded Q-table with ${Object.keys(this.qTable).length} entries`
      )
    } catch (error) {
      console.warn("Failed to load Q-table, starting empty:", error)
      this.qTable = {}
    }
  }

  encodeState(gameState: GameState): string {
    const head = gameState.snake.body[0]
    const dangerMask = getDangerMask(gameState.snake)

    return `${head.x},${head.y},${gameState.snake.direction},${gameState.food.x},${gameState.food.y},${dangerMask}`
  }

  getQValues(stateHash: string): [number, number, number, number] {
    return this.qTable[stateHash] || [0, 0, 0, 0]
  }

  getEpsilon(): number {
    if (!this.trainingStartTime) return this.config.epsilonEnd

    const elapsed = Date.now() - this.trainingStartTime
    const progress = Math.min(elapsed / this.config.trainingDuration, 1)

    return (
      this.config.epsilonStart -
      progress * (this.config.epsilonStart - this.config.epsilonEnd)
    )
  }

  startTraining(): void {
    this.trainingStartTime = Date.now()
  }

  selectAction(gameState: GameState, isTraining: boolean = false): Direction {
    const stateHash = this.encodeState(gameState)
    const qValues = this.getQValues(stateHash)

    // Exploration: random action
    if (isTraining && Math.random() < this.getEpsilon()) {
      return Math.floor(Math.random() * 4) as Direction
    }

    // Exploitation: best Q-value
    let bestAction: Direction = Direction.UP
    let bestValue = qValues[0]

    for (let i = 1; i < 4; i++) {
      if (qValues[i] > bestValue) {
        bestValue = qValues[i]
        bestAction = i as Direction
      }
    }

    return bestAction
  }

  update(
    stateHash: string,
    action: Direction,
    reward: number,
    nextStateHash: string
  ): void {
    const qValues = this.getQValues(stateHash)
    const nextQValues = this.getQValues(nextStateHash)
    const maxNextQ = Math.max(...nextQValues)

    // Q-Learning update formula
    const oldQ = qValues[action]
    const newQ =
      oldQ +
      this.config.learningRate *
        (reward + this.config.discountFactor * maxNextQ - oldQ)

    qValues[action] = newQ
    this.qTable[stateHash] = qValues
  }

  getQTableData(): QTableData {
    return {
      metadata: {
        trainingDate: new Date().toISOString(),
        episodes: 0,
        gridSize: 15,
        trainingDuration: "10m",
      },
      qTable: this.qTable,
    }
  }

  getQTableSize(): number {
    return Object.keys(this.qTable).length
  }
}
