"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { DicesIcon, UsersIcon } from "lucide-react"
import { toast } from "sonner"

import { GameEntryHeader } from "@/components/entry/GameEntryHeader"
import { GameEntryLayout } from "@/components/entry/GameEntryLayout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useLiarBarSocket } from "./use-liar-bar-socket"
import type { PenaltyMode } from "./types"

export function LiarBarApp() {
  const router = useRouter()
  const {
    connected,
    connectionError,
    recoveredReceipt,
    command,
    retryConnection,
  } = useLiarBarSocket()
  const [name, setName] = useState("")
  const [code, setCode] = useState("")
  const [penaltyMode, setPenaltyMode] = useState<PenaltyMode>("roulette")
  const [busy, setBusy] = useState(false)
  const [healthStatus, setHealthStatus] = useState<"checking" | "ready" | "unavailable">("checking")

  const create = async () => {
    setBusy(true)
    const result = await command.create(name, penaltyMode)
    setBusy(false)
    if (result.ok) router.push(`/liar-bar/room/${result.data.code}`)
    else toast.error(`Không tạo được phòng: ${result.error.code}`)
  }

  const join = async () => {
    setBusy(true)
    const result = await command.join(code.trim().toUpperCase(), name)
    setBusy(false)
    if (result.ok) router.push(`/liar-bar/room/${result.data.code}`)
    else toast.error(`Không tham gia được phòng: ${result.error.code}`)
  }

  useEffect(() => {
    if (recoveredReceipt)
      router.replace(`/liar-bar/room/${recoveredReceipt.code}`)
  }, [recoveredReceipt, router])

  useEffect(() => {
    const controller = new AbortController()
    void fetch("/api/liar-bar/health", { cache: "no-store", signal: controller.signal })
      .then((response) => { if (!controller.signal.aborted) setHealthStatus(response.ok ? "ready" : "unavailable") })
      .catch(() => { if (!controller.signal.aborted) setHealthStatus("unavailable") })
    return () => controller.abort()
  }, [])

  return (
    <main className="min-h-svh bg-background text-foreground">
      <section className="mx-auto w-full max-w-[84rem] px-4 py-8 sm:px-6">
        <GameEntryHeader
          badges={["2–4 người", "Realtime"]}
          kicker="Bàn bài"
          title="Liar Bar"
          description="Đánh 1–3 lá bài úp theo mục tiêu của vòng. Tin người trước hoặc thách đấu để lật bài; người thua chịu phạt."
          stats={[
            { icon: UsersIcon, label: "Người chơi", value: "2–4" },
            { icon: DicesIcon, label: "Lượt", value: "30 giây" },
          ]}
        />
        <GameEntryLayout
          sidebar={
            <div className="rounded-xl border bg-card p-5 text-sm leading-6 text-muted-foreground">
              <h2 className="mb-2 font-semibold text-foreground">Cách chơi</h2>
              <p>
                Mỗi người có 5 lá. Đến lượt, đánh tối đa 3 lá và tuyên bố chúng
                đúng hạng mục tiêu. Người kế tiếp có thể đánh tiếp hoặc thách
                đấu lượt vừa rồi. Joker luôn được tính là lá đúng.
              </p>
              <p className="mt-3">
                Chế độ Ba mạng loại người chơi sau 3 lần thua. Chế độ Roulette
                dùng ổ đạn riêng cho từng người.
              </p>
            </div>
          }
        >
          <div className="space-y-5 rounded-xl border bg-card p-5">
            <p role="status" aria-live="polite" className={`text-sm ${healthStatus === "unavailable" ? "text-destructive" : "text-muted-foreground"}`}>
              {healthStatus === "checking" ? "Đang kiểm tra dịch vụ Liar Bar…" : healthStatus === "ready" ? "Dịch vụ Liar Bar sẵn sàng." : "Dịch vụ Liar Bar chưa sẵn sàng. Hãy thử lại sau."}
            </p>
            <div className="space-y-2">
              <Label htmlFor="liar-name">Tên của bạn</Label>
              <Input
                id="liar-name"
                value={name}
                maxLength={40}
                onChange={(event) => setName(event.target.value)}
                placeholder="Tên hiển thị trong phòng"
              />
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-3 rounded-lg border bg-background p-4">
                <h2 className="font-semibold">Tạo phòng</h2>
                <Label htmlFor="liar-mode">Chế độ phạt</Label>
                <select
                  id="liar-mode"
                  value={penaltyMode}
                  onChange={(event) =>
                    setPenaltyMode(event.target.value as PenaltyMode)
                  }
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                >
                  <option value="roulette">Roulette</option>
                  <option value="three-lives">Ba mạng</option>
                </select>
                <Button
                  className="w-full"
                  disabled={!connected || busy || !name.trim()}
                  onClick={() => void create()}
                >
                  Tạo phòng
                </Button>
              </div>
              <div className="space-y-3 rounded-lg border bg-background p-4">
                <h2 className="font-semibold">Tham gia bằng mã</h2>
                <Label htmlFor="liar-code">Mã phòng</Label>
                <Input
                  id="liar-code"
                  value={code}
                  maxLength={10}
                  onChange={(event) =>
                    setCode(event.target.value.toUpperCase())
                  }
                  placeholder="Mã 10 ký tự"
                />
                <Button
                  className="w-full"
                  variant="outline"
                  disabled={
                    !connected ||
                    busy ||
                    !name.trim() ||
                    !/^[A-F0-9]{10}$/.test(code.trim())
                  }
                  onClick={() => void join()}
                >
                  Tham gia
                </Button>
              </div>
            </div>
            {connectionError ? (
              <p role="alert" className="text-sm text-destructive">
                Không kết nối được Liar Bar.{" "}
                <Button variant="outline" size="sm" onClick={retryConnection}>
                  Thử lại
                </Button>
              </p>
            ) : null}
          </div>
        </GameEntryLayout>
      </section>
    </main>
  )
}
