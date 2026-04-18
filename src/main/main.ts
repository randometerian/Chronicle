import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import { join } from 'path'
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, unlinkSync, statSync } from 'fs'
import { homedir, cpus } from 'os'
import { spawn } from 'child_process'
import { autoUpdater } from 'electron-updater'

// ── Linux / Arch GPU fix ──────────────────────────────────────────────────────
// On Arch Linux (and many other Linux distros with Mesa/Wayland), Electron's GPU
// process fails to negotiate vsync parameters, causing a fully black BrowserWindow.
// These flags disable the broken GPU compositing path and fall back to software
// rendering, which works everywhere.
app.commandLine.appendSwitch('disable-gpu')
app.commandLine.appendSwitch('disable-gpu-compositing')
app.commandLine.appendSwitch('disable-software-rasterizer')
app.commandLine.appendSwitch('no-sandbox')
// ─────────────────────────────────────────────────────────────────────────────

const isDev = process.env.NODE_ENV === 'development'

let mainWindow: BrowserWindow | null = null

const DATA_DIR = join(homedir(), '.chronicle')
const CAMPAIGNS_DIR = join(DATA_DIR, 'campaigns')
const CONFIG_FILE = join(DATA_DIR, 'config.json')

function ensureDataDirs() {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true })
  if (!existsSync(CAMPAIGNS_DIR)) mkdirSync(CAMPAIGNS_DIR, { recursive: true })
}

async function findViteUrl(maxAttempts = 40): Promise<string> {
  const ports = [5173, 5174, 5175, 5176, 5177, 5178, 5179]
  for (let i = 0; i < maxAttempts; i++) {
    for (const port of ports) {
      try {
        const res = await fetch(`http://localhost:${port}`)
        if (res.ok || res.status === 304) return `http://localhost:${port}`
      } catch {}
    }
    await new Promise(r => setTimeout(r, 500))
  }
  throw new Error('Vite dev server not found on ports 5173-5179')
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 1000,
    minWidth: 1200,
    minHeight: 800,
    backgroundColor: '#0d0b09',
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#0d0b09',
      symbolColor: '#fbbf24',
      height: 32,
    },
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
    },
    show: false,
  })

  const win = mainWindow

  if (isDev) {
    findViteUrl()
      .then((url) => {
        console.log('Loading Vite URL:', url)
        win.loadURL(url)
        win.webContents.openDevTools({ mode: 'detach' })
        win.show()
      })
      .catch(err => {
        console.error('Could not connect to Vite:', err.message)
        win.show()
      })
  } else {
    win.once('ready-to-show', () => {
      win.show()
      autoUpdater.checkForUpdatesAndNotify()
    })
    win.loadFile(join(__dirname, '../dist/index.html'))
  }

  if (!isDev) {
    autoUpdater.on('update-available', () => {
      win.webContents.send('updater:update-available')
    })

    autoUpdater.on('update-downloaded', () => {
      win.webContents.send('updater:update-downloaded')
    })
  }

  return win
}

