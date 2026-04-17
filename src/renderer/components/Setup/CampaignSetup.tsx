import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, ArrowRight, Plus, Trash2, Sparkles, Wand2, User, Check, Sword } from 'lucide-react'
import { useStore, createBlankCharacter } from '../../store/useStore'
import { generateStorySeed, generateCharacterBackstory, generateCharacterBackstory as enhanceBackstory } from '../../utils/aiEngine'
import type { Character, AppMode } from '../../types'
import CharacterCreator from '../CharacterCard/CharacterCreator'

type Step = 'story' | 'characters' | 'review'

export default function CampaignSetup() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const mode = (params.get('mode') ?? 'fully_automated') as AppMode

  const { createCampaign, aiConfig } = useStore()

  const [step, setStep] = useState<Step>('story')
  const [title, setTitle] = useState('')
  const [storySeed, setStorySeed] = useState('')
  const [characters, setCharacters] = useState<Character[]>([])
  const [editingChar, setEditingChar] = useState<Character | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generatingField, setGeneratingField] = useState<string | null>(null)

  const steps: Step[] = mode === 'fully_automated'
    ? ['story', 'characters', 'review']
    : ['story', 'characters', 'review']

  const stepIndex = steps.indexOf(step)

  const handleGenerateStory = async () => {
    if (!storySeed.trim()) return
    setIsGenerating(true)
    setGeneratingField('story')
    try {
      const generated = await generateStorySeed(storySeed, aiConfig)
      setStorySeed(generated)
    } catch (e) {
      console.error(e)
    }
    setIsGenerating(false)
    setGeneratingField(null)
  }

  const handleEnhanceStory = async () => {
    if (!storySeed.trim()) return
    setIsGenerating(true)
    setGeneratingField('enhance')
    try {
      const { enhanceStorySeed } = await import('../../utils/aiEngine')
      const enhanced = await enhanceStorySeed(storySeed, aiConfig)
      setStorySeed(enhanced)
    } catch (e) {
      console.error(e)
    }
    setIsGenerating(false)
    setGeneratingField(null)
  }

  const addCharacter = () => {
    const isFirst = characters.length === 0
    const newChar = createBlankCharacter({
      isMainCharacter: isFirst && mode === 'playable',
      isPlayerCharacter: isFirst && mode === 'playable',
    })
    setEditingChar(newChar)
  }

  const saveCharacter = (char: Character) => {
    setCharacters(prev => {
      const idx = prev.findIndex(c => c.id === char.id)
      if (idx !== -1) {
        const next = [...prev]
        next[idx] = char
        return next
      }
      return [...prev, char]
    })
    setEditingChar(null)
  }

  const removeCharacter = (id: string) => {
    setCharacters(prev => prev.filter(c => c.id !== id))
  }

  const canAdvance = () => {
    if (step === 'story') return storySeed.trim().length > 20 && title.trim().length > 0
    if (step === 'characters') return characters.length >= 1
    return true
  }

  const handleLaunch = async () => {
    const campaign = await createCampaign(title, mode, storySeed)
    // Add characters to the created campaign
    const { addCharacter: storeAdd } = useStore.getState()
    characters.forEach(c => storeAdd(c))
    navigate(`/game/${campaign.id}`)
  }

  if (editingChar) {
    return (
      <CharacterCreator
        character={editingChar}
        mode={mode}
        onSave={saveCharacter}
        onCancel={() => setEditingChar(null)}
      />
    )
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden relative">
      {/* Background */}
      <div className="absolute inset-0" style={{
        background: `radial-gradient(ellipse at 30% 60%, rgba(180,83,9,0.07) 0%, transparent 50%), #0d0b09`
      }} />

      {/* Top bar */}
      <div className="relative z-10 flex items-center justify-between px-8 py-5 border-b border-stone-800/50">
        <button className="btn-secondary flex items-center gap-2 text-xs" onClick={() => navigate('/')}>
          <ArrowLeft size={14} />
          Back
        </button>
        <div className="text-center">
          <h2 className="font-heading text-gold-400 text-base tracking-wide">
            {mode === 'fully_automated' ? 'New Story — Narrator Mode' : 'New Story — Player Mode'}
          </h2>
          <div className="flex items-center justify-center gap-3 mt-2">
            {steps.map((s, i) => (
              <div key={s} className="flex items-center gap-2">
                <div className={`w-6 h-6 rounded-full border flex items-center justify-center text-xs font-heading transition-all ${
                  stepIndex > i
                    ? 'bg-gold-500 border-gold-500 text-stone-950'
                    : stepIndex === i
                    ? 'border-gold-500 text-gold-400'
                    : 'border-stone-700 text-stone-600'
                }`}>
                  {stepIndex > i ? <Check size={12} /> : i + 1}
                </div>
                <span className={`text-xs font-heading capitalize ${stepIndex === i ? 'text-gold-400' : 'text-stone-600'}`}>
                  {s}
                </span>
                {i < steps.length - 1 && <div className="w-8 h-px bg-stone-700 ml-1" />}
              </div>
            ))}
          </div>
        </div>
        <div className="w-24" />
      </div>

      {/* Content */}
      <div className="relative z-10 flex-1 overflow-y-auto px-8 py-8">
        <AnimatePresence mode="wait">
          {/* ── STORY STEP ── */}
          {step === 'story' && (
            <motion.div
              key="story"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-2xl mx-auto space-y-6"
            >
              <div>
                <h3 className="font-heading text-gold-300 text-xl mb-1">The Setting</h3>
                <p className="font-body text-parchment-300/60 text-sm">
                  Give your story a title and write (or generate) the opening premise.
                </p>
              </div>

              <div>
                <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-2">
                  Story Title
                </label>
                <input
                  className="chronicle-input"
                  placeholder="e.g. The Shadow Over Millhaven..."
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                />
              </div>

              <div>
                <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-2">
                  Story Premise
                </label>
                <textarea
                  className="chronicle-input"
                  style={{ minHeight: 180 }}
                  placeholder="Describe your story's setting, the initial situation, the world, the conflict brewing... Write freely. You can AI-generate or AI-enhance this."
                  value={storySeed}
                  onChange={e => setStorySeed(e.target.value)}
                />
                <div className="flex gap-3 mt-3">
                  <button
                    className="btn-secondary flex items-center gap-2 text-xs flex-1"
                    onClick={handleGenerateStory}
                    disabled={isGenerating || !storySeed.trim()}
                  >
                    <Sparkles size={13} />
                    {generatingField === 'story' ? 'Generating...' : 'AI Generate From Prompt'}
                  </button>
                  <button
                    className="btn-secondary flex items-center gap-2 text-xs flex-1"
                    onClick={handleEnhanceStory}
                    disabled={isGenerating || !storySeed.trim()}
                  >
                    <Wand2 size={13} />
                    {generatingField === 'enhance' ? 'Enhancing...' : 'AI Enhance My Draft'}
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* ── CHARACTERS STEP ── */}
          {step === 'characters' && (
            <motion.div
              key="characters"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-3xl mx-auto space-y-6"
            >
              <div>
                <h3 className="font-heading text-gold-300 text-xl mb-1">
                  {mode === 'fully_automated' ? 'The Characters' : 'Your Character'}
                </h3>
                <p className="font-body text-parchment-300/60 text-sm">
                  {mode === 'fully_automated'
                    ? 'Create the characters the AI will portray. Minimum one, no maximum.'
                    : 'Create your player character. You can also add NPCs for the AI to manage.'}
                </p>
              </div>

              {/* Character Grid */}
              <div className="grid grid-cols-2 gap-4">
                {characters.map(char => (
                  <motion.div
                    key={char.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="parchment-card rounded-lg p-4 flex items-center gap-3 group"
                  >
                    {/* Portrait placeholder */}
                    <div className="w-14 h-14 rounded-lg bg-stone-900 border border-stone-700 flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {char.portraitUrl
                        ? <img src={char.portraitUrl} className="w-full h-full object-cover" />
                        : <User size={24} className="text-stone-600" />
                      }
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-heading text-parchment-100 text-sm truncate">{char.name || 'Unnamed'}</p>
                      <p className="text-xs text-parchment-300/50 font-body">{char.race} {char.class}</p>
                      <p className="text-xs text-parchment-300/30 font-body">Level {char.level} · {char.alignment}</p>
                      {char.isMainCharacter && (
                        <span className="text-xs text-arcane-400 font-heading">★ Player Character</span>
                      )}
                    </div>
                    <div className="flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        className="text-xs text-gold-500 hover:text-gold-300 font-heading"
                        onClick={() => setEditingChar(char)}
                      >
                        Edit
                      </button>
                      <button
                        className="text-xs text-blood-400 hover:text-blood-300 font-heading"
                        onClick={() => removeCharacter(char.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </motion.div>
                ))}

                {/* Add Button */}
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="parchment-card rounded-lg p-4 flex items-center justify-center gap-3 border border-dashed border-stone-700 hover:border-gold-600/40 transition-colors group min-h-[80px]"
                  onClick={addCharacter}
                >
                  <Plus size={18} className="text-stone-600 group-hover:text-gold-500 transition-colors" />
                  <span className="font-heading text-xs text-stone-600 group-hover:text-gold-500 transition-colors uppercase tracking-widest">
                    {characters.length === 0 ? 'Create First Character' : 'Add Character'}
                  </span>
                </motion.button>
              </div>

              {mode === 'fully_automated' && characters.length === 0 && (
                <p className="text-center text-xs text-blood-400 font-body">At least one character is required.</p>
              )}
            </motion.div>
          )}

          {/* ── REVIEW STEP ── */}
          {step === 'review' && (
            <motion.div
              key="review"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-2xl mx-auto space-y-6"
            >
              <div>
                <h3 className="font-heading text-gold-300 text-xl mb-1">Ready to Begin</h3>
                <p className="font-body text-parchment-300/60 text-sm">Review your story before launching.</p>
              </div>

              <div className="parchment-card rounded-lg p-6 space-y-4">
                <div>
                  <span className="font-heading text-xs text-gold-600 tracking-widest uppercase">Campaign</span>
                  <p className="font-heading text-parchment-100 text-lg mt-1">{title}</p>
                </div>
                <div className="ornate-divider"><span>Premise</span></div>
                <p className="font-body text-parchment-200/80 text-sm leading-relaxed line-clamp-4">{storySeed}</p>
                <div className="ornate-divider"><span>Characters</span></div>
                <div className="flex flex-wrap gap-2">
                  {characters.map(c => (
                    <span key={c.id} className="stat-badge">
                      <span className="value text-sm">{c.name}</span>
                      <span className="label">{c.race} {c.class}</span>
                    </span>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom navigation */}
      <div className="relative z-10 flex items-center justify-between px-8 py-5 border-t border-stone-800/50">
        <button
          className="btn-secondary flex items-center gap-2 text-xs"
          onClick={() => stepIndex > 0 ? setStep(steps[stepIndex - 1]) : navigate('/')}
        >
          <ArrowLeft size={14} />
          {stepIndex === 0 ? 'Cancel' : 'Back'}
        </button>

        {step === 'review' ? (
          <button className="btn-primary flex items-center gap-2" onClick={handleLaunch}>
            <Sword size={14} />
            Begin Story
          </button>
        ) : (
          <button
            className="btn-primary flex items-center gap-2"
            disabled={!canAdvance()}
            onClick={() => setStep(steps[stepIndex + 1])}
          >
            Continue
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    </div>
  )
}
