export type SystemNote = {
  id: string
  text: string
  sentAt: number
}

let noteCounter = 0

function note(text: string, sentAt: number): SystemNote {
  noteCounter += 1
  return { id: `sys-${sentAt}-${noteCounter}`, text, sentAt }
}

/**
 * Derives local-only system chat lines from two consecutive room snapshots.
 * Nothing is sent to the server: these lines only exist for the current viewer.
 */
export function diffSnapshots(
  prev: {
    phase: string
    participants: { id: string; name: string }[]
    result: { id: string; round: number } | null
  } | null,
  next: {
    code: string
    phase: string
    participants: { id: string; name: string }[]
    result: { id: string; round: number } | null
  }
): SystemNote[] {
  if (!prev) return []

  const now = Date.now()
  const notes: SystemNote[] = []

  const previousPeople = new Map(prev.participants.map((participant) => [participant.id, participant.name]))
  const nextPeople = new Map(next.participants.map((participant) => [participant.id, participant.name]))

  for (const participant of next.participants) {
    if (!previousPeople.has(participant.id)) notes.push(note(`${participant.name} đã vào phòng`, now))
  }
  for (const [id, name] of previousPeople) {
    if (!nextPeople.has(id)) notes.push(note(`${name} đã rời phòng`, now))
  }

  if (prev.phase === "lobby" && next.phase !== "lobby") {
    notes.push(note("Trận đấu đã bắt đầu", now))
  }

  if (next.result && prev.result?.id !== next.result.id) {
    notes.push(note(`Vòng ${next.result.round}: một cặp đấu đã được chốt`, now))
  }

  if (prev.phase !== "finished" && next.phase === "finished") {
    notes.push(note("Giải đấu đã kết thúc", now))
  }

  return notes
}
