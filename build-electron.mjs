import { build } from 'esbuild'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))

const external = [
  'electron', 'path', 'fs', 'os', 'url', 'child_process',
  'util', 'events', 'stream', 'crypto', 'http', 'https',
  'net', 'tls', 'zlib', 'assert', 'buffer', 'querystring',
]

// Build main.ts as CJS — .cjs extension forces CommonJS regardless of "type":"module"
// Electron's require("electron") interceptor works fine with CJS bundles
await build({
  entryPoints: [resolve(__dirname, 'src/main/main.ts')],
  outfile: resolve(__dirname, 'dist-electron/main.cjs'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  external,
  sourcemap: true,
  target: 'node20',
})

// Build preload.ts as CJS — .cjs extension forces CommonJS regardless of "type":"module"
await build({
  entryPoints: [resolve(__dirname, 'src/main/preload.ts')],
  outfile: resolve(__dirname, 'dist-electron/preload.cjs'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  external,
  sourcemap: true,
  target: 'node20',
})

console.log('✓ Electron main + preload built.')
