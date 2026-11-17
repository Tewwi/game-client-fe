import { BattleshipRoomClient } from "@/features/battleship/BattleshipRoomClient"

export default async function Page({
  params,
}: {
  params: Promise<{ code: string }>
}) {
  const { code } = await params
  return <BattleshipRoomClient code={code.toUpperCase()} />
}
