"use client"

import React, { useState, useEffect, useId } from "react"
import { toast } from "sonner"
import {
  SearchIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MusicIcon,
  ExternalLinkIcon,
  Loader2Icon,
  RefreshCwIcon,
  HashIcon,
  PlayIcon,
  CalendarIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ArrowDownIcon,
} from "lucide-react"

import type { StoredSong, SongSortField, SortDirection } from "@/components/admin/song-types"
import { catalogApiBase } from "@/features/song-guess/api"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

function formatDate(dateStr?: string | Date) {
  if (!dateStr) return "--"
  try {
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return "--"
    return d.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return "--"
  }
}

type SongTableProps = {
  token: string
  refreshTrigger: number
}

export function SongTable({ token, refreshTrigger }: SongTableProps) {
  // 1. State hooks, derived values, variables, refs
  const [songs, setSongs] = useState<StoredSong[]>([])
  const [page, setPage] = useState<number>(1)
  const [limit] = useState<number>(15)
  const [total, setTotal] = useState<number>(0)
  const [totalPages, setTotalPages] = useState<number>(1)
  const [searchInput, setSearchInput] = useState<string>("")
  const [activeSearch, setActiveSearch] = useState<string>("")
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [sortBy, setSortBy] = useState<SongSortField>("create_at")
  const [order, setOrder] = useState<SortDirection>("desc")

  const [reloadKey, setReloadKey] = useState<number>(0)

  const searchInputId = useId()
  const sortSelectId = useId()

  // 2. Event handlers and helper functions
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    setActiveSearch(searchInput)
    setIsLoading(true)
  }

  const handleClearSearch = () => {
    setSearchInput("")
    setActiveSearch("")
    setPage(1)
    setIsLoading(true)
  }

  const handleRefreshClick = () => {
    setIsLoading(true)
    setReloadKey((k) => k + 1)
  }

  const handleSortChange = (newSortBy: SongSortField, newOrder: SortDirection) => {
    setSortBy(newSortBy)
    setOrder(newOrder)
    setPage(1)
    setIsLoading(true)
  }

  const toggleSort = (field: SongSortField) => {
    if (sortBy === field) {
      setOrder((prev) => (prev === "asc" ? "desc" : "asc"))
    } else {
      setSortBy(field)
      setOrder(field === "name" ? "asc" : "desc")
    }
    setPage(1)
    setIsLoading(true)
  }

  const handlePrevPage = () => {
    if (page > 1) {
      setIsLoading(true)
      setPage((p) => p - 1)
    }
  }

  const handleNextPage = () => {
    if (page < totalPages) {
      setIsLoading(true)
      setPage((p) => p + 1)
    }
  }

  // 3. Effects
  useEffect(() => {
    let cancelled = false
    if (!token) return

    const loadData = async () => {
      try {
        const params = new URLSearchParams({
          page: page.toString(),
          limit: limit.toString(),
          sortBy,
          order,
        })
        if (activeSearch.trim()) {
          params.set("search", activeSearch.trim())
        }

        const res = await fetch(`${catalogApiBase}/songs?${params.toString()}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (cancelled) return

        if (!res.ok) {
          if (res.status === 401) {
            toast.error("Token admin không đúng hoặc đã hết hạn")
          } else {
            toast.error("Không thể tải danh sách bài hát")
          }
          setIsLoading(false)
          return
        }

        const data = await res.json()
        if (!cancelled && data.ok) {
          setSongs(data.songs || [])
          setTotal(data.total || 0)
          setTotalPages(data.totalPages || 1)
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Fetch songs error:", err)
          toast.error("Lỗi kết nối khi tải danh sách bài hát")
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    loadData()

    return () => {
      cancelled = true
    }
  }, [token, page, limit, activeSearch, sortBy, order, refreshTrigger, reloadKey])

  // 4. Returned UI
  return (
    <Card className="border border-border bg-card/60 backdrop-blur-md shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="flex size-9 items-center justify-center rounded-lg bg-secondary text-foreground">
              <MusicIcon className="size-5" />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold tracking-tight flex items-center gap-2">
                Thư viện bài hát trong DB
                <Badge variant="secondary" className="font-mono text-[11px] font-normal">
                  {total} bài
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Hiển thị phân trang {limit} bài/trang từ MongoDB.
              </CardDescription>
            </div>
          </div>

          {/* Controls: Search & Sort */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Sort Selector */}
            <div className="flex items-center gap-1.5">
              <label htmlFor={sortSelectId} className="text-[11px] text-muted-foreground whitespace-nowrap">
                Sắp xếp:
              </label>
              <select
                id={sortSelectId}
                value={`${sortBy}_${order}`}
                onChange={(e) => {
                  const [f, o] = e.target.value.split("_") as [SongSortField, SortDirection]
                  handleSortChange(f, o)
                }}
                className="h-8 rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground outline-none focus:border-ring cursor-pointer"
              >
                <option value="create_at_desc">Mới thêm nhất (Mặc định)</option>
                <option value="create_at_asc">Cũ nhất (Ngày tạo)</option>
                <option value="playCount_desc">Lượt chơi nhiều nhất</option>
                <option value="playCount_asc">Lượt chơi ít nhất</option>
                <option value="id_desc">ID lớn nhất</option>
                <option value="id_asc">ID nhỏ nhất</option>
                <option value="name_asc">Tên bài hát (A → Z)</option>
                <option value="name_desc">Tên bài hát (Z → A)</option>
              </select>
            </div>

            {/* Search bar */}
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative w-48 sm:w-56">
                <Input
                  id={searchInputId}
                  placeholder="Tìm tên bài hát..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="pl-8 text-xs h-8"
                />
                <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
              </div>
              <Button type="submit" size="sm" variant="secondary" className="h-8 text-xs cursor-pointer">
                Tìm
              </Button>
              {activeSearch && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClearSearch}
                  className="h-8 text-xs text-muted-foreground cursor-pointer"
                >
                  Xóa lọc
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRefreshClick}
                disabled={isLoading}
                title="Tải lại danh sách"
                className="h-8 w-8 p-0 cursor-pointer"
              >
                <RefreshCwIcon className={`size-3.5 ${isLoading ? "animate-spin" : ""}`} />
              </Button>
            </form>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {/* Table container */}
        <div className="overflow-x-auto rounded-lg border border-border/70">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/50 text-muted-foreground uppercase text-[10px] tracking-wider font-mono">
              <tr>
                {/* ID Header */}
                <th className="py-2.5 px-3 w-20">
                  <button
                    type="button"
                    onClick={() => toggleSort("id")}
                    className="flex items-center gap-1 hover:text-foreground cursor-pointer uppercase font-mono transition-colors"
                  >
                    <HashIcon className="size-3" /> ID
                    {sortBy === "id" ? (
                      order === "asc" ? <ArrowUpIcon className="size-3 text-primary" /> : <ArrowDownIcon className="size-3 text-primary" />
                    ) : (
                      <ArrowUpDownIcon className="size-3 opacity-40" />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3 w-20">Ảnh</th>
                {/* Tên bài hát Header */}
                <th className="py-2.5 px-3 min-w-[200px]">
                  <button
                    type="button"
                    onClick={() => toggleSort("name")}
                    className="flex items-center gap-1 hover:text-foreground cursor-pointer uppercase font-mono transition-colors"
                  >
                    Tên bài hát
                    {sortBy === "name" ? (
                      order === "asc" ? <ArrowUpIcon className="size-3 text-primary" /> : <ArrowDownIcon className="size-3 text-primary" />
                    ) : (
                      <ArrowUpDownIcon className="size-3 opacity-40" />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3 w-36">Tên rút gọn (Đoán)</th>
                {/* Lượt chơi Header */}
                <th className="py-2.5 px-3 w-28 text-center">
                  <button
                    type="button"
                    onClick={() => toggleSort("playCount")}
                    className="mx-auto flex items-center justify-center gap-1 hover:text-foreground cursor-pointer uppercase font-mono transition-colors"
                  >
                    <PlayIcon className="size-3" /> Lượt chơi
                    {sortBy === "playCount" ? (
                      order === "asc" ? <ArrowUpIcon className="size-3 text-primary" /> : <ArrowDownIcon className="size-3 text-primary" />
                    ) : (
                      <ArrowUpDownIcon className="size-3 opacity-40" />
                    )}
                  </button>
                </th>
                {/* Ngày tạo Header */}
                <th className="py-2.5 px-3 w-36">
                  <button
                    type="button"
                    onClick={() => toggleSort("create_at")}
                    className="flex items-center gap-1 hover:text-foreground cursor-pointer uppercase font-mono transition-colors"
                  >
                    <CalendarIcon className="size-3" /> Ngày tạo
                    {sortBy === "create_at" ? (
                      order === "asc" ? <ArrowUpIcon className="size-3 text-primary" /> : <ArrowDownIcon className="size-3 text-primary" />
                    ) : (
                      <ArrowUpDownIcon className="size-3 opacity-40" />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3 w-24 text-right">YouTube</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2Icon className="size-5 animate-spin text-primary" />
                      <span>Đang tải dữ liệu bài hát...</span>
                    </div>
                  </td>
                </tr>
              ) : songs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-muted-foreground">
                    {activeSearch
                      ? `Không tìm thấy bài hát nào khớp với từ khóa "${activeSearch}".`
                      : "Chưa có bài hát nào trong cơ sở dữ liệu."}
                  </td>
                </tr>
              ) : (
                songs.map((song) => (
                  <tr key={song.id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-medium text-muted-foreground">
                      {song.id}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="relative aspect-video w-14 overflow-hidden rounded bg-black/40 border border-border/50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={song.resourceUrl}
                          alt={song.name}
                          className="size-full object-cover"
                          loading="lazy"
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-medium text-foreground block max-w-md truncate" title={song.name}>
                        {song.name}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      {song.songName ? (
                        <span className="text-muted-foreground truncate block max-w-xs" title={song.songName}>
                          {song.songName}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/40 italic">--</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <Badge variant="outline" className="font-mono text-[10px] px-1.5 py-0">
                        {typeof song.playCount === "number" ? song.playCount : 0}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 text-muted-foreground font-mono text-[11px] whitespace-nowrap">
                      {formatDate(song.create_at)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <a
                        href={song.videoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline font-medium"
                      >
                        Mở <ExternalLinkIcon className="size-3" />
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 text-xs text-muted-foreground">
          <div>
            Trang <span className="font-semibold text-foreground font-mono">{page}</span> /{" "}
            <span className="font-mono">{totalPages}</span> (Tổng {total} bài hát)
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrevPage}
              disabled={page <= 1 || isLoading}
              className="gap-1 h-8 text-xs cursor-pointer"
            >
              <ChevronLeftIcon className="size-3.5" />
              Trang trước
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleNextPage}
              disabled={page >= totalPages || isLoading}
              className="gap-1 h-8 text-xs cursor-pointer"
            >
              Trang sau
              <ChevronRightIcon className="size-3.5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
