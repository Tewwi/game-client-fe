"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import {
  AnchorIcon,
  ArrowLeftIcon,
  CrosshairIcon,
  RadioIcon,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useBattleshipSocket } from "./use-battleship-socket"
import { BattleshipGrid } from "./BattleshipGrid"
import type { BoardSize, MemberRole } from "./types"
import { getBoardShipSprites, type CellDisplayStatus } from "./fleet-utils"
import styles from "./battleship.module.css"

export function BattleshipApp() {
  const router = useRouter()
  const { connected, connectionError, command, retryConnection } =
    useBattleshipSocket()
  const [name, setName] = useState("")
  const [joinCode, setJoinCode] = useState("")
  const [role, setRole] = useState<MemberRole>("contestant")
  const [mode, setMode] = useState<"classic" | "tournament">("classic")
  const [turnTime, setTurnTime] = useState(60)
  const [shipCount, setShipCount] = useState(5)
  const [boardSize, setBoardSize] = useState<BoardSize>(10)
  const [revealShipsToSpectators, setRevealShipsToSpectators] = useState(false)
  const [busy, setBusy] = useState<"create" | "join" | null>(null)
  const busyRef = useRef(false)
  const preview = new Map<number, CellDisplayStatus>([
    [21, "ship"],
    [22, "ship"],
    [23, "ship"],
    [24, "ship"],
    [25, "ship"],
    [47, "ship"],
    [57, "hit"],
    [67, "ship"],
    [77, "ship"],
    [61, "ship"],
    [62, "ship"],
    [63, "ship"],
    [5, "miss"],
    [34, "miss"],
    [83, "miss"],
    [88, "sunk"],
    [89, "sunk"],
  ])
  const enter = async (action: "create" | "join") => {
    if (busyRef.current || !connected) return
    if (!name.trim()) {
      toast.error("Nhập tên thuyền trưởng để tiếp tục.")
      return
    }
    if (action === "join" && !/^[A-Z0-9]{6}$/.test(joinCode)) {
      toast.error("Mã phòng gồm 6 chữ cái hoặc chữ số.")
      return
    }
    busyRef.current = true
    setBusy(action)
    try {
      const response =
        action === "create"
          ? await command.create(name.trim(), {
              mode,
              shipCount,
              boardSize,
              turnTimeSeconds: turnTime,
              matchStartMode: "manualReady",
              revealShipsToSpectators,
            })
          : await command.join(joinCode, name.trim(), role)
      if (response.ok) router.push(`/battleship/room/${response.data.code}`)
      else toast.error(response.error.message || response.error.code)
    } finally {
      busyRef.current = false
      setBusy(null)
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.entryShell}>
        <Link href="/" className={styles.backLink}>
          <ArrowLeftIcon className="size-4" />
          Về khu trò chơi
        </Link>
        <div className={styles.entryLayout}>
          <section className={styles.introduction}>
            <div className={styles.gameMark}>
              <AnchorIcon className="size-7" />
              <span>Trò chơi dành cho hai hạm đội</span>
            </div>
            <h1>Hải chiến</h1>
            <p className={styles.lead}>
              Giấu hạm đội.
              <br />
              Đọc vị đối thủ. Khai hỏa.
            </p>
            <p className={styles.introCopy}>
              Một vùng biển từ 8 × 8 đến 12 × 12, từ 2 đến 5 con tàu bí mật. Bạn sẽ tìm ra
              hạm đội đối phương trước khi họ tìm thấy bạn?
            </p>
            <div className={styles.previewBoard}>
              <BattleshipGrid
                label="Minh họa bàn hải chiến"
                cells={preview}
                ships={getBoardShipSprites(
                  [
                    { cells: [21, 22, 23, 24, 25], hits: [] },
                    { cells: [47, 57, 67, 77], hits: [57] },
                    { cells: [61, 62, 63], hits: [] },
                    { cells: [88, 89], hits: [88, 89] },
                  ],
                  true
                )}
              />
              <span className={styles.previewCaption}>
                Mỗi tọa độ là một quyết định.
              </span>
            </div>
          </section>
          <section
            className={styles.entryPanel}
            aria-label="Tạo hoặc tham gia phòng"
          >
            <div className={styles.sectionHeading}>
              <div>
                <h2>Lên tàu cùng bạn bè</h2>
                <p>Tạo phòng mới hoặc nhập mã phòng được chia sẻ.</p>
              </div>
            </div>
            <div className={styles.nameField}>
              <Label htmlFor="captain-name">Tên thuyền trưởng</Label>
              <Input
                id="captain-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={20}
                autoComplete="nickname"
                placeholder="Tên bạn muốn mọi người nhìn thấy"
                disabled={Boolean(busy)}
              />
            </div>
            <div className={styles.entryChoices}>
              <form
                className={styles.entryChoice}
                onSubmit={(event) => {
                  event.preventDefault()
                  void enter("create")
                }}
              >
                <h3>
                  <RadioIcon className="size-5" />
                  Tạo phòng
                </h3>
                <fieldset disabled={Boolean(busy)}>
                  <legend>Chế độ chơi</legend>
                  <div className={styles.segmented}>
                    {(["classic", "tournament"] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={mode === value}
                        onClick={() => setMode(value)}
                      >
                        {value === "classic" ? "Đấu 1 với 1" : "Giải đấu"}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <p className={styles.hint}>
                  {mode === "classic"
                    ? "Hai người chơi đối đầu trực tiếp."
                    : "Chủ phòng tập hợp người chơi và bắt đầu giải."}
                </p>
                <fieldset disabled={Boolean(busy)}>
                  <legend>Số tàu mỗi người</legend>
                  <div className={styles.segmented}>
                    {[2, 3, 4, 5].map((count) => (
                      <button
                        key={count}
                        type="button"
                        aria-pressed={shipCount === count}
                        onClick={() => setShipCount(count)}
                      >
                        {count} tàu
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset disabled={Boolean(busy)}>
                  <legend>Kích thước bản đồ</legend>
                  <div className={styles.segmented}>
                    {([8, 10, 12] as const).map((size) => (
                      <button
                        key={size}
                        type="button"
                        aria-pressed={boardSize === size}
                        onClick={() => setBoardSize(size)}
                      >
                        {size} × {size}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset disabled={Boolean(busy)}>
                  <legend>Thời gian mỗi lượt</legend>
                  <div className={styles.segmented}>
                    {[30, 60, 90].map((time) => (
                      <button
                        key={time}
                        type="button"
                        aria-pressed={turnTime === time}
                        onClick={() => setTurnTime(time)}
                      >
                        {time} giây
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div className={styles.field}>
                  <div className="flex items-center justify-between gap-3">
                    <Label
                      id="reveal-ships-to-spectators-label"
                      htmlFor="reveal-ships-to-spectators"
                    >
                      Cho người xem thấy tàu hai bên
                    </Label>
                    <Switch
                      id="reveal-ships-to-spectators"
                      aria-labelledby="reveal-ships-to-spectators-label"
                      aria-describedby="reveal-ships-to-spectators-description"
                      checked={revealShipsToSpectators}
                      onCheckedChange={setRevealShipsToSpectators}
                      disabled={Boolean(busy)}
                    />
                  </div>
                  <p
                    id="reveal-ships-to-spectators-description"
                    className={styles.hint}
                  >
                    Áp dụng khi trận bắt đầu, kể cả với thí sinh đang chờ lượt.
                  </p>
                </div>
                <Button
                  type="submit"
                  className={styles.primaryButton}
                  disabled={Boolean(busy) || !connected || !name.trim()}
                >
                  {busy === "create" ? "Đang tạo phòng…" : "Tạo phòng mới"}
                </Button>
              </form>
              <form
                className={styles.entryChoice}
                onSubmit={(event) => {
                  event.preventDefault()
                  void enter("join")
                }}
              >
                <h3>
                  <CrosshairIcon className="size-5" />
                  Vào phòng
                </h3>
                <div className={styles.field}>
                  <Label htmlFor="room-code">Mã phòng</Label>
                  <Input
                    id="room-code"
                    value={joinCode}
                    onChange={(event) =>
                      setJoinCode(
                        event.target.value
                          .toUpperCase()
                          .replace(/[^A-Z0-9]/g, "")
                      )
                    }
                    maxLength={6}
                    autoComplete="off"
                    placeholder="VD: SHIP01"
                    className={styles.codeInput}
                    disabled={Boolean(busy)}
                  />
                </div>
                <fieldset disabled={Boolean(busy)}>
                  <legend>Tham gia với vai trò</legend>
                  <div className={styles.segmented}>
                    {(["contestant", "spectator"] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={role === value}
                        onClick={() => setRole(value)}
                      >
                        {value === "contestant" ? "Người chơi" : "Khán giả"}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <p className={styles.hint}>
                  {role === "spectator"
                    ? "Theo dõi trận đấu, không tham gia bắn."
                    : "Xếp hạm đội của bạn và đối đầu với người chơi khác."}
                </p>
                <Button
                  type="submit"
                  variant="outline"
                  disabled={
                    Boolean(busy) ||
                    !connected ||
                    !name.trim() ||
                    joinCode.length !== 6
                  }
                >
                  {busy === "join"
                    ? "Đang vào phòng…"
                    : role === "spectator"
                      ? "Vào xem trận đấu"
                      : "Tham gia phòng"}
                </Button>
              </form>
            </div>
            <div className={styles.connectionStatus} role="status">
              <span
                className={connected ? styles.onlineDot : styles.offlineDot}
              />
              {connected
                ? "Đã kết nối · Sẵn sàng lên tàu"
                : connectionError
                  ? "Chưa kết nối được máy chủ Hải chiến."
                  : "Đang kết nối máy chủ…"}
              {connectionError && (
                <Button variant="outline" size="sm" onClick={retryConnection}>
                  Thử lại
                </Button>
              )}
            </div>
          </section>
        </div>
        <section className={styles.rules} aria-label="Cách chơi">
          <h2>Ba bước để ra khơi</h2>
          <ol>
            <li>
              <strong>Xếp từ 2 đến 5 tàu</strong>
              <p>
                Chủ phòng chọn số tàu. Lấy lần lượt từ bộ tàu dài 5, 4, 3, 3 và
                2 ô. Đặt ngang hoặc dọc, không chồng lên nhau.
              </p>
            </li>
            <li>
              <strong>Bắn trúng được bắn tiếp</strong>
              <p>
                Chọn tọa độ chưa bắn trên biển đối thủ. Bắn trúng (×) được bắn
                tiếp, kể cả khi chìm tàu. Bắn trượt (•) sẽ đổi lượt.
              </p>
            </li>
            <li>
              <strong>Đánh chìm hạm đội</strong>
              <p>
                Bắn trúng mọi ô của một tàu để đánh chìm nó. Hạ toàn bộ tàu để
                chiến thắng.
              </p>
            </li>
          </ol>
        </section>
      </div>
    </main>
  )
}
