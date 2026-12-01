import { describe, expect, it } from 'vitest'
import { Engine } from './engine'
import { isEngineTestMode } from './index'

/** A worker that speaks just enough UCI for the Engine class. */
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  onmessageerror: ((event: MessageEvent) => void) | null = null
  commands: string[] = []
  terminated = false

  postMessage(command: string) {
    this.commands.push(command)
    const reply = (line: string) =>
      queueMicrotask(() => this.onmessage?.({ data: line } as MessageEvent))
    if (command === 'uci') reply('uciok')
    if (command === 'isready') reply('readyok')
    if (command.startsWith('go ')) {
      reply('info depth 1')
      reply('bestmove e2e4 ponder e7e5')
    }
  }

  terminate() {
    this.terminated = true
  }
}

const asWorker = (worker: FakeWorker) => () => worker as unknown as Worker

describe('Engine', () => {
  it('becomes ready after the UCI handshake', async () => {
    const engine = new Engine({ createWorker: asWorker(new FakeWorker()) })
    expect(engine.getStatus()).toBe('loading')
    await engine.start()
    expect(engine.getStatus()).toBe('ready')
  })

  it('answers with the best move as a UCI string', async () => {
    const worker = new FakeWorker()
    const engine = new Engine({ createWorker: asWorker(worker) })
    await expect(engine.getBestMove('some fen')).resolves.toBe('e2e4')
    expect(worker.commands).toContain('position fen some fen')
  })

  it('starts a new game before every search and uses a fixed shallow depth in test mode', async () => {
    const worker = new FakeWorker()
    const engine = new Engine({
      testMode: true,
      createWorker: asWorker(worker),
    })
    await engine.getBestMove('a')
    await engine.getBestMove('a')
    expect(worker.commands.filter((c) => c === 'ucinewgame')).toHaveLength(2)
    expect(worker.commands.filter((c) => c === 'go depth 6')).toHaveLength(2)
  })

  it('rejects when there is no legal move', async () => {
    const worker = new FakeWorker()
    const engine = new Engine({ createWorker: asWorker(worker) })
    await engine.start()
    worker.postMessage = (command: string) => {
      worker.commands.push(command)
      const reply = (line: string) =>
        queueMicrotask(() => worker.onmessage?.({ data: line } as MessageEvent))
      if (command === 'isready') reply('readyok')
      if (command.startsWith('go ')) reply('bestmove (none)')
    }
    await expect(engine.getBestMove('mate')).rejects.toThrow('No legal move')
  })

  it('reports unavailable when the worker cannot be created', async () => {
    const engine = new Engine({
      createWorker: () => {
        throw new Error('no worker')
      },
    })
    await expect(engine.start()).rejects.toThrow('no worker')
    expect(engine.getStatus()).toBe('unavailable')
  })

  it('reports unavailable when the worker errors while loading', async () => {
    const worker = new FakeWorker()
    worker.postMessage = () =>
      queueMicrotask(() => worker.onerror?.(new Event('error')))
    const engine = new Engine({
      createWorker: asWorker(worker),
      startTimeoutMs: 50,
    })
    await expect(engine.start()).rejects.toThrow()
    expect(engine.getStatus()).toBe('unavailable')
    expect(worker.terminated).toBe(true)
  })

  it('reports unavailable when the engine never answers', async () => {
    const worker = new FakeWorker()
    worker.postMessage = () => undefined
    const engine = new Engine({
      createWorker: asWorker(worker),
      startTimeoutMs: 20,
    })
    await expect(engine.start()).rejects.toThrow('in time')
    expect(engine.getStatus()).toBe('unavailable')
  })
})

describe('isEngineTestMode', () => {
  it('is on only for ?engine=test', () => {
    expect(isEngineTestMode('?engine=test')).toBe(true)
    expect(isEngineTestMode('')).toBe(false)
    expect(isEngineTestMode('?engine=other')).toBe(false)
  })
})
