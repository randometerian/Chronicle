import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X, Wifi, WifiOff, Settings, FolderOpen, Cpu, Play, Square,
  RefreshCw, ChevronRight, Zap, Globe,
  CheckCircle, Circle, Monitor, Key, Eye, EyeOff, Cloud
} from 'lucide-react'
import { useStore } from '../../store/useStore'
import type { AIProvider } from '../../types'

let _setOpen: ((v: boolean) => void) | null = null
export const openSettings = () => _setOpen?.(true)

interface GgufModel { name: string; path: string; sizeGB: string }
interface OllamaModel {
  name: string; model: string; size: number
  details?: { parameter_size?: string; family?: string }
}
type ModelSource = 'llamacpp' | 'ollama' | 'cloud'
type Tab = 'ai' | 'appearance' | 'advanced'

const CLOUD_PROVIDERS: { id: AIProvider; label: string; models: string[]; endpoint: string; docsUrl: string; keyPlaceholder: string }[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'],
    docsUrl: 'https://platform.openai.com/api-keys',
    keyPlaceholder: 'sk-...',
  },
  {
    id: 'anthropic',
    label: 'Anthropic (Claude)',
    endpoint: 'https://api.anthropic.com/v1/messages',
    models: ['claude-opus-4-5', 'claude-sonnet-4-5', 'claude-haiku-4-5'],
    docsUrl: 'https://console.anthropic.com/settings/keys',
    keyPlaceholder: 'sk-ant-...',
  },
  {
    id: 'custom',
    label: 'Custom / Other',
    endpoint: '',
    models: [],
    docsUrl: '',
    keyPlaceholder: 'API key...',
  },
]

const OLLAMA_BASE = 'http://localhost:11434'

// ── Recommended models info ──────────────────────────────────
const RECOMMENDED = [
  { name: 'llama3.2:3b',  tag: 'Fast · Low RAM',  desc: '2–4GB RAM. Good for slower machines.',     cmd: 'ollama pull llama3.2:3b' },
  { name: 'llama3.1:8b',  tag: 'Balanced',         desc: '8GB RAM. Best quality/speed balance.',      cmd: 'ollama pull llama3.1:8b' },
  { name: 'mistral:7b',   tag: 'Creative',          desc: 'Excellent for roleplay and storytelling.',  cmd: 'ollama pull mistral' },
  { name: 'qwen2.5:14b',  tag: 'High Quality',      desc: 'Rich narration. 16GB RAM recommended.',    cmd: 'ollama pull qwen2.5:14b' },
]

