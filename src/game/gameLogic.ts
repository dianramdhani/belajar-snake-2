import { Direction, type GameState, type Position, type Snake } from "./types.ts"

const GRID_SIZE = 15

export function createInitialGameState(): GameState {
  return {
    snake: {
      body: [
        { x: 8, y: 7 },
        { x: 7, y: 7 },
        { x: 6, y: 7 },
      ],
      direction: Direction.RIGHT,
    },
    food: { x: 12, y: 7 },
    score: 0,
    isGameOver: false,
    moves: 0,
  }
}

export function checkCollision(pos: Position, snake: Snake): boolean {
  return snake.body.some((segment) => segment.x === pos.x && segment.y === pos.y)
}

/**
 * BFS SUPER CEPAT: Menggunakan Uint8Array untuk performa maksimal (~50x lebih cepat dari Set)
 */
export function countReachableSpace(head: Position, snake: Snake): number {
  const size = GRID_SIZE * GRID_SIZE
  const visited = new Uint8Array(size) // 0: unvisited, 1: visited
  const grid = new Uint8Array(size)    // 0: empty, 1: snake body
  
  // Tandai seluruh badan ular di grid (kecuali kepala agar tidak menghalangi awal)
  for (let i = 1; i < snake.body.length; i++) {
    const seg = snake.body[i]
    if (seg.x >= 0 && seg.x < GRID_SIZE && seg.y >= 0 && seg.y < GRID_SIZE) {
      grid[seg.y * GRID_SIZE + seg.x] = 1
    }
  }

  const queue: number[] = [head.y * GRID_SIZE + head.x]
  visited[head.y * GRID_SIZE + head.x] = 1
  let count = 0
  let headIdx = 0

  while (headIdx < queue.length && count < 225) {
    const currIdx = queue[headIdx++]
    count++

    const cx = currIdx % GRID_SIZE
    const cy = Math.floor(currIdx / GRID_SIZE)

    // Cek 4 tetangga
    const neighbors = [
      { x: cx, y: cy - 1 },
      { x: cx + 1, y: cy },
      { x: cx, y: cy + 1 },
      { x: cx - 1, y: cy },
    ]

    for (const n of neighbors) {
      if (n.x >= 0 && n.x < GRID_SIZE && n.y >= 0 && n.y < GRID_SIZE) {
        const nIdx = n.y * GRID_SIZE + n.x
        if (visited[nIdx] === 0 && grid[nIdx] === 0) {
          visited[nIdx] = 1
          queue.push(nIdx)
        }
      }
    }
  }

  return count
}

export function updateGame(gameState: GameState, action: Direction): GameState {
  if (gameState.isGameOver) return gameState

  // Prevent opposite direction
  const currentDir = gameState.snake.direction
  const isOpposite =
    (action === Direction.UP && currentDir === Direction.DOWN) ||
    (action === Direction.DOWN && currentDir === Direction.UP) ||
    (action === Direction.LEFT && currentDir === Direction.RIGHT) ||
    (action === Direction.RIGHT && currentDir === Direction.LEFT)

  const newDirection = isOpposite ? currentDir : action
  const head = gameState.snake.body[0]
  const newHead = { ...head }

  if (newDirection === Direction.UP) newHead.y -= 1
  if (newDirection === Direction.DOWN) newHead.y += 1
  if (newDirection === Direction.LEFT) newHead.x -= 1
  if (newDirection === Direction.RIGHT) newHead.x += 1

  // Check wall collision
  if (
    newHead.x < 0 ||
    newHead.x >= GRID_SIZE ||
    newHead.y < 0 ||
    newHead.y >= GRID_SIZE
  ) {
    return { ...gameState, isGameOver: true, moves: gameState.moves + 1 }
  }

  // Check body collision
  if (gameState.snake.body.some((seg) => seg.x === newHead.x && seg.y === newHead.y)) {
    return { ...gameState, isGameOver: true, moves: gameState.moves + 1 }
  }

  const newBody = [newHead, ...gameState.snake.body]
  let newScore = gameState.score
  let newFood = gameState.food

  // Check food
  if (newHead.x === gameState.food.x && newHead.y === gameState.food.y) {
    newScore += 1
    // Generate new food
    let foodPos: Position
    do {
      foodPos = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      }
    } while (newBody.some((seg) => seg.x === foodPos.x && seg.y === foodPos.y))
    newFood = foodPos
  } else {
    newBody.pop()
  }

  return {
    ...gameState,
    snake: {
      body: newBody,
      direction: newDirection,
    },
    food: newFood,
    score: newScore,
    moves: gameState.moves + 1,
  }
}

export function getDangerMask(snake: Snake): number {
  let mask = 0
  const head = snake.body[0]
  const directions = [
    { x: 0, y: -1 }, // N
    { x: 1, y: -1 }, // NE
    { x: 1, y: 0 }, // E
    { x: 1, y: 1 }, // SE
    { x: 0, y: 1 }, // S
    { x: -1, y: 1 }, // SW
    { x: -1, y: 0 }, // W
    { x: -1, y: -1 }, // NW
  ]

  directions.forEach((dir, index) => {
    const checkPos = { x: head.x + dir.x, y: head.y + dir.y }
    if (
      checkCollision(checkPos, snake) ||
      checkPos.x < 0 ||
      checkPos.x >= GRID_SIZE ||
      checkPos.y < 0 ||
      checkPos.y >= GRID_SIZE
    ) {
      mask |= 1 << index
    }
  })

  return mask
}

export function getDistanceRadar(snake: Snake): number {
  const head = snake.body[0]
  const directions = [
    { x: 0, y: -1 }, // N (bit 0-1)
    { x: 1, y: 0 },  // E (bit 2-3)
    { x: 0, y: 1 },  // S (bit 4-5)
    { x: -1, y: 0 }, // W (bit 6-7)
  ]

  let radar = 0

  directions.forEach((dir, index) => {
    let distance = 0
    let currentPos = { x: head.x + dir.x, y: head.y + dir.y }

    for (let d = 0; d < 5; d++) {
      const isWall = currentPos.x < 0 || currentPos.x >= GRID_SIZE || currentPos.y < 0 || currentPos.y >= GRID_SIZE
      const isBody = snake.body.some(
        (seg, i) => i > 0 && seg.x === currentPos.x && seg.y === currentPos.y
      )

      if (isWall || isBody) {
        break
      }

      distance++
      currentPos = { x: currentPos.x + dir.x, y: currentPos.y + dir.y }
    }

    const bucket = distance === 0 ? 3 : (distance <= 2 ? 2 : (distance <= 4 ? 1 : 0))
    radar |= bucket << (index * 2)
  })

  return radar
}
