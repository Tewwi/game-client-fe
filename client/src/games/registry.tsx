import type { ComponentType } from "react"
import { SongGuessApp } from "@/features/song-guess/SongGuessApp"
import { LiarBarApp } from "@/features/liar-bar/LiarBarApp"
import { BattleshipApp } from "@/features/battleship/BattleshipApp"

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
}, {
  id: "liar-bar",
  name: "Liar Bar",
  description: "Đánh bài úp, đọc vị đối thủ và quyết định khi nào nên thách đấu.",
  badge: "Multiplayer",
  tag: "Bài & chiến thuật",
  stats: [
    { value: "2–4", label: "Người chơi" },
    { value: "30s", label: "Mỗi lượt" },
    { value: "2", label: "Chế độ phạt" },
  ],
  icon: "cards",
  accent: "from-primary to-primary/60",
  component: LiarBarApp,
}, {
  id: "battleship",
  name: "Hải chiến (Battleship)",
  description: "Bày binh bố trận hạm đội 5 tàu, thăm dò tọa độ radar và bắn chìm hạm đội đối phương.",
  badge: "Multiplayer 1v1",
  tag: "Chiến thuật & Tọa độ",
  stats: [
    { value: "2", label: "Người chơi" },
    { value: "10x10", label: "Tọa độ" },
    { value: "5", label: "Chiến hạm" },
  ],
  icon: "ship",
  accent: "from-cyan-500 to-blue-600",
  component: BattleshipApp,
}]

export function getGame(id: string): Game | undefined {
  return games.find((game) => game.id === id)
}
