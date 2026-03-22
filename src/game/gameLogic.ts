import { Direction, type GameState, type Position, type Snake } from "./types.ts"

const GRID_SIZE = 15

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
  }
}

export function spawnFood(snakeBody: Position[]): Position {
  let position: Position
  do {
    position = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
    }
  } while (
    snakeBody.some((seg) => seg.x === position.x && seg.y === position.y)
  )
  return position
}

export function getNextHeadPosition(snake: Snake): Position {
  const head = snake.body[0]
  switch (snake.direction) {
    case Direction.UP:
      return { x: head.x, y: head.y - 1 }
    case Direction.RIGHT:
      return { x: head.x + 1, y: head.y }
    case Direction.DOWN:
      return { x: head.x, y: head.y + 1 }
    case Direction.LEFT:
      return { x: head.x - 1, y: head.y }
  }
  return head
}

export function checkCollision(position: Position, snake: Snake): boolean {
  // Wall collision
  if (
    position.x < 0 ||
    position.x >= GRID_SIZE ||
    position.y < 0 ||
    position.y >= GRID_SIZE
  ) {
    return true
  }
  // Self collision (exclude tail if not growing)
  return snake.body.some(
    (seg, index) =>
      index !== snake.body.length - 1 &&
      seg.x === position.x &&
      seg.y === position.y
  )
}

export function moveSnake(gameState: GameState, grow: boolean): GameState {
  const newHead = getNextHeadPosition(gameState.snake)
  const newBody = [newHead, ...gameState.snake.body]

  if (!grow) {
    newBody.pop()
  }

  return {
    ...gameState,
    snake: {
      ...gameState.snake,
      body: newBody,
    },
    moves: gameState.moves + 1,
  }
}

export function updateGame(gameState: GameState, action: Direction): GameState {
  // Prevent 180-degree turns
  const oppositeDirections = [
    [Direction.UP, Direction.DOWN],
    [Direction.RIGHT, Direction.LEFT],
  ]

  const isOpposite = oppositeDirections.some(
    ([a, b]) =>
      (a === gameState.snake.direction && b === action) ||
      (b === gameState.snake.direction && a === action)
  )

  const newDirection = isOpposite ? gameState.snake.direction : action

  let newGameState: GameState = {
    ...gameState,
    snake: {
      ...gameState.snake,
      direction: newDirection,
    },
  }

  const newHead = getNextHeadPosition(newGameState.snake)
  const collision = checkCollision(newHead, newGameState.snake)

  if (collision) {
    return {
      ...newGameState,
      isGameOver: true,
    }
  }

  const ateFood =
    newHead.x === gameState.food.x && newHead.y === gameState.food.y

  newGameState = moveSnake(newGameState, ateFood)

  if (ateFood) {
    newGameState.score += 1
    newGameState.food = spawnFood(newGameState.snake.body)
  }

  return newGameState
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
