"use client"

import { useEffect, useRef, useState } from "react"
import { Music2Icon, PlayIcon, PlusIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type SongGuessAnswerInputProps = {
  disabled: boolean
  result?: "correct" | "incorrect" | null
  suggestions?: string[]
  autoFocus?: boolean
  onSubmit(answer: string): Promise<boolean>
}

const STORAGE_KEY = "uwu-music-song-quick-hints"

/** Answer field with the ♪ glyph, quick-pick chips and the submit button. */
export function SongGuessAnswerInput({
  disabled,
  result = null,
  suggestions,
  autoFocus = false,
  onSubmit,
}: SongGuessAnswerInputProps) {
  const [value, setValue] = useState("")
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1)
  const [customHints, setCustomHints] = useState<string[]>([])
  const [isAddingHint, setIsAddingHint] = useState(false)
  const [newHintValue, setNewHintValue] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  const submit = async () => {
    const trimmed = value.trim()
    if (!trimmed || disabled) return
    if (await onSubmit(trimmed)) setValue("")
  }

  const pick = (suggestion: string) => {
    if (disabled) return
    setValue((previous) => (previous.trim() ? `${previous.trim()} ${suggestion}` : suggestion))
    inputRef.current?.focus()
  }

  const addCustomHint = () => {
    const trimmed = newHintValue.trim()
    if (!trimmed || disabled) return
    if (!customHints.includes(trimmed)) {
      const next = [...customHints, trimmed]
      setCustomHints(next)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Ignore storage errors in private mode
      }
    }
    setNewHintValue("")
    setIsAddingHint(false)
    inputRef.current?.focus()
  }

  const removeCustomHint = (hint: string) => {
    if (disabled) return
    const next = customHints.filter((item) => item !== hint)
    setCustomHints(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Ignore storage errors in private mode
    }
  }

  useEffect(() => {
    if (!autoFocus || disabled) return
    inputRef.current?.focus()
  }, [autoFocus, disabled])

  useEffect(() => {
    if (typeof window === "undefined") return
    const timer = window.setTimeout(() => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY)
        if (!stored) return
        const parsed = JSON.parse(stored) as unknown
        if (Array.isArray(parsed)) {
          setCustomHints(parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0))
        }
      } catch {
        // Ignore malformed localStorage entries
      }
    }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Music2Icon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={inputRef}
            value={value}
            placeholder="Nhập tên bài hát…"
            disabled={disabled}
            className="pl-9"
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" && suggestions && suggestions.length > 0) {
                event.preventDefault()
                setActiveSuggestionIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : prev))
              } else if (event.key === "ArrowUp") {
                event.preventDefault()
                setActiveSuggestionIndex((prev) => (prev > 0 ? prev - 1 : -1))
              } else if (
                event.key === "Enter" &&
                activeSuggestionIndex >= 0 &&
                suggestions &&
                activeSuggestionIndex < suggestions.length
              ) {
                event.preventDefault()
                pick(suggestions[activeSuggestionIndex])
              } else if (event.key === "Enter") {
                event.preventDefault()
                void submit()
              }
            }}
          />
        </div>
        <Button onClick={() => void submit()} disabled={disabled || !value.trim()} className="shrink-0 gap-1.5">
          Gửi
          <PlayIcon className="size-3.5" />
        </Button>
      </div>

      {suggestions && suggestions.length > 0 ? (
        <div className="space-y-1.5">
          <p className="label-mono text-micro">GỢI Ý BÀI HÁT</p>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((suggestion, idx) => (
              <button
                key={suggestion}
                type="button"
                disabled={disabled}
                onClick={() => pick(suggestion)}
                className={cn(
                  "badge-pill max-w-full transition-colors hover:border-primary/50 hover:text-primary",
                  activeSuggestionIndex === idx && "border-primary bg-primary/5 text-primary",
                  disabled && "cursor-not-allowed opacity-50 hover:border-border hover:text-card-foreground"
                )}
                tabIndex={disabled ? -1 : 0}
              >
                <span className="truncate text-tiny">{suggestion}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {customHints.length > 0 || !disabled ? (
        <div className="space-y-1.5">
          <p className="label-mono text-micro">GỢI Ý GHI NHỚ NHANH</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {customHints.map((hint) => (
              <span
                key={hint}
                className="badge-pill max-w-full bg-primary/5 hover:border-primary/50 hover:text-primary"
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => pick(hint)}
                  className="min-w-0 truncate text-tiny"
                >
                  {hint}
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => removeCustomHint(hint)}
                  aria-label={`Xóa gợi ý ${hint}`}
                  className="ml-1 shrink-0 hover:text-primary/80"
                >
                  <XIcon className="size-3" />
                </button>
              </span>
            ))}

            {isAddingHint ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newHintValue}
                  onChange={(event) => setNewHintValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault()
                      addCustomHint()
                    } else if (event.key === "Escape") {
                      setIsAddingHint(false)
                      setNewHintValue("")
                    }
                  }}
                  className="max-w-full rounded-md border border-primary bg-card px-2 py-0.5 text-tiny outline-none"
                  placeholder="Nhập gợi ý..."
                  autoFocus
                />
                <button
                  type="button"
                  disabled={disabled}
                  onClick={addCustomHint}
                  aria-label="Lưu gợi ý"
                  className="rounded p-0.5 hover:text-primary"
                >
                  <PlusIcon className="size-3.5" />
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setIsAddingHint(false)
                    setNewHintValue("")
                  }}
                  aria-label="Hủy thêm gợi ý"
                  className="rounded p-0.5 hover:text-destructive"
                >
                  <XIcon className="size-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={disabled}
                onClick={() => setIsAddingHint(true)}
                aria-label="Thêm gợi ý ghi nhớ nhanh"
                className="rounded p-0.5 text-muted-foreground transition-colors hover:text-primary disabled:opacity-50"
              >
                <PlusIcon className="size-3.5" />
              </button>
            )}
          </div>
        </div>
      ) : null}

      {result === "correct" ? (
        <p className="text-sm font-medium text-success">Chính xác! Bạn vừa ăn điểm.</p>
      ) : null}
      {result === "incorrect" ? (
        <p className="text-sm font-medium text-destructive">Chưa đúng — chờ round sau để thử lại.</p>
      ) : null}
    </div>
  )
}
