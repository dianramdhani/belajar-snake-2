import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs"
import os from "os"
import { dirname, join } from "path"
import { fileURLToPath } from "url"
import { isMainThread, parentPort, Worker, workerData } from "worker_threads"

import { QLearningAgent } from "../src/ai/QLearningAgent.ts"
import { encodeState } from "../src/ai/stateEncoder.ts"
import { createInitialGameState, updateGame } from "../src/game/gameLogic.ts"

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
  let prevAction: import("../src/game/types.ts").Direction | null = null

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

    let reward = -0.1
    if (newState.score > gameState.score) {
      reward = 10
    } else if (newState.isGameOver) {
      reward = -10
    } else if (currDist < prevDist) {
      reward = 0.5
    } else if (currDist > prevDist) {
      reward = -0.5
    }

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

  const head = gameState.snake.body[0]
  let deathCause: "wall" | "self" = "wall"

  if (gameState.moves >= MAX_MOVES) {
    deathCause = "self"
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

// ================= MAIN THREAD =================
if (isMainThread) {
  trainMain().catch(console.error)
} else {
  trainWorker().catch(console.error)
}

async function trainMain() {
  // Sisakan 1 core agar UI/Browser tidak lag saat latihan berjalan
  const numCores = Math.max(1, os.cpus().length - 1)
  console.log("=== Snake AI Training (MULTI-CORE NODE) ===\n")
  console.log("Configuration:")
  console.log(`  - CPU Cores Utilized: ${numCores}`)
  console.log(`  - Grid size: 15×15`)
  console.log(`  - Training duration: 5 hours`)
  console.log(`  - Target speed: Maximize\n`)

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
        console.log(
          `  ✓ Resumed from existing Q-table with ${Object.keys(
            existingData!.qTable
          ).length.toLocaleString()} states\n`
        )
      }
    } catch (e) {
      console.warn("  ⚠ Failed to load existing Q-table, starting from scratch.", e)
    }
  }

  // Master memori QTable yang akan digabungkan dari sumbangan worker-worker
  const masterQTable: Record<string, [number, number, number, number]> = existingData
    ? existingData.qTable
    : {}

  let totalEpisodes = 0
  let totalScore = 0
  let maxScore = 0

  const startTime = Date.now()
  let lastLogTime = Date.now()
  let lastCheckpointTime = Date.now()

  console.log("Starting multi-core training...\n")

  const workers: Worker[] = []

  for (let i = 0; i < numCores; i++) {
    // Jalankan scripts/train-ai.ts kembali tapi kali ini akan masuk ke logic 'else'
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

        // Menggabungkan Q-Table baru hasil penemuan thread ini ke Master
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

  // Timer untuk monitor setiap 1 detik
  const monitorInterval = setInterval(() => {
    const now = Date.now()
    const elapsed = (now - startTime) / 1000

    // Log progress setiap 2 detik
    if (now - lastLogTime >= 2000) {
      lastLogTime = now
      const epsPerSec = totalEpisodes / elapsed
      const avgScore = totalEpisodes === 0 ? 0 : totalScore / totalEpisodes

      console.log(
        `[${(elapsed / 60).toFixed(1)}m] ` +
          `Episodes: ${totalEpisodes.toLocaleString()} | ` +
          `Threads: ${numCores} | ` +
          `Speed: ${epsPerSec.toFixed(0)} eps/s | ` +
          `Avg Score: ${avgScore.toFixed(2)} | ` +
          `Max Score: ${maxScore}`
      )
    }

    // Checkpoint setiap 2 menit langsung ke public/ai
    if (now - lastCheckpointTime >= 120000) {
      lastCheckpointTime = now

      const outData = {
        metadata: {
          trainingDate: new Date().toISOString(),
          episodes: totalEpisodes,
          gridSize: 15,
          trainingDuration: "5h",
        },
        qTable: masterQTable,
      }
      if (!existsSync(aiDir)) {
        mkdirSync(aiDir, { recursive: true })
      }
      writeFileSync(qTablePath, JSON.stringify(outData))
      console.log(
        `  ✓ Live checkpoint saved to game folder (${Object.keys(
          masterQTable
        ).length.toLocaleString()} states)`
      )
    }

    // Kalau waktu latihan habis, matikan semua
    if (now - startTime >= trainingDurationMs) {
      clearInterval(monitorInterval)
      for (const w of workers) {
        w.terminate()
      }

      // Final save
      const outData = {
        metadata: {
          trainingDate: new Date().toISOString(),
          episodes: totalEpisodes,
          gridSize: 15,
          trainingDuration: "5h",
        },
        qTable: masterQTable,
      }
      writeFileSync(qTablePath, JSON.stringify(outData))
      console.log(`\n✓ Final Q-table saved to: public/ai/q-table.json`)
      console.log(`=== Training Session Complete ===\n`)
      process.exit(0)
    }
  }, 1000)
}

// ================= WORKER THREAD =================
async function trainWorker() {
  const { isResuming, trainingDurationMs, initialQTable } = workerData

  const agent = new QLearningAgent({
    learningRate: 0.1,
    discountFactor: 0.9,
    epsilonStart: isResuming ? 0.05 : 0.3,
    epsilonEnd: isResuming ? 0.01 : 0.05,
    trainingDuration: trainingDurationMs,
  })

  // Load memori rute awal agar tidak bodoh
  agent.qTable = initialQTable || {}
  agent.startTraining()

  const startTime = Date.now()
  let localUpdates: Record<string, [number, number, number, number]> = {}

  // Override fungsi update agen untuk melacak HANYA apa yang telah dipelajari/berubah dalam detik ini
  const originalUpdate = agent.update.bind(agent)
  agent.update = (stateHash, action, reward, nextStateHash) => {
    originalUpdate(stateHash, action, reward, nextStateHash)
    localUpdates[stateHash] = agent.qTable[stateHash]
  }

  while (Date.now() - startTime < trainingDurationMs) {
    const batchStart = Date.now()
    let batchScore = 0
    let batchMaxScore = 0
    let batchEpisodes = 0

    // Jalankan perulangan episode sangat cepat selama 1 detik penuh
    while (Date.now() - batchStart < 1000) {
      const result = await runEpisode(agent, true)
      batchEpisodes++
      batchScore += result.score
      if (result.score > batchMaxScore) batchMaxScore = result.score
    }

    // Laporkan ke Main Thread apa saja rute dan nilai yang baru saja ditemukan dalam 1 detik ini
    parentPort?.postMessage({
      type: "BATCH_UPDATE",
      episodes: batchEpisodes,
      score: batchScore,
      maxScore: batchMaxScore,
      updates: localUpdates,
    })

    // Bersihkan lagi array perubahan untuk detik berikutnya (agar pengiriman pesan ringan)
    localUpdates = {}
  }
}
