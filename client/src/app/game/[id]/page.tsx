import { notFound } from "next/navigation"

import { getGame } from "@/games/registry"

type GamePageProps = {
  params: Promise<{ id: string }>
}

export default async function Page(props: GamePageProps) {
  const { id } = await props.params
  const game = getGame(id)
  if (!game) notFound()

  const GameComponent = game.component
  return <GameComponent />
}