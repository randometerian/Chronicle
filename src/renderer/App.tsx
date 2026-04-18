import { useEffect } from 'react'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useStore } from './store/useStore'
import MainMenu from './components/MainMenu/MainMenu'
import CampaignSetup from './components/Setup/CampaignSetup'
import GameView from './components/GameView/GameView'
import CompanionSetup from './components/Companion/CompanionSetup'
import CompanionView from './components/Companion/CompanionView'
import SettingsModal from './components/Shared/SettingsModal'
import UpdateBanner from './components/Shared/UpdateBanner'
import DevPanel from './components/Dev/DevPanel'

declare global {
  interface Window {
    electronAPI: {
      saveCampaign: (id: string, data: string) => Promise<{ success: boolean; error?: string }>
      loadCampaign: (id: string) => Promise<{ success: boolean; data?: string; error?: string }>
      listCampaigns: () => Promise<{ success: boolean; campaigns: any[]; error?: string }>
      deleteCampaign: (id: string) => Promise<{ success: boolean; error?: string }>
      saveConfig: (data: string) => Promise<{ success: boolean; error?: string }>
      loadConfig: () => Promise<{ success: boolean; data?: string; error?: string }>
      importPortrait: (characterId: string) => Promise<{ success: boolean; path?: string; error?: string }>
      aiComplete: (endpoint: string, payload: string) => Promise<{ success: boolean; data?: any; error?: string }>
      aiStream: (endpoint: string, payload: string) => Promise<{ success: boolean; content?: string; error?: string }>
      onAiChunk: (callback: (chunk: string) => void) => () => void
      ollamaStart: () => Promise<{ success: boolean; alreadyRunning?: boolean; error?: string }>
      ollamaStop: () => Promise<{ success: boolean }>
      ollamaStatus: () => Promise<{ running: boolean }>
      browseModelsFolder: () => Promise<{ success: boolean; path?: string }>
      listModels: (folderPath: string) => Promise<{ success: boolean; models: any[]; error?: string }>
      startServer: (modelPath: string, port?: number) => Promise<{ success: boolean; error?: string }>
      stopServer: () => Promise<{ success: boolean }>
      onUpdateAvailable: (callback: () => void) => () => void
      onUpdateDownloaded: (callback: () => void) => () => void
      installUpdate: () => Promise<void>
    }
  }
}

export default function App() {
  const { loadConfig, loadCampaignList } = useStore()

  useEffect(() => {
    loadConfig()
    loadCampaignList()
  }, [])

  return (
    <HashRouter>
      <div className="h-screen w-screen overflow-hidden bg-stone-950">
        <Routes>
          <Route path="/" element={<MainMenu />} />
          <Route path="/setup" element={<CampaignSetup />} />
          <Route path="/game/:campaignId" element={<GameView />} />
          <Route path="/companion-setup" element={<CompanionSetup />} />
          <Route path="/companion/:campaignId" element={<CompanionView />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <UpdateBanner />
        <SettingsModal />
        <DevPanel />
      </div>
    </HashRouter>
  )
}
