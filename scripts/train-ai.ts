import { existsSync, mkdirSync, readFileSync,writeFileSync } from "fs"
import { dirname, join } from "path"
import { fileURLToPath } from "url"

import { QLearningAgent } from "../src/ai/QLearningAgent"
import { encodeState } from "../src/ai/stateEncoder"
import { createInitialGameState, updateGame } from "../src/game/gameLogic"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

async function runEpisode(
  agent: QLearningAgent,
  isTraining: boolean = true
): Promise<{
  score: number
  moves: number
  deathCause: "wall" | "self"
}> {
  let gameState = createInitialGameState()
  let prevEncoded = encodeState(gameState)
  let prevAction: import("../src/game/types").Direction | null = null

  // Ensure game doesn't run infinitely (e.g. going in loops forever)
  const MAX_MOVES = 2000

  while (!gameState.isGameOver && gameState.moves < MAX_MOVES) {
    const action = agent.selectAction(gameState, isTraining)
    const newState = updateGame(gameState, action)
    const currEncoded = encodeState(newState)

    // Calculate reward
    const prevDist =
      Math.abs(gameState.snake.body[0].x - gameState.food.x) +
      Math.abs(gameState.snake.body[0].y - gameState.food.y)
    const currDist =
      Math.abs(newState.snake.body[0].x - newState.food.x) +
      Math.abs(newState.snake.body[0].y - newState.food.y)

    let reward = -0.1 // Normal move
    if (newState.score > gameState.score) {
      reward = 10 // Ate food
    } else if (newState.isGameOver) {
      reward = -10 // Died
    } else if (currDist < prevDist) {
      reward = 0.5 // Closer to food
    } else if (currDist > prevDist) {
      reward = -0.5 // Farther from food
    }

    // Update Q-table
    if (isTraining) {
      agent.update(
        prevEncoded.hash,
        prevAction !== null ? prevAction : action,
        reward,
        currEncoded.hash
      )
    }

    gameState = newState
    prevEncoded = currEncoded
    prevAction = action
  }

  // Determine death cause
  const head = gameState.snake.body[0]
  let deathCause: "wall" | "self" = "wall"

  if (gameState.moves >= MAX_MOVES) {
    // If timeout, just classify as self for metric simplicity, though death is technically timeout
    deathCause = "self"
  } else if (
    head.x < 0 ||
    head.x >= 15 ||
    head.y < 0 ||
    head.y >= 15
  ) {
    deathCause = "wall"
  } else {
    deathCause = "self"
  }

  return {
    score: gameState.score,
    moves: gameState.moves,
    deathCause,
  }
}

