import { useSyncExternalStore } from 'react'
import { Engine, type EngineStatus } from './engine'

export * from './levels'
export { Engine, type EngineStatus, type EngineOptions } from './engine'

let engine: Engine | null = null

/** `?engine=test` makes the engine answer quickly and repeatably. */
export function isEngineTestMode(search = window.location.search): boolean {
  return new URLSearchParams(search).get('engine') === 'test'
}

export function getEngine(): Engine {
  engine ??= new Engine({ testMode: isEngineTestMode() })
  return engine
}

/** Best move for `fen` in UCI notation, for example `e2e4`. Starts the engine if needed. */
export function getBestMove(fen: string): Promise<string> {
  return getEngine().getBestMove(fen)
}

/** Cuts a running search short. */
export function stopSearch() {
  getEngine().stop()
}

/** Like getBestMove, but at full strength whatever level is chosen: for hints. */
export function getHintMove(fen: string): Promise<string> {
  return getEngine().getBestMove(fen, true)
}

export function useEngineStatus(): EngineStatus {
  const current = getEngine()
  return useSyncExternalStore(current.subscribe, current.getStatus)
}

declare global {
  interface Window {
    /** Test hook: ask the engine for a move. */
    pawnstormEngine?: { getBestMove: (fen: string) => Promise<string> }
  }
}

export function exposeEngineTestHook() {
  window.pawnstormEngine = { getBestMove }
}
