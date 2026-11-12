"use client"

type WaveformBarsProps = {
  active?: boolean
  bars?: number
  className?: string
}

/** Decorative animated bars under the audio card (no real analysis needed). */
export function WaveformBars({ active = true, bars = 44, className = "" }: WaveformBarsProps) {
  return (
    <div className={`waveform ${active ? "waveform--active" : ""} ${className}`} aria-hidden="true">
      {Array.from({ length: bars }, (_, index) => (
        <span
          key={index}
          className="waveform-bar"
          style={{ animationDelay: `${((index * 7) % 13) * 0.08}s` }}
        />
      ))}
    </div>
  )
}
