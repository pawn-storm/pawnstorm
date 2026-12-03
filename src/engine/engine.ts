import stockfishUrl from 'stockfish/bin/stockfish-19-lite-single.js?url'
import stockfishWasmUrl from 'stockfish/bin/stockfish-19-lite-single.wasm?url'
import { DEFAULT_LEVEL, LEVELS, MAX_LEVEL, TEST_LEVEL } from './levels'

export type EngineStatus = 'loading' | 'ready' | 'unavailable'

export type EngineOptions = {
  /** Fixed shallow search that gives repeatable moves; used by `?engine=test`. */
  testMode?: boolean
  /** Milliseconds to wait for the engine to become ready before giving up. */
  startTimeoutMs?: number
  createWorker?: () => Worker
}

const START_TIMEOUT_MS = 30_000

/** The stockfish script finds its .wasm file through the URL fragment. */
function createStockfishWorker(): Worker {
  return new Worker(`${stockfishUrl}#${encodeURIComponent(stockfishWasmUrl)}`)
}

export class Engine {
  private status: EngineStatus = 'loading'
  private readonly listeners = new Set<() => void>()
  private readonly lineHandlers = new Set<(line: string) => void>()
  private readonly rejectors = new Set<(error: Error) => void>()
  private level = DEFAULT_LEVEL
  private worker: Worker | null = null
  private ready: Promise<void> | null = null
  private queue: Promise<unknown> = Promise.resolve()

  private readonly options: EngineOptions

  constructor(options: EngineOptions = {}) {
    this.options = options
  }

  getStatus = (): EngineStatus => this.status

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Starts the worker. Safe to call more than once. */
  start(): Promise<void> {
    this.ready ??= this.boot().catch((error: unknown) => {
      this.fail()
      throw error
    })
    return this.ready
  }

  /** Applies from the next search; one already running finishes as it was. */
  setLevel(level: number) {
    if (LEVELS[level]) this.level = level
  }

  /**
   * Best move for `fen` in UCI notation (for example `e2e4`). With
   * `fullStrength` the chosen level is ignored and the strongest is used.
   */
  getBestMove(fen: string, fullStrength = false): Promise<string> {
    const search = this.queue.then(async () => {
      await this.start()
      return this.search(fen, fullStrength)
    })
    this.queue = search.catch(() => undefined)
    return search
  }

  /** Ends a running search early; its answer is still delivered, so callers drop it. */
  stop() {
    this.send('stop')
  }

  private setStatus(status: EngineStatus) {
    this.status = status
    this.listeners.forEach((listener) => listener())
  }

  private fail() {
    this.worker?.terminate()
    this.worker = null
    this.setStatus('unavailable')
    // Nobody should keep waiting for a worker that is gone.
    this.rejectors.forEach((reject) => reject(new Error('Engine unavailable')))
  }

  private send(command: string) {
    this.worker?.postMessage(command)
  }

  private waitFor<T>(
    command: string | null,
    match: (line: string) => T | undefined,
    timeoutMs: number,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const done = () => {
        clearTimeout(timer)
        this.lineHandlers.delete(handler)
        this.rejectors.delete(onFail)
      }
      const onFail = (error: Error) => {
        done()
        reject(error)
      }
      const handler = (line: string) => {
        try {
          const result = match(line)
          if (result === undefined) return
          done()
          resolve(result)
        } catch (error) {
          done()
          reject(error)
        }
      }
      const timer = setTimeout(() => {
        done()
        reject(new Error('Engine did not answer in time'))
      }, timeoutMs)
      this.lineHandlers.add(handler)
      this.rejectors.add(onFail)
      if (command) this.send(command)
    })
  }

  private async boot() {
    const worker = (this.options.createWorker ?? createStockfishWorker)()
    this.worker = worker
    worker.onmessage = (event: MessageEvent) => {
      const line = String(event.data)
      this.lineHandlers.forEach((handler) => handler(line))
    }
    const onFailure = () => {
      if (this.status === 'loading') this.fail()
    }
    worker.onerror = onFailure
    worker.onmessageerror = onFailure

    const timeout = this.options.startTimeoutMs ?? START_TIMEOUT_MS
    await this.waitFor(
      'uci',
      (l) => (l === 'uciok' ? true : undefined),
      timeout,
    )
    await this.waitFor(
      'isready',
      (l) => (l === 'readyok' ? true : undefined),
      timeout,
    )
    this.setStatus('ready')
  }

  private async search(fen: string, fullStrength: boolean): Promise<string> {
    // A fresh game before every search keeps answers repeatable.
    this.send('ucinewgame')
    this.send('isready')
    await this.waitFor(
      null,
      (l) => (l === 'readyok' ? true : undefined),
      START_TIMEOUT_MS,
    )
    const { skill, limit } = this.options.testMode
      ? TEST_LEVEL
      : LEVELS[fullStrength ? MAX_LEVEL : this.level]
    this.send(`setoption name Skill Level value ${skill}`)
    this.send(`position fen ${fen}`)
    return this.waitFor(
      'depth' in limit
        ? `go depth ${limit.depth}`
        : `go movetime ${limit.movetime}`,
      (l) => {
        const match = /^bestmove (\S+)/.exec(l)
        if (!match) return undefined
        if (match[1] === '(none)') throw new Error('No legal move')
        return match[1]
      },
      START_TIMEOUT_MS,
    )
  }
}