async function runValidation(agent: QLearningAgent, numGames: number = 100) {
  console.log(`\nRunning validation (${numGames} games)...`)

  let totalScore = 0
  let maxScore = 0
  let totalMoves = 0
  const deathCauses = { wall: 0, self: 0 }

  for (let i = 0; i < numGames; i++) {
    const result = await runEpisode(agent, false)
    totalScore += result.score
    maxScore = Math.max(maxScore, result.score)
    totalMoves += result.moves
    deathCauses[result.deathCause]++

    if ((i + 1) % 20 === 0) {
      console.log(`  Validation progress: ${i + 1}/${numGames}`)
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
  }
}

async function train() {
  console.log("=== Snake AI Training ===\n")
  console.log("Configuration:")
  console.log("  - Grid size: 15×15")
  console.log("  - Training duration: 5 hours")
  console.log("  - Target speed: Maximize\n")

  const trainingDurationMs = 5 * 60 * 60 * 1000 // 5 hours

  const aiDir = join(__dirname, "../public/ai")
  const qTablePath = join(aiDir, "q-table.json")
  
  let isResuming = false
  let existingData: { qTable: Record<string, [number, number, number, number]> } | null = null

  if (existsSync(qTablePath)) {
    try {
      const data = JSON.parse(readFileSync(qTablePath, "utf-8"))
      if (data && data.qTable) {
        existingData = data
        isResuming = true
      }
    } catch (e) {
      console.warn("  ⚠ Failed to load existing Q-table, starting from scratch.", e)
    }
  }

  const agent = new QLearningAgent({
    learningRate: 0.1,
    discountFactor: 0.9,
    // Jika melanjutkan (AI sudah pintar), kita kurangi keinginan eksplorasinya (isengnya)
    epsilonStart: isResuming ? 0.05 : 0.3,
    epsilonEnd: isResuming ? 0.01 : 0.05,
    trainingDuration: trainingDurationMs,
  })

  // Start the timer for exploration decay
  agent.startTraining()

  if (isResuming && existingData) {
    console.log(`Found existing Q-table, loading...`)
    agent.qTable = existingData.qTable
    console.log(`  ✓ Resumed from existing Q-table with ${Object.keys(agent.qTable).length.toLocaleString()} states`)
    console.log(`  ✓ Auto-adjusted Exploration Rate (Epsilon) to 0.05 -> 0.01\n`)
  } else {
    console.log("No existing Q-table found. Starting from scratch.\n")
  }

  const startTime = Date.now()

  let episodes = 0
  let totalScore = 0
  let maxScore = 0
  const deathCauses = { wall: 0, self: 0 }
  let checkpointCount = 0

  console.log("Starting training...\n")

  // For visual progress without filling terminal too fast
  let lastLogTime = Date.now()

  while (Date.now() - startTime < trainingDurationMs) {
    const batchStart = Date.now()

    // Run batch of episodes (e.g., for 1-2 seconds)
    while (
      Date.now() - batchStart < 2000 &&
      Date.now() - startTime < trainingDurationMs
    ) {
      const result = await runEpisode(agent, true)
      episodes++
      totalScore += result.score
      maxScore = Math.max(maxScore, result.score)
      deathCauses[result.deathCause]++
    }

    const elapsed = (Date.now() - startTime) / 1000

    // Progress log every ~2 seconds
    if (Date.now() - lastLogTime >= 2000) {
      lastLogTime = Date.now()
      const epsPerSec = episodes / elapsed
      const avgScore = totalScore / episodes

      console.log(
        `[${(elapsed / 60).toFixed(1)}m] ` +
          `Episodes: ${episodes.toLocaleString()} | ` +
          `Speed: ${epsPerSec.toFixed(0)} eps/s | ` +
          `Avg Score: ${avgScore.toFixed(2)} | ` +
          `Max Score: ${maxScore}`
      )
    }

    // Checkpoint directly to src/ai every 2 minutes! (Allows live preview with yarn dev)
    if (Math.floor(elapsed / 120) > checkpointCount) {
      checkpointCount++
      const data = agent.getQTableData()
      data.metadata.episodes = episodes
      writeFileSync(qTablePath, JSON.stringify(data))
      console.log(
        `  ✓ Live checkpoint saved to game folder (${Object.keys(agent.qTable).length.toLocaleString()} states)`
      )
    }
  }

  const totalTime = (Date.now() - startTime) / 1000

  console.log("\n=== Training Complete ===\n")
  console.log(`Duration: ${(totalTime / 60).toFixed(2)} minutes`)
  console.log(`Total episodes: ${episodes.toLocaleString()}`)
  console.log(
    `Average speed: ${(episodes / totalTime).toFixed(0)} episodes/second`
  )
  console.log(
    `Final Q-table size: ${Object.keys(
      agent.qTable
    ).length.toLocaleString()} entries`
  )
  console.log(`Overall average score: ${(totalScore / episodes).toFixed(2)}`)
  console.log(`Max score achieved: ${maxScore}`)

  // Validation
  const validationResults = await runValidation(agent, 100)

  console.log("\n=== Validation Results (100 games) ===\n")
  console.log(`Average score: ${validationResults.averageScore.toFixed(2)}`)
  console.log(`Max score: ${validationResults.maxScore}`)
  console.log(
    `Average game length: ${validationResults.averageGameLength.toFixed(
      0
    )} moves`
  )
  console.log(`Death causes:`)
  console.log(
    `  - Hit wall: ${validationResults.deathCauses.wall.toFixed(1)}%`
  )
  console.log(
    `  - Hit self: ${validationResults.deathCauses.self.toFixed(1)}%`
  )

  // Export Q-table
  const qTableData = agent.getQTableData()
  qTableData.metadata.episodes = episodes
  qTableData.metadata.trainingDuration = `${(totalTime / 60).toFixed(2)}m`
  qTableData.metadata.validationResults = validationResults

  if (!existsSync(aiDir)) {
    mkdirSync(aiDir, { recursive: true })
  }

  writeFileSync(qTablePath, JSON.stringify(qTableData, null, 2))

  console.log(`\n✓ Q-table saved to: public/ai/q-table.json`)
  console.log(
    `  File size: ${(JSON.stringify(qTableData).length / 1024).toFixed(
      2
    )} KB`
  )

  console.log("\n=== Training Session Complete ===\n")
}

// Run training
train().catch(console.error)
