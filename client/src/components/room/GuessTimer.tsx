"use client"

import { useEffect, useState } from "react"

import { cn } from "@/lib/utils"

type GuessTimerProps = {
  deadlineAt: number
}

/** Round countdown pill — turns red in the last 5 seconds. */
export function GuessTimer({ deadlineAt }: GuessTimerProps) {
  const [remaining, setRemaining] = useState(() => Math.max(0, deadlineAt - Date.now()))

  useEffect(() => {
    const interval = setInterval(() => {
      setRemaining(Math.max(0, deadlineAt - Date.now()))
    }, 250)
    return () => clearInterval(interval)
  }, [deadlineAt])

  const seconds = Math.ceil(remaining / 1000)
  const urgent = seconds <= 5

  return (
    <span
      className={cn(
        "badge-pill gap-1.5",
        urgent && "border-destructive/60 bg-destructive/15 text-destructive"
      )}
      role="timer"
    >
      <span className={cn("label-mono text-micro !text-inherit tabular-nums", urgent && "animate-pulse")}>
        {seconds}s
      </span>
    </span>
  )
}
