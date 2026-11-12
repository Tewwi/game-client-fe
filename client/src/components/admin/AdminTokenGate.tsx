"use client"

import React, { useState, useId } from "react"
import { LockIcon, KeyRoundIcon, ArrowRightIcon } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

type AdminTokenGateProps = {
  onTokenSubmit: (token: string) => void
}

export function AdminTokenGate({ onTokenSubmit }: AdminTokenGateProps) {
  // 1. State hooks, derived values, variables, refs
  const [tokenInput, setTokenInput] = useState("")
  const inputId = useId()

  // 2. Event handlers and helper functions
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (tokenInput.trim()) {
      onTokenSubmit(tokenInput.trim())
    }
  }

  // 3. Effects (none)

  // 4. Returned UI
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <Card className="w-full max-w-md border border-border bg-card/80 backdrop-blur-md shadow-lg">
        <CardHeader className="text-center pb-4">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <LockIcon className="size-6" />
          </div>
          <CardTitle className="text-xl font-bold tracking-tight">
            Xác thực Quản trị viên
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground mt-1">
            Vui lòng nhập <code className="font-mono bg-muted px-1.5 py-0.5 rounded text-foreground">ADMIN_TOKEN_SECRET</code> để truy cập trang quản trị bài hát.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor={inputId} className="text-xs font-medium text-foreground">
                Mã bí mật (Token Secret)
              </Label>
              <div className="relative">
                <Input
                  id={inputId}
                  type="password"
                  placeholder="Nhập ADMIN_TOKEN_SECRET..."
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  className="pr-10 text-sm font-mono tracking-wider"
                  autoFocus
                  required
                />
                <KeyRoundIcon className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
              </div>
            </div>

            <Button
              type="submit"
              disabled={!tokenInput.trim()}
              className="w-full gap-2 cursor-pointer font-medium"
            >
              Tiếp tục vào trang Admin
              <ArrowRightIcon className="size-4" />
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