app.whenReady().then(() => {
  ensureDataDirs()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

ipcMain.handle('campaign:save', async (_e, id: string, data: string) => {
  try { writeFileSync(join(CAMPAIGNS_DIR, `${id}.json`), data, 'utf-8'); return { success: true } }
  catch (err) { return { success: false, error: String(err) } }
})

ipcMain.handle('campaign:load', async (_e, id: string) => {
  try {
    const p = join(CAMPAIGNS_DIR, `${id}.json`)
    if (!existsSync(p)) return { success: false, error: 'Not found' }
    return { success: true, data: readFileSync(p, 'utf-8') }
  } catch (err) { return { success: false, error: String(err) } }
})

ipcMain.handle('campaign:list', async () => {
  try {
    const files = readdirSync(CAMPAIGNS_DIR).filter(f => f.endsWith('.json'))
    const campaigns = files.map(f => {
      const d = JSON.parse(readFileSync(join(CAMPAIGNS_DIR, f), 'utf-8'))
      return { id: d.id, title: d.title, mode: d.mode, sessionNumber: d.sessionNumber, updatedAt: d.updatedAt, characterCount: d.characters?.length ?? 0 }
    })
    return { success: true, campaigns }
  } catch (err) { return { success: false, error: String(err), campaigns: [] } }
})

ipcMain.handle('campaign:delete', async (_e, id: string) => {
  try { const p = join(CAMPAIGNS_DIR, `${id}.json`); if (existsSync(p)) unlinkSync(p); return { success: true } }
  catch (err) { return { success: false, error: String(err) } }
})

ipcMain.handle('config:save', async (_e, data: string) => {
  try { writeFileSync(CONFIG_FILE, data, 'utf-8'); return { success: true } }
  catch (err) { return { success: false, error: String(err) } }
})

ipcMain.handle('config:load', async () => {
  try {
    if (!existsSync(CONFIG_FILE)) return { success: true, data: null }
    return { success: true, data: readFileSync(CONFIG_FILE, 'utf-8') }
  } catch (err) { return { success: false, error: String(err) } }
})

ipcMain.handle('portrait:import', async (_e, characterId: string) => {
  try {
    const result = await dialog.showOpenDialog({
      title: 'Select Portrait',
      filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp'] }],
      properties: ['openFile'],
    })
    if (result.canceled || !result.filePaths[0]) return { success: false }
    const src = result.filePaths[0]
    const ext = src.split('.').pop()
    const portraitsDir = join(DATA_DIR, 'portraits')
    if (!existsSync(portraitsDir)) mkdirSync(portraitsDir, { recursive: true })
    const dest = join(portraitsDir, `${characterId}.${ext}`)
    writeFileSync(dest, readFileSync(src))
    return { success: true, path: `file://${dest}` }
  } catch (err) { return { success: false, error: String(err) } }
})

function buildHeaders(parsedPayload: any): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (parsedPayload?._apiKey) headers['Authorization'] = `Bearer ${parsedPayload._apiKey}`
  if (parsedPayload?._anthropicKey) {
    headers['x-api-key'] = parsedPayload._anthropicKey
    headers['anthropic-version'] = '2023-06-01'
  }
  return headers
}

function stripInternalKeys(payload: any): any {
  const { _apiKey, _anthropicKey, ...rest } = payload
  return rest
}

ipcMain.handle('ai:complete', async (_e, endpoint: string, payload: string) => {
  try {
    const parsed = JSON.parse(payload)
    const headers = buildHeaders(parsed)
    const body = JSON.stringify(stripInternalKeys(parsed))
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 30000)
    const response = await fetch(endpoint, { method: 'POST', headers, body, signal: controller.signal })
    clearTimeout(timeout)
    if (!response.ok) {
      const body = await response.text().catch(() => '')
      return { success: false, error: `HTTP ${response.status}: ${body}` }
    }
    return { success: true, data: await response.json() }
  } catch (err: any) {
    if (err?.name === 'AbortError') return { success: false, error: `Request timed out — AI server at ${endpoint} did not respond in 30s` }
    return { success: false, error: `Cannot connect to ${endpoint}: ${err?.message ?? String(err)}` }
  }
})

ipcMain.handle('ai:stream', async (event, endpoint: string, payload: string) => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 300000)
  try {
    const parsed = JSON.parse(payload)
    const headers = buildHeaders(parsed)
    const body = JSON.stringify(stripInternalKeys(parsed))
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body,
      signal: controller.signal,
    })
    clearTimeout(timeout)
    if (!response.ok) {
      const body = await response.text().catch(() => '')
      return { success: false, error: `HTTP ${response.status}: ${body}` }
    }
    const reader = response.body?.getReader()
    if (!reader) return { success: false, error: 'No response body' }
    const decoder = new TextDecoder()
    let fullContent = ''
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      const chunk = decoder.decode(value, { stream: true })
      for (const line of chunk.split('\n').filter(l => l.startsWith('data: '))) {
        const json = line.slice(6).trim()
        if (json === '[DONE]') continue
        try {
          const delta = JSON.parse(json)?.choices?.[0]?.delta?.content ?? ''
          if (delta) {
            fullContent += delta
            // Guard against sending to a destroyed window
            if (!event.sender.isDestroyed()) {
              event.sender.send('ai:stream:chunk', delta)
            }
          }
        } catch {}
      }
    }
    return { success: true, content: fullContent }
  } catch (err: any) {
    clearTimeout(timeout)
    if (err?.name === 'AbortError') return { success: false, error: 'Stream timed out — AI server stopped responding' }
    return { success: false, error: String(err) }
  }
})

