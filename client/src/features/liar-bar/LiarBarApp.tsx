"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { DicesIcon, ShieldAlertIcon, ShieldIcon, SparklesIcon, UsersIcon } from "lucide-react"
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
          badges={["2–4 người chơi", "Realtime căng não", "Đấu trí"]}
          kicker="Bàn bài quán rượu"
          title="Liar Bar"
          description="Đánh 1–3 lá bài úp theo mục tiêu của bàn. Bạn có thể nói thật hoặc nói dối trắng trợn. Tin đối thủ hoặc thách đấu lật tẩy; kẻ thua cuộc phải chịu hình phạt sống còn!"
          stats={[
            { icon: UsersIcon, label: "Số người", value: "2–4 người" },
            { icon: DicesIcon, label: "Thời gian lượt", value: "30 giây" },
          ]}
        />

        <GameEntryLayout
          sidebar={
            <div className="space-y-4 rounded-2xl border border-amber-950/20 bg-card p-5 sm:p-6 text-sm leading-6 shadow-md">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <SparklesIcon className="size-4 text-amber-500" />
                <h2 className="text-base font-bold">Luật chơi Liar Bar</h2>
              </div>
              <ul className="space-y-2.5 text-xs sm:text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-amber-500">1.</span>
                  <span>
                    Mỗi người khởi đầu với 5 lá bài gồm <strong>A</strong>, <strong>K</strong>, <strong>Q</strong> và lá bí ẩn <strong>Joker</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-amber-500">2.</span>
                  <span>
                    Đến lượt, đánh tối đa 3 lá bài úp và tuyên bố chúng đúng mục tiêu vòng (hoặc là Joker).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-amber-500">3.</span>
                  <span>
                    Người tiếp theo có thể chọn <strong>Đánh tiếp</strong> hoặc hô <strong>Thách đấu (Liar!)</strong> để lật bài người trước.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-amber-500">4.</span>
                  <span>
                    <strong>Joker</strong> luôn là lá bài hợp lệ. Nếu người trước có ít nhất 1 lá sai mục tiêu, họ là kẻ nói dối và phải chịu phạt!
                  </span>
                </li>
              </ul>

              <div className="border-t border-border/80 pt-3 text-xs text-muted-foreground space-y-1">
                <p>
                  🎯 <strong>Roulette:</strong> Ổ đạn 6 lỗ riêng biệt. Thua phải bóp cò súng, độ nguy hiểm tăng theo từng lượt.
                </p>
                <p>
                  ❤️ <strong>Ba Mạng:</strong> Mỗi người có 3 mạng, thua thách đấu trừ 1 mạng đến khi bị loại.
                </p>
              </div>
            </div>
          }
        >
          <div className="space-y-6 rounded-2xl border border-amber-950/20 bg-card p-5 sm:p-7 shadow-xl">
            {/* Health status banner */}
            <div className="flex items-center justify-between border-b border-border/80 pb-3 text-xs">
              <span className="font-mono uppercase tracking-wider text-muted-foreground">
                Trạng thái hệ thống
              </span>
              <div className="flex items-center gap-1.5 font-medium">
                <span
                  className={`size-2 rounded-full ${
                    healthStatus === "ready"
                      ? "bg-emerald-500 animate-pulse"
                      : healthStatus === "checking"
                        ? "bg-amber-500"
                        : "bg-destructive"
                  }`}
                />
                <span
                  className={
                    healthStatus === "unavailable"
                      ? "text-destructive"
                      : "text-muted-foreground"
                  }
                >
                  {healthStatus === "checking"
                    ? "Đang kiểm tra dịch vụ Liar Bar…"
                    : healthStatus === "ready"
                      ? "Dịch vụ sẵn sàng"
                      : "Dịch vụ chưa sẵn sàng"}
                </span>
              </div>
            </div>

            {/* Display Name Input */}
            <div className="space-y-2">
              <Label htmlFor="liar-name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Tên hiển thị trên bàn bài
              </Label>
              <Input
                id="liar-name"
                value={name}
                maxLength={40}
                onChange={(event) => setName(event.target.value)}
                placeholder="Nhập biệt danh của bạn (VD: Thần Bài, Vua Lừa...)"
                className="h-11 font-medium"
              />
            </div>

            {/* Actions: Create or Join Room */}
            <div className="grid gap-5 md:grid-cols-2">
              {/* Create Room Card */}
              <div className="flex flex-col justify-between space-y-4 rounded-xl border border-border/80 bg-background/60 p-4 sm:p-5">
                <div>
                  <h2 className="text-base font-bold text-foreground">Tạo phòng mới</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Lập bàn bài riêng và mời bạn bè tham gia so tài.
                  </p>

                  <div className="mt-3 space-y-2">
                    <Label htmlFor="liar-mode" className="text-xs font-semibold text-muted-foreground">
                      Chế độ phạt
                    </Label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPenaltyMode("roulette")}
                        className={`flex flex-col items-center justify-center rounded-lg border p-2.5 text-center transition-all ${
                          penaltyMode === "roulette"
                            ? "border-amber-500 bg-amber-500/10 font-bold text-amber-500 ring-1 ring-amber-500/40"
                            : "border-border/80 bg-muted/30 text-muted-foreground hover:bg-muted/60"
                        }`}
                      >
                        <ShieldAlertIcon className="size-4 mb-1" />
                        <span className="text-xs">Roulette</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPenaltyMode("three-lives")}
                        className={`flex flex-col items-center justify-center rounded-lg border p-2.5 text-center transition-all ${
                          penaltyMode === "three-lives"
                            ? "border-amber-500 bg-amber-500/10 font-bold text-amber-500 ring-1 ring-amber-500/40"
                            : "border-border/80 bg-muted/30 text-muted-foreground hover:bg-muted/60"
                        }`}
                      >
                        <ShieldIcon className="size-4 mb-1" />
                        <span className="text-xs">Ba Mạng</span>
                      </button>
                    </div>
                  </div>
                </div>

                <Button
                  className="w-full h-11 font-bold bg-amber-500 hover:bg-amber-600 text-black shadow-md"
                  disabled={!connected || busy || !name.trim()}
                  onClick={() => void create()}
                >
                  Tạo phòng chơi
                </Button>
              </div>

              {/* Join Room Card */}
              <div className="flex flex-col justify-between space-y-4 rounded-xl border border-border/80 bg-background/60 p-4 sm:p-5">
                <div>
                  <h2 className="text-base font-bold text-foreground">Tham gia bằng mã</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Nhập mã phòng 10 ký tự do bạn bè chia sẻ.
                  </p>

                  <div className="mt-3 space-y-2">
                    <Label htmlFor="liar-code" className="text-xs font-semibold text-muted-foreground">
                      Mã phòng
                    </Label>
                    <Input
                      id="liar-code"
                      value={code}
                      maxLength={10}
                      onChange={(event) =>
                        setCode(event.target.value.toUpperCase())
                      }
                      placeholder="VD: 4F9B2C1A8E"
                      className="h-10 font-mono tracking-wider uppercase text-center"
                    />
                  </div>
                </div>

                <Button
                  className="w-full h-11 font-bold"
                  variant="outline"
                  disabled={
                    !connected ||
                    busy ||
                    !name.trim() ||
                    !/^[A-F0-9]{10}$/.test(code.trim())
                  }
                  onClick={() => void join()}
                >
                  Tham gia bàn
                </Button>
              </div>
            </div>

            {connectionError && (
              <p role="alert" className="flex items-center justify-between rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                <span>Không kết nối được dịch vụ Liar Bar.</span>
                <Button variant="outline" size="sm" onClick={retryConnection}>
                  Thử lại
                </Button>
              </p>
            )}
          </div>
        </GameEntryLayout>
      </section>
    </main>
  )
}
