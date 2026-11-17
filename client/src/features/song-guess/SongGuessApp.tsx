"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { Music2Icon, RadioIcon, TrophyIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { GameEntryHeader } from "@/components/entry/GameEntryHeader"
import { GameEntryLayout } from "@/components/entry/GameEntryLayout"
import { useSongGuessSocket } from "./use-song-guess-socket"
import { SongGuessRoomsList } from "./SongGuessRoomsList"
import { defaultSongGuessConfig } from "./config"
import { songGuessErrorMessage } from "./error-message"

export function SongGuessApp() {
  const router = useRouter()
  const { connected, connectionError, command } = useSongGuessSocket()
  const [name, setName] = useState("")
  const [creating, setCreating] = useState(false)
  const [totalRounds, setTotalRounds] = useState(defaultSongGuessConfig.totalRounds)
  const [answerTimeSeconds, setAnswerTimeSeconds] = useState(defaultSongGuessConfig.answerTimeSeconds)
  const [startPercent, setStartPercent] = useState(defaultSongGuessConfig.startPercent)
  const [autoNextRound, setAutoNextRound] = useState(defaultSongGuessConfig.autoNextRound)
  const [keepMusicFullTime, setKeepMusicFullTime] = useState(defaultSongGuessConfig.keepMusicFullTime)
  const [progressiveThumbnailReveal, setProgressiveThumbnailReveal] = useState(defaultSongGuessConfig.progressiveThumbnailReveal)
  const [comboStreakEnabled, setComboStreakEnabled] = useState(defaultSongGuessConfig.comboStreakEnabled)

  const createRoom = async () => {
    setCreating(true)
    const result = await command.create(name, {
      gameType: "song-guess",
      totalRounds,
      answerTimeSeconds,
      startPercent,
      autoNextRound,
      keepMusicFullTime,
      progressiveThumbnailReveal,
      comboStreakEnabled,
    })
    setCreating(false)
    if (!result.ok) {
      toast.error(songGuessErrorMessage(result.error))
      return
    }
    router.push(`/song-guess/room/${result.data.code}`)
  }

  return (
    <main className="min-h-svh bg-background text-foreground">
      <section className="mx-auto w-full max-w-[84rem] px-4 py-8 sm:px-6">
        <GameEntryHeader
          badges={["Multiplayer", "Realtime v2.4"]}
          kicker="Đấu trường thính giác"
          title="Đoán tên bài hát"
          description="Nghe đoạn nhạc, đoán tên bài hát và theo dõi điểm số của cả phòng theo thời gian thực."
          stats={[
            { icon: TrophyIcon, label: "Trả lời", value: "1 lần/vòng" },
            { icon: RadioIcon, label: "Chế độ", value: "Realtime" },
          ]}
        />

        <GameEntryLayout
          sidebar={<div className="rules-panel rounded-xl border bg-card p-5 text-sm leading-6 text-muted-foreground"><h2 className="mb-2 font-semibold text-foreground">Cách chơi</h2><p>Host tạo phòng và chia sẻ link. Mỗi người gửi một câu trả lời trong từng vòng. Sau khi vòng kết thúc, phòng hiển thị đáp án và điểm do server tính.</p></div>}
        >
          <div className="entry-panel rounded-xl border bg-card p-4 sm:p-5">
            <div className="grid gap-4">
              <div className="flex items-center gap-2">
                <span className="grid size-9 place-items-center rounded-lg border bg-elevated">
                  <Music2Icon className="size-4 text-primary" />
                </span>
                <div>
                  <h3 className="text-lg font-semibold tracking-tight">Tạo phòng realtime</h3>
                  <p className="text-xs text-muted-foreground">
                    Mời bạn bè cùng nghe nhạc, đoán tên bài hát realtime.
                  </p>
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="player-name">Tên của bạn</Label>
                <Input
                  id="player-name"
                  value={name}
                  maxLength={24}
                  placeholder="Tên hiển thị trong phòng"
                  onChange={(event) => setName(event.target.value)}
                />
              </div>

              <div className="grid gap-4 rounded-lg border bg-elevated/40 p-4">
                <div className="grid gap-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="total-rounds">Số round</Label>
                    <span className="text-sm text-muted-foreground">{totalRounds} round</span>
                  </div>
                  <Slider
                    id="total-rounds"
                    min={5}
                    max={50}
                    step={1}
                    value={totalRounds}
                    aria-label="Số round"
                    onValueChange={(value) => setTotalRounds(Array.isArray(value) ? value[0] : value)}
                  />
                </div>

                <div className="grid gap-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="answer-time">Thời gian mỗi round</Label>
                    <span className="text-sm text-muted-foreground">{answerTimeSeconds}s</span>
                  </div>
                  <Slider
                    id="answer-time"
                    min={10}
                    max={120}
                    step={5}
                    value={answerTimeSeconds}
                    aria-label="Thời gian mỗi round"
                    onValueChange={(value) => setAnswerTimeSeconds(Array.isArray(value) ? value[0] : value)}
                  />
                </div>

                <div className="grid gap-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="start-percent">Vị trí bắt đầu (% video)</Label>
                    <span className="text-sm text-muted-foreground">{startPercent}%</span>
                  </div>
                  <Slider
                    id="start-percent"
                    min={0}
                    max={100}
                    step={1}
                    value={startPercent}
                    aria-label="Vị trí bắt đầu (% video)"
                    onValueChange={(value) => setStartPercent(Array.isArray(value) ? value[0] : value)}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="auto-next">Tự chuyển round</Label>
                  <p className="text-xs text-muted-foreground">
                    {autoNextRound
                      ? "Tự sang bài tiếp theo sau khi hiện đáp án."
                      : "Host bấm tay để sang bài tiếp theo."}
                  </p>
                </div>
                <Switch id="auto-next" checked={autoNextRound} onCheckedChange={setAutoNextRound} />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="keep-music">Nhạc chạy hết giờ</Label>
                  <p className="text-xs text-muted-foreground">
                    {keepMusicFullTime
                      ? "Nhạc vẫn chạy hết thời gian round kể cả khi mọi người đã trả lời."
                      : "Round kết thúc sớm khi mọi người đã trả lời."}
                  </p>
                </div>
                <Switch id="keep-music" checked={keepMusicFullTime} onCheckedChange={setKeepMusicFullTime} />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="combo-streak">Combo chuỗi đúng</Label>
                  <p className="text-xs text-muted-foreground">
                    {comboStreakEnabled
                      ? "Trả lời đúng liên tiếp để nhận thưởng combo."
                      : "Tắt combo — mỗi câu đúng chỉ tính điểm theo tốc độ."}
                  </p>
                </div>
                <Switch id="combo-streak" checked={comboStreakEnabled} onCheckedChange={setComboStreakEnabled} />
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="thumbnail-reveal">Hiện dần ảnh bài hát</Label>
                  <p className="text-xs text-muted-foreground">
                    {progressiveThumbnailReveal
                      ? "Ảnh sẽ hiện dần theo thời gian trả lời của mỗi round."
                      : "Ảnh chỉ xuất hiện khi công bố đáp án."}
                  </p>
                </div>
                <Switch
                  id="thumbnail-reveal"
                  checked={progressiveThumbnailReveal}
                  onCheckedChange={setProgressiveThumbnailReveal}
                />
              </div>

              <Button
                size="lg"
                className="w-full"
                disabled={!connected || creating || name.trim().length < 2}
                onClick={() => void createRoom()}
              >
                Tạo phòng realtime
              </Button>
              {connectionError ? <p className="text-sm text-destructive">Không kết nối được với server song-guess.</p> : null}
            </div>
          </div>
        </GameEntryLayout>
        <SongGuessRoomsList />
      </section>
    </main>
  )
}
