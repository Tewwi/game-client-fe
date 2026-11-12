"use client"

import { useState } from "react"
import { toast } from "sonner"
import { catalogApiBase } from "@/features/song-guess/api"
import { ScaleIcon, Loader2Icon, SparklesIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

type NormalizePlayCountButtonProps = {
  token: string
  onSuccess?: () => void
}

export function NormalizePlayCountButton({ token, onSuccess }: NormalizePlayCountButtonProps) {
  // 1. State hooks, derived values, variables, refs
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  // 2. Event handlers and helper functions
  const handleNormalize = async () => {
    if (!token) return
    setIsLoading(true)

    try {
      const res = await fetch(`${catalogApiBase}/songs/normalize`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ threshold: 0 }),
      })

      const data = await res.json().catch(() => null)

      if (!res.ok || !data?.ok) {
        const errorMsg = data?.error || "Không thể reset tương đối lượt chơi"
        toast.error(errorMsg)
        return
      }

      if (data.normalized) {
        toast.success("Reset tương đối thành công!", {
          description: `Đã trừ ${data.minPlayCount} lượt chơi khỏi ${data.songsUpdated} bài hát. Bài ít chơi nhất đã về 0.`,
        })
      } else {
        toast.info("Không cần reset", {
          description: data.message || "Min hiện tại đã là 0 (đã ở mức tối ưu).",
        })
      }

      onSuccess?.()
      setIsOpen(false)
    } catch (err) {
      console.error("Normalize error:", err)
      toast.error("Lỗi khi kết nối với máy chủ")
    } finally {
      setIsLoading(false)
    }
  }

  // 3. Effects (none needed)

  // 4. Returned UI
  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isLoading}
          className="gap-2 cursor-pointer font-medium text-xs h-9 bg-card hover:bg-muted/80 shadow-xs border-amber-500/30 hover:border-amber-500/60 text-foreground"
          title="Trừ min(playCount) khỏi tất cả bài hát để đưa số về nhỏ hơn nhưng giữ nguyên tương quan"
        >
          {isLoading ? (
            <>
              <Loader2Icon className="size-3.5 animate-spin text-amber-500" />
              Đang reset...
            </>
          ) : (
            <>
              <ScaleIcon className="size-3.5 text-amber-500" />
              Reset tương đối
            </>
          )}
        </Button>
      </AlertDialogTrigger>

      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center gap-2 text-amber-500 mb-1">
            <div className="flex size-8 items-center justify-center rounded-full bg-amber-500/10">
              <ScaleIcon className="size-4" />
            </div>
            <span className="text-xs font-semibold uppercase tracking-wider">Chuẩn hóa dữ liệu</span>
          </div>
          <AlertDialogTitle>Reset tương đối lượt chơi (Play count)?</AlertDialogTitle>
          <AlertDialogDescription className="space-y-3 pt-1 text-xs leading-relaxed text-muted-foreground">
            <span>
              Hành động này sẽ tìm giá trị <strong>min(playCount)</strong> hiện tại của toàn bộ bài hát trong MongoDB và trừ giá trị đó đi cho tất cả bài hát:
            </span>
            <ul className="list-disc pl-4 space-y-1 text-foreground/80">
              <li>Bài hát có lượt chơi ít nhất sẽ trở về <strong>0</strong>.</li>
              <li>Độ chênh lệch và tỷ lệ giữa các bài hát vẫn được bảo toàn nguyên vẹn.</li>
              <li>Bộ nhớ đệm (Catalog cache) của server sẽ tự động cập nhật ngay lập tức.</li>
            </ul>
            <span className="block text-[11px] italic text-muted-foreground">
              * Nếu bài hát ít chơi nhất vốn đã có 0 lượt chơi, dữ liệu sẽ được giữ nguyên mà không có thay đổi.
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter className="mt-2">
          <AlertDialogCancel disabled={isLoading} className="text-xs h-9">
            Hủy
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault()
              handleNormalize()
            }}
            disabled={isLoading}
            className="text-xs h-9 gap-1.5 bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2Icon className="size-3.5 animate-spin" />
                Đang xử lý...
              </>
            ) : (
              <>
                <SparklesIcon className="size-3.5" />
                Xác nhận Reset
              </>
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
