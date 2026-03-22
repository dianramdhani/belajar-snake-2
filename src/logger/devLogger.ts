import { getShortHash } from "../ai/stateEncoder"
import type { LogEntry } from "../game/types"

export interface DevLoggerConfig {
  logPath: string
  flushInterval: number // ms
  maxFileSize: number // bytes
}

const DEFAULT_CONFIG: DevLoggerConfig = {
  logPath: ".dev/ai.log",
  flushInterval: 100, // Flush every 100ms
  maxFileSize: 10 * 1024 * 1024, // 10MB
}

export class DevLogger {
  private config: DevLoggerConfig
  private buffer: string[] = []
  private flushTimer: ReturnType<typeof setInterval> | null = null
  private isDev: boolean

  constructor(config: Partial<DevLoggerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
    this.isDev = import.meta.env?.DEV || false

    if (this.isDev) {
      this.startFlushTimer()
    }
  }

  private startFlushTimer(): void {
    if (typeof setInterval !== "undefined") {
      this.flushTimer = setInterval(
        () => this.flush(),
        this.config.flushInterval
      )
    }
  }

  log(entry: LogEntry): void {
    if (!this.isDev) return

    const line = this.formatLogEntry(entry)
    this.buffer.push(line)

    // Immediate flush for important events
    if (entry.reward === 10 || entry.reward === -10) {
      this.flush()
    }
  }

  private formatLogEntry(entry: LogEntry): string {
    const shortHash = getShortHash(entry.stateHash)

    return (
      `[EP:${entry.episode}] ` +
      `a(${entry.headPos.x},${entry.headPos.y}) ` +
      `b(${entry.foodPos.x},${entry.foodPos.y}) ` +
      `c:${entry.direction} ` +
      `d:${entry.action} ` +
      `e:${shortHash} ` +
      `f:${entry.qValueBefore.toFixed(2)} ` +
      `g:${entry.qValueAfter.toFixed(2)} ` +
      `h:${entry.reward} ` +
      `i:${entry.isExploring ? 1 : 0} ` +
      `j:${entry.distanceToFood} ` +
      `k:${entry.dangerLevel} ` +
      `l:${entry.gameLength}`
    )
  }

  private async flush(): Promise<void> {
    if (this.buffer.length === 0) return

    const lines = this.buffer.join("\n")
    this.buffer = []

    try {
      if (typeof fetch !== "undefined") {
        await fetch("/__log", { method: "POST", body: lines }).catch(() => {
          // Ignore dev server fetch errors silently to prevent console spam
        })
      }
    } catch (error) {
      console.error("Failed to flush log:", error)
    }
  }

  stop(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer)
      this.flush()
    }
  }
}

// Singleton instance
export const devLogger = new DevLogger()
