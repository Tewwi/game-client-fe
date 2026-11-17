const configuredOrigin =
  process.env.NEXT_PUBLIC_GATEWAY_URL ??
  process.env.NEXT_PUBLIC_SHIPBATTLE_API_ORIGIN ??
  process.env.NEXT_PUBLIC_LIAR_BAR_API_ORIGIN ??
  process.env.NEXT_PUBLIC_SONG_GUESS_API_ORIGIN ??
  "https://api.tewwi.io.vn"

const isLocalDev =
  process.env.NODE_ENV === "development" &&
  process.env.NEXT_PUBLIC_SHIPBATTLE_LOCAL === "true"

export const shipbattleOrigin = isLocalDev
  ? "http://localhost:3004"
  : configuredOrigin.replace(/\/+$/, "")

export const shipbattleSocketPath = isLocalDev
  ? "/socket.io"
  : "/ws/shipbattle/socket.io"

export const shipbattleHealthUrl = `${shipbattleOrigin}/api/shipbattle/health/ready`
