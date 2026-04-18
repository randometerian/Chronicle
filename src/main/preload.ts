import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  // Campaigns
  saveCampaign: (id: string, data: string) => ipcRenderer.invoke('campaign:save', id, data),
  loadCampaign: (id: string) => ipcRenderer.invoke('campaign:load', id),
  listCampaigns: () => ipcRenderer.invoke('campaign:list'),
  deleteCampaign: (id: string) => ipcRenderer.invoke('campaign:delete', id),

  // Config
  saveConfig: (data: string) => ipcRenderer.invoke('config:save', data),
  loadConfig: () => ipcRenderer.invoke('config:load'),

  // Portraits
  importPortrait: (characterId: string) => ipcRenderer.invoke('portrait:import', characterId),

  // AI
  aiComplete: (endpoint: string, payload: string) => ipcRenderer.invoke('ai:complete', endpoint, payload),
  aiStream: (endpoint: string, payload: string) => ipcRenderer.invoke('ai:stream', endpoint, payload),
  onAiChunk: (callback: (chunk: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, chunk: string) => callback(chunk)
    ipcRenderer.on('ai:stream:chunk', listener)
    return () => ipcRenderer.removeListener('ai:stream:chunk', listener)
  },

  // Ollama
  ollamaStart: () => ipcRenderer.invoke('ollama:start'),
  ollamaStop: () => ipcRenderer.invoke('ollama:stop'),
  ollamaStatus: () => ipcRenderer.invoke('ollama:status'),

  // Model management
  browseModelsFolder: () => ipcRenderer.invoke('models:browse-folder'),
  listModels: (folderPath: string) => ipcRenderer.invoke('models:list', folderPath),
  startServer: (modelPath: string, port?: number) => ipcRenderer.invoke('ai:start-server', modelPath, port),
  stopServer: () => ipcRenderer.invoke('ai:stop-server'),

  // Auto-updater
  onUpdateAvailable: (callback: () => void) => {
    const listener = () => callback()
    ipcRenderer.on('updater:update-available', listener)
    return () => ipcRenderer.removeListener('updater:update-available', listener)
  },
  onUpdateDownloaded: (callback: () => void) => {
    const listener = () => callback()
    ipcRenderer.on('updater:update-downloaded', listener)
    return () => ipcRenderer.removeListener('updater:update-downloaded', listener)
  },
  installUpdate: () => ipcRenderer.invoke('updater:install'),
})
