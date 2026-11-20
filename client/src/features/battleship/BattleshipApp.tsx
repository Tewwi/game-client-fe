"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  CrosshairIcon,
  RadioIcon,
  ShieldAlertIcon,
  SparklesIcon,
  UsersIcon,
} from "lucide-react"
import { toast } from "sonner"
import { GameEntryHeader } from "@/components/entry/GameEntryHeader"
import { GameEntryLayout } from "@/components/entry/GameEntryLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useBattleshipSocket } from "./use-battleship-socket"
import type { BattleshipRoomConfig, MemberRole } from "./types"

export function BattleshipApp() {
  const router = useRouter()
  const { connectionError, command, retryConnection } =
    useBattleshipSocket()

  const [name, setName] = useState("")
  const [joinCode, setJoinCode] = useState("")
  const [role, setRole] = useState<MemberRole>("contestant")
  const [mode, setMode] = useState<"classic" | "tournament">("classic")
  const [turnTime, setTurnTime] = useState<number>(60)
  const [revealShipsToSpectators, setRevealShipsToSpectators] = useState(false)
  const [busy, setBusy] = useState(false)

  const handleCreate = async () => {
    if (!name.trim()) {
      toast.error("Vui lòng nhập tên thuyền trưởng")
      return
    }
    setBusy(true)
    const config: BattleshipRoomConfig = {
      mode,
      turnTimeSeconds: turnTime,
      matchStartMode: "manualReady",
      revealShipsToSpectators,
    }
    const res = await command.create(name, config)
    setBusy(false)
    if (res.ok) {
      router.push(`/battleship/room/${res.data.code}`)
    } else {
      toast.error(`Không tạo được phòng: ${res.error.message || res.error.code}`)
    }
  }

  const handleJoin = async () => {
    if (!name.trim()) {
      toast.error("Vui lòng nhập tên thuyền trưởng")
      return
    }
    if (!joinCode.trim()) {
      toast.error("Vui lòng nhập mã phòng 6 ký tự")
      return
    }
    setBusy(true)
    const cleanCode = joinCode.trim().toUpperCase()
    const res = await command.join(cleanCode, name, role)
    setBusy(false)
    if (res.ok) {
      router.push(`/battleship/room/${res.data.code}`)
    } else {
      toast.error(`Không vào được phòng: ${res.error.message || res.error.code}`)
    }
  }

  return (
    <main className="min-h-svh bg-background text-foreground">
      <section className="mx-auto w-full max-w-[84rem] px-4 py-8 sm:px-6">
        <GameEntryHeader
          badges={["2 người chơi", "Realtime căng não", "Đấu trí hải quân"]}
          kicker="Hải chiến đại dương"
          title="Hải chiến (Battleship)"
          description="Bày binh bố trận hạm đội 5 chiến hạm bí mật trên tọa độ 10x10. Khai hỏa radar, phán đoán vị trí ẩn nấp của đối thủ và bắn chìm toàn bộ hạm đội đối phương trước khi chúng đánh chìm bạn!"
          stats={[
            { icon: UsersIcon, label: "Số người chơi", value: "2 người (1v1)" },
            { icon: CrosshairIcon, label: "Kích thước bàn", value: "10x10 ô" },
          ]}
        />

        <GameEntryLayout
          sidebar={
            <div className="rules-panel space-y-4 rounded-2xl border border-cyan-500/20 bg-card p-5 sm:p-6 text-sm leading-6 shadow-md">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <SparklesIcon className="size-4 text-cyan-400" />
                <h2 className="text-base font-bold">Luật chơi Hải chiến</h2>
              </div>
              <ul className="space-y-2.5 text-xs sm:text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-cyan-400">1.</span>
                  <span>
                    Mỗi đô đốc chỉ huy <strong>5 tàu chiến</strong>: Hàng không mẫu hạm (5), Thiết giáp hạm (4), Tuần dương hạm (3), Tàu ngầm (3), và Khu trục hạm (2).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-cyan-400">2.</span>
                  <span>
                    Đặt tàu theo chiều <strong>Ngang</strong> hoặc <strong>Dọc</strong> (phím <strong>R</strong>). Tàu không được đè lên nhau và không được tràn ra ngoài biên 10x10.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-cyan-400">3.</span>
                  <span>
                    Trong trận đấu, chọn 1 ô trên radar đối phương để phóng ngư lôi.
                    <br />
                    • <strong>Đỏ</strong>: Bắn trúng tàu địch.
                    <br />
                    • <strong>Xanh</strong>: Bắn hụt xuống nước biển.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-cyan-400">4.</span>
                  <span>
                    Bắn trúng tất cả các ô của 1 tàu sẽ làm <strong>chìm tàu</strong>. Người bắn chìm toàn bộ 5 tàu của đối phương trước sẽ giành <strong>chiến thắng vẻ vang</strong>!
                  </span>
                </li>
              </ul>
            </div>
          }
        >
          <div className="entry-panel space-y-6">
            {/* Player Name Input */}
            <div className="space-y-2">
              <Label htmlFor="player-name" className="text-sm font-bold">
                Tên thuyền trưởng của bạn
              </Label>
              <Input
                id="player-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Đô đốc Nelson..."
                maxLength={20}
                className="text-base"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              {/* CREATE ROOM BOX */}
              <div className="p-5 rounded-2xl border border-cyan-500/30 bg-card/60 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <RadioIcon className="size-4 text-cyan-400" />
                    <h3 className="font-bold text-base text-foreground">
                      Tạo phòng mới
                    </h3>
                  </div>

                  {/* Mode selector */}
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      Chế độ chơi
                    </Label>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={mode === "classic" ? "default" : "outline"}
                        onClick={() => setMode("classic")}
                        className="text-xs font-semibold"
                      >
                        Quyết đấu 1v1
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={mode === "tournament" ? "default" : "outline"}
                        onClick={() => setMode("tournament")}
                        className="text-xs font-semibold"
                      >
                        Giải đấu
                      </Button>
                    </div>
                  </div>

                  {/* Turn Time selector */}
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground flex justify-between">
                      <span>Thời gian mỗi lượt</span>
                      <span className="font-mono text-cyan-400 font-bold">
                        {turnTime}s
                      </span>
                    </Label>
                    <div className="grid grid-cols-3 gap-2">
                      {[30, 60, 90].map((t) => (
                        <Button
                          key={t}
                          type="button"
                          size="sm"
                          variant={turnTime === t ? "secondary" : "outline"}
                          onClick={() => setTurnTime(t)}
                          className="text-xs"
                        >
                          {t}s
                        </Button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <Label
                        id="reveal-ships-to-spectators-label"
                        htmlFor="reveal-ships-to-spectators"
                      >
                        Cho người xem thấy tàu hai bên
                      </Label>
                      <p
                        id="reveal-ships-to-spectators-description"
                        className="text-xs text-muted-foreground"
                      >
                        Áp dụng khi trận bắt đầu, kể cả với thí sinh đang chờ lượt.
                      </p>
                    </div>
                    <Switch
                      id="reveal-ships-to-spectators"
                      aria-labelledby="reveal-ships-to-spectators-label"
                      aria-describedby="reveal-ships-to-spectators-description"
                      checked={revealShipsToSpectators}
                      onCheckedChange={setRevealShipsToSpectators}
                      disabled={busy}
                    />
                  </div>
                </div>

                <Button
                  onClick={() => void handleCreate()}
                  disabled={busy || !name.trim()}
                  className="w-full bg-cyan-600 hover:bg-cyan-500 text-white font-bold"
                >
                  Tạo phòng & Mời bạn
                </Button>
              </div>

              {/* JOIN ROOM BOX */}
              <div className="p-5 rounded-2xl border border-border bg-card/60 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <CrosshairIcon className="size-4 text-foreground" />
                    <h3 className="font-bold text-base text-foreground">
                      Tham gia phòng
                    </h3>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="room-code" className="text-xs text-muted-foreground">
                      Mã phòng (6 ký tự)
                    </Label>
                    <Input
                      id="room-code"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="VD: SHIP01"
                      maxLength={6}
                      className="font-mono text-center tracking-widest uppercase text-base"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">
                      Vai trò
                    </Label>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={role === "contestant" ? "default" : "outline"}
                        onClick={() => setRole("contestant")}
                        className="text-xs"
                      >
                        Thí sinh đấu
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={role === "spectator" ? "default" : "outline"}
                        onClick={() => setRole("spectator")}
                        className="text-xs"
                      >
                        Khán giả xem
                      </Button>
                    </div>
                  </div>
                </div>

                <Button
                  onClick={() => void handleJoin()}
                  disabled={busy || !name.trim() || !joinCode.trim()}
                  variant="outline"
                  className="w-full font-bold border-cyan-500/40 hover:bg-cyan-950/20 text-cyan-300"
                >
                  Vào phòng chiến đấu
                </Button>
              </div>
            </div>

            {connectionError && (
              <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <ShieldAlertIcon className="size-4" />
                  Mất kết nối tới máy chủ Hải chiến.
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={retryConnection}
                  className="text-xs h-7"
                >
                  Thử lại
                </Button>
              </div>
            )}
          </div>
        </GameEntryLayout>
      </section>
    </main>
  )
}
