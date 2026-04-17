import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, ArrowRight, User, Sparkles, Upload, Plus, Minus } from 'lucide-react'
import type { Character, CharacterClass, CharacterRace, Alignment, AppMode, AbilityScores } from '../../types'
import { generateCharacterBackstory } from '../../utils/aiEngine'
import { useStore } from '../../store/useStore'

const RACES: CharacterRace[] = [
  'Human','Elf','Dwarf','Halfling','Gnome','Half-Elf','Half-Orc',
  'Tiefling','Dragonborn','Aasimar','Tabaxi','Kenku','Genasi','Custom'
]
const CLASSES: CharacterClass[] = [
  'Barbarian','Bard','Cleric','Druid','Fighter','Monk','Paladin',
  'Ranger','Rogue','Sorcerer','Warlock','Wizard','Artificer','Blood Hunter','Custom'
]
const ALIGNMENTS: Alignment[] = [
  'Lawful Good','Neutral Good','Chaotic Good',
  'Lawful Neutral','True Neutral','Chaotic Neutral',
  'Lawful Evil','Neutral Evil','Chaotic Evil'
]
const ABILITY_KEYS: (keyof AbilityScores)[] = [
  'strength','dexterity','constitution','intelligence','wisdom','charisma'
]
const ABILITY_ABBR: Record<keyof AbilityScores, string> = {
  strength: 'STR', dexterity: 'DEX', constitution: 'CON',
  intelligence: 'INT', wisdom: 'WIS', charisma: 'CHA',
}

function getModifier(score: number) {
  const mod = Math.floor((score - 10) / 2)
  return mod >= 0 ? `+${mod}` : `${mod}`
}

type Tab = 'identity' | 'stats' | 'personality' | 'memory'

interface Props {
  character: Character
  mode: AppMode
  onSave: (char: Character) => void
  onCancel: () => void
}

