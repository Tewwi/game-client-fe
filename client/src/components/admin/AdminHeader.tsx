"use client"

import { useState } from "react"
import { toast } from "sonner"
import { catalogApiBase } from "@/features/song-guess/api"
import { ShieldCheckIcon, RefreshCwIcon, LogOutIcon, Loader2Icon, DatabaseIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { NormalizePlayCountButton } from "@/components/admin/NormalizePlayCountButton"

type AdminHeaderProps = {
  token: string
  onLogout: () => void
  onRefreshComplete?: () => void
}

export function AdminHeader({ token, onLogout, onRefreshComplete }: AdminHeaderProps) {
  // 1. State hooks, derived values, variables, refs
  const [isRefreshing, setIsRefreshing] = useState(false)

  // 2. Event handlers and helper functions
  const handleRefreshCatalog = async () => {
    if (!token) return
    setIsRefreshing(true)

    try {
      const res = await fetch(`${catalogApiBase}/refresh`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await res.json().catch(() => null)

      if (!res.ok || !data?.ok) {
        const errorMsg = data?.error || "Không thể kiểm tra catalog"
        toast.error(errorMsg)
        return
      }

      toast.success("Catalog đã sẵn sàng", {
        description: `Nguồn: ${data.source} • Tổng: ${data.songCount} bài hát`,
      })

      onRefreshComplete?.()
    } catch (err) {
      console.error("Refresh catalog error:", err)
      toast.error("Lỗi khi kết nối với server")
    } finally {
      setIsRefreshing(false)
    }
  }

  // 3. Effects (none needed)

  // 4. Returned UI
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-6">
      <div className="space-y-1">
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Quản trị Thư viện Bài hát
          </h1>
          <Badge variant="outline" className="gap-1 border-primary/40 text-primary text-[11px] font-mono">
            <ShieldCheckIcon className="size-3" />
            Admin Mode
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Thêm bài hát mới vào thư viện MongoDB của Song Guess.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <NormalizePlayCountButton
          token={token}
          onSuccess={onRefreshComplete}
        />

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRefreshCatalog}
          disabled={isRefreshing}
          className="gap-2 cursor-pointer font-medium text-xs h-9 bg-card hover:bg-muted/80 shadow-xs"
        >
          {isRefreshing ? (
            <>
              <Loader2Icon className="size-3.5 animate-spin text-primary" />
              Đang kiểm tra catalog...
            </>
          ) : (
            <>
              <RefreshCwIcon className="size-3.5 text-primary" />
              <DatabaseIcon className="size-3.5" />
              Kiểm tra Catalog
            </>
          )}
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onLogout}
          className="gap-1.5 cursor-pointer text-muted-foreground hover:text-destructive text-xs h-9"
          title="Đăng xuất / Thay đổi Token"
        >
          <LogOutIcon className="size-3.5" />
          Đăng xuất
        </Button>
      </div>
    </div>
  )
}
