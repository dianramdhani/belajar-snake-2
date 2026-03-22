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
  foodRelativeX: number
  foodRelativeY: number
}

export function encodeState(gameState: GameState): EncodedState {
  const head = gameState.snake.body[0]
  const dangerMask = getDangerMask(gameState.snake)

  // Gunakan posisi RELATIF apel agar AI belajar jauh lebih cepat
  const foodRelativeX = gameState.food.x > head.x ? 1 : (gameState.food.x < head.x ? -1 : 0);
  const foodRelativeY = gameState.food.y > head.y ? 1 : (gameState.food.y < head.y ? -1 : 0);

  // Hash minimalis yang terbukti ampuh mencapai skor 41
  const hash = `${foodRelativeX},${foodRelativeY},${gameState.snake.direction},${dangerMask}`

  return {
    hash,
    headX: head.x,
    headY: head.y,
    direction: gameState.snake.direction,
    foodX: gameState.food.x,
    foodY: gameState.food.y,
    dangerMask,
    foodRelativeX,
    foodRelativeY,
  }
}

export function decodeState(hash: string): EncodedState {
  const [foodRelX, foodRelY, direction, dangerMask] = hash
    .split(",")
    .map(Number)

  return {
    hash,
    headX: 0,
    headY: 0,
    direction: direction || 0,
    foodX: 0,
    foodY: 0,
    dangerMask: dangerMask || 0,
    foodRelativeX: foodRelX || 0,
    foodRelativeY: foodRelY || 0,
  } 
}

export function getShortHash(hash: string): string {
  let num = 0
  for (let i = 0; i < hash.length; i++) {
    num = (num << 5) - num + hash.charCodeAt(i)
    num |= 0
  }
  return "0x" + Math.abs(num).toString(16).toUpperCase().padStart(4, "0")
}
