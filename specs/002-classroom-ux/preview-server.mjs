import express from 'express'
import QRCode from 'qrcode'
import { networkInterfaces, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import nextWebpack from 'next/dist/compiled/webpack/webpack.js'

const app = express()
app.disable('x-powered-by')
app.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
const port = Number(process.argv[2] ?? 4173)
const privateIP = (ip) =>
  /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
const addresses = Object.entries(networkInterfaces()).flatMap(
  ([name, entries]) =>
    (entries || [])
      .filter((x) => x.family === 'IPv4' && !x.internal && privateIP(x.address))
      .map((x) => ({ name, ip: x.address }))
)
const lan =
  process.env.UX_PREVIEW_LAN === '1'
    ? process.env.UX_PREVIEW_LAN_IP ||
      addresses.find((x) => !/virtual|vethernet|wsl|vpn/i.test(x.name))?.ip
    : ''
if (lan && !addresses.some((x) => x.ip === lan))
  throw Error('Choose an assigned private LAN IPv4 address')
const origin = process.env.UX_PUBLIC_ORIGIN
  ? new URL(process.env.UX_PUBLIC_ORIGIN).origin
  : lan
    ? 'http://' + lan + ':' + port
    : ''
if (
  origin &&
  (!/^https?:/.test(origin) ||
    /^(localhost\.?|127\.|0\.0\.0\.0|\[::1\])/i.test(new URL(origin).hostname))
)
  throw Error('Sharing requires a non-loopback HTTP(S) origin')
app.get('/preview-origin.js', (_req, res) =>
  res
    .type('text/javascript')
    .send('export const publicOrigin = ' + JSON.stringify(origin))
)
app.get('/join-qr.png', async (req, res) => {
  if (!origin) return res.sendStatus(409)
  const link = new URL('/', origin)
  link.searchParams.set('view', 'join')
  for (const name of [
    'session',
    'lesson',
    'code',
    'guests',
    'group',
    'size',
    'card'
  ]) {
    if (typeof req.query[name] === 'string')
      link.searchParams.set(
        name,
        req.query[name].slice(0, name === 'card' ? 350 : 150)
      )
  }
  res
    .type('png')
    .send(await QRCode.toBuffer(link.href, { width: 300, margin: 4 }))
})
app.use(
  '/captures',
  express.static(fileURLToPath(new URL('./captures/', import.meta.url)))
)
// Only the static mockup needs a standalone bundle. Its aircraft use the real Login component.
const localPath = (relative) =>
  fileURLToPath(new URL(relative, import.meta.url))
const previewBundleDir = join(tmpdir(), 'orbit-login-preview')
const compiler = nextWebpack.webpack({
  mode: 'production',
  cache: true,
  devtool: false,
  entry: localPath('./login-preview-entry.tsx'),
  resolve: { extensions: ['.tsx', '.ts', '.js'] },
  module: {
    rules: [
      { test: /\.tsx?$/, loader: localPath('./preview-typescript.cjs') },
      { test: /\.css$/, type: 'asset/source' }
    ]
  },
  experiments: { outputModule: true },
  optimization: { minimize: false },
  output: {
    path: previewBundleDir,
    filename: 'sky.mjs',
    library: { type: 'module' }
  }
})
let compiling
app.get('/login-sky.mjs', async (_req, res, next) => {
  try {
    compiling ??= new Promise((resolve, reject) =>
      compiler.run((error, stats) => {
        if (error || stats.hasErrors())
          reject(
            error ?? new Error(stats.toString({ all: false, errors: true }))
          )
        else resolve()
      })
    ).finally(() => {
      compiling = undefined
    })
    await compiling
    res
      .type('text/javascript')
      .sendFile(join(previewBundleDir, 'sky.mjs'), {
        dotfiles: 'allow'
      })
  } catch (error) {
    next(error)
  }
})
app.use(
  '/login-assets',
  express.static(
    fileURLToPath(new URL('../../apps/web/app/login/assets/', import.meta.url))
  )
)
app.use(express.static(fileURLToPath(new URL('./prototype/', import.meta.url))))
if (lan) app.listen(port, lan)
const server = app.listen(port, '127.0.0.1', () => {
  console.log(
    'Preview http://127.0.0.1:' + server.address().port + '/review.html'
  )
})
