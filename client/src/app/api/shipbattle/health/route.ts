import { shipbattleHealthUrl } from "@/features/battleship/api"

export async function GET() {
  try {
    const response = await fetch(shipbattleHealthUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    })
    if (!response.ok) return Response.json({ ready: false }, { status: 503 })
    const body = (await response.json()) as { status?: string }
    return Response.json(
      { ready: body.status === "ok" },
      { status: body.status === "ok" ? 200 : 503 }
    )
  } catch {
    return Response.json({ ready: false }, { status: 503 })
  }
}
