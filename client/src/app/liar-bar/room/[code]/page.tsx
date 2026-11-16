import { LiarBarRoomClient } from "@/features/liar-bar/LiarBarRoomClient"

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  return <LiarBarRoomClient code={code.toUpperCase()} />
}
