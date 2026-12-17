// Production server: serves the built SPA from ./dist and the /__gt proxy.
// Zero dependencies. PORT (default 5190), HOST (default 0.0.0.0).
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { handleProxy } from './proxy.mjs'

const root = fileURLToPath(new URL('../dist', import.meta.url))
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json',
  '.woff2': 'font/woff2', '.map': 'application/json',
}

const server = createServer(async (req, res) => {
  if (await handleProxy(req, res)) return
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0])
  let file = normalize(join(root, urlPath))
  if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html')
  const immutable = file.includes(`${join(root, 'assets')}`)
  res.writeHead(200, {
    'content-type': types[extname(file)] ?? 'application/octet-stream',
    'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
  })
  createReadStream(file).pipe(res)
})

const port = Number(process.env.PORT ?? 5190)
server.listen(port, process.env.HOST ?? '0.0.0.0', () => {
  console.log(`GlitchTip Studio on http://localhost:${port}`)
})
