import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, ArrowRight, User, Sparkles, Wand2, Check } from 'lucide-react'
import { useStore, createBlankCharacter } from '../../store/useStore'
import { generateCharacterBackstory, enhanceStorySeed } from '../../utils/aiEngine'
import type { Character } from '../../types'

type Step = 'identity' | 'personality' | 'review'
const STEPS: Step[] = ['identity', 'personality', 'review']

export default function CompanionSetup() {
  const navigate = useNavigate()
  const { createCampaign, aiConfig } = useStore()

  const [step, setStep] = useState<Step>('identity')
  const [char, setChar] = useState<Character>(() =>
    createBlankCharacter({ isMainCharacter: true, isPlayerCharacter: false, npcTier: 3 })
  )
  const [sessionTitle, setSessionTitle] = useState('')
  const [settingNote, setSettingNote] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [generatingField, setGeneratingField] = useState<string | null>(null)

  const stepIndex = STEPS.indexOf(step)

  const update = (updates: Partial<Character>) => setChar(prev => ({ ...prev, ...updates }))
  const updateMemory = (updates: Partial<Character['memory']>) =>
    setChar(prev => ({ ...prev, memory: { ...prev.memory, ...updates } }))

  const handlePortrait = async () => {
    const result = await window.electronAPI.importPortrait(char.id)
    if (result.success && result.path) update({ portraitUrl: result.path })
  }

  const handleGenerateBackstory = async () => {
    if (!char.name.trim()) return
    setIsGenerating(true)
    setGeneratingField('backstory')
    try {
      const backstory = await generateCharacterBackstory(char, aiConfig)
      update({ backstory })
    } catch (e) { console.error(e) }
    setIsGenerating(false)
    setGeneratingField(null)
  }

  const handleEnhanceBackstory = async () => {
    if (!char.backstory.trim()) return
    setIsGenerating(true)
    setGeneratingField('enhance')
    try {
      const enhanced = await enhanceStorySeed(char.backstory, aiConfig)
      update({ backstory: enhanced })
    } catch (e) { console.error(e) }
    setIsGenerating(false)
    setGeneratingField(null)
  }

  const canAdvance = () => {
    if (step === 'identity') return char.name.trim().length > 0
    return true
  }

  const handleLaunch = async () => {
    const title = sessionTitle.trim() || `${char.name}'s Story`
    const seed = settingNote.trim() || ''
    const campaign = await createCampaign(title, 'companion', seed)
    const { addCharacter } = useStore.getState()
    addCharacter({ ...char, isMainCharacter: true, isPlayerCharacter: false })
    navigate(`/companion/${campaign.id}`)
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden relative">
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
          <h2 className="font-heading text-gold-400 text-base tracking-wide">New Companion</h2>
          <div className="flex items-center justify-center gap-3 mt-2">
            {STEPS.map((s, i) => (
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
                {i < STEPS.length - 1 && <div className="w-8 h-px bg-stone-700 ml-1" />}
              </div>
            ))}
          </div>
        </div>

        <div className="w-24" />
      </div>

      {/* Content */}
      <div className="relative z-10 flex-1 overflow-y-auto px-8 py-8">
        <AnimatePresence mode="wait">

          {/* IDENTITY */}
          {step === 'identity' && (
            <motion.div key="identity"
              initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
              className="max-w-2xl mx-auto space-y-6"
            >
              <div>
                <h3 className="font-heading text-gold-300 text-xl mb-1">Who Are They?</h3>
                <p className="font-body text-parchment-300/60 text-sm">A name, a face, and how they carry themselves.</p>
              </div>

              <div className="flex gap-6 items-start">
                <div
                  className="w-28 h-28 rounded-lg border border-stone-700 bg-stone-900/60 flex flex-col items-center justify-center cursor-pointer hover:border-gold-600/40 transition-colors flex-shrink-0 overflow-hidden group"
                  onClick={handlePortrait}
                >
                  {char.portraitUrl
                    ? <img src={char.portraitUrl} className="w-full h-full object-cover" />
                    : (
                      <div className="flex flex-col items-center gap-2">
                        <User size={26} className="text-stone-600 group-hover:text-gold-600/60 transition-colors" />
                        <span className="font-heading text-[10px] text-stone-600 group-hover:text-gold-600/60 tracking-widest transition-colors">PORTRAIT</span>
                      </div>
                    )}
                </div>

                <div className="flex-1 space-y-4">
                  <div>
                    <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-2">Name *</label>
                    <input className="chronicle-input" placeholder="Their name..." value={char.name} onChange={e => update({ name: e.target.value })} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-2">Age</label>
                      <input className="chronicle-input" placeholder="e.g. 28, Ancient..." value={char.age} onChange={e => update({ age: e.target.value })} />
                    </div>
                    <div>
                      <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-2">Pronouns</label>
                      <input className="chronicle-input" placeholder="she/her, he/him..." value={char.pronouns} onChange={e => update({ pronouns: e.target.value })} />
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-2">Occupation / Role</label>
                <input className="chronicle-input" placeholder="What do they do? Who are they in the world?" value={char.occupation} onChange={e => update({ occupation: e.target.value })} />
              </div>

              <div>
                <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-2">Appearance</label>
                <textarea className="chronicle-input" style={{ minHeight: 90 }} placeholder="How do they look? What's the first thing you notice?" value={char.appearance} onChange={e => update({ appearance: e.target.value })} />
              </div>

              <div className="parchment-card rounded-lg p-5 space-y-4">
                <p className="font-heading text-xs text-gold-600 tracking-widest uppercase">Session Details</p>
                <div>
                  <label className="font-heading text-xs text-stone-500 tracking-widest uppercase block mb-2">Title</label>
                  <input className="chronicle-input" placeholder={`${char.name || 'Companion'}'s Story`} value={sessionTitle} onChange={e => setSessionTitle(e.target.value)} />
                </div>
                <div>
                  <label className="font-heading text-xs text-stone-500 tracking-widest uppercase block mb-2">Setting</label>
                  <textarea className="chronicle-input" style={{ minHeight: 72 }} placeholder="Where and when does this take place? Leave blank to improvise freely." value={settingNote} onChange={e => setSettingNote(e.target.value)} />
                </div>
              </div>
            </motion.div>
          )}

          {/* PERSONALITY */}
          {step === 'personality' && (
            <motion.div key="personality"
              initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
              className="max-w-2xl mx-auto space-y-6"
            >
              <div>
                <h3 className="font-heading text-gold-300 text-xl mb-1">Who Are They Inside?</h3>
                <p className="font-body text-parchment-300/60 text-sm">Personality shapes how they speak and react. The more you write, the more alive they become.</p>
              </div>

              <div>
                <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Personality</label>
                <p className="font-body text-xs text-stone-500 mb-3">Mannerisms, habits, how they come across to people.</p>
                <textarea className="chronicle-input" style={{ minHeight: 80 }} placeholder="e.g. Dry wit, slow to warm up but fiercely loyal once you've earned it. Laughs too loudly in quiet places..." value={char.personalityTraits.join('\n')} onChange={e => update({ personalityTraits: e.target.value ? [e.target.value] : [''] })} />
              </div>

              <div>
                <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">What They Believe</label>
                <p className="font-body text-xs text-stone-500 mb-2">The principle they live by, even when it costs them.</p>
                <textarea className="chronicle-input" style={{ minHeight: 72 }} placeholder="e.g. That no one is beyond redemption — a belief that has gotten them into trouble more than once." value={char.ideals[0] || ''} onChange={e => update({ ideals: [e.target.value] })} />
              </div>

              <div>
                <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Flaw</label>
                <p className="font-body text-xs text-stone-500 mb-2">Their blind spot. What makes them real and difficult.</p>
                <textarea className="chronicle-input" style={{ minHeight: 72 }} placeholder="e.g. Can't admit when they're wrong. Will walk into a burning building before asking for help." value={char.flaws[0] || ''} onChange={e => update({ flaws: [e.target.value] })} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-2">Fears</label>
                  <textarea className="chronicle-input" style={{ minHeight: 80 }} placeholder="What keeps them up at night..." value={char.memory.fears.join(', ')} onChange={e => updateMemory({ fears: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })} />
                </div>
                <div>
                  <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-2">Desires</label>
                  <textarea className="chronicle-input" style={{ minHeight: 80 }} placeholder="What they want more than anything..." value={char.memory.desires.join(', ')} onChange={e => updateMemory({ desires: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })} />
                </div>
              </div>

              <div>
                <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Secrets</label>
                <p className="font-body text-xs text-stone-500 mb-2">Things they guard. May surface as trust grows.</p>
                <textarea className="chronicle-input" style={{ minHeight: 72 }} placeholder="e.g. The person they're searching for is the same person who destroyed their life." value={char.memory.secrets.join('\n')} onChange={e => updateMemory({ secrets: e.target.value.split('\n').filter(Boolean) })} />
              </div>

              <div>
                <label className="font-heading text-xs text-gold-600 tracking-widest uppercase block mb-1">Backstory</label>
                <p className="font-body text-xs text-stone-500 mb-2">Where they've been. What made them this way.</p>
                <textarea className="chronicle-input" style={{ minHeight: 140 }} placeholder="Write freely — or use AI to generate or enhance..." value={char.backstory} onChange={e => update({ backstory: e.target.value })} />
                <div className="flex gap-3 mt-3">
                  <button className="btn-secondary flex items-center gap-2 text-xs flex-1" onClick={handleGenerateBackstory} disabled={isGenerating || !char.name.trim()}>
                    <Sparkles size={13} />
                    {generatingField === 'backstory' ? 'Generating...' : 'AI Generate'}
                  </button>
                  <button className="btn-secondary flex items-center gap-2 text-xs flex-1" onClick={handleEnhanceBackstory} disabled={isGenerating || !char.backstory.trim()}>
                    <Wand2 size={13} />
                    {generatingField === 'enhance' ? 'Enhancing...' : 'AI Enhance Draft'}
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* REVIEW */}
          {step === 'review' && (
            <motion.div key="review"
              initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
              className="max-w-2xl mx-auto space-y-6"
            >
              <div>
                <h3 className="font-heading text-gold-300 text-xl mb-1">Ready to Begin</h3>
                <p className="font-body text-parchment-300/60 text-sm">Review before starting the conversation.</p>
              </div>

              <div className="parchment-card rounded-lg p-6 space-y-5">
                <div className="flex gap-5 items-center">
                  <div className="w-20 h-20 rounded-lg bg-stone-900 border border-stone-700 flex items-center justify-center overflow-hidden flex-shrink-0">
                    {char.portraitUrl ? <img src={char.portraitUrl} className="w-full h-full object-cover" /> : <User size={28} className="text-stone-600" />}
                  </div>
                  <div>
                    <h4 className="font-heading text-parchment-100 text-lg">{char.name || 'Unnamed'}</h4>
                    {char.occupation && <p className="font-body text-parchment-300/60 text-sm mt-0.5">{char.occupation}</p>}
                    <p className="font-body text-parchment-300/40 text-xs mt-0.5">{char.pronouns}{char.age && char.age !== 'Unknown' ? ` · Age ${char.age}` : ''}</p>
                  </div>
                </div>

                {char.personalityTraits.filter(Boolean).length > 0 && char.personalityTraits[0] && (
                  <>
                    <div className="ornate-divider"><span>Personality</span></div>
                    <p className="font-body text-parchment-200/70 text-sm leading-relaxed">{char.personalityTraits.filter(Boolean).join(' ')}</p>
                  </>
                )}

                {char.backstory && (
                  <>
                    <div className="ornate-divider"><span>Backstory</span></div>
                    <p className="font-body text-parchment-200/70 text-sm leading-relaxed line-clamp-4">{char.backstory}</p>
                  </>
                )}

                {settingNote && (
                  <>
                    <div className="ornate-divider"><span>Setting</span></div>
                    <p className="font-body text-parchment-200/70 text-sm">{settingNote}</p>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom nav */}
      <div className="relative z-10 flex items-center justify-between px-8 py-5 border-t border-stone-800/50">
        <button className="btn-secondary flex items-center gap-2 text-xs" onClick={() => stepIndex > 0 ? setStep(STEPS[stepIndex - 1]) : navigate('/')}>
          <ArrowLeft size={14} />
          {stepIndex === 0 ? 'Cancel' : 'Back'}
        </button>
        {step === 'review' ? (
          <button className="btn-primary flex items-center gap-2" onClick={handleLaunch}>Begin Conversation</button>
        ) : (
          <button className="btn-primary flex items-center gap-2" disabled={!canAdvance()} onClick={() => setStep(STEPS[stepIndex + 1])}>
            Continue <ArrowRight size={14} />
          </button>
        )}
      </div>
    </div>
  )
}
