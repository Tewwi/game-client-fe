"use client"

import { FooterStatusBar } from "@/components/layout/FooterStatusBar"
import { TopNav } from "@/components/layout/TopNav"

export function Chrome({ children }: { children: React.ReactNode }) {
  return <><TopNav />{children}<FooterStatusBar /></>
}
