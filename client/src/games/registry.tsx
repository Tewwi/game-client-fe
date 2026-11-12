import type { ComponentType } from "react"
import { SongGuessApp } from "@/features/song-guess/SongGuessApp"

export type GameStat = { value: string; label: string }
export type Game = {
  id: string
  name: string
  description: string
  badge: string
  tag: string
  stats: GameStat[]
  icon: string
  accent: string
  component: ComponentType
}

export const games: Game[] = [{
  id: "song-guess",
  name: "Đoán tên bài hát",
  description: "Nghe đoạn nhạc ngẫu nhiên và đoán tên bài hát cùng bạn bè.",
  badge: "Multiplayer",
  tag: "Âm nhạc & trí nhớ",
  stats: [
    { value: "Realtime", label: "Chơi cùng bạn bè" },
    { value: "50", label: "Vòng tối đa" },
    { value: "Combo", label: "Thưởng liên hoàn" },
  ],
  icon: "music",
  accent: "from-primary to-primary/60",
  component: SongGuessApp,
}]

export function getGame(id: string): Game | undefined {
  return games.find((game) => game.id === id)
}
