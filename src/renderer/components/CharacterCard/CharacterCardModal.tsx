import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  X, Heart, Shield, Zap, Star, BookOpen, Users, Package,
  Brain, Target, Upload, ChevronDown, ChevronUp, Plus, Minus, Edit3, Check,
  MapPin, Crown, Scroll, Eye, EyeOff
} from 'lucide-react'
import { useStore } from '../../store/useStore'
import type { Character, AbilityScores } from '../../types'

function getModifier(score: number): string {
  const mod = Math.floor((score - 10) / 2)
  return mod >= 0 ? `+${mod}` : `${mod}`
}

function getHPColor(current: number, max: number): string {
  const r = current / max
  return r > 0.6 ? '#4ade80' : r > 0.3 ? '#fbbf24' : '#ef4444'
}

const ABILITY_KEYS: (keyof AbilityScores)[] = [
  'strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'
]
const ABILITY_ABBR: Record<keyof AbilityScores, string> = {
  strength: 'STR', dexterity: 'DEX', constitution: 'CON',
  intelligence: 'INT', wisdom: 'WIS', charisma: 'CHA',
}

type Tab = 'overview' | 'stats' | 'personality' | 'memory' | 'inventory' | 'relationships' | 'npc'

function TabButton({ id, current, label, icon: Icon, onClick }: any) {
  return (
    <button
      onClick={() => onClick(id)}
      className={`flex items-center gap-1.5 px-3 py-2.5 border-b-2 transition-all font-heading text-xs tracking-widest uppercase whitespace-nowrap ${
        current === id
          ? 'border-gold-500 text-gold-400'
          : 'border-transparent text-stone-500 hover:text-stone-300'
      }`}
    >
      <Icon size={12} />
      {label}
    </button>
  )
}

interface InlineEditProps {
  value: string
  onSave: (v: string) => void
  className?: string
  multiline?: boolean
  placeholder?: string
}

function InlineEdit({ value, onSave, className = '', multiline, placeholder }: InlineEditProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)

  const commit = () => {
    onSave(draft)
    setEditing(false)
  }

  if (editing) {
    return multiline ? (
      <textarea
        autoFocus
        className={`chronicle-input text-sm ${className}`}
        value={draft}
        onChange={e => setDraft(e.target.value)}
        onBlur={commit}
        style={{ minHeight: 60 }}
      />
    ) : (
      <input
        autoFocus
        className={`chronicle-input text-sm ${className}`}
        value={draft}
        onChange={e => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={e => e.key === 'Enter' && commit()}
      />
    )
  }

  return (
    <span
      onClick={() => { setDraft(value); setEditing(true) }}
      className={`cursor-pointer hover:text-gold-300 transition-colors group inline-flex items-center gap-1 ${className}`}
    >
      {value || <span className="text-stone-600 italic">{placeholder || 'Click to edit'}</span>}
      <Edit3 size={10} className="opacity-0 group-hover:opacity-100 text-stone-500 flex-shrink-0" />
    </span>
  )
}

interface Props {
  characterId: string
}

