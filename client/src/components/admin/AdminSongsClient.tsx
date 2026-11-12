"use client"

import { useState, useCallback } from "react"

import { useAdminToken } from "@/components/admin/useAdminToken"
import { AdminTokenGate } from "@/components/admin/AdminTokenGate"
import { AdminHeader } from "@/components/admin/AdminHeader"
import { AddSongForm } from "@/components/admin/AddSongForm"
import { SongTable } from "@/components/admin/SongTable"

export function AdminSongsClient() {
  // 1. State hooks, derived values, variables, refs
  const { token, isLoaded, saveToken, clearToken } = useAdminToken()
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0)

  // 2. Event handlers and helper functions
  const handleSongAdded = useCallback(() => {
    setRefreshTrigger((prev) => prev + 1)
  }, [])

  const handleRefreshComplete = useCallback(() => {
    setRefreshTrigger((prev) => prev + 1)
  }, [])

  // 3. Effects (none needed)

  // 4. Returned UI
  if (!isLoaded) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (!token) {
    return <AdminTokenGate onTokenSubmit={saveToken} />
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-4 md:p-8">
      <AdminHeader
        token={token}
        onLogout={clearToken}
        onRefreshComplete={handleRefreshComplete}
      />

      <div className="space-y-8">
        <AddSongForm token={token} onSongAdded={handleSongAdded} />

        <SongTable token={token} refreshTrigger={refreshTrigger} />
      </div>
    </div>
  )
}
