import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs"
import os from "os"
import { dirname, join } from "path"
import { fileURLToPath } from "url"
import { isMainThread, parentPort, Worker, workerData } from "worker_threads"

import { QLearningAgent } from "../src/ai/QLearningAgent.ts"
import { encodeState } from "../src/ai/stateEncoder.ts"
import { countReachableSpace,createInitialGameState, updateGame } from "../src/game/gameLogic.ts"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

async function runEpisode(
  agent: QLearningAgent,
  isTraining: boolean = true
): Promise<{
  score: number
  moves: number
  deathCause: "wall" | "self" | "timeout"
}> {
  let gameState = createInitialGameState()
  let prevEncoded = encodeState(gameState)

  const MAX_MOVES = 2000

  while (!gameState.isGameOver && gameState.moves < MAX_MOVES) {
    const action = agent.selectAction(gameState, isTraining)
    const newState = updateGame(gameState, action)
    const currEncoded = encodeState(newState)

    const prevDist =
      Math.abs(gameState.snake.body[0].x - gameState.food.x) +
      Math.abs(gameState.snake.body[0].y - gameState.food.y)
    const currDist =
      Math.abs(newState.snake.body[0].x - newState.food.x) +
      Math.abs(newState.snake.body[0].y - newState.food.y)

    // Hitung space reachable sebelum dan sesudah
    const prevSpace = countReachableSpace(gameState.snake.body[0], gameState.snake)
    const currSpace = countReachableSpace(newState.snake.body[0], newState.snake)
    const spaceRatio = currSpace / prevSpace

    // REWARD SHAPING
    let reward = -0.05 // Penalti langkah lebih besar untuk efisiensi
    if (newState.isGameOver) {
      reward = -5.0 // Penalti mati
    } else if (newState.score > gameState.score) {
      reward = 5.0 // Hadiah makan
    } else if (currDist < prevDist) {
      // Reward mendekati food, tapi penalti jika space berkurang drastis
      if (spaceRatio < 0.5) {
        reward = -0.5 // Penalti memilih jalan sempit
      } else {
        reward = 0.3 // Hadiah mendekati dengan space aman
      }
    }

    // Reward untuk space reachable: dorong area luas
    if (spaceRatio > 1.0) {
      reward += 0.2 // Bonus jika space bertambah
    } else if (spaceRatio < 0.8) {
      reward -= 0.3 // Penalti jika space berkurang signifikan
    }

    // Momentum bonus: reward lebih besar untuk tetap lurus
    // Mencegah zigzag yang membuat badan padat dan mudah terjebak
    if (!newState.isGameOver && newState.snake.direction === gameState.snake.direction) {
      reward += 0.2
    }

    if (isTraining) {
      agent.update(
        prevEncoded.hash,
        action,
        reward,
        currEncoded.hash
      )
    }

    gameState = newState
    prevEncoded = currEncoded
  }

  // Penalti timeout: AI yang berputar tanpa tujuan harus dihukum
  if (!gameState.isGameOver && gameState.moves >= MAX_MOVES && isTraining) {
    agent.update(
      prevEncoded.hash,
      gameState.snake.direction,
      -3.0, // Penalti timeout (lebih ringan dari mati, tapi cukup tegas)
      prevEncoded.hash
    )
  }

  const head = gameState.snake.body[0]
  let deathCause: "wall" | "self" | "timeout" = "wall"

  if (gameState.moves >= MAX_MOVES) {
    deathCause = "timeout"
  } else if (head.x < 0 || head.x >= 15 || head.y < 0 || head.y >= 15) {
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

// ================= MAIN THREAD / WORKER =================
if (isMainThread) {
  trainMain().catch(console.error)
} else {
  trainWorker().catch(console.error)
}

async function trainMain() {
  const numCores = Math.max(1, os.cpus().length - 1)
  console.log("=== Snake AI Training (CREATIVE / EXPLORATIVE MODE) ===\n")
  console.log(`  - CPU Cores Utilized: ${numCores}`)
  console.log(`  - Gamma: 0.95 (Longer Foresight)`)

  const trainingDurationMs = 5 * 60 * 60 * 1000 // 5 hours
  const aiDir = join(__dirname, "../public/ai")
  const qTablePath = join(aiDir, "q-table.json")

  let isResuming = false
  let existingData: {
    qTable: Record<string, [number, number, number, number]>
  } | null = null

  if (existsSync(qTablePath)) {
    try {
      const data = JSON.parse(readFileSync(qTablePath, "utf-8"))
      if (data && data.qTable) {
        existingData = data
        isResuming = true
        console.log(`Found existing Q-table, loading...`)
      }
    } catch (e) {
      console.warn("  ⚠ Failed to load existing Q-table.", e)
    }
  }

  const masterQTable: Record<string, [number, number, number, number]> = existingData
    ? existingData.qTable
    : {}

  let totalEpisodes = 0
  let totalScore = 0
  let maxScore = 0
  const startTime = Date.now()
  let lastLogTime = Date.now()
  let lastCheckpointTime = Date.now()

  const workers: Worker[] = []

  for (let i = 0; i < numCores; i++) {
    const worker = new Worker(__filename, {
      execArgv: ["--import", "tsx"],
      workerData: {
        isResuming,
        trainingDurationMs,
        initialQTable: masterQTable,
      },
    })

    worker.on("message", (msg) => {
      if (msg.type === "BATCH_UPDATE") {
        totalEpisodes += msg.episodes
        totalScore += msg.score
        if (msg.maxScore > maxScore) maxScore = msg.maxScore

        for (const [hash, values] of Object.entries(msg.updates)) {
          masterQTable[hash] = values as [number, number, number, number]
        }
      }
    })

    worker.on("error", (err) => {
      console.error(`Worker error:`, err)
    })

    workers.push(worker)
  }

  const monitorInterval = setInterval(() => {
    const now = Date.now()
    const elapsed = (now - startTime) / 1000

    if (now - lastLogTime >= 2000) {
      lastLogTime = now
      const epsPerSec = totalEpisodes / elapsed
      const avgScore = totalEpisodes === 0 ? 0 : totalScore / totalEpisodes

      console.log(
        `[${(elapsed / 60).toFixed(1)}m] ` +
          `Episodes: ${totalEpisodes.toLocaleString()} | ` +
          `Speed: ${epsPerSec.toFixed(0)} eps/s | ` +
          `Avg Score: ${avgScore.toFixed(2)} | ` +
          `Max Score: ${maxScore}`
      )
    }

    if (now - lastCheckpointTime >= 120000) {
      lastCheckpointTime = now
      const outData = {
        metadata: {
          trainingDate: new Date().toISOString(),
          episodes: totalEpisodes,
          gridSize: 15,
        },
        qTable: masterQTable,
      }
      if (!existsSync(aiDir)) mkdirSync(aiDir, { recursive: true })
      writeFileSync(qTablePath, JSON.stringify(outData))
      console.log(`  ✓ Checkpoint saved (${Object.keys(masterQTable).length} states)`)
    }

    if (now - startTime >= trainingDurationMs) {
      clearInterval(monitorInterval)
      for (const w of workers) w.terminate()

      // Final save: simpan Q-table terakhir sebelum keluar
      const finalData = {
        metadata: {
          trainingDate: new Date().toISOString(),
          episodes: totalEpisodes,
          gridSize: 15,
        },
        qTable: masterQTable,
      }
      if (!existsSync(aiDir)) mkdirSync(aiDir, { recursive: true })
      writeFileSync(qTablePath, JSON.stringify(finalData))
      console.log(`\n  ✓ Final save completed (${Object.keys(masterQTable).length} states)`)
      console.log(`  ✓ Total episodes: ${totalEpisodes.toLocaleString()}`)
      process.exit(0)
    }
  }, 1000)
}

async function trainWorker() {
  const { isResuming, trainingDurationMs, initialQTable } = workerData

  const agent = new QLearningAgent({
    learningRate: 0.1,
    discountFactor: 0.95,
    epsilonStart: isResuming ? 0.05 : 0.4, // Mulai dari eksplorasi yang lebih tinggi
    epsilonEnd: 0.1, // Jaga agar tetap ada rasa ingin tahu 10% selamanya
    trainingDuration: trainingDurationMs,
  })

  agent.qTable = initialQTable || {}
  agent.startTraining()

  const startTime = Date.now()
  let localUpdates: Record<string, [number, number, number, number]> = {}

  const originalUpdate = agent.update.bind(agent)
  agent.update = (stateHash, action, reward, nextStateHash) => {
    originalUpdate(stateHash, action, reward, nextStateHash)
    // Shallow-copy agar tidak ada race condition saat postMessage serialize
    localUpdates[stateHash] = [...agent.qTable[stateHash]] as [number, number, number, number]
  }

  while (Date.now() - startTime < trainingDurationMs) {
    const batchStart = Date.now()
    let batchScore = 0
    let batchMaxScore = 0
    let batchEpisodes = 0

    while (Date.now() - batchStart < 1000) {
      const result = await runEpisode(agent, true)
      batchEpisodes++
      batchScore += result.score
      if (result.score > batchMaxScore) batchMaxScore = result.score
    }

    parentPort?.postMessage({
      type: "BATCH_UPDATE",
      episodes: batchEpisodes,
      score: batchScore,
      maxScore: batchMaxScore,
      updates: localUpdates,
    })

    localUpdates = {}
  }
}
