import { countReachableSpace, updateGame } from "../game/gameLogic.ts"
import { Direction, type GameState, type QTableData } from "../game/types.ts"
import { encodeState } from "./stateEncoder.ts"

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
    const encoded = encodeState(gameState)
    const qValues = this.getQValues(encoded.hash)

    // Tentukan aksi yang AMAN (tidak langsung mati)
    // dangerMask bits: N=0, NE=1, E=2, SE=3, S=4, SW=5, W=6, NW=7
    // Direction mapping: UP=0→bit0(N), RIGHT=1→bit2(E), DOWN=2→bit4(S), LEFT=3→bit6(W)
    const dirToBit = [0, 2, 4, 6]
    const oppositeDir = [2, 3, 0, 1] // UP↔DOWN, RIGHT↔LEFT

    const safeActions: Direction[] = []
    for (let d = 0; d < 4; d++) {
      // Lewati arah berlawanan (akan diabaikan oleh updateGame)
      if (d === oppositeDir[gameState.snake.direction]) continue
      // Lewati arah berbahaya (tembok atau badan ular)
      if (encoded.dangerMask & (1 << dirToBit[d])) continue
      safeActions.push(d as Direction)
    }

    // Jika tidak ada aksi aman, izinkan semua arah non-opposite (terjebak)
    if (safeActions.length === 0) {
      for (let d = 0; d < 4; d++) {
        if (d !== oppositeDir[gameState.snake.direction]) {
          safeActions.push(d as Direction)
        }
      }
    }

    // Eksplorasi: aksi acak dari pilihan AMAN saja
    if (isTraining && Math.random() < this.getEpsilon()) {
      return safeActions[Math.floor(Math.random() * safeActions.length)]
    }

    // Eksploitasi: Q-value terbaik, jika tie gunakan space reachable tertinggi
    let bestAction = safeActions[0]
    let bestValue = qValues[safeActions[0]]
    let bestSpace = 0

    for (const action of safeActions) {
      const value = qValues[action]
      const simulatedState = updateGame(gameState, action)
      const space = simulatedState.isGameOver ? 0 : countReachableSpace(simulatedState.snake.body[0], simulatedState.snake)
      
      if (value > bestValue || (value === bestValue && space > bestSpace)) {
        bestValue = value
        bestSpace = space
        bestAction = action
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
