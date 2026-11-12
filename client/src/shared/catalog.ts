export function getYoutubeId(value: string): string {
  try {
    const url = new URL(value)
    if (url.hostname === "youtu.be") return url.pathname.split("/")[1] ?? ""
    if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)) {
      if (url.pathname === "/watch") return url.searchParams.get("v") ?? ""
      return url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1] ?? ""
    }
  } catch { return "" }
  return ""
}