export default function SettingsModal() {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('ai')
  const [modelSource, setModelSource] = useState<ModelSource>('ollama')

  // llama.cpp state
  const [ggufModels, setGgufModels] = useState<GgufModel[]>([])
  const [modelsFolder, setModelsFolder] = useState('')
  const [selectedGguf, setSelectedGguf] = useState('')
  const [serverRunning, setServerRunning] = useState(false)
  const [serverLoading, setServerLoading] = useState(false)
  const [serverMsg, setServerMsg] = useState('')

  // Ollama state
  const [ollamaModels, setOllamaModels] = useState<OllamaModel[]>([])
  const [ollamaLoading, setOllamaLoading] = useState(false)
  const [ollamaError, setOllamaError] = useState('')
  const [ollamaHost, setOllamaHost] = useState(OLLAMA_BASE)
  const [ollamaRunning, setOllamaRunning] = useState(false)
  const [ollamaStarting, setOllamaStarting] = useState(false)
  const [ollamaMsg, setOllamaMsg] = useState('')
  const [showRecommended, setShowRecommended] = useState(false)

  // Cloud API state
  const [cloudProvider, setCloudProvider] = useState<AIProvider>('openai')
  const [cloudApiKey, setCloudApiKey] = useState('')
  const [cloudModel, setCloudModel] = useState('')
  const [cloudCustomEndpoint, setCloudCustomEndpoint] = useState('')
  const [showApiKey, setShowApiKey] = useState(false)

  // Connection test
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<boolean | null>(null)
  const [testError, setTestError] = useState('')
  const [testWarning, setTestWarning] = useState('')

  // Appearance
  const [fontSize, setFontSize] = useState<number>(() => {
    const saved = localStorage.getItem('chronicle-font-size')
    return saved ? parseInt(saved) : 16
  })
  const [narrativeWidth, setNarrativeWidth] = useState<'narrow' | 'normal' | 'wide'>(() =>
    (localStorage.getItem('chronicle-narrative-width') as any) ?? 'normal'
  )
  const [dimBackground, setDimBackground] = useState<boolean>(() =>
    localStorage.getItem('chronicle-dim-bg') === 'true'
  )

  _setOpen = setOpen

  const { aiConfig, updateAIConfig, checkAIConnection, isAiConnected, setAiConnected } = useStore()
  const [draft, setDraft] = useState(aiConfig)

  useEffect(() => { setDraft(aiConfig) }, [aiConfig, open])

  useEffect(() => {
    if (!open) return
    const folder = localStorage.getItem('chronicle-models-folder')
    if (folder) { setModelsFolder(folder); loadGgufModels(folder) }
    const model = localStorage.getItem('chronicle-active-model')
    if (model) setSelectedGguf(model)
    const host = localStorage.getItem('chronicle-ollama-host')
    if (host) setOllamaHost(host)
    // Auto detect model source from current endpoint/provider
    if (aiConfig.apiProvider && aiConfig.apiProvider !== 'local') {
      setModelSource('cloud')
      setCloudProvider(aiConfig.apiProvider)
      setCloudApiKey(aiConfig.apiKey ?? '')
      setCloudModel(aiConfig.model)
      setCloudCustomEndpoint(aiConfig.endpoint)
    } else if (aiConfig.endpoint.includes('11434')) {
      setModelSource('ollama')
    } else {
      setModelSource('llamacpp')
    }
  }, [open])

  useEffect(() => {
    if (open && tab === 'ai' && modelSource === 'ollama') {
      checkOllamaStatus()
    }
  }, [open, tab, modelSource])

  // Apply font size globally
  useEffect(() => {
    document.documentElement.style.fontSize = `${fontSize}px`
    localStorage.setItem('chronicle-font-size', String(fontSize))
  }, [fontSize])

  // Apply narrative width
  useEffect(() => {
    localStorage.setItem('chronicle-narrative-width', narrativeWidth)
    document.documentElement.setAttribute('data-narrative-width', narrativeWidth)
  }, [narrativeWidth])

  // Apply dim background
  useEffect(() => {
    localStorage.setItem('chronicle-dim-bg', String(dimBackground))
    document.documentElement.setAttribute('data-dim-bg', String(dimBackground))
  }, [dimBackground])

  // ── llama.cpp ────────────────────────────────────────────────
  const loadGgufModels = async (folder: string) => {
    const result = await window.electronAPI.listModels(folder)
    if (result.success) setGgufModels(result.models)
  }

  const handleBrowseFolder = async () => {
    const result = await window.electronAPI.browseModelsFolder()
    if (result.success && result.path) {
      setModelsFolder(result.path)
      localStorage.setItem('chronicle-models-folder', result.path)
      await loadGgufModels(result.path)
    }
  }

  const handleStartServer = async () => {
    if (!selectedGguf) return
    setServerLoading(true)
    setServerMsg('Loading model — this may take a minute...')
    const result = await window.electronAPI.startServer(selectedGguf, 8080)
    if (result.success) {
      setServerRunning(true)
      setServerMsg('Server is running')
      const endpoint = 'http://localhost:8080/v1/chat/completions'
      updateAIConfig({ endpoint, model: 'local-model' })
      setDraft(d => ({ ...d, endpoint, model: 'local-model' }))
      await handleTest()
    } else {
      setServerMsg(`Failed to start: ${result.error}`)
    }
    setServerLoading(false)
  }

  const handleStopServer = async () => {
    await window.electronAPI.stopServer()
    setServerRunning(false)
    setServerMsg('')
  }

  // ── Ollama ───────────────────────────────────────────────────
  const fetchOllamaModels = async (host = ollamaHost): Promise<OllamaModel[]> => {
    setOllamaLoading(true)
    setOllamaError('')
    try {
      const res = await fetch(`${host}/api/tags`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      const models = data.models ?? []
      setOllamaModels(models)
      setOllamaLoading(false)
      return models
    } catch {
      setOllamaError(`Cannot reach Ollama at ${host}. Start it below.`)
      setOllamaModels([])
      setOllamaLoading(false)
      return []
    }
  }

  const checkOllamaStatus = async () => {
    const result = await window.electronAPI.ollamaStatus()
    setOllamaRunning(result.running)
    if (result.running) {
      const models = await fetchOllamaModels()
      // If there's already a model selected in config that matches an installed model,
      // just run the connection test — don't force the user to re-click
      if (models && models.length > 0) {
        const currentEndpoint = `${ollamaHost}/v1/chat/completions`
        // Auto-select first model if nothing is configured yet
        const alreadyConfigured = models.some((m: OllamaModel) => m.name === aiConfig.model)
        if (!alreadyConfigured) {
          // Wire up the first model automatically
          const first = models[0]
          updateAIConfig({ endpoint: currentEndpoint, model: first.name })
          setDraft(d => ({ ...d, endpoint: currentEndpoint, model: first.name }))
        } else {
          // Already configured — just ensure endpoint is correct and test
          updateAIConfig({ endpoint: currentEndpoint })
          setDraft(d => ({ ...d, endpoint: currentEndpoint }))
        }
        // Test connection now that config is wired
        setTesting(true)
        setTestResult(null)
        const modelToTest = alreadyConfigured ? aiConfig.model : models[0].name
        const { ok, warning, error } = await testEndpointDirectly(currentEndpoint, modelToTest)
        setAiConnected(ok)
        setTestResult(ok)
        setTestWarning(warning)
        if (!ok) setTestError(error)
        setTesting(false)
      }
    }
  }

  const handleStartOllama = async () => {
    setOllamaStarting(true)
    setOllamaMsg('Starting Ollama...')
    const result = await window.electronAPI.ollamaStart()
    if (result.success) {
      setOllamaRunning(true)
      setOllamaMsg(result.alreadyRunning ? 'Already running' : 'Ollama started')
      // fetchOllamaModels returns the list — use it to auto-wire
      const models = await fetchOllamaModels()
      if (models.length > 0) {
        const endpoint = `${ollamaHost}/v1/chat/completions`
        const targetModel = models.some((m: OllamaModel) => m.name === aiConfig.model)
          ? aiConfig.model
          : models[0].name
        updateAIConfig({ endpoint, model: targetModel })
        setDraft(d => ({ ...d, endpoint, model: targetModel }))
        setTesting(true)
        setTestResult(null)
        const { ok, warning, error } = await testEndpointDirectly(endpoint, targetModel)
        setAiConnected(ok)
        setTestResult(ok)
        setTestWarning(warning)
        if (!ok) setTestError(error)
        setTesting(false)
      }
    } else {
      setOllamaMsg(`Could not start: ${result.error}`)
    }
    setOllamaStarting(false)
  }

  const handleStopOllama = async () => {
    await window.electronAPI.ollamaStop()
    setOllamaRunning(false)
    setOllamaMsg('')
    setOllamaModels([])
  }

  // Direct fetch test — bypasses Electron IPC, tests straight from renderer
  // For cloud providers this is fine (they set CORS headers); for local we use IPC elsewhere
  const testEndpointDirectly = async (endpoint: string, modelName: string, apiKey?: string, provider?: string): Promise<{ ok: boolean; warning: string; error: string }> => {
    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 60000)
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (apiKey) {
        if (provider === 'anthropic') {
          headers['x-api-key'] = apiKey
          headers['anthropic-version'] = '2023-06-01'
        } else {
          headers['Authorization'] = `Bearer ${apiKey}`
        }
      }
      const body = provider === 'anthropic'
        ? JSON.stringify({ model: modelName, max_tokens: 1, messages: [{ role: 'user', content: 'hi' }] })
        : JSON.stringify({ model: modelName, max_tokens: 1, messages: [{ role: 'user', content: 'hi' }], stream: false })
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body,
        signal: controller.signal,
      })
      clearTimeout(timeout)
      if (!res.ok) {
        const body = await res.text().catch(() => '')
        // Detect out-of-memory / resource errors — treat as a warning, not a hard failure
        // Ollama returns 500 with "model requires more system memory" when RAM is insufficient
        const isMemoryError = body.includes('system memory') || body.includes('out of memory') || body.includes('OOM') || body.includes('ENOMEM')
        if (isMemoryError) {
          // Wire up the config anyway — let the user try
          return { ok: true, warning: 'This model may exceed your available RAM. It could run slowly or crash. Consider a smaller model like llama3.2:3b.', error: '' }
        }
        return { ok: false, warning: '', error: `HTTP ${res.status}: ${body}` }
      }
      return { ok: true, warning: '', error: '' }
    } catch (e: any) {
      if (e?.name === 'AbortError') return { ok: false, warning: '', error: 'Timed out — model may still be loading, try again in a moment' }
      return { ok: false, warning: '', error: e?.message ?? String(e) }
    }
  }

  const handleSelectOllama = async (model: OllamaModel) => {
    const endpoint = `${ollamaHost}/v1/chat/completions`
    // Commit to store
    updateAIConfig({ endpoint, model: model.name })
    setDraft(d => ({ ...d, endpoint, model: model.name }))
    // Test directly from renderer — no IPC race condition
    setTesting(true)
    setTestResult(null)
    setTestError('')
    const { ok, warning, error } = await testEndpointDirectly(endpoint, model.name)
    setAiConnected(ok)
    setTestResult(ok)
    setTestWarning(warning)
    if (!ok) setTestError(error)
    setTesting(false)
  }

  const isOllamaSelected = (model: OllamaModel) =>
    aiConfig.model === model.name && aiConfig.endpoint.includes('11434')

  const formatSize = (bytes: number) =>
    bytes > 1e9 ? `${(bytes / 1e9).toFixed(1)}GB` : `${(bytes / 1e6).toFixed(0)}MB`

  const handleTest = async () => {
    updateAIConfig(draft)
    setTesting(true)
    setTestResult(null)
    setTestError('')
    const { ok, warning, error } = await testEndpointDirectly(draft.endpoint, draft.model)
    setAiConnected(ok)
    setTestResult(ok)
    setTestWarning(warning)
    if (!ok) setTestError(error)
    setTesting(false)
    return ok
  }

  const TAB_CONFIG: { id: Tab; label: string; icon: any }[] = [
    { id: 'ai',         label: 'AI Model',    icon: Cpu },
    { id: 'appearance', label: 'Appearance',  icon: Monitor },
    { id: 'advanced',   label: 'Advanced',    icon: Settings },
  ]

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/75 backdrop-blur-sm"
          onClick={e => e.target === e.currentTarget && setOpen(false)}
        >
          <motion.div
            initial={{ scale: 0.95, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 12 }}
            className="parchment-card rounded-2xl w-full max-w-2xl mx-6 flex flex-col max-h-[88vh]"
            style={{ border: '1px solid rgba(251,191,36,0.15)' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-800/60 flex-shrink-0">
              <div className="flex items-center gap-3">
                <Settings size={15} className="text-gold-500" />
                <h3 className="font-heading text-gold-300 text-base">Settings</h3>
                <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-heading ${
                  isAiConnected
                    ? 'border-green-500/30 bg-green-500/8 text-green-400'
                    : 'border-red-500/30 bg-red-500/8 text-red-400'
                }`}>
                  {isAiConnected ? <Wifi size={10} /> : <WifiOff size={10} />}
                  {isAiConnected ? `Connected — ${aiConfig.model}` : 'No AI connected'}
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="w-7 h-7 rounded border border-stone-700 flex items-center justify-center text-stone-500 hover:text-gold-400 transition-colors"
              >
                <X size={13} />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-stone-800/60 flex-shrink-0">
              {TAB_CONFIG.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`flex items-center gap-2 px-5 py-3 font-heading text-xs tracking-widest uppercase border-b-2 transition-all ${
                    tab === id
                      ? 'border-gold-500 text-gold-400'
                      : 'border-transparent text-stone-500 hover:text-stone-300'
                  }`}
                >
                  <Icon size={12} />
                  {label}
                  {id === 'ai' && !isAiConnected && (
                    <div className="w-1.5 h-1.5 rounded-full bg-red-400 ml-0.5" />
                  )}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

              {/* ══════════════════════════════════════════
                  AI MODEL TAB
              ══════════════════════════════════════════ */}
              {tab === 'ai' && (
                <>
                  {/* Connection status bar */}
                  <div className="flex items-center gap-3">
                    <div className={`flex-1 flex items-center gap-2 p-3 rounded-lg border text-sm font-heading ${
                      isAiConnected
                        ? 'border-green-500/30 bg-green-500/5 text-green-400'
                        : 'border-stone-700 text-stone-500'
                    }`}>
                      {isAiConnected ? <CheckCircle size={13} /> : <Circle size={13} />}
                      <span className="text-xs flex-1">
                        {isAiConnected ? `Connected to ${aiConfig.model}` : 'Not connected'}
                      </span>
                    </div>
                    <button
                      className="btn-secondary text-xs flex items-center gap-2 flex-shrink-0"
                      onClick={handleTest}
                      disabled={testing}
                    >
                      {testing
                        ? <div className="w-3 h-3 border border-gold-500 border-t-transparent rounded-full animate-spin" />
                        : <RefreshCw size={11} />}
                      Test
                    </button>
                  </div>

                  {testResult !== null && (
                    <div className={`-mt-2 p-3 rounded-lg border text-xs font-body ${
                      testResult && !testWarning ? 'border-green-500/30 bg-green-500/5 text-green-400'
                      : testResult && testWarning ? 'border-gold-500/30 bg-gold-500/5 text-gold-400'
                      : 'border-red-500/30 bg-red-500/5 text-red-400'
                    }`}>
                      {testResult && !testWarning && (
                        <span className="font-heading">✓ Connected to {aiConfig.model}</span>
                      )}
                      {testResult && testWarning && (
                        <>
                          <span className="font-heading block mb-1">⚠ Connected — but low on RAM</span>
                          <span className="text-parchment-300/70 block leading-relaxed">{testWarning}</span>
                        </>
                      )}
                      {!testResult && (
                        <>
                          <span className="font-heading block mb-1">✗ Could not connect</span>
                          {testError && <span className="text-red-300 block mb-1 leading-relaxed">{testError}</span>}
                          <span className="text-stone-500 block">Endpoint: {aiConfig.endpoint}</span>
                          <span className="text-stone-500 block">Model: {aiConfig.model}</span>
                        </>
                      )}
                    </div>
                  )}

                  {/* Backend toggle */}
                  <div>
                    <p className="font-heading text-xs text-gold-600 tracking-widest uppercase mb-2">AI Backend</p>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        onClick={() => setModelSource('ollama')}
                        className={`p-3 rounded-lg border text-left transition-all ${modelSource === 'ollama' ? 'border-gold-500/40 bg-gold-500/5' : 'border-stone-700 hover:border-stone-600'}`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <Globe size={13} className={modelSource === 'ollama' ? 'text-gold-400' : 'text-stone-500'} />
                          <span className={`font-heading text-xs ${modelSource === 'ollama' ? 'text-gold-300' : 'text-stone-400'}`}>Ollama</span>
                          <span className="font-heading text-stone-600 ml-auto" style={{ fontSize: '0.55rem' }}>LOCAL</span>
                        </div>
                        <p className="font-body text-xs text-stone-500">Easiest. Manages models for you.</p>
                      </button>
                      <button
                        onClick={() => setModelSource('llamacpp')}
                        className={`p-3 rounded-lg border text-left transition-all ${modelSource === 'llamacpp' ? 'border-gold-500/40 bg-gold-500/5' : 'border-stone-700 hover:border-stone-600'}`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <Zap size={13} className={modelSource === 'llamacpp' ? 'text-gold-400' : 'text-stone-500'} />
                          <span className={`font-heading text-xs ${modelSource === 'llamacpp' ? 'text-gold-300' : 'text-stone-400'}`}>llama.cpp</span>
                          <span className="font-heading text-stone-600 ml-auto" style={{ fontSize: '0.55rem' }}>LOCAL</span>
                        </div>
                        <p className="font-body text-xs text-stone-500">Run .gguf files directly.</p>
                      </button>
                      <button
                        onClick={() => setModelSource('cloud')}
                        className={`p-3 rounded-lg border text-left transition-all ${modelSource === 'cloud' ? 'border-arcane-500/40 bg-arcane-500/5' : 'border-stone-700 hover:border-stone-600'}`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <Cloud size={13} className={modelSource === 'cloud' ? 'text-arcane-400' : 'text-stone-500'} />
                          <span className={`font-heading text-xs ${modelSource === 'cloud' ? 'text-arcane-300' : 'text-stone-400'}`}>Cloud API</span>
                          <span className="font-heading text-stone-600 ml-auto" style={{ fontSize: '0.55rem' }}>KEY</span>
                        </div>
                        <p className="font-body text-xs text-stone-500">OpenAI, Anthropic, or custom.</p>
                      </button>
                    </div>
                  </div>

                  {/* ── OLLAMA PANEL ── */}
                  {modelSource === 'ollama' && (
                    <motion.div key="ollama" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">

                      {/* Step 1: Start Ollama */}
                      <div className="p-4 rounded-xl border border-stone-800 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className={`w-2 h-2 rounded-full ${ollamaRunning ? 'bg-green-400' : 'bg-stone-600'}`} />
                            <span className="font-heading text-xs text-stone-300">
                              Step 1 — Ollama Server
                            </span>
                            <span className={`font-heading text-xs ${ollamaRunning ? 'text-green-400' : 'text-stone-600'}`}>
                              {ollamaRunning ? 'Running ✓' : 'Not running'}
                            </span>
                          </div>
                          <button className="text-stone-600 hover:text-stone-400 transition-colors p-1" onClick={checkOllamaStatus} title="Refresh status">
                            <RefreshCw size={11} />
                          </button>
                        </div>
                        {!ollamaRunning ? (
                          <button className="btn-primary flex items-center gap-2 text-xs w-full" onClick={handleStartOllama} disabled={ollamaStarting}>
                            {ollamaStarting
                              ? <div className="w-3 h-3 border border-stone-900 border-t-transparent rounded-full animate-spin" />
                              : <Play size={12} />}
                            {ollamaStarting ? 'Starting...' : 'Start Ollama'}
                          </button>
                        ) : (
                          <button className="btn-danger flex items-center gap-2 text-xs w-full" onClick={handleStopOllama}>
                            <Square size={12} /> Stop Ollama
                          </button>
                        )}
                        {ollamaMsg && (
                          <p className={`text-xs font-body ${ollamaRunning ? 'text-green-400' : 'text-stone-500'}`}>{ollamaMsg}</p>
                        )}
                        {!ollamaRunning && !ollamaStarting && (
                          <p className="font-body text-xs text-stone-600">
                            Don't have Ollama?{' '}
                            <span className="text-gold-600 underline cursor-pointer" onClick={() => window.open?.('https://ollama.com')}>
                              Download from ollama.com
                            </span>
                          </p>
                        )}
                      </div>

                      {/* Step 2: Select model */}
                      <div className="p-4 rounded-xl border border-stone-800 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className={`w-2 h-2 rounded-full ${isAiConnected ? 'bg-green-400' : 'bg-stone-600'}`} />
                            <span className="font-heading text-xs text-stone-300">Step 2 — Select a Model</span>
                          </div>
                          {ollamaRunning && (
                            <button
                              className="text-xs text-stone-500 hover:text-gold-400 font-heading transition-colors flex items-center gap-1"
                              onClick={() => fetchOllamaModels(ollamaHost)}
                              disabled={ollamaLoading}
                            >
                              {ollamaLoading
                                ? <div className="w-3 h-3 border border-gold-500 border-t-transparent rounded-full animate-spin" />
                                : <RefreshCw size={10} />}
                              Refresh
                            </button>
                          )}
                        </div>

                        {!ollamaRunning && (
                          <p className="font-body text-xs text-stone-600 italic">Start Ollama above first.</p>
                        )}

                        {ollamaRunning && ollamaError && (
                          <div className="flex items-start gap-2 p-3 rounded-lg border border-red-500/30 bg-red-500/5">
                            <WifiOff size={13} className="text-red-400 flex-shrink-0 mt-0.5" />
                            <p className="text-xs font-body text-red-400">{ollamaError}</p>
                          </div>
                        )}

                        {ollamaRunning && ollamaLoading && (
                          <div className="flex items-center gap-2 py-3 text-stone-500">
                            <div className="w-4 h-4 border border-gold-600 border-t-transparent rounded-full animate-spin" />
                            <span className="font-heading text-xs">Fetching models...</span>
                          </div>
                        )}

                        {ollamaRunning && !ollamaLoading && ollamaModels.length > 0 && (
                          <div className="space-y-2 max-h-48 overflow-y-auto">
                            {ollamaModels.map(model => {
                              const active = isOllamaSelected(model)
                              return (
                                <button
                                  key={model.name}
                                  onClick={() => handleSelectOllama(model)}
                                  className={`w-full text-left p-3 rounded-lg border transition-all ${
                                    active
                                      ? 'border-gold-500/50 bg-gold-500/8'
                                      : 'border-stone-700 hover:border-stone-500'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-heading text-xs text-parchment-200 truncate">{model.name}</span>
                                    <div className="flex items-center gap-2 flex-shrink-0">
                                      {model.details?.parameter_size && (
                                        <span className="font-body text-xs text-stone-500">{model.details.parameter_size}</span>
                                      )}
                                      <span className="font-body text-xs text-stone-600">{formatSize(model.size)}</span>
                                    </div>
                                  </div>
                                  {active && <span className="text-xs text-green-400 font-heading mt-1 block">✓ Active — connected</span>}
                                </button>
                              )
                            })}
                          </div>
                        )}

                        {ollamaRunning && !ollamaLoading && ollamaModels.length === 0 && !ollamaError && (
                          <div className="space-y-2">
                            <p className="text-xs text-stone-500 font-body">No models installed yet. Install one with:</p>
                            <div className="flex items-center gap-2 p-2 rounded bg-stone-900 border border-stone-800">
                              <code className="text-xs text-gold-500 font-mono flex-1">ollama pull llama3.2</code>
                              <span className="text-xs text-stone-600 font-body">in your terminal</span>
                            </div>
                            <button
                              className="text-xs text-stone-500 hover:text-gold-400 font-heading transition-colors flex items-center gap-1"
                              onClick={() => setShowRecommended(v => !v)}
                            >
                              <ChevronRight size={11} className={`transition-transform ${showRecommended ? 'rotate-90' : ''}`} />
                              See recommended models
                            </button>
                          </div>
                        )}

                        {/* Recommended models collapsible */}
                        <AnimatePresence>
                          {showRecommended && (
                            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                              <div className="pt-2 space-y-2 border-t border-stone-800">
                                {RECOMMENDED.map(m => (
                                  <div key={m.name} className="flex items-start gap-3 py-1.5">
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2">
                                        <span className="font-mono text-xs text-parchment-200">{m.name}</span>
                                        <span className="text-xs px-1.5 py-0.5 rounded bg-stone-800 text-stone-400 font-heading" style={{ fontSize: '0.55rem' }}>{m.tag}</span>
                                      </div>
                                      <p className="font-body text-xs text-stone-600 mt-0.5">{m.desc}</p>
                                    </div>
                                    <code className="text-xs text-stone-600 font-mono flex-shrink-0 mt-0.5" style={{ fontSize: '0.6rem' }}>{m.cmd}</code>
                                  </div>
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {/* Host config (collapsed by default, shown as secondary) */}
                      <div>
                        <label className="font-heading text-xs text-stone-600 tracking-widest uppercase block mb-2">Ollama Host (default is fine)</label>
                        <div className="flex gap-2">
                          <input
                            className="chronicle-input text-sm flex-1"
                            value={ollamaHost}
                            onChange={e => setOllamaHost(e.target.value)}
                            placeholder="http://localhost:11434"
                          />
                          <button
                            className="btn-secondary text-xs flex items-center gap-2 flex-shrink-0"
                            onClick={() => { localStorage.setItem('chronicle-ollama-host', ollamaHost); fetchOllamaModels(ollamaHost) }}
                            disabled={ollamaLoading}
                          >
                            <RefreshCw size={12} /> Apply
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* ── CLOUD API PANEL ── */}
                  {modelSource === 'cloud' && (
                    <motion.div key="cloud" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                      {/* Provider selector */}
                      <div>
                        <p className="font-heading text-xs text-stone-500 tracking-widest uppercase mb-2">Provider</p>
                        <div className="grid grid-cols-3 gap-2">
                          {CLOUD_PROVIDERS.map(p => (
                            <button
                              key={p.id}
                              onClick={() => {
                                setCloudProvider(p.id)
                                if (p.models.length > 0) setCloudModel(p.models[0])
                                if (p.endpoint) setCloudCustomEndpoint(p.endpoint)
                              }}
                              className={`p-2.5 rounded-lg border text-center transition-all ${cloudProvider === p.id ? 'border-arcane-500/50 bg-arcane-500/8 text-arcane-300' : 'border-stone-700 text-stone-400 hover:border-stone-500'}`}
                            >
                              <span className="font-heading text-xs">{p.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* API Key input */}
                      <div className="p-4 rounded-xl border border-stone-800 space-y-3">
                        <div className="flex items-center gap-2">
                          <Key size={12} className="text-arcane-400" />
                          <span className="font-heading text-xs text-stone-300">API Key</span>
                          {CLOUD_PROVIDERS.find(p => p.id === cloudProvider)?.docsUrl && (
                            <span
                              className="ml-auto font-heading text-xs text-stone-600 hover:text-gold-400 cursor-pointer transition-colors"
                              onClick={() => {
                                const url = CLOUD_PROVIDERS.find(p => p.id === cloudProvider)?.docsUrl
                                if (url) window.open?.(url)
                              }}
                            >
                              Get key ↗
                            </span>
                          )}
                        </div>
                        <div className="relative">
                          <input
                            type={showApiKey ? 'text' : 'password'}
                            className="chronicle-input text-sm font-mono pr-10"
                            value={cloudApiKey}
                            onChange={e => setCloudApiKey(e.target.value)}
                            placeholder={CLOUD_PROVIDERS.find(p => p.id === cloudProvider)?.keyPlaceholder ?? 'API key...'}
                          />
                          <button
                            type="button"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-300 transition-colors"
                            onClick={() => setShowApiKey(v => !v)}
                          >
                            {showApiKey ? <EyeOff size={13} /> : <Eye size={13} />}
                          </button>
                        </div>
                        <p className="font-body text-xs text-stone-600">Your key is stored locally and never sent anywhere except the provider's API.</p>
                      </div>

                      {/* Model selector */}
                      <div className="p-4 rounded-xl border border-stone-800 space-y-3">
                        <span className="font-heading text-xs text-stone-300">Model</span>
                        {CLOUD_PROVIDERS.find(p => p.id === cloudProvider)?.models.length ? (
                          <div className="grid grid-cols-2 gap-2">
                            {CLOUD_PROVIDERS.find(p => p.id === cloudProvider)!.models.map(m => (
                              <button
                                key={m}
                                onClick={() => setCloudModel(m)}
                                className={`p-2.5 rounded-lg border text-left transition-all ${cloudModel === m ? 'border-arcane-500/50 bg-arcane-500/8' : 'border-stone-800 hover:border-stone-600'}`}
                              >
                                <span className="font-mono text-xs text-parchment-200">{m}</span>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <input
                            className="chronicle-input text-sm font-mono"
                            value={cloudModel}
                            onChange={e => setCloudModel(e.target.value)}
                            placeholder="model-name"
                          />
                        )}
                      </div>

                      {/* Custom endpoint (always shown for 'custom', collapsible for others) */}
                      {cloudProvider === 'custom' && (
                        <div>
                          <label className="font-heading text-xs text-stone-500 tracking-widest uppercase block mb-1">Endpoint URL</label>
                          <input
                            className="chronicle-input text-sm font-mono"
                            value={cloudCustomEndpoint}
                            onChange={e => setCloudCustomEndpoint(e.target.value)}
                            placeholder="https://api.example.com/v1/chat/completions"
                          />
                        </div>
                      )}

                      {/* Apply button */}
                      <button
                        className="btn-primary w-full flex items-center justify-center gap-2 text-xs"
                        disabled={!cloudApiKey.trim() || !cloudModel.trim()}
                        onClick={async () => {
                          const provider = CLOUD_PROVIDERS.find(p => p.id === cloudProvider)!
                          const endpoint = cloudProvider === 'custom' ? cloudCustomEndpoint : provider.endpoint
                          updateAIConfig({
                            endpoint,
                            model: cloudModel,
                            apiKey: cloudApiKey,
                            apiProvider: cloudProvider,
                          })
                          setDraft(d => ({ ...d, endpoint, model: cloudModel, apiKey: cloudApiKey, apiProvider: cloudProvider }))
                          setTesting(true)
                          setTestResult(null)
                          setTestError('')
                          const { ok, warning, error } = await testEndpointDirectly(endpoint, cloudModel, cloudApiKey, cloudProvider)
                          setAiConnected(ok)
                          setTestResult(ok)
                          setTestWarning(warning)
                          if (!ok) setTestError(error)
                          setTesting(false)
                        }}
                      >
                        {testing
                          ? <div className="w-3 h-3 border border-stone-900 border-t-transparent rounded-full animate-spin" />
                          : <CheckCircle size={13} />
                        }
                        {testing ? 'Testing...' : 'Apply & Test'}
                      </button>
                    </motion.div>
                  )}

                  {/* ── LLAMA.CPP PANEL ── */}
                  {modelSource === 'llamacpp' && (
                    <motion.div key="llamacpp" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                      <div className="p-4 rounded-xl border border-stone-800 space-y-3">
                        <span className="font-heading text-xs text-stone-300">Step 1 — Select Models Folder</span>
                        <div className="flex gap-2">
                          <input className="chronicle-input text-sm flex-1" value={modelsFolder} readOnly placeholder="Select folder containing .gguf files..." />
                          <button className="btn-secondary text-xs flex items-center gap-2 flex-shrink-0" onClick={handleBrowseFolder}>
                            <FolderOpen size={13} /> Browse
                          </button>
                        </div>
                        {ggufModels.length > 0 && (
                          <div className="space-y-2 max-h-48 overflow-y-auto">
                            {ggufModels.map(model => (
                              <button
                                key={model.path}
                                onClick={() => {
                                  setSelectedGguf(model.path)
                                  localStorage.setItem('chronicle-active-model', model.path)
                                  setServerRunning(false)
                                  setServerMsg('')
                                }}
                                className={`w-full text-left p-3 rounded-lg border transition-all ${
                                  selectedGguf === model.path ? 'border-gold-500/50 bg-gold-500/8' : 'border-stone-800 hover:border-stone-600'
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-heading text-xs text-parchment-200 truncate flex-1 mr-2">{model.name}</span>
                                  <span className="font-body text-xs text-stone-500 flex-shrink-0">{model.sizeGB}GB</span>
                                </div>
                                {selectedGguf === model.path && <span className="text-xs text-gold-500 font-heading mt-1 block">✓ Selected</span>}
                              </button>
                            ))}
                          </div>
                        )}
                        {ggufModels.length === 0 && modelsFolder && (
                          <p className="text-xs text-stone-600 font-body italic">No .gguf files found in that folder</p>
                        )}
                      </div>

                      {selectedGguf && (
                        <div className="p-4 rounded-xl border border-stone-800 space-y-3">
                          <div className="flex items-center gap-2">
                            <div className={`w-2 h-2 rounded-full ${serverRunning ? 'bg-green-400' : 'bg-stone-600'}`} />
                            <span className="font-heading text-xs text-stone-300">Step 2 — Start Server</span>
                            <span className={`font-heading text-xs ${serverRunning ? 'text-green-400' : 'text-stone-600'}`}>
                              {serverRunning ? 'Running ✓' : 'Stopped'}
                            </span>
                          </div>
                          {!serverRunning ? (
                            <button className="btn-primary flex items-center gap-2 text-xs w-full" onClick={handleStartServer} disabled={serverLoading}>
                              {serverLoading ? <div className="w-3 h-3 border border-stone-900 border-t-transparent rounded-full animate-spin" /> : <Play size={12} />}
                              {serverLoading ? 'Loading model...' : 'Start Server'}
                            </button>
                          ) : (
                            <button className="btn-danger flex items-center gap-2 text-xs w-full" onClick={handleStopServer}>
                              <Square size={12} /> Stop Server
                            </button>
                          )}
                          {serverMsg && <p className={`text-xs font-body ${serverRunning ? 'text-green-400' : 'text-stone-500'}`}>{serverMsg}</p>}
                        </div>
                      )}
                    </motion.div>
                  )}
                </>
              )}

              {/* ══════════════════════════════════════════
                  APPEARANCE TAB
              ══════════════════════════════════════════ */}
              {tab === 'appearance' && (
                <div className="space-y-6">
                  {/* Text size */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-heading text-xs text-gold-600 tracking-widest uppercase">Text Size</label>
                      <span className="font-heading text-sm text-gold-400">{fontSize}px</span>
                    </div>
                    <input
                      type="range" min={13} max={22} step={1}
                      value={fontSize}
                      onChange={e => setFontSize(parseInt(e.target.value))}
                      className="w-full accent-gold-500"
                    />
                    <div className="flex justify-between text-xs text-stone-600 font-body mt-1">
                      <span>Smaller</span>
                      <span>Larger</span>
                    </div>
                    <p className="font-body text-sm text-parchment-300/50 mt-2 italic">This is a preview of the text size.</p>
                  </div>

                  <div className="ornate-divider"><span>Layout</span></div>

                  {/* Narrative column width */}
                  <div>
                    <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-3">Narrative Column Width</label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['narrow', 'normal', 'wide'] as const).map(w => (
                        <button
                          key={w}
                          onClick={() => setNarrativeWidth(w)}
                          className={`py-3 rounded-lg border font-heading text-xs tracking-widest uppercase transition-all ${
                            narrativeWidth === w
                              ? 'border-gold-500/50 bg-gold-500/8 text-gold-400'
                              : 'border-stone-700 text-stone-500 hover:border-stone-600'
                          }`}
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                    <p className="font-body text-xs text-stone-600 mt-2">Controls how wide the story text column is in game view.</p>
                  </div>

                  <div className="ornate-divider"><span>Atmosphere</span></div>

                  {/* Dim background */}
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-heading text-xs text-parchment-200 tracking-wide">Darker Background</p>
                      <p className="font-body text-xs text-stone-500 mt-0.5">Increases contrast for easier reading in dark environments.</p>
                    </div>
                    <button
                      onClick={() => setDimBackground(v => !v)}
                      className={`w-12 h-6 rounded-full border transition-all relative ${
                        dimBackground ? 'bg-gold-600/30 border-gold-500/50' : 'bg-stone-800 border-stone-700'
                      }`}
                    >
                      <motion.div
                        animate={{ x: dimBackground ? 24 : 2 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                        className="absolute top-0.5 w-5 h-5 rounded-full bg-stone-300"
                      />
                    </button>
                  </div>

                  <div className="ornate-divider"><span>Reset</span></div>

                  <button
                    className="btn-secondary text-xs w-full"
                    onClick={() => { setFontSize(16); setNarrativeWidth('normal'); setDimBackground(false) }}
                  >
                    Reset to Defaults
                  </button>
                </div>
              )}

              {/* ══════════════════════════════════════════
                  ADVANCED TAB
              ══════════════════════════════════════════ */}
              {tab === 'advanced' && (
                <div className="space-y-5">
                  <div className="p-3 rounded-lg border border-stone-800 bg-stone-900/30">
                    <p className="font-body text-xs text-stone-500">
                      These are set automatically when you select a model in the AI tab. Only edit them if you're connecting to a custom or remote server.
                    </p>
                  </div>

                  <div>
                    <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Endpoint URL</label>
                    <input className="chronicle-input text-sm font-mono" value={draft.endpoint} onChange={e => setDraft(d => ({ ...d, endpoint: e.target.value }))} />
                    <div className="mt-2 space-y-1">
                      <p className="font-heading text-xs text-stone-600 tracking-widest uppercase">Quick fill:</p>
                      <div className="flex gap-2 flex-wrap">
                        <button
                          className="text-xs px-2 py-1 rounded border border-stone-700 text-stone-400 hover:border-gold-600/40 hover:text-gold-400 font-mono transition-colors"
                          onClick={() => setDraft(d => ({ ...d, endpoint: 'http://localhost:11434/v1/chat/completions' }))}
                        >
                          Ollama (11434)
                        </button>
                        <button
                          className="text-xs px-2 py-1 rounded border border-stone-700 text-stone-400 hover:border-gold-600/40 hover:text-gold-400 font-mono transition-colors"
                          onClick={() => setDraft(d => ({ ...d, endpoint: 'http://localhost:8080/v1/chat/completions' }))}
                        >
                          llama.cpp (8080)
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Model Name</label>
                    <input className="chronicle-input text-sm" value={draft.model} onChange={e => setDraft(d => ({ ...d, model: e.target.value }))} placeholder="e.g. llama3.2, mistral, dolphin-mistral:latest" />
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <label className="font-heading text-xs text-gold-600 tracking-widest uppercase">Temperature</label>
                      <span className="font-heading text-sm text-gold-400">{draft.temperature}</span>
                    </div>
                    <input type="range" min={0.1} max={1.5} step={0.05} value={draft.temperature} onChange={e => setDraft(d => ({ ...d, temperature: parseFloat(e.target.value) }))} className="w-full accent-gold-500" />
                    <div className="flex justify-between text-xs text-stone-600 font-body mt-0.5"><span>Precise / Consistent</span><span>Creative / Unpredictable</span></div>
                  </div>

                  <div>
                    <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Max Response Tokens</label>
                    <input type="number" className="chronicle-input text-sm" value={draft.maxResponseTokens} onChange={e => setDraft(d => ({ ...d, maxResponseTokens: parseInt(e.target.value) || 512 }))} min={128} max={4096} />
                    <p className="text-xs text-stone-600 font-body mt-1">How long each AI response can be. 512–1024 is a good range.</p>
                  </div>

                  <div>
                    <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Custom System Prompt Additions</label>
                    <textarea
                      className="chronicle-input text-sm"
                      style={{ minHeight: 80 }}
                      value={draft.systemPromptAdditions ?? ''}
                      onChange={e => setDraft(d => ({ ...d, systemPromptAdditions: e.target.value }))}
                      placeholder="Any extra instructions to add to every AI prompt..."
                    />
                  </div>
                </div>
              )}

            </div>

            {/* Footer */}
            <div className="flex gap-3 px-6 pb-5 pt-4 flex-shrink-0 border-t border-stone-800/60">
              <button className="btn-secondary flex-1 text-xs" onClick={() => setOpen(false)}>Close</button>
              {(tab === 'advanced') && (
                <button className="btn-primary flex-1 text-xs" onClick={() => { updateAIConfig(draft); setOpen(false) }}>
                  Save Settings
                </button>
              )}
              {tab === 'ai' && (
                <button className="btn-secondary flex items-center gap-2 text-xs" onClick={handleTest} disabled={testing}>
                  {testing ? <div className="w-3 h-3 border border-gold-500 border-t-transparent rounded-full animate-spin" /> : <RefreshCw size={11} />}
                  Test Connection
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
