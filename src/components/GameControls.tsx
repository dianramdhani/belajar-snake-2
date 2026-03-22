import { Keyboard, MonitorPlay, Play, RotateCcw } from "lucide-react"
import React from "react"

import { Button } from "./ui/button"

interface GameControlsProps {
  mode: "manual" | "ai"
  isRunning: boolean
  onToggleMode: () => void
  onStartRestart: () => void
}

export const GameControls: React.FC<GameControlsProps> = ({
  mode,
  isRunning,
  onToggleMode,
  onStartRestart,
}) => {
  return (
    <div className="relative z-10 mx-auto mt-8 flex max-w-md items-center justify-center gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-4 shadow-xl backdrop-blur">
      <Button
        variant="outline"
        size="lg"
        onClick={onToggleMode}
        className="h-14 flex-1 border-slate-700 bg-slate-800/50 text-base font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
        disabled={isRunning}
      >
        {mode === "manual" ? (
          <>
            <Keyboard className="mr-2 size-5 text-blue-400" /> Manual
          </>
        ) : (
          <>
            <MonitorPlay className="mr-2 size-5 animate-pulse text-violet-400" />{" "}
            AI Auto
          </>
        )}
      </Button>

      <Button
        variant={isRunning ? "destructive" : "default"}
        size="lg"
        onClick={onStartRestart}
        className={`h-14 flex-1 text-base font-bold tracking-wide shadow-lg transition-all ${
          isRunning
            ? "border border-rose-500/30 bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 hover:text-rose-300"
            : "bg-emerald-500 text-slate-950 shadow-emerald-500/20 hover:bg-emerald-400"
        }`}
      >
        {isRunning ? (
          <>
            <RotateCcw className="mr-2 size-5" /> Restart
          </>
        ) : (
          <>
            <Play className="mr-2 size-5 fill-current" /> Play
          </>
        )}
      </Button>
    </div>
  )
}
