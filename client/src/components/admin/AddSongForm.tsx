"use client"

import React, { useState, useId } from "react"
import { toast } from "sonner"
import {
  MusicIcon,
  VideoIcon,
  PlusIcon,
  TriangleAlertIcon,
  Loader2Icon,
  CheckCircle2Icon,
  SparklesIcon,
  ExternalLinkIcon,
} from "lucide-react"

import { getYoutubeId } from "@/shared/catalog"
import { catalogApiBase } from "@/features/song-guess/api"
import type { Song } from "@/shared/types"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"

type DuplicateInfo = {
  message: string
  existingSong?: Song
}

type AddSongFormProps = {
  token: string
  onSongAdded: (song: Song) => void
}

export function AddSongForm({ token, onSongAdded }: AddSongFormProps) {
  // 1. State hooks, derived values, variables, refs
  const [name, setName] = useState("")
  const [songName, setSongName] = useState("")
  const [youtubeUrl, setYoutubeUrl] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [duplicateInfo, setDuplicateInfo] = useState<DuplicateInfo | null>(null)

  const nameInputId = useId()
  const songNameInputId = useId()
  const youtubeUrlInputId = useId()

  const trimmedYoutubeUrl = youtubeUrl.trim()
  const videoId = trimmedYoutubeUrl ? getYoutubeId(trimmedYoutubeUrl) : ""
  const isValidYoutube = Boolean(videoId)
  const thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/mqdefault.jpg` : null

  // 2. Event handlers and helper functions
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setName(e.target.value)
    if (duplicateInfo) setDuplicateInfo(null)
  }

  const handleSongNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSongName(e.target.value)
    if (duplicateInfo) setDuplicateInfo(null)
  }

  const handleYoutubeUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setYoutubeUrl(e.target.value)
    if (duplicateInfo) setDuplicateInfo(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!name.trim()) {
      toast.error("Vui lòng nhập tên bài hát hiển thị")
      return
    }

    if (!youtubeUrl.trim()) {
      toast.error("Vui lòng nhập link YouTube")
      return
    }

    if (!videoId) {
      toast.error("Link YouTube không hợp lệ hoặc không tìm thấy video ID")
      return
    }

    setIsSubmitting(true)
    setDuplicateInfo(null)

    try {
      const response = await fetch(`${catalogApiBase}/songs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          songName: songName.trim() || undefined,
          youtubeUrl: trimmedYoutubeUrl,
        }),
      })

      const data = await response.json().catch(() => null)

      if (response.status === 409) {
        setDuplicateInfo({
          message: data?.message || "Bài hát hoặc video này đã tồn tại trong database!",
          existingSong: data?.existing,
        })
        toast.warning("Bài hát đã tồn tại trong database (trùng tên hoặc YouTube ID)")
        return
      }

      if (!response.ok || !data?.ok) {
        const errorMsg = data?.error || data?.message || "Không thể thêm bài hát"
        toast.error(errorMsg)
        return
      }

      toast.success(`Đã thêm bài hát "${data.song.name}" thành công!`, {
        description: `ID: ${data.song.id}`,
      })

      // Reset form
      setName("")
      setSongName("")
      setYoutubeUrl("")
      setDuplicateInfo(null)

      onSongAdded(data.song)
    } catch (err) {
      console.error("Submit song error:", err)
      toast.error("Lỗi kết nối khi gửi dữ liệu")
    } finally {
      setIsSubmitting(false)
    }
  }

  // 3. Effects (none needed here)

  // 4. Returned UI
  return (
    <Card className="border border-border bg-card/60 backdrop-blur-md shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <PlusIcon className="size-5" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold tracking-tight">
                Thêm bài hát mới
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Tự động trích xuất YouTube ID, tạo video embed, thumbnail và kiểm tra trùng lặp trước khi lưu.
              </CardDescription>
            </div>
          </div>
          <Badge variant="outline" className="hidden sm:inline-flex text-[11px] gap-1 font-mono">
            <SparklesIcon className="size-3 text-primary" />
            Auto-Check Duplicates
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Tên đầy đủ */}
            <div className="space-y-1.5">
              <Label htmlFor={nameInputId} className="text-xs font-medium text-foreground">
                Tên hiển thị đầy đủ <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <Input
                  id={nameInputId}
                  placeholder="VD: NƠI NÀY CÓ ANH | SƠN TÙNG M-TP"
                  value={name}
                  onChange={handleNameChange}
                  disabled={isSubmitting}
                  className="pr-8 text-sm"
                  required
                />
                <MusicIcon className="absolute right-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Tên xuất hiện trong bảng xếp hạng & danh sách hiển thị.
              </p>
            </div>

            {/* Tên bài hát rút gọn */}
            <div className="space-y-1.5">
              <Label htmlFor={songNameInputId} className="text-xs font-medium text-foreground">
                Tên bài hát (đáp án đoán) <span className="text-muted-foreground text-[10px]">(tùy chọn)</span>
              </Label>
              <Input
                id={songNameInputId}
                placeholder="VD: Nơi Này Có Anh"
                value={songName}
                onChange={handleSongNameChange}
                disabled={isSubmitting}
                className="text-sm"
              />
              <p className="text-[11px] text-muted-foreground">
                Tên sạch để chấm điểm chính xác trong chế độ Đoán bài hát.
              </p>
            </div>
          </div>

          {/* YouTube URL */}
          <div className="space-y-1.5">
            <Label htmlFor={youtubeUrlInputId} className="text-xs font-medium text-foreground">
              Link YouTube <span className="text-destructive">*</span>
            </Label>
            <div className="relative">
              <Input
                id={youtubeUrlInputId}
                placeholder="https://www.youtube.com/watch?v=... hoặc https://youtu.be/..."
                value={youtubeUrl}
                onChange={handleYoutubeUrlChange}
                disabled={isSubmitting}
                className="pr-8 font-mono text-xs"
                required
              />
              <VideoIcon className="absolute right-2.5 top-1/2 -translate-y-1/2 size-4 text-destructive pointer-events-none" />
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">
                Hỗ trợ link watch, embed, short link youtu.be, youtube shorts.
              </span>
              {videoId && (
                <span className="font-mono text-xs text-primary flex items-center gap-1">
                  <CheckCircle2Icon className="size-3 text-emerald-500" />
                  ID: <span className="font-semibold">{videoId}</span>
                </span>
              )}
            </div>
          </div>

          {/* YouTube Thumbnail Preview */}
          {isValidYoutube && thumbnailUrl && (
            <div className="rounded-lg border border-border/80 bg-elevated/40 p-3 flex flex-col sm:flex-row items-start sm:items-center gap-4 transition-all">
              <div className="relative aspect-video w-36 shrink-0 overflow-hidden rounded-md border border-border bg-black/40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={thumbnailUrl}
                  alt="YouTube Preview"
                  className="size-full object-cover"
                />
                <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1 py-0.5 text-[9px] font-mono text-white">
                  Preview
                </span>
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-[10px] uppercase font-mono tracking-wider">
                    YouTube Video
                  </Badge>
                  <a
                    href={`https://www.youtube.com/watch?v=${videoId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                  >
                    Xem trên YouTube <ExternalLinkIcon className="size-3" />
                  </a>
                </div>
                <p className="text-xs font-medium text-foreground truncate">
                  {name || "Chưa nhập tên hiển thị"}
                </p>
                <p className="text-[11px] text-muted-foreground font-mono truncate">
                  Embed: https://www.youtube.com/embed/{videoId}
                </p>
              </div>
            </div>
          )}

          {/* Duplicate Warning Box */}
          {duplicateInfo && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-500 flex items-start gap-2.5">
              <TriangleAlertIcon className="size-4 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-medium text-amber-600 dark:text-amber-400">
                  {duplicateInfo.message}
                </p>
                {duplicateInfo.existingSong && (
                  <p className="text-muted-foreground text-[11px]">
                    Bài hát hiện có: <strong>{duplicateInfo.existingSong.name}</strong> (ID:{" "}
                    <span className="font-mono">{duplicateInfo.existingSong.id}</span>)
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Submit button */}
          <div className="flex items-center justify-end pt-2">
            <Button
              type="submit"
              disabled={isSubmitting || !name.trim() || !videoId}
              className="gap-2 cursor-pointer font-medium px-5"
            >
              {isSubmitting ? (
                <>
                  <Loader2Icon className="size-4 animate-spin" />
                  Đang kiểm tra & lưu...
                </>
              ) : (
                <>
                  <PlusIcon className="size-4" />
                  Thêm bài hát vào DB
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
