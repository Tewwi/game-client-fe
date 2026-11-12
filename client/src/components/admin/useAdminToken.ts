"use client"

import { useSyncExternalStore, useCallback } from "react"

const STORAGE_KEY = "uwu_admin_token"

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback)
  return () => window.removeEventListener("storage", callback)
}

function getSnapshot() {
  return sessionStorage.getItem(STORAGE_KEY) || ""
}

function getServerSnapshot() {
  return ""
}

export function useAdminToken() {
  const token = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  const saveToken = useCallback((newToken: string) => {
    const trimmed = newToken.trim()
    if (trimmed) {
      sessionStorage.setItem(STORAGE_KEY, trimmed)
    } else {
      sessionStorage.removeItem(STORAGE_KEY)
    }
    window.dispatchEvent(new Event("storage"))
  }, [])

  const clearToken = useCallback(() => {
    sessionStorage.removeItem(STORAGE_KEY)
    window.dispatchEvent(new Event("storage"))
  }, [])

  return {
    token,
    isLoaded: true,
    saveToken,
    clearToken,
  }
}
