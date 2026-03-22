import { getDangerMask } from "../game/gameLogic.ts"
import type { GameState } from "../game/types.ts"

export interface EncodedState {
  hash: string
  headX: number
  headY: number
  direction: number
  foodX: number
  foodY: number
  dangerMask: number
}

export function encodeState(gameState: GameState): EncodedState {
  const head = gameState.snake.body[0]
  const dangerMask = getDangerMask(gameState.snake)

  const hash = `${head.x},${head.y},${gameState.snake.direction},${gameState.food.x},${gameState.food.y},${dangerMask}`

  return {
    hash,
    headX: head.x,
    headY: head.y,
    direction: gameState.snake.direction,
    foodX: gameState.food.x,
    foodY: gameState.food.y,
    dangerMask,
  }
}

export function decodeState(hash: string): EncodedState {
  const [headX, headY, direction, foodX, foodY, dangerMask] = hash
    .split(",")
    .map(Number)

  return {
    hash,
    headX,
    headY,
    direction,
    foodX,
    foodY,
    dangerMask,
  }
}

export function getShortHash(hash: string): string {
  // Convert to short hex for logging
  let num = 0
  for (let i = 0; i < hash.length; i++) {
    num = (num << 5) - num + hash.charCodeAt(i)
    num |= 0
  }
  return "0x" + Math.abs(num).toString(16).toUpperCase().padStart(4, "0")
}
