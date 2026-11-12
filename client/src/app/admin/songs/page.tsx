import type { Metadata } from "next"

import { AdminSongsClient } from "@/components/admin/AdminSongsClient"

export const metadata: Metadata = {
  title: "Quản lý bài hát | Song Guess",
  description: "Quản trị thư viện bài hát Song Guess",
}

export default function AdminSongsPage() {
  return (
    <main className="min-h-svh bg-background/50 py-6">
      <AdminSongsClient />
    </main>
  )
}
