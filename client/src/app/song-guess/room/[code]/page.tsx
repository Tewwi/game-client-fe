import { SongGuessRoomClient } from "@/features/song-guess/SongGuessRoomClient"

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  return <SongGuessRoomClient code={code.toUpperCase()} />
}