export default function CharacterCreator({ character, mode, onSave, onCancel }: Props) {
  const [char, setChar] = useState<Character>({ ...character })
  const [tab, setTab] = useState<Tab>('identity')
  const [isGenerating, setIsGenerating] = useState(false)
  const { aiConfig } = useStore()

  const update = (updates: Partial<Character>) => {
    setChar(prev => ({ ...prev, ...updates }))
  }

  const updateAbility = (key: keyof AbilityScores, val: number) => {
    setChar(prev => ({
      ...prev,
      abilityScores: { ...prev.abilityScores, [key]: Math.max(1, Math.min(30, val)) }
    }))
  }

  const handlePortrait = async () => {
    const result = await window.electronAPI.importPortrait(char.id)
    if (result.success && result.path) {
      update({ portraitUrl: result.path })
    }
  }

  const handleGenerateBackstory = async () => {
    setIsGenerating(true)
    try {
      const backstory = await generateCharacterBackstory(char, aiConfig)
      update({ backstory })
    } catch (e) { console.error(e) }
    setIsGenerating(false)
  }

  const updateListField = (field: keyof Character, index: number, value: string) => {
    const arr = [...(char[field] as string[])]
    arr[index] = value
    update({ [field]: arr })
  }

  const addToList = (field: keyof Character) => {
    update({ [field]: [...(char[field] as string[]), ''] })
  }

  const removeFromList = (field: keyof Character, index: number) => {
    const arr = (char[field] as string[]).filter((_, i) => i !== index)
    update({ [field]: arr.length > 0 ? arr : [''] })
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'identity', label: 'Identity' },
    { id: 'stats', label: 'Stats & Combat' },
    { id: 'personality', label: 'Personality' },
    { id: 'memory', label: 'Memory & Goals' },
  ]

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden relative">
      <div className="absolute inset-0" style={{
        background: `radial-gradient(ellipse at 70% 30%, rgba(124,58,237,0.06) 0%, transparent 50%), #0d0b09`
      }} />

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between px-8 py-4 border-b border-stone-800/50">
        <button className="btn-secondary flex items-center gap-2 text-xs" onClick={onCancel}>
          <ArrowLeft size={14} /> Cancel
        </button>
        <div className="text-center">
          <h2 className="font-heading text-gold-400 text-base">
            {char.name || 'New Character'}
          </h2>
          <p className="text-xs text-stone-500 font-body">{char.race} {char.class} · Level {char.level}</p>
        </div>
        <button className="btn-primary flex items-center gap-2 text-xs" onClick={() => onSave(char)}>
          Save Character <ArrowRight size={14} />
        </button>
      </div>

      {/* Tab Nav */}
      <div className="relative z-10 flex border-b border-stone-800/50 px-8">
        {tabs.map(t => (
          <button
            key={t.id}
            className={`font-heading text-xs px-5 py-3 border-b-2 transition-all tracking-widest uppercase ${
              tab === t.id
                ? 'border-gold-500 text-gold-400'
                : 'border-transparent text-stone-500 hover:text-stone-300'
            }`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="relative z-10 flex-1 overflow-y-auto px-8 py-6">
        <AnimatePresence mode="wait">
          {/* ── IDENTITY ── */}
          {tab === 'identity' && (
            <motion.div
              key="identity"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="max-w-3xl mx-auto"
            >
              <div className="grid grid-cols-3 gap-8">
                {/* Portrait */}
                <div className="col-span-1 flex flex-col items-center gap-3">
                  <div
                    className="w-40 h-40 rounded-xl bg-stone-900 border-2 border-stone-700 flex items-center justify-center overflow-hidden cursor-pointer hover:border-gold-600/40 transition-colors group"
                    onClick={handlePortrait}
                  >
                    {char.portraitUrl
                      ? <img src={char.portraitUrl} className="w-full h-full object-cover" />
                      : (
                        <div className="flex flex-col items-center gap-2 text-stone-600 group-hover:text-stone-400 transition-colors">
                          <User size={40} />
                          <span className="text-xs font-heading">Upload Portrait</span>
                        </div>
                      )
                    }
                  </div>
                  <button className="btn-secondary text-xs flex items-center gap-2" onClick={handlePortrait}>
                    <Upload size={12} /> Choose Image
                  </button>
                  <p className="text-xs text-stone-600 font-body text-center">Optional — placeholder used if empty</p>

                  {mode === 'playable' && (
                    <label className="flex items-center gap-2 mt-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={char.isMainCharacter}
                        onChange={e => update({ isMainCharacter: e.target.checked, isPlayerCharacter: e.target.checked })}
                        className="accent-gold-500"
                      />
                      <span className="text-xs font-heading text-gold-500">Player Character</span>
                    </label>
                  )}
                </div>

                {/* Basic Info */}
                <div className="col-span-2 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Name *</label>
                      <input className="chronicle-input" value={char.name} onChange={e => update({ name: e.target.value })} placeholder="Character name..." />
                    </div>
                    <div>
                      <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Pronouns</label>
                      <input className="chronicle-input" value={char.pronouns} onChange={e => update({ pronouns: e.target.value })} placeholder="he/him, she/her, they/them..." />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Race</label>
                      <select className="chronicle-input" value={char.race} onChange={e => update({ race: e.target.value as any })}>
                        {RACES.map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Class</label>
                      <select className="chronicle-input" value={char.class} onChange={e => update({ class: e.target.value as any })}>
                        {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Level</label>
                      <input type="number" className="chronicle-input" min={1} max={20} value={char.level} onChange={e => update({ level: parseInt(e.target.value) || 1 })} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Alignment</label>
                      <select className="chronicle-input" value={char.alignment} onChange={e => update({ alignment: e.target.value as any })}>
                        {ALIGNMENTS.map(a => <option key={a} value={a}>{a}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Age</label>
                      <input className="chronicle-input" value={char.age} onChange={e => update({ age: e.target.value })} placeholder="e.g. 32, Young, Ancient..." />
                    </div>
                  </div>

                  <div>
                    <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Appearance</label>
                    <textarea className="chronicle-input" value={char.appearance} onChange={e => update({ appearance: e.target.value })} placeholder="Describe their physical appearance, clothing, distinguishing features..." />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-heading text-xs text-gold-600 tracking-widest uppercase">Backstory</label>
                      <button
                        className="btn-secondary text-xs flex items-center gap-1 py-1 px-3"
                        onClick={handleGenerateBackstory}
                        disabled={isGenerating || !char.name}
                      >
                        <Sparkles size={11} />
                        {isGenerating ? 'Generating...' : 'AI Generate'}
                      </button>
                    </div>
                    <textarea
                      className="chronicle-input"
                      style={{ minHeight: 120 }}
                      value={char.backstory}
                      onChange={e => update({ backstory: e.target.value })}
                      placeholder="Where did they come from? What shaped them? What drives them to adventure?"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* ── STATS ── */}
          {tab === 'stats' && (
            <motion.div
              key="stats"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="max-w-2xl mx-auto space-y-8"
            >
              {/* Ability Scores */}
              <div>
                <div className="ornate-divider"><span>Ability Scores</span></div>
                <div className="grid grid-cols-6 gap-3 mt-4">
                  {ABILITY_KEYS.map(key => (
                    <div key={key} className="stat-badge flex flex-col items-center gap-1">
                      <span className="label">{ABILITY_ABBR[key]}</span>
                      <span className="value">{getModifier(char.abilityScores[key])}</span>
                      <div className="flex items-center gap-1">
                        <button
                          className="w-5 h-5 rounded bg-stone-800 border border-stone-700 text-stone-400 hover:text-gold-400 flex items-center justify-center text-xs"
                          onClick={() => updateAbility(key, char.abilityScores[key] - 1)}
                        >-</button>
                        <input
                          type="number"
                          className="w-10 text-center bg-transparent text-gold-300 font-heading text-sm border-0 outline-none"
                          value={char.abilityScores[key]}
                          onChange={e => updateAbility(key, parseInt(e.target.value) || 10)}
                          min={1} max={30}
                        />
                        <button
                          className="w-5 h-5 rounded bg-stone-800 border border-stone-700 text-stone-400 hover:text-gold-400 flex items-center justify-center text-xs"
                          onClick={() => updateAbility(key, char.abilityScores[key] + 1)}
                        >+</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Combat Stats */}
              <div>
                <div className="ornate-divider"><span>Combat</span></div>
                <div className="grid grid-cols-4 gap-4 mt-4">
                  {[
                    { label: 'HP Max', key: 'hp', subkey: 'max', val: char.hp.max, set: (v: number) => update({ hp: { ...char.hp, max: v, current: Math.min(char.hp.current, v) } }) },
                    { label: 'HP Current', key: 'hp', subkey: 'current', val: char.hp.current, set: (v: number) => update({ hp: { ...char.hp, current: Math.min(v, char.hp.max) } }) },
                    { label: 'Armor Class', key: 'ac', val: char.ac, set: (v: number) => update({ ac: v }) },
                    { label: 'Speed', key: 'speed', val: char.speed, set: (v: number) => update({ speed: v }) },
                  ].map(field => (
                    <div key={field.label}>
                      <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">{field.label}</label>
                      <input
                        type="number"
                        className="chronicle-input text-center"
                        value={field.val}
                        onChange={e => field.set(parseInt(e.target.value) || 0)}
                        min={0}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Languages */}
              <div>
                <div className="ornate-divider"><span>Languages</span></div>
                <div className="flex flex-wrap gap-2 mt-3">
                  {char.languages.map((lang, i) => (
                    <div key={i} className="flex items-center gap-1">
                      <input
                        className="chronicle-input w-28 text-sm py-1"
                        value={lang}
                        onChange={e => {
                          const arr = [...char.languages]
                          arr[i] = e.target.value
                          update({ languages: arr })
                        }}
                      />
                      <button className="text-stone-600 hover:text-blood-400" onClick={() => update({ languages: char.languages.filter((_, j) => j !== i) })}>
                        <Minus size={12} />
                      </button>
                    </div>
                  ))}
                  <button className="btn-secondary text-xs py-1 px-3 flex items-center gap-1" onClick={() => update({ languages: [...char.languages, ''] })}>
                    <Plus size={12} /> Add
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* ── PERSONALITY ── */}
          {tab === 'personality' && (
            <motion.div
              key="personality"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="max-w-2xl mx-auto space-y-6"
            >
              <p className="font-body text-parchment-300/60 text-sm">
                These define how the AI will portray this character. The more detail, the more consistent and alive they'll feel.
              </p>

              {([
                { field: 'personalityTraits' as const, label: 'Personality Traits', hint: 'How do they act? What are their habits, quirks, mannerisms?' },
                { field: 'ideals' as const, label: 'Ideals', hint: 'What do they believe in? What principles drive them?' },
                { field: 'bonds' as const, label: 'Bonds', hint: 'Who or what do they care about deeply? What ties them to the world?' },
                { field: 'flaws' as const, label: 'Flaws', hint: 'What weaknesses, vices, or fears do they carry?' },
              ]).map(({ field, label, hint }) => (
                <div key={field}>
                  <div className="ornate-divider"><span>{label}</span></div>
                  <p className="text-xs text-stone-500 font-body mb-3">{hint}</p>
                  {(char[field] as string[]).map((val, i) => (
                    <div key={i} className="flex gap-2 mb-2">
                      <textarea
                        className="chronicle-input text-sm flex-1"
                        style={{ minHeight: 56 }}
                        value={val}
                        onChange={e => updateListField(field, i, e.target.value)}
                        placeholder={`${label.slice(0, -1)}...`}
                      />
                      {(char[field] as string[]).length > 1 && (
                        <button className="text-stone-600 hover:text-blood-400 self-start mt-2" onClick={() => removeFromList(field, i)}>
                          <Minus size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                  <button className="btn-secondary text-xs flex items-center gap-1" onClick={() => addToList(field)}>
                    <Plus size={12} /> Add Another
                  </button>
                </div>
              ))}
            </motion.div>
          )}

          {/* ── MEMORY & GOALS ── */}
          {tab === 'memory' && (
            <motion.div
              key="memory"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="max-w-2xl mx-auto space-y-6"
            >
              <p className="font-body text-parchment-300/60 text-sm">
                Pre-fill the character's memory and goals. The AI will use these to drive autonomous behavior.
              </p>

              <div>
                <div className="ornate-divider"><span>Active Goals</span></div>
                {char.memory.activeGoals.concat(['']).slice(0, char.memory.activeGoals.length + 1).map((goal, i) => (
                  <div key={i} className="flex gap-2 mb-2">
                    {i < char.memory.activeGoals.length ? (
                      <>
                        <input
                          className="chronicle-input flex-1 text-sm"
                          value={goal}
                          onChange={e => {
                            const goals = [...char.memory.activeGoals]
                            goals[i] = e.target.value
                            update({ memory: { ...char.memory, activeGoals: goals } })
                          }}
                        />
                        <button className="text-stone-600 hover:text-blood-400" onClick={() => {
                          update({ memory: { ...char.memory, activeGoals: char.memory.activeGoals.filter((_, j) => j !== i) } })
                        }}><Minus size={14} /></button>
                      </>
                    ) : (
                      <button className="btn-secondary text-xs flex items-center gap-1" onClick={() => {
                        update({ memory: { ...char.memory, activeGoals: [...char.memory.activeGoals, ''] } })
                      }}>
                        <Plus size={12} /> Add Goal
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {([
                { key: 'fears' as const, label: 'Fears' },
                { key: 'desires' as const, label: 'Desires' },
                { key: 'secrets' as const, label: 'Secrets' },
              ]).map(({ key, label }) => (
                <div key={key}>
                  <div className="ornate-divider"><span>{label}</span></div>
                  {(char.memory[key] as string[]).map((val, i) => (
                    <div key={i} className="flex gap-2 mb-2">
                      <input
                        className="chronicle-input flex-1 text-sm"
                        value={val}
                        onChange={e => {
                          const arr = [...(char.memory[key] as string[])]
                          arr[i] = e.target.value
                          update({ memory: { ...char.memory, [key]: arr } })
                        }}
                      />
                      <button className="text-stone-600 hover:text-blood-400" onClick={() => {
                        update({ memory: { ...char.memory, [key]: (char.memory[key] as string[]).filter((_, j) => j !== i) } })
                      }}><Minus size={14} /></button>
                    </div>
                  ))}
                  <button className="btn-secondary text-xs flex items-center gap-1" onClick={() => {
                    update({ memory: { ...char.memory, [key]: [...(char.memory[key] as string[]), ''] } })
                  }}>
                    <Plus size={12} /> Add
                  </button>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
