"use client"

import { useEffect, useState } from "react"

type TimerProps = {
  deadlineAt: number
}

export function Timer({ deadlineAt }: TimerProps) {
  const [remaining, setRemaining] = useState(() => getRemaining(deadlineAt))

  useEffect(() => {
    const interval = window.setInterval(() => setRemaining(getRemaining(deadlineAt)), 250)
    return () => window.clearInterval(interval)
  }, [deadlineAt])

  return <span>{remaining}s</span>
}

function getRemaining(deadlineAt: number) {
  return Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000))
}