ipcMain.handle('models:browse-folder', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Select Models Folder',
    properties: ['openDirectory'],
  })
  if (result.canceled || !result.filePaths[0]) return { success: false }
  return { success: true, path: result.filePaths[0] }
})

ipcMain.handle('models:list', async (_e, folderPath: string) => {
  try {
    const files = readdirSync(folderPath)
    const models = files
      .filter(f => f.endsWith('.gguf'))
      .map(f => {
        const fullPath = join(folderPath, f)
        const size = statSync(fullPath).size
        const sizeGB = (size / 1024 / 1024 / 1024).toFixed(1)
        return { name: f, path: fullPath, sizeGB }
      })
    return { success: true, models }
  } catch (err) {
    return { success: false, error: String(err), models: [] }
  }
})

let llamaProcess: any = null

ipcMain.handle('ai:start-server', async (_e, modelPath: string, port: number = 8080) => {
  if (llamaProcess) {
    llamaProcess.kill()
    llamaProcess = null
    await new Promise(r => setTimeout(r, 1000))
  }

  let llamaServer = ''
  const candidates = [
    join(homedir(), '.chronicle/llama.cpp/build/bin/llama-server'),
    '/usr/local/bin/llama-server',
    '/usr/bin/llama-server',
  ]
  for (const c of candidates) {
    if (existsSync(c)) { llamaServer = c; break }
  }

  if (!llamaServer) {
    return { success: false, error: 'llama-server not found. Run start-ai-server.sh first.' }
  }

  const cpuCount = cpus().length
  llamaProcess = spawn(llamaServer, [
    '--model', modelPath,
    '--port', String(port),
    '--ctx-size', '4096',
    '--n-gpu-layers', '0',
    '--host', '127.0.0.1',
    '--threads', String(cpuCount),
    '--batch-size', '256',
    '--no-repack',
    '--log-disable',
  ], { detached: false })

  llamaProcess.on('error', (err: any) => console.error('llama-server error:', err))

  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 1000))
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`)
      if (res.ok) return { success: true }
    } catch {}
  }
  return { success: false, error: 'Server did not start in time' }
})

ipcMain.handle('ai:stop-server', async () => {
  if (llamaProcess) {
    llamaProcess.kill()
    llamaProcess = null
  }
  return { success: true }
})

// ── Ollama server control ─────────────────────────────────────────────────────
let ollamaProcess: any = null

ipcMain.handle('ollama:start', async () => {
  // Check if already running
  try {
    const res = await fetch('http://localhost:11434/api/tags')
    if (res.ok) return { success: true, alreadyRunning: true }
  } catch {}

  // Find ollama binary
  const candidates = [
    '/usr/local/bin/ollama',
    '/usr/bin/ollama',
    join(homedir(), '.local/bin/ollama'),
    '/opt/homebrew/bin/ollama',
  ]
  let ollamaBin = ''
  for (const c of candidates) {
    if (existsSync(c)) { ollamaBin = c; break }
  }
  if (!ollamaBin) {
    // Try PATH via which
    try {
      const { execSync } = require('child_process')
      ollamaBin = execSync('which ollama', { encoding: 'utf-8' }).trim()
    } catch {}
  }
  if (!ollamaBin) {
    return { success: false, error: 'ollama not found. Install from https://ollama.com' }
  }

  ollamaProcess = spawn(ollamaBin, ['serve'], {
    detached: false,
    env: { ...process.env, HOME: homedir() },
  })
  ollamaProcess.on('error', (err: any) => console.error('ollama error:', err))

  // Wait up to 15s for it to come up
  for (let i = 0; i < 15; i++) {
    await new Promise(r => setTimeout(r, 1000))
    try {
      const res = await fetch('http://localhost:11434/api/tags')
      if (res.ok) return { success: true }
    } catch {}
  }
  return { success: false, error: 'Ollama did not start in time' }
})

ipcMain.handle('ollama:stop', async () => {
  if (ollamaProcess) {
    ollamaProcess.kill()
    ollamaProcess = null
  }
  return { success: true }
})

ipcMain.handle('ollama:status', async () => {
  try {
    const res = await fetch('http://localhost:11434/api/tags')
    return { running: res.ok }
  } catch {
    return { running: false }
  }
})

ipcMain.handle('updater:install', () => {
  autoUpdater.quitAndInstall()
})
