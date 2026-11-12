import Link from "next/link"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Quản lý bài hát tạm ngừng | Song Guess",
  description: "Quản lý bài hát sẽ mở khi API HTTPS hỗ trợ catalog.",
}

export default function AdminSongsPage() {
  return (
    <main className="mx-auto flex min-h-[70svh] max-w-xl flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-semibold">Quản lý bài hát tạm chưa khả dụng</h1>
      <p className="text-sm text-muted-foreground">API HTTPS hiện chưa cung cấp chức năng quản lý catalog. Bạn vẫn có thể tạo phòng và chơi Song Guess.</p>
      <Link href="/game/song-guess" className="rounded-md border bg-elevated px-4 py-2 text-sm font-medium hover:text-primary">Chơi Song Guess</Link>
    </main>
  )
}
