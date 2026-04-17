import { Sun, Moon, Cloud, Wind, Thermometer, MapPin, Users, Clock, Flame } from 'lucide-react'
import { useStore } from '../../store/useStore'
import type { WorldState } from '../../types'

function TensionBar({ value }: { value: number }) {
  const color = value < 30 ? '#4ade80' : value < 60 ? '#fbbf24' : value < 80 ? '#fb923c' : '#ef4444'
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="font-heading text-xs text-stone-500 tracking-widest uppercase">Tension</span>
        <span className="font-heading text-xs" style={{ color }}>{value}/100</span>
      </div>
      <div className="hp-bar">
        <div
          className="hp-fill transition-all duration-1000"
          style={{
            width: `${value}%`,
            background: `linear-gradient(to right, ${color}66, ${color})`,
          }}
        />
      </div>
    </div>
  )
}

function TimeIcon({ timeOfDay }: { timeOfDay: WorldState['timeOfDay'] }) {
  const icons: Record<WorldState['timeOfDay'], any> = {
    dawn: Sun,
    morning: Sun,
    afternoon: Sun,
    evening: Moon,
    night: Moon,
    midnight: Moon,
  }
  const colors: Record<WorldState['timeOfDay'], string> = {
    dawn: '#fb923c',
    morning: '#fbbf24',
    afternoon: '#fbbf24',
    evening: '#a78bfa',
    night: '#6366f1',
    midnight: '#4338ca',
  }
  const Icon = icons[timeOfDay]
  return <Icon size={13} style={{ color: colors[timeOfDay] }} />
}

interface Props {
  worldState: WorldState
  sessionNumber: number
}

export default function WorldPanel({ worldState, sessionNumber }: Props) {
  const { activeCampaign, updateWorldState } = useStore()

  return (
    <div className="p-3 space-y-4">
      <div className="ornate-divider">
        <span>World</span>
      </div>

      {/* Location */}
      <div className="parchment-card rounded-lg p-3 space-y-2" style={{ border: '1px solid #2a2010' }}>
        <div className="flex items-center gap-2">
          <MapPin size={12} className="text-gold-500 flex-shrink-0" />
          <span className="font-heading text-xs text-gold-400 truncate">{worldState.currentLocation || 'Unknown Location'}</span>
        </div>
        {worldState.locationDescription && (
          <p className="font-body text-xs text-stone-400 leading-relaxed line-clamp-3">
            {worldState.locationDescription}
          </p>
        )}
      </div>

      {/* Time & Weather */}
      <div className="parchment-card rounded-lg p-3 space-y-2" style={{ border: '1px solid #2a2010' }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <TimeIcon timeOfDay={worldState.timeOfDay} />
            <span className="font-heading text-xs text-parchment-200 capitalize">{worldState.timeOfDay}</span>
          </div>
          <span className="font-body text-xs text-stone-500 capitalize">{worldState.season}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Cloud size={12} className="text-stone-500" />
          <span className="font-body text-xs text-stone-400">{worldState.weather}</span>
        </div>
      </div>

      {/* Tension */}
      <div className="parchment-card rounded-lg p-3" style={{ border: '1px solid #2a2010' }}>
        <TensionBar value={worldState.tension} />
        <p className="font-body text-xs text-stone-600 mt-1.5 italic">
          {worldState.tension < 20 && 'Calm and peaceful'}
          {worldState.tension >= 20 && worldState.tension < 40 && 'Something stirs...'}
          {worldState.tension >= 40 && worldState.tension < 60 && 'Danger is near'}
          {worldState.tension >= 60 && worldState.tension < 80 && 'On the edge'}
          {worldState.tension >= 80 && 'Chaos reigns'}
        </p>
      </div>

      {/* Active NPCs */}
      {worldState.activeNPCs.length > 0 && (
        <div className="parchment-card rounded-lg p-3" style={{ border: '1px solid #2a2010' }}>
          <div className="flex items-center gap-1.5 mb-2">
            <Users size={11} className="text-stone-500" />
            <span className="font-heading text-xs text-stone-500 tracking-widest uppercase">Present</span>
          </div>
          <div className="space-y-1">
            {worldState.activeNPCs.map(npc => (
              <p key={npc} className="font-body text-xs text-parchment-300/70">· {npc}</p>
            ))}
          </div>
        </div>
      )}

      {/* Session info */}
      <div className="parchment-card rounded-lg p-3" style={{ border: '1px solid #2a2010' }}>
        <div className="flex items-center gap-1.5 mb-2">
          <Clock size={11} className="text-stone-500" />
          <span className="font-heading text-xs text-stone-500 tracking-widest uppercase">Session</span>
        </div>
        <p className="font-heading text-2xl text-gold-600 text-center">{sessionNumber}</p>
      </div>

      {/* World State Quick Edit */}
      <div>
        <div className="ornate-divider"><span>DM Tools</span></div>
        <div className="space-y-2 mt-2">
          <div>
            <label className="font-heading text-xs text-stone-600 tracking-widest uppercase block mb-1">Location</label>
            <input
              className="chronicle-input text-xs py-1"
              value={worldState.currentLocation}
              onChange={e => updateWorldState({ currentLocation: e.target.value })}
              placeholder="Current location..."
            />
          </div>
          <div>
            <label className="font-heading text-xs text-stone-600 tracking-widest uppercase block mb-1">Tension</label>
            <input
              type="range"
              min={0}
              max={100}
              value={worldState.tension}
              onChange={e => updateWorldState({ tension: parseInt(e.target.value) })}
              className="w-full accent-gold-500"
            />
          </div>
          <div>
            <label className="font-heading text-xs text-stone-600 tracking-widest uppercase block mb-1">Time of Day</label>
            <select
              className="chronicle-input text-xs py-1"
              value={worldState.timeOfDay}
              onChange={e => updateWorldState({ timeOfDay: e.target.value as any })}
            >
              {(['dawn','morning','afternoon','evening','night','midnight'] as const).map(t => (
                <option key={t} value={t} className="capitalize">{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-heading text-xs text-stone-600 tracking-widest uppercase block mb-1">Weather</label>
            <input
              className="chronicle-input text-xs py-1"
              value={worldState.weather}
              onChange={e => updateWorldState({ weather: e.target.value })}
              placeholder="Weather..."
            />
          </div>
        </div>
      </div>
    </div>
  )
}
