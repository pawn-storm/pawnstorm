// Serves the reference page and @lichess-org/chessground from node_modules on a free local port.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const chessground = join(here, '../../node_modules/@lichess-org/chessground')
const ROOTS = [
  ['/chessground/', join(chessground, 'dist')],
  ['/assets/', join(chessground, 'assets')],
  ['/', join(here, 'reference')],
]
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

/** Starts the server; resolves to `{ url, close }`. */
export function serveReference() {
  const server = createServer(async (request, response) => {
    const path = new URL(request.url, 'http://localhost').pathname
    const [prefix, root] = ROOTS.find(([prefix]) => path.startsWith(prefix))
    const file = normalize(
      join(root, path.slice(prefix.length) || 'index.html'),
    )
    if (!file.startsWith(root)) return response.writeHead(403).end()
    try {
      const body = await readFile(file)
      response
        .writeHead(200, {
          'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
        })
        .end(body)
    } catch {
      response.writeHead(404).end()
    }
  })
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () =>
      resolve({
        url: `http://127.0.0.1:${server.address().port}/`,
        close: () => server.close(),
      }),
    ),
  )
}
