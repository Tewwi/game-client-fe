"use client"

import { useEffect, useRef } from "react"
import type { BoardSize } from "./types"
import styles from "./battleship.module.css"

const frameCount = 10
const frameDuration = 55
const frameWidth = 410
const frameHeight = 412
let framesPromise: Promise<HTMLCanvasElement[]> | null = null

function loadFrames(): Promise<HTMLCanvasElement[]> {
  if (framesPromise) return framesPromise

  const loading = new Promise<HTMLCanvasElement[]>((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      try {
        const frames = Array.from({ length: frameCount }, (_, index) => {
          const canvas = document.createElement("canvas")
          canvas.width = frameWidth
          canvas.height = frameHeight
          const context = canvas.getContext("2d")
          if (!context) throw new Error("Canvas unavailable")

          context.drawImage(
            image,
            (index % 5) * (image.width / 5),
            Math.floor(index / 5) * (image.height / 2),
            image.width / 5,
            image.height / 2,
            0,
            0,
            frameWidth,
            frameHeight
          )
          const pixels = context.getImageData(0, 0, frameWidth, frameHeight)
          for (let offset = 0; offset < pixels.data.length; offset += 4) {
            const red = pixels.data[offset]
            const green = pixels.data[offset + 1]
            const blue = pixels.data[offset + 2]
            const warmth = Math.max(red - blue, red - green)
            pixels.data[offset + 3] = Math.min(255, Math.max(0, (warmth - 7) * 12))
          }
          context.putImageData(pixels, 0, 0)
          return canvas
        })
        resolve(frames)
      } catch (error) {
        reject(error)
      }
    }
    image.onerror = reject
    image.src = "/explore.jfif"
  }).catch((error) => {
    framesPromise = null
    throw error
  })

  return loading
}

interface BattleshipExplosionProps {
  id: number
  cell: number
  boardSize: BoardSize
  onComplete: (id: number) => void
}

export function BattleshipExplosion({ id, cell, boardSize, onComplete }: BattleshipExplosionProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const x = cell % boardSize
  const y = Math.floor(cell / boardSize)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onComplete(id)
      return
    }

    let cancelled = false
    let timer: ReturnType<typeof setInterval> | undefined
    void loadFrames()
      .then((frames) => {
        if (cancelled) return
        const context = canvasRef.current?.getContext("2d")
        if (!context) {
          onComplete(id)
          return
        }
        let frame = 0
        context.drawImage(frames[frame], 0, 0)
        timer = setInterval(() => {
          frame += 1
          if (frame === frameCount) {
            clearInterval(timer)
            onComplete(id)
            return
          }
          context.clearRect(0, 0, frameWidth, frameHeight)
          context.drawImage(frames[frame], 0, 0)
        }, frameDuration)
      })
      .catch(() => {
        if (!cancelled) onComplete(id)
      })

    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [id, onComplete])

  return (
    <canvas
      ref={canvasRef}
      width={frameWidth}
      height={frameHeight}
      className={styles.explosion}
      style={{ gridColumn: x + 2, gridRow: y + 2 }}
      aria-hidden="true"
    />
  )
}
