import React, { useState } from 'react'
import { ArrowLeft, Settings, Sword, Users, Wifi, WifiOff } from 'lucide-react'
import { useStore } from '../../store/useStore'
import { openSettings } from '../Shared/SettingsModal'
import type { Campaign } from '../../types'

interface Props {
  campaign: Campaign
  onBack: () => void
}

export default function TopBar({ campaign, onBack }: Props) {
  const { isAiConnected, checkAIConnection, isGenerating } = useStore()
  const [checking, setChecking] = useState(false)

  const handleCheckConnection = async () => {
    setChecking(true)
    await checkAIConnection()
    setChecking(false)
  }

  return (
    <div
      className="flex items-center gap-4 px-4 py-2 border-b border-stone-800/60 flex-shrink-0 relative z-20"
      style={{ background: 'linear-gradient(to bottom, #0f0d0a, #0d0b09)', WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      <button className="btn-secondary text-xs flex items-center gap-1 py-1 px-3 flex-shrink-0" onClick={onBack} style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <ArrowLeft size={12} /> Menu
      </button>

      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className="flex items-center gap-2">
          {campaign.mode === 'fully_automated'
            ? <Users size={14} className="text-gold-500 flex-shrink-0" />
            : <Sword size={14} className="text-arcane-400 flex-shrink-0" />
          }
          <span className="font-heading text-xs tracking-widest uppercase flex-shrink-0" style={{ color: campaign.mode === 'fully_automated' ? '#d97706' : '#a78bfa', fontSize: '0.6rem' }}>
            {campaign.mode === 'fully_automated' ? 'Narrator' : 'Player'}
          </span>
          <span className="text-stone-700">·</span>
          <span className="font-heading text-sm text-parchment-100 truncate">{campaign.title}</span>
        </div>
        <span className="text-stone-700">·</span>
        <span className="font-body text-xs text-stone-500 flex-shrink-0">Session {campaign.worldState.sessionNumber}</span>
        <span className="text-stone-700">·</span>
        <span className="font-body text-xs text-stone-500 capitalize flex-shrink-0">{campaign.worldState.timeOfDay} · {campaign.worldState.weather}</span>
        <span className="text-stone-700">·</span>
        <span className="font-body text-xs text-stone-500 truncate flex-shrink-0">{campaign.worldState.currentLocation}</span>
      </div>

      <div className="flex items-center gap-3 flex-shrink-0" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <button className="flex items-center gap-1.5 text-xs font-heading transition-colors" onClick={handleCheckConnection} disabled={checking}>
          {checking
            ? <div className="w-3 h-3 border border-gold-500 border-t-transparent rounded-full animate-spin" />
            : isAiConnected ? <Wifi size={13} className="text-forest-400" /> : <WifiOff size={13} className="text-blood-400" />
          }
          <span className={isAiConnected ? 'text-forest-400' : 'text-blood-400'}>
            {checking ? 'Checking...' : isAiConnected ? 'AI Connected' : 'AI Offline'}
          </span>
        </button>

        {isGenerating && (
          <div className="flex items-center gap-1.5 text-xs text-gold-500 font-heading">
            <div className="w-3 h-3 border border-gold-500 border-t-transparent rounded-full animate-spin" />
            Generating...
          </div>
        )}

        <button
          className="p-1.5 rounded border border-stone-700 text-stone-500 hover:text-gold-400 hover:border-gold-600/40 transition-colors"
          onClick={openSettings}
          title="Settings"
        >
          <Settings size={13} />
        </button>
      </div>
    </div>
  )
}