export default function CharacterCardModal({ characterId }: Props) {
  const { activeCampaign, updateCharacter, setShowCharacterCard, setSelectedCharacter } = useStore()
  const [tab, setTab] = useState<Tab>('overview')

  const char = activeCampaign?.characters.find(c => c.id === characterId)
  if (!char) return null

  const update = (updates: Partial<Character>) => updateCharacter(characterId, updates)
  const updateMemory = (updates: Partial<Character['memory']>) =>
    update({ memory: { ...char.memory, ...updates } })

  const close = () => {
    setShowCharacterCard(false)
    setSelectedCharacter(null)
  }

  const handlePortrait = async () => {
    const result = await window.electronAPI.importPortrait(char.id)
    if (result.success && result.path) update({ portraitUrl: result.path })
  }

  const hpColor = getHPColor(char.hp.current, char.hp.max)
  const hpRatio = char.hp.current / char.hp.max

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={e => e.target === e.currentTarget && close()}
    >
      <motion.div
        initial={{ scale: 0.95, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 10 }}
        className="parchment-card rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
        style={{ border: '1px solid rgba(251,191,36,0.15)' }}
      >
        {/* Card Header */}
        <div className="flex items-start gap-5 px-6 pt-5 pb-4 border-b border-stone-800/60 flex-shrink-0">
          {/* Portrait */}
          <div
            className="w-20 h-20 rounded-xl bg-stone-900 border border-stone-700 flex items-center justify-center overflow-hidden flex-shrink-0 cursor-pointer hover:border-gold-600/40 transition-colors"
            onClick={handlePortrait}
          >
            {char.portraitUrl ? (
              <img src={char.portraitUrl} className="w-full h-full object-cover" alt={char.name} />
            ) : (
              <Upload size={22} className="text-stone-600" />
            )}
          </div>

          {/* Identity */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <InlineEdit
                value={char.name}
                onSave={v => update({ name: v })}
                className="font-heading text-2xl text-parchment-100"
                placeholder="Character Name"
              />
              {char.isMainCharacter && (
                <span className="text-xs text-arcane-400 font-heading bg-arcane-600/10 border border-arcane-600/20 px-2 py-0.5 rounded">
                  Player
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-body text-parchment-300/70 text-sm">{char.race} {char.class}</span>
              <span className="text-stone-700">·</span>
              <span className="font-body text-parchment-300/70 text-sm">Level {char.level}</span>
              <span className="text-stone-700">·</span>
              <span className="font-body text-parchment-300/70 text-sm">{char.alignment}</span>
              <span className="text-stone-700">·</span>
              <span className="font-body text-parchment-300/70 text-sm">{char.pronouns}</span>
            </div>

            {/* HP + AC row */}
            <div className="flex items-center gap-4 mt-3">
              <div className="flex items-center gap-2">
                <Heart size={13} style={{ color: hpColor }} />
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    className="w-10 bg-transparent text-center font-heading text-sm outline-none border-b border-transparent hover:border-stone-600 focus:border-gold-500 transition-colors"
                    style={{ color: hpColor }}
                    value={char.hp.current}
                    onChange={e => update({ hp: { ...char.hp, current: Math.min(parseInt(e.target.value) || 0, char.hp.max) } })}
                    min={0}
                    max={char.hp.max}
                  />
                  <span className="text-stone-600 font-heading text-xs">/</span>
                  <input
                    type="number"
                    className="w-10 bg-transparent text-center font-heading text-sm outline-none border-b border-transparent hover:border-stone-600 focus:border-gold-500 transition-colors text-stone-400"
                    value={char.hp.max}
                    onChange={e => update({ hp: { ...char.hp, max: parseInt(e.target.value) || 1 } })}
                    min={1}
                  />
                </div>
                <div className="w-20 hp-bar">
                  <div className="hp-fill" style={{ width: `${hpRatio * 100}%`, background: `linear-gradient(to right, ${hpColor}88, ${hpColor})` }} />
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Shield size={13} className="text-stone-400" />
                <input
                  type="number"
                  className="w-10 bg-transparent text-center font-heading text-sm outline-none border-b border-transparent hover:border-stone-600 focus:border-gold-500 transition-colors text-stone-300"
                  value={char.ac}
                  onChange={e => update({ ac: parseInt(e.target.value) || 10 })}
                />
                <span className="font-heading text-xs text-stone-600">AC</span>
              </div>

              {char.conditions.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {char.conditions.map(c => (
                    <span key={c} className="text-xs px-1.5 py-0.5 rounded bg-blood-600/20 border border-blood-600/30 text-blood-400 font-heading" style={{ fontSize: '0.65rem' }}>
                      {c}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Close */}
          <button
            onClick={close}
            className="w-8 h-8 rounded-lg border border-stone-700 flex items-center justify-center text-stone-500 hover:text-gold-400 hover:border-gold-600/40 transition-colors flex-shrink-0"
          >
            <X size={15} />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex border-b border-stone-800/60 overflow-x-auto flex-shrink-0 px-2">
          <TabButton id="overview" current={tab} label="Overview" icon={Star} onClick={setTab} />
          <TabButton id="stats" current={tab} label="Stats" icon={Zap} onClick={setTab} />
          <TabButton id="personality" current={tab} label="Personality" icon={Heart} onClick={setTab} />
          <TabButton id="memory" current={tab} label="Memory" icon={Brain} onClick={setTab} />
          <TabButton id="inventory" current={tab} label="Inventory" icon={Package} onClick={setTab} />
          <TabButton id="relationships" current={tab} label="Relations" icon={Users} onClick={setTab} />
          {!char.isPlayerCharacter && !char.isMainCharacter && (
            <TabButton id="npc" current={tab} label="NPC File" icon={Scroll} onClick={setTab} />
          )}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto">
          {/* ── OVERVIEW ── */}
          {tab === 'overview' && (
            <div className="p-6 grid grid-cols-2 gap-6">
              <div>
                <div className="ornate-divider"><span>Appearance</span></div>
                <p className="font-body text-sm text-parchment-200/80 leading-relaxed mt-2 cursor-pointer" onClick={() => setTab('stats')}>
                  <InlineEdit
                    value={char.appearance}
                    onSave={v => update({ appearance: v })}
                    className="font-body text-sm text-parchment-200/80 leading-relaxed"
                    multiline
                    placeholder="No appearance described..."
                  />
                </p>
              </div>
              <div>
                <div className="ornate-divider"><span>Backstory</span></div>
                <InlineEdit
                  value={char.backstory}
                  onSave={v => update({ backstory: v })}
                  className="font-body text-sm text-parchment-200/80 leading-relaxed block mt-2"
                  multiline
                  placeholder="No backstory written..."
                />
              </div>
              <div className="col-span-2">
                <div className="ornate-divider"><span>Active Goals</span></div>
                <div className="space-y-1 mt-2">
                  {char.memory.activeGoals.map((goal, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Target size={11} className="text-gold-600 flex-shrink-0" />
                      <InlineEdit
                        value={goal}
                        onSave={v => {
                          const goals = [...char.memory.activeGoals]
                          goals[i] = v
                          updateMemory({ activeGoals: goals })
                        }}
                        className="font-body text-sm text-parchment-200/80 flex-1"
                      />
                      <button onClick={() => updateMemory({ activeGoals: char.memory.activeGoals.filter((_, j) => j !== i) })}>
                        <X size={11} className="text-stone-700 hover:text-blood-400" />
                      </button>
                    </div>
                  ))}
                  <button
                    className="text-xs text-stone-600 hover:text-gold-400 flex items-center gap-1 font-heading mt-1"
                    onClick={() => updateMemory({ activeGoals: [...char.memory.activeGoals, 'New goal...'] })}
                  >
                    <Plus size={11} /> Add Goal
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── STATS ── */}
          {tab === 'stats' && (
            <div className="p-6 space-y-6">
              {/* Ability Scores */}
              <div>
                <div className="ornate-divider"><span>Ability Scores</span></div>
                <div className="grid grid-cols-6 gap-3 mt-4">
                  {ABILITY_KEYS.map(key => (
                    <div key={key} className="stat-badge">
                      <span className="label">{ABILITY_ABBR[key]}</span>
                      <span className="value">{getModifier(char.abilityScores[key])}</span>
                      <input
                        type="number"
                        className="w-full bg-transparent text-center text-xs text-stone-400 outline-none border-b border-stone-700 focus:border-gold-500 mt-1"
                        value={char.abilityScores[key]}
                        onChange={e => update({
                          abilityScores: { ...char.abilityScores, [key]: parseInt(e.target.value) || 10 }
                        })}
                        min={1} max={30}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Combat */}
              <div>
                <div className="ornate-divider"><span>Combat Stats</span></div>
                <div className="grid grid-cols-5 gap-3 mt-3">
                  {[
                    { label: 'HP Max', val: char.hp.max, set: (v: number) => update({ hp: { ...char.hp, max: v } }) },
                    { label: 'HP Current', val: char.hp.current, set: (v: number) => update({ hp: { ...char.hp, current: v } }) },
                    { label: 'Temp HP', val: char.hp.temp, set: (v: number) => update({ hp: { ...char.hp, temp: v } }) },
                    { label: 'AC', val: char.ac, set: (v: number) => update({ ac: v }) },
                    { label: 'Speed', val: char.speed, set: (v: number) => update({ speed: v }) },
                  ].map(f => (
                    <div key={f.label} className="stat-badge">
                      <span className="label">{f.label}</span>
                      <input
                        type="number"
                        className="value w-full bg-transparent text-center outline-none"
                        value={f.val}
                        onChange={e => f.set(parseInt(e.target.value) || 0)}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Conditions */}
              <div>
                <div className="ornate-divider"><span>Conditions</span></div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {char.conditions.map((cond, i) => (
                    <div key={i} className="flex items-center gap-1 px-2 py-1 rounded bg-blood-600/20 border border-blood-600/30">
                      <span className="font-heading text-xs text-blood-400">{cond}</span>
                      <button onClick={() => update({ conditions: char.conditions.filter((_, j) => j !== i) })}>
                        <X size={10} className="text-blood-600 hover:text-blood-300" />
                      </button>
                    </div>
                  ))}
                  <button
                    className="text-xs text-stone-600 hover:text-gold-400 font-heading flex items-center gap-1"
                    onClick={() => {
                      const cond = prompt('Add condition:')
                      if (cond?.trim()) update({ conditions: [...char.conditions, cond.trim()] })
                    }}
                  >
                    <Plus size={11} /> Add Condition
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── PERSONALITY ── */}
          {tab === 'personality' && (
            <div className="p-6 grid grid-cols-2 gap-6">
              {([
                { key: 'personalityTraits' as const, label: 'Personality Traits' },
                { key: 'ideals' as const, label: 'Ideals' },
                { key: 'bonds' as const, label: 'Bonds' },
                { key: 'flaws' as const, label: 'Flaws' },
              ]).map(({ key, label }) => (
                <div key={key}>
                  <div className="ornate-divider"><span>{label}</span></div>
                  <div className="space-y-2 mt-2">
                    {(char[key] as string[]).map((val, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <InlineEdit
                          value={val}
                          onSave={v => {
                            const arr = [...(char[key] as string[])]
                            arr[i] = v
                            update({ [key]: arr })
                          }}
                          className="font-body text-sm text-parchment-200/80 flex-1"
                          multiline
                        />
                        {(char[key] as string[]).length > 1 && (
                          <button onClick={() => update({ [key]: (char[key] as string[]).filter((_, j) => j !== i) })}>
                            <X size={11} className="text-stone-700 hover:text-blood-400 mt-1" />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      className="text-xs text-stone-600 hover:text-gold-400 font-heading flex items-center gap-1"
                      onClick={() => update({ [key]: [...(char[key] as string[]), ''] })}
                    >
                      <Plus size={11} /> Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── MEMORY ── */}
          {tab === 'memory' && (
            <div className="p-6 space-y-5">
              {/* Long-term summary */}
              <div>
                <div className="ornate-divider"><span>Long-Term Memory Summary</span></div>
                <p className="text-xs text-stone-500 font-body mt-1 mb-2">
                  AI-maintained narrative of everything this character has experienced. Edit to guide future AI behavior.
                </p>
                <textarea
                  className="chronicle-input text-sm"
                  style={{ minHeight: 100 }}
                  value={char.memory.longTermSummary}
                  onChange={e => updateMemory({ longTermSummary: e.target.value })}
                  placeholder="No long-term memory yet — will be auto-generated as the story progresses..."
                />
              </div>

              {/* Recent Events */}
              <div>
                <div className="ornate-divider"><span>Recent Events ({char.memory.recentEvents.length}/15)</span></div>
                <div className="space-y-2 mt-2 max-h-48 overflow-y-auto">
                  {char.memory.recentEvents.length === 0 ? (
                    <p className="text-xs text-stone-600 font-body italic">No events recorded yet.</p>
                  ) : (
                    [...char.memory.recentEvents].reverse().map((event, i) => (
                      <div key={event.id} className="flex items-start gap-2 text-xs border-l-2 border-stone-800 pl-3">
                        <div className="flex-1">
                          <p className="font-body text-parchment-200/70">{event.description}</p>
                          <div className="flex gap-2 mt-0.5">
                            <span className="text-stone-600">{event.location}</span>
                            {event.tags.map(t => (
                              <span key={t} className="text-stone-600">#{t}</span>
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          {Array.from({ length: Math.min(event.emotional_weight, 5) }).map((_, j) => (
                            <div key={j} className="w-1 h-1 rounded-full bg-gold-600" />
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Secrets / Fears / Desires */}
              {([
                { key: 'secrets' as const, label: 'Secrets' },
                { key: 'fears' as const, label: 'Fears' },
                { key: 'desires' as const, label: 'Desires' },
              ]).map(({ key, label }) => (
                <div key={key}>
                  <div className="ornate-divider"><span>{label}</span></div>
                  <div className="space-y-1 mt-2">
                    {(char.memory[key] as string[]).map((val, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <InlineEdit
                          value={val}
                          onSave={v => {
                            const arr = [...(char.memory[key] as string[])]
                            arr[i] = v
                            updateMemory({ [key]: arr })
                          }}
                          className="font-body text-sm text-parchment-200/80 flex-1"
                        />
                        <button onClick={() => updateMemory({ [key]: (char.memory[key] as string[]).filter((_, j) => j !== i) })}>
                          <X size={11} className="text-stone-700 hover:text-blood-400" />
                        </button>
                      </div>
                    ))}
                    <button
                      className="text-xs text-stone-600 hover:text-gold-400 font-heading flex items-center gap-1"
                      onClick={() => updateMemory({ [key]: [...(char.memory[key] as string[]), ''] })}
                    >
                      <Plus size={11} /> Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── INVENTORY ── */}
          {tab === 'inventory' && (
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="ornate-divider flex-1"><span>Inventory</span></div>
                <div className="flex items-center gap-3 ml-4">
                  <div className="flex items-center gap-1">
                    <span className="stat-badge"><span className="value">{char.gold}</span><span className="label">GP</span></span>
                    <span className="stat-badge"><span className="value">{char.silver}</span><span className="label">SP</span></span>
                    <span className="stat-badge"><span className="value">{char.copper}</span><span className="label">CP</span></span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {char.inventory.length === 0 ? (
                  <p className="text-xs text-stone-600 font-body italic">Inventory is empty.</p>
                ) : (
                  char.inventory.map((item, i) => (
                    <div key={item.id} className="flex items-center gap-3 p-2 rounded border border-stone-800 hover:border-stone-700 transition-colors">
                      <div className="flex-1">
                        <p className="font-heading text-xs text-parchment-200">{item.name}</p>
                        {item.description && <p className="font-body text-xs text-stone-500 mt-0.5">{item.description}</p>}
                      </div>
                      <span className="font-heading text-xs text-stone-500">×{item.quantity}</span>
                      <button onClick={() => update({ inventory: char.inventory.filter((_, j) => j !== i) })}>
                        <X size={12} className="text-stone-700 hover:text-blood-400" />
                      </button>
                    </div>
                  ))
                )}
                <button
                  className="btn-secondary text-xs flex items-center gap-1 mt-2"
                  onClick={() => {
                    const name = prompt('Item name:')
                    if (name?.trim()) {
                      const { v4: uuidv4 } = require('uuid') // simple inline
                      update({
                        inventory: [...char.inventory, {
                          id: Date.now().toString(),
                          name: name.trim(),
                          description: '',
                          quantity: 1,
                          weight: 0,
                          value: '',
                          type: 'misc',
                        }]
                      })
                    }
                  }}
                >
                  <Plus size={11} /> Add Item
                </button>
              </div>
            </div>
          )}

          {/* ── RELATIONSHIPS ── */}
          {tab === 'relationships' && (
            <div className="p-6 space-y-4">
              <div className="ornate-divider"><span>Relationships</span></div>
              {char.memory.relationships.length === 0 ? (
                <p className="text-xs text-stone-600 font-body italic">No relationships tracked yet — they'll be added as the story develops.</p>
              ) : (
                char.memory.relationships.map((rel, i) => (
                  <div key={rel.characterId} className="parchment-card rounded-lg p-4 space-y-2" style={{ border: '1px solid #2a2010' }}>
                    <div className="flex items-center justify-between">
                      <p className="font-heading text-sm text-parchment-100">{rel.characterName}</p>
                      <button onClick={() => updateMemory({ relationships: char.memory.relationships.filter((_, j) => j !== i) })}>
                        <X size={12} className="text-stone-700 hover:text-blood-400" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: 'Trust', key: 'trust' as const, color: '#4ade80', min: -100 },
                        { label: 'Fear', key: 'fear' as const, color: '#ef4444', min: 0 },
                        { label: 'Affection', key: 'affection' as const, color: '#a78bfa', min: -100 },
                        { label: 'Rivalry', key: 'rivalry' as const, color: '#fbbf24', min: 0 },
                      ].map(({ label, key, color, min }) => (
                        <div key={key}>
                          <div className="flex justify-between">
                            <span className="font-heading text-xs text-stone-600">{label}</span>
                            <span className="font-heading text-xs" style={{ color }}>{rel[key]}</span>
                          </div>
                          <input
                            type="range"
                            min={min}
                            max={100}
                            value={rel[key]}
                            className="w-full"
                            style={{ accentColor: color }}
                            onChange={e => {
                              const rels = [...char.memory.relationships]
                              rels[i] = { ...rels[i], [key]: parseInt(e.target.value) }
                              updateMemory({ relationships: rels })
                            }}
                          />
                        </div>
                      ))}
                    </div>
                    <InlineEdit
                      value={rel.notes}
                      onSave={v => {
                        const rels = [...char.memory.relationships]
                        rels[i] = { ...rels[i], notes: v }
                        updateMemory({ relationships: rels })
                      }}
                      className="font-body text-xs text-stone-400 italic block"
                      multiline
                      placeholder="Notes on this relationship..."
                    />
                  </div>
                ))
              )}
            </div>
          )}

          {/* ── NPC File Tab ── */}
          {tab === 'npc' && (
            <div className="space-y-5">

              {/* Knowledge Depth — read-only, auto-calculated */}
              {(() => {
                // Auto-calculate tier based on how much info is filled in
                const hasOccupation = !!char.occupation
                const hasFactions = (char.factions ?? []).filter(Boolean).length > 0
                const hasFirstEncounter = !!char.firstEncounter
                const hasRumors = (char.rumorsAndLore ?? []).filter(Boolean).length > 0
                const hasBackstory = !!char.backstory
                const hasPersonality = char.personalityTraits?.filter(Boolean).length > 0
                const hasMemory = char.memory.recentEvents.length > 0 || !!char.memory.longTermSummary
                const hasRelationships = char.memory.relationships.length > 0

                // Tier 0: just a name, nothing else
                // Tier 1: occupation or faction known
                // Tier 2: backstory/rumors/personality known
                // Tier 3: memory events, relationships, full history tracked
                let autoTier: 0|1|2|3 = 0
                if (hasOccupation || hasFactions || hasFirstEncounter) autoTier = 1
                if (autoTier >= 1 && (hasRumors || hasBackstory || hasPersonality)) autoTier = 2
                if (autoTier >= 2 && (hasMemory || hasRelationships)) autoTier = 3

                // Sync to store if different
                if (autoTier !== char.npcTier) {
                  setTimeout(() => update({ npcTier: autoTier }), 0)
                }

                const tiers = [
                  { label: 'Stranger', desc: 'Name only. Seen in passing, no real interaction.', color: '#78716c', icon: Eye },
                  { label: 'Acquainted', desc: 'Role and basic details known. Had at least one real interaction.', color: '#fbbf24', icon: Users },
                  { label: 'Known', desc: 'History, motivations, and personality understood.', color: '#a78bfa', icon: Brain },
                  { label: 'Chronicled', desc: 'Full record kept. Events, relationships, and history all tracked.', color: '#4ade80', icon: Star },
                ]
                const current = tiers[autoTier]
                const Icon = current.icon
                return (
                  <div>
                    <div className="ornate-divider"><span>Knowledge Depth</span></div>
                    <div className="flex gap-2 mt-3">
                      {tiers.map((t, i) => (
                        <div
                          key={i}
                          className="flex-1 p-2 rounded-lg border text-center"
                          style={{
                            borderColor: autoTier === i ? t.color : 'rgba(58,46,30,0.5)',
                            background: autoTier === i ? `${t.color}15` : 'transparent',
                            opacity: autoTier >= i ? 1 : 0.35,
                          }}
                        >
                          <div className="font-heading text-xs" style={{ color: autoTier >= i ? t.color : '#57534e', fontSize: '0.6rem' }}>{t.label}</div>
                          <div className="flex justify-center mt-1">
                            {Array.from({ length: 4 }).map((_, dot) => (
                              <div key={dot} className="w-1.5 h-1.5 rounded-full mx-0.5" style={{ background: dot <= i ? (autoTier >= i ? t.color : '#57534e') : '#1a1510' }} />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 mt-2 justify-center">
                      <Icon size={11} style={{ color: current.color }} />
                      <p className="text-xs text-stone-500 font-body italic">{current.desc}</p>
                    </div>
                    <p className="text-xs text-stone-700 font-body text-center mt-1">Depth increases automatically as you learn more about this character</p>
                  </div>
                )
              })()}

              {/* Occupation & Title */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Occupation / Role</label>
                  <InlineEdit
                    value={char.occupation ?? ''}
                    onSave={v => update({ occupation: v })}
                    className="font-body text-sm text-parchment-200 block"
                    placeholder="e.g. King, Blacksmith, Assassin..."
                  />
                </div>
                <div>
                  <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Known Location</label>
                  <div className="flex items-center gap-1">
                    <MapPin size={11} className="text-stone-500 flex-shrink-0" />
                    <InlineEdit
                      value={char.knownLocation ?? ''}
                      onSave={v => update({ knownLocation: v })}
                      className="font-body text-sm text-parchment-200"
                      placeholder="Last seen at..."
                    />
                  </div>
                </div>
              </div>

              {/* Factions / Affiliations */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="font-heading text-xs text-gold-600 tracking-widest uppercase">Factions & Affiliations</label>
                  <button
                    className="text-xs text-gold-600 hover:text-gold-400 font-heading flex items-center gap-1"
                    onClick={() => update({ factions: [...(char.factions ?? []), ''] })}
                  >
                    <Plus size={11} /> Add
                  </button>
                </div>
                {(char.factions ?? []).length === 0 ? (
                  <p className="text-xs text-stone-600 italic font-body">No known affiliations</p>
                ) : (
                  <div className="space-y-2">
                    {(char.factions ?? []).map((faction, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <Crown size={10} className="text-gold-600 flex-shrink-0" />
                        <InlineEdit
                          value={faction}
                          onSave={v => {
                            const updated = [...(char.factions ?? [])]
                            updated[i] = v
                            update({ factions: updated })
                          }}
                          className="font-body text-sm text-parchment-200 flex-1"
                          placeholder="Faction name, rank..."
                        />
                        <button
                          onClick={() => update({ factions: (char.factions ?? []).filter((_, j) => j !== i) })}
                          className="text-stone-600 hover:text-blood-400 transition-colors flex-shrink-0"
                        >
                          <Minus size={11} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* First Encounter */}
              <div>
                <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">First Encounter</label>
                <InlineEdit
                  value={char.firstEncounter ?? ''}
                  onSave={v => update({ firstEncounter: v })}
                  className="font-body text-sm text-parchment-200/80 italic block"
                  multiline
                  placeholder="How did you first meet?"
                />
              </div>

              {/* Rumors & Lore — only show at tier 2+ */}
              {(char.npcTier ?? 1) >= 2 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="font-heading text-xs text-gold-600 tracking-widest uppercase">Rumors & Lore</label>
                    <button
                      className="text-xs text-gold-600 hover:text-gold-400 font-heading flex items-center gap-1"
                      onClick={() => update({ rumorsAndLore: [...(char.rumorsAndLore ?? []), ''] })}
                    >
                      <Plus size={11} /> Add
                    </button>
                  </div>
                  {(char.rumorsAndLore ?? []).length === 0 ? (
                    <p className="text-xs text-stone-600 italic font-body">No rumors heard yet</p>
                  ) : (
                    <div className="space-y-2">
                      {(char.rumorsAndLore ?? []).map((rumor, i) => (
                        <div key={i} className="flex items-start gap-2 p-2 rounded bg-stone-900/50 border border-stone-800">
                          <Scroll size={10} className="text-arcane-400 flex-shrink-0 mt-1" />
                          <InlineEdit
                            value={rumor}
                            onSave={v => {
                              const updated = [...(char.rumorsAndLore ?? [])]
                              updated[i] = v
                              update({ rumorsAndLore: updated })
                            }}
                            className="font-body text-xs text-stone-400 italic flex-1"
                            multiline
                            placeholder="A rumor or piece of lore..."
                          />
                          <button
                            onClick={() => update({ rumorsAndLore: (char.rumorsAndLore ?? []).filter((_, j) => j !== i) })}
                            className="text-stone-600 hover:text-blood-400 transition-colors flex-shrink-0"
                          >
                            <Minus size={11} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* DM Notes */}
              <div>
                <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Your Notes</label>
                <InlineEdit
                  value={char.npcNotes ?? ''}
                  onSave={v => update({ npcNotes: v })}
                  className="font-body text-sm text-stone-400 block w-full"
                  multiline
                  placeholder="Private notes, suspicions, plans..."
                />
              </div>

            </div>
          )}

        </div>
      </motion.div>
    </motion.div>
  )
}
