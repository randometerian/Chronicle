import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X, Wifi, WifiOff, Settings, FolderOpen, Cpu, Play, Square,
  RefreshCw, Terminal, ChevronRight, HelpCircle, Zap, Globe,
  CheckCircle, Circle, ArrowLeft, ExternalLink
} from 'lucide-react'
import { useStore } from '../../store/useStore'

let _setOpen: ((v: boolean) => void) | null = null
export const openSettings = () => _setOpen?.(true)

interface GgufModel { name: string; path: string; sizeGB: string }
interface OllamaModel {
  name: string; model: string; size: number
  details?: { parameter_size?: string; family?: string }
}
type ModelSource = 'llamacpp' | 'ollama'
type Tab = 'guide' | 'model' | 'advanced'

const OLLAMA_BASE = 'http://localhost:11434'
const OLLAMA_ENDPOINT = `${OLLAMA_BASE}/v1/chat/completions`

// ── AI Setup Guide ──────────────────────────────────────────────────────────
function SetupGuide({ onPickMethod }: { onPickMethod: (src: ModelSource) => void }) {
  return (
    <div className="space-y-5">
      <div>
        <p className="font-body text-parchment-300/80 text-sm leading-relaxed">
          Chronicle runs entirely on your machine — no internet required, no subscriptions, no data sent anywhere.
          To generate stories, it needs a local AI model. There are two ways to set one up:
        </p>
      </div>

      {/* Option 1 — Ollama */}
      <motion.button
        whileHover={{ scale: 1.01 }}
        onClick={() => onPickMethod('ollama')}
        className="w-full text-left p-5 rounded-xl border transition-all group"
        style={{ borderColor: 'rgba(167,139,250,0.25)', background: 'rgba(167,139,250,0.04)' }}
      >
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-arcane-600/15 border border-arcane-600/30 flex items-center justify-center flex-shrink-0">
            <Globe size={18} className="text-arcane-400" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-heading text-arcane-300 text-sm">Ollama</h3>
              <span className="text-xs font-heading px-2 py-0.5 rounded-full border border-arcane-600/30 text-arcane-400" style={{ fontSize: '0.6rem' }}>RECOMMENDED</span>
            </div>
            <p className="font-body text-sm text-stone-400 leading-relaxed">
              The easiest way. Install Ollama, download a model with one command, and Chronicle connects automatically. Models are managed through a simple app.
            </p>
            <div className="mt-3 space-y-1">
              {['Install Ollama from ollama.com', 'Run: ollama pull llama3.2 (or any model)', 'Start Ollama from inside Chronicle settings'].map((s, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full border border-arcane-600/40 flex items-center justify-center flex-shrink-0">
                    <span className="text-arcane-400 font-heading" style={{ fontSize: '0.5rem' }}>{i + 1}</span>
                  </div>
                  <span className="font-body text-xs text-stone-500">{s}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1 mt-3 text-arcane-500 text-xs font-heading group-hover:text-arcane-400 transition-colors">
              <span>Configure Ollama</span><ChevronRight size={11} />
            </div>
          </div>
        </div>
      </motion.button>

      {/* Option 2 — llama.cpp */}
      <motion.button
        whileHover={{ scale: 1.01 }}
        onClick={() => onPickMethod('llamacpp')}
        className="w-full text-left p-5 rounded-xl border transition-all group"
        style={{ borderColor: 'rgba(251,191,36,0.2)', background: 'rgba(251,191,36,0.03)' }}
      >
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-gold-600/10 border border-gold-600/20 flex items-center justify-center flex-shrink-0">
            <Zap size={18} className="text-gold-500" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-heading text-gold-300 text-sm">llama.cpp</h3>
              <span className="text-xs font-heading px-2 py-0.5 rounded-full border border-gold-600/30 text-gold-500" style={{ fontSize: '0.6rem' }}>ADVANCED</span>
            </div>
            <p className="font-body text-sm text-stone-400 leading-relaxed">
              Run GGUF model files directly. More control, slightly faster for large models. Chronicle can manage the server for you — just point it at your models folder.
            </p>
            <div className="mt-3 space-y-1">
              {['Download a .gguf model file', 'Run start-ai-server.sh to build llama.cpp', 'Point Chronicle at your models folder'].map((s, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full border border-gold-600/30 flex items-center justify-center flex-shrink-0">
                    <span className="text-gold-500 font-heading" style={{ fontSize: '0.5rem' }}>{i + 1}</span>
                  </div>
                  <span className="font-body text-xs text-stone-500">{s}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1 mt-3 text-gold-600 text-xs font-heading group-hover:text-gold-400 transition-colors">
              <span>Configure llama.cpp</span><ChevronRight size={11} />
            </div>
          </div>
        </div>
      </motion.button>

      {/* Model recommendations */}
      <div className="p-4 rounded-lg border border-stone-800 bg-stone-900/30">
        <p className="font-heading text-xs text-stone-500 tracking-widest uppercase mb-3">Recommended Models</p>
        <div className="space-y-2">
          {[
            { name: 'llama3.2:3b', tag: 'Fast · Low RAM', desc: 'Good for slower machines. 2–4GB RAM.', cmd: 'ollama pull llama3.2:3b' },
            { name: 'llama3.1:8b', tag: 'Balanced', desc: 'Best quality/speed balance. 8GB RAM.', cmd: 'ollama pull llama3.1:8b' },
            { name: 'mistral:7b', tag: 'Creative', desc: 'Excellent for roleplay and storytelling.', cmd: 'ollama pull mistral' },
            { name: 'qwen2.5:14b', tag: 'High Quality', desc: 'Rich narration. 16GB RAM recommended.', cmd: 'ollama pull qwen2.5:14b' },
          ].map(m => (
            <div key={m.name} className="flex items-center gap-3 py-1.5">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-parchment-200">{m.name}</span>
                  <span className="text-xs font-heading px-1.5 py-0.5 rounded bg-stone-800 text-stone-400" style={{ fontSize: '0.55rem' }}>{m.tag}</span>
                </div>
                <p className="font-body text-xs text-stone-600 mt-0.5">{m.desc}</p>
              </div>
              <code className="text-xs text-stone-600 font-mono flex-shrink-0" style={{ fontSize: '0.6rem' }}>{m.cmd}</code>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function SettingsModal() {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('guide')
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
  const [ollamaServerRunning, setOllamaServerRunning] = useState(false)
  const [ollamaServerLoading, setOllamaServerLoading] = useState(false)
  const [ollamaServerMsg, setOllamaServerMsg] = useState('')

  // Shared
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<boolean | null>(null)

  _setOpen = setOpen

  const { aiConfig, updateAIConfig, checkAIConnection, isAiConnected } = useStore()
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
    // Auto-go to model tab if already connected
    if (isAiConnected) setTab('model')
    else setTab('guide')
  }, [open])

  useEffect(() => {
    if (open && tab === 'model' && modelSource === 'ollama') {
      checkOllamaStatus()
      if (ollamaModels.length === 0 && !ollamaLoading) fetchOllamaModels()
    }
  }, [open, tab, modelSource])

  // ── llama.cpp ─────────────────────────────────────────────────────────────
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
    setServerMsg('Loading model… this may take a minute')
    const result = await window.electronAPI.startServer(selectedGguf, 8080)
    if (result.success) {
      setServerRunning(true)
      setServerMsg('AI server is running')
      updateAIConfig({ endpoint: 'http://localhost:8080/v1/chat/completions', model: 'local-model' })
      await checkAIConnection()
    } else {
      setServerMsg(`Failed: ${result.error}`)
    }
    setServerLoading(false)
  }

  const handleStopServer = async () => {
    await window.electronAPI.stopServer()
    setServerRunning(false)
    setServerMsg('Server stopped')
  }

  // ── Ollama ────────────────────────────────────────────────────────────────
  const fetchOllamaModels = async (host = ollamaHost) => {
    setOllamaLoading(true)
    setOllamaError('')
    try {
      const res = await fetch(`${host}/api/tags`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setOllamaModels(data.models ?? [])
    } catch {
      setOllamaError(`Cannot reach Ollama at ${host}`)
      setOllamaModels([])
    }
    setOllamaLoading(false)
  }

  const checkOllamaStatus = async () => {
    const result = await window.electronAPI.ollamaStatus()
    setOllamaServerRunning(result.running)
    if (result.running && ollamaModels.length === 0) fetchOllamaModels()
  }

  const handleStartOllama = async () => {
    setOllamaServerLoading(true)
    setOllamaServerMsg('Starting Ollama...')
    const result = await window.electronAPI.ollamaStart()
    if (result.success) {
      setOllamaServerRunning(true)
      setOllamaServerMsg(result.alreadyRunning ? 'Ollama was already running' : 'Ollama started')
      await fetchOllamaModels()
    } else {
      setOllamaServerMsg(`Failed: ${result.error}`)
    }
    setOllamaServerLoading(false)
  }

  const handleStopOllama = async () => {
    await window.electronAPI.ollamaStop()
    setOllamaServerRunning(false)
    setOllamaServerMsg('Ollama stopped')
    setOllamaModels([])
  }

  const handleSelectOllama = (model: OllamaModel) => {
    const endpoint = `${ollamaHost}/v1/chat/completions`
    updateAIConfig({ endpoint, model: model.name })
    setDraft(d => ({ ...d, endpoint, model: model.name }))
  }

  const isOllamaSelected = (model: OllamaModel) =>
    aiConfig.model === model.name && aiConfig.endpoint.includes('11434')

  const formatSize = (bytes: number) =>
    bytes > 1e9 ? `${(bytes / 1e9).toFixed(1)}GB` : `${(bytes / 1e6).toFixed(0)}MB`

  const handleTest = async () => {
    updateAIConfig(draft)
    setTesting(true)
    setTestResult(null)
    const result = await checkAIConnection()
    setTestResult(result)
    setTesting(false)
  }

  const handleSave = () => {
    updateAIConfig(draft)
    setOpen(false)
  }

  const TAB_CONFIG: { id: Tab; label: string; icon: any }[] = [
    { id: 'guide', label: 'Setup Guide', icon: HelpCircle },
    { id: 'model', label: 'AI Model', icon: Cpu },
    { id: 'advanced', label: 'Advanced', icon: Settings },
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
                {/* Connection badge */}
                <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-heading ${
                  isAiConnected
                    ? 'border-forest-500/30 bg-forest-500/8 text-forest-400'
                    : 'border-blood-500/30 bg-blood-500/8 text-blood-400'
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

            {/* Tab Bar */}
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
                  {id === 'guide' && !isAiConnected && (
                    <div className="w-1.5 h-1.5 rounded-full bg-blood-400 ml-0.5" />
                  )}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

              {/* ── GUIDE TAB ── */}
              {tab === 'guide' && (
                <SetupGuide onPickMethod={(src) => { setModelSource(src); setTab('model') }} />
              )}

              {/* ── MODEL TAB ── */}
              {tab === 'model' && (
                <>
                  {/* Test connection row */}
                  <div className="flex items-center gap-3">
                    <div className={`flex-1 flex items-center gap-2 p-3 rounded-lg border text-sm font-heading ${
                      isAiConnected
                        ? 'border-forest-500/30 bg-forest-500/5 text-forest-400'
                        : 'border-stone-700 text-stone-500'
                    }`}>
                      {isAiConnected ? <CheckCircle size={13} /> : <Circle size={13} />}
                      <span className="text-xs flex-1">{isAiConnected ? `Connected to ${aiConfig.model}` : 'Not connected'}</span>
                    </div>
                    <button
                      className="btn-secondary text-xs flex items-center gap-2 flex-shrink-0"
                      onClick={handleTest}
                      disabled={testing}
                    >
                      {testing
                        ? <div className="w-3 h-3 border border-gold-500 border-t-transparent rounded-full animate-spin" />
                        : <RefreshCw size={11} />}
                      Test Connection
                    </button>
                  </div>
                  {testResult !== null && (
                    <p className={`text-xs font-heading -mt-2 ${testResult ? 'text-forest-400' : 'text-blood-400'}`}>
                      {testResult ? '✓ Connection successful' : '✗ Could not connect — is your AI server running?'}
                    </p>
                  )}

                  {/* Source toggle */}
                  <div>
                    <p className="font-heading text-xs text-gold-600 tracking-widest uppercase mb-2">AI Backend</p>
                    <div className="flex rounded-lg overflow-hidden border border-stone-700">
                      <button
                        onClick={() => setModelSource('ollama')}
                        className={`flex-1 py-2.5 font-heading text-xs tracking-widest uppercase transition-all ${
                          modelSource === 'ollama' ? 'bg-arcane-600/10 text-arcane-400 border-r border-stone-700' : 'text-stone-500 hover:text-stone-300 border-r border-stone-700'
                        }`}
                      >
                        Ollama
                      </button>
                      <button
                        onClick={() => setModelSource('llamacpp')}
                        className={`flex-1 py-2.5 font-heading text-xs tracking-widest uppercase transition-all ${
                          modelSource === 'llamacpp' ? 'bg-gold-600/10 text-gold-400' : 'text-stone-500 hover:text-stone-300'
                        }`}
                      >
                        llama.cpp
                      </button>
                    </div>
                    <p className="text-xs text-stone-600 font-body mt-1.5">
                      {modelSource === 'ollama'
                        ? 'Ollama manages models for you. Easiest option.'
                        : 'Run .gguf model files directly. More control, slightly more setup.'}
                    </p>
                  </div>

                  {/* ── Ollama Panel ── */}
                  {modelSource === 'ollama' && (
                    <motion.div key="ollama" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                      {/* Server control */}
                      <div className="p-4 rounded-xl border border-stone-800 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Terminal size={13} className={ollamaServerRunning ? 'text-forest-400' : 'text-stone-500'} />
                            <span className={`font-heading text-xs ${ollamaServerRunning ? 'text-forest-400' : 'text-stone-500'}`}>
                              Ollama Server — {ollamaServerRunning ? 'Running' : 'Stopped'}
                            </span>
                          </div>
                          <button className="text-stone-600 hover:text-stone-400 transition-colors" onClick={checkOllamaStatus}>
                            <RefreshCw size={11} />
                          </button>
                        </div>
                        <div className="flex gap-2">
                          {!ollamaServerRunning ? (
                            <button className="btn-primary flex items-center gap-2 text-xs flex-1" onClick={handleStartOllama} disabled={ollamaServerLoading}>
                              {ollamaServerLoading ? <div className="w-3 h-3 border border-stone-900 border-t-transparent rounded-full animate-spin" /> : <Play size={12} />}
                              {ollamaServerLoading ? 'Starting...' : 'Start Ollama'}
                            </button>
                          ) : (
                            <button className="btn-danger flex items-center gap-2 text-xs flex-1" onClick={handleStopOllama}>
                              <Square size={12} /> Stop Ollama
                            </button>
                          )}
                        </div>
                        {ollamaServerMsg && (
                          <p className={`text-xs font-body ${ollamaServerRunning ? 'text-forest-400' : 'text-stone-500'}`}>{ollamaServerMsg}</p>
                        )}
                      </div>

                      {/* Host */}
                      <div>
                        <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-2">Host</label>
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
                            {ollamaLoading ? <div className="w-3 h-3 border border-gold-500 border-t-transparent rounded-full animate-spin" /> : <RefreshCw size={12} />}
                            Refresh
                          </button>
                        </div>
                      </div>

                      {/* Error */}
                      {ollamaError && (
                        <div className="flex items-start gap-2 p-3 rounded-lg border border-blood-500/30 bg-blood-500/5">
                          <WifiOff size={13} className="text-blood-400 flex-shrink-0 mt-0.5" />
                          <div>
                            <p className="text-xs font-body text-blood-400">{ollamaError}</p>
                            <p className="text-xs font-body text-stone-600 mt-1">Make sure Ollama is running, or click "Start Ollama" above.</p>
                          </div>
                        </div>
                      )}

                      {/* Model list */}
                      {ollamaLoading && (
                        <div className="flex items-center justify-center gap-2 py-6 text-stone-500">
                          <div className="w-4 h-4 border border-gold-600 border-t-transparent rounded-full animate-spin" />
                          <span className="font-heading text-xs">Fetching models...</span>
                        </div>
                      )}

                      {!ollamaLoading && ollamaModels.length > 0 && (
                        <div>
                          <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-2">
                            Installed Models ({ollamaModels.length})
                          </label>
                          <div className="space-y-2 max-h-52 overflow-y-auto">
                            {ollamaModels.map(model => {
                              const active = isOllamaSelected(model)
                              return (
                                <button
                                  key={model.name}
                                  onClick={() => handleSelectOllama(model)}
                                  className={`w-full text-left p-3 rounded-lg border transition-all ${
                                    active ? 'border-arcane-500/50 bg-arcane-500/8' : 'border-stone-800 hover:border-stone-600'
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
                                  {active && <span className="text-xs text-arcane-400 font-heading mt-1 block">✓ Active</span>}
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      )}

                      {!ollamaLoading && !ollamaError && ollamaModels.length === 0 && ollamaServerRunning && (
                        <div className="p-4 rounded-lg border border-stone-800 bg-stone-900/30 text-center space-y-2">
                          <p className="text-xs text-stone-500 font-body">No models installed yet.</p>
                          <p className="text-xs text-stone-600 font-mono">ollama pull llama3.2</p>
                          <p className="text-xs text-stone-700 font-body">Run that in a terminal, then refresh.</p>
                        </div>
                      )}
                    </motion.div>
                  )}

                  {/* ── llama.cpp Panel ── */}
                  {modelSource === 'llamacpp' && (
                    <motion.div key="llamacpp" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                      <div>
                        <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-2">Models Folder</label>
                        <div className="flex gap-2">
                          <input className="chronicle-input text-sm flex-1" value={modelsFolder} readOnly placeholder="Select folder containing .gguf files..." />
                          <button className="btn-secondary text-xs flex items-center gap-2 flex-shrink-0" onClick={handleBrowseFolder}>
                            <FolderOpen size={13} /> Browse
                          </button>
                        </div>
                      </div>

                      {ggufModels.length > 0 && (
                        <div>
                          <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-2">
                            Models ({ggufModels.length})
                          </label>
                          <div className="space-y-2 max-h-48 overflow-y-auto">
                            {ggufModels.map(model => (
                              <button
                                key={model.path}
                                onClick={() => { setSelectedGguf(model.path); localStorage.setItem('chronicle-active-model', model.path); setServerRunning(false); setServerMsg('') }}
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
                        </div>
                      )}

                      {ggufModels.length === 0 && modelsFolder && (
                        <p className="text-xs text-stone-600 font-body italic text-center py-4">No .gguf files found in that folder</p>
                      )}

                      {selectedGguf && (
                        <div className="p-4 rounded-xl border border-stone-800 space-y-3">
                          <div className="flex items-center gap-2">
                            <Zap size={13} className={serverRunning ? 'text-forest-400' : 'text-stone-500'} />
                            <span className={`font-heading text-xs ${serverRunning ? 'text-forest-400' : 'text-stone-500'}`}>
                              llama.cpp Server — {serverRunning ? 'Running' : 'Stopped'}
                            </span>
                          </div>
                          <div className="flex gap-2">
                            {!serverRunning ? (
                              <button className="btn-primary flex items-center gap-2 text-xs flex-1" onClick={handleStartServer} disabled={serverLoading}>
                                {serverLoading ? <div className="w-3 h-3 border border-stone-900 border-t-transparent rounded-full animate-spin" /> : <Play size={12} />}
                                {serverLoading ? 'Loading model...' : 'Start Server'}
                              </button>
                            ) : (
                              <button className="btn-danger flex items-center gap-2 text-xs flex-1" onClick={handleStopServer}>
                                <Square size={12} /> Stop Server
                              </button>
                            )}
                          </div>
                          {serverMsg && <p className={`text-xs font-body ${serverRunning ? 'text-forest-400' : 'text-stone-500'}`}>{serverMsg}</p>}
                        </div>
                      )}
                    </motion.div>
                  )}
                </>
              )}

              {/* ── ADVANCED TAB ── */}
              {tab === 'advanced' && (
                <>
                  <div className="p-3 rounded-lg border border-stone-800 bg-stone-900/30">
                    <p className="font-body text-xs text-stone-500">These settings are auto-configured when you select a model. Only edit manually if you know what you're doing.</p>
                  </div>
                  <div>
                    <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Endpoint URL</label>
                    <input className="chronicle-input text-sm" value={draft.endpoint} onChange={e => setDraft(d => ({ ...d, endpoint: e.target.value }))} />
                    <p className="text-xs text-stone-600 font-body mt-1">
                      Ollama: <code className="text-stone-500">http://localhost:11434/v1/chat/completions</code><br />
                      llama.cpp: <code className="text-stone-500">http://localhost:8080/v1/chat/completions</code>
                    </p>
                  </div>
                  <div>
                    <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Model Name</label>
                    <input className="chronicle-input text-sm" value={draft.model} onChange={e => setDraft(d => ({ ...d, model: e.target.value }))} placeholder="e.g. llama3.2, mistral" />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <label className="font-heading text-xs text-gold-600 tracking-widest uppercase">Temperature</label>
                      <span className="font-heading text-sm text-gold-400">{draft.temperature}</span>
                    </div>
                    <input type="range" min={0.1} max={1.5} step={0.05} value={draft.temperature} onChange={e => setDraft(d => ({ ...d, temperature: parseFloat(e.target.value) }))} className="w-full accent-gold-500" />
                    <div className="flex justify-between text-xs text-stone-600 font-body mt-0.5"><span>Precise</span><span>Creative</span></div>
                  </div>
                  <div>
                    <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Max Response Tokens</label>
                    <input type="number" className="chronicle-input text-sm" value={draft.maxResponseTokens} onChange={e => setDraft(d => ({ ...d, maxResponseTokens: parseInt(e.target.value) || 512 }))} min={128} max={4096} />
                    <p className="text-xs text-stone-600 font-body mt-1">How long each AI response can be. 512–1024 is a good range.</p>
                  </div>
                </>
              )}

            </div>

            {/* Footer */}
            <div className="flex gap-3 px-6 pb-5 flex-shrink-0 border-t border-stone-800/60 pt-4">
              <button className="btn-secondary flex-1 text-xs" onClick={() => setOpen(false)}>Close</button>
              {tab === 'advanced' && (
                <button className="btn-primary flex-1 text-xs" onClick={handleSave}>Save Settings</button>
              )}
              {tab === 'model' && (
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
