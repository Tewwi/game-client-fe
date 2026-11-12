const numberFormatter = new Intl.NumberFormat("en-US")

/** 1450 → "1,450" (matches the mockup's score formatting). */
export function formatPoints(value: number) {
  return numberFormatter.format(Math.max(0, Math.round(value)))
}

/** "Minh Anh" → "MA", "Bánh" → "BÁ". */
export function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}
