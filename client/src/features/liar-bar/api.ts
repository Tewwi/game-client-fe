const configuredOrigin = process.env.NEXT_PUBLIC_LIAR_BAR_API_ORIGIN ?? process.env.NEXT_PUBLIC_SONG_GUESS_API_ORIGIN ?? "https://api.tewwi.io.vn"
const parsedOrigin = new URL(configuredOrigin)
if (parsedOrigin.protocol !== "https:") throw new Error("Liar Bar API must use HTTPS")

export const liarBarOrigin = parsedOrigin.origin
export const liarBarHealthUrl = `${liarBarOrigin}/api/liar-bar/health/ready`
export const liarBarSocketPath = "/ws/liar-bar/socket.io"