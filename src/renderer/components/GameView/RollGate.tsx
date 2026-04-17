import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Dice1, Dice2, Dice3, Dice4, Dice5, Dice6, ChevronRight, Edit3, Check, AlertTriangle, Sparkles } from 'lucide-react'
import { useStore } from '../../store/useStore'
import { resolveRollConsequence, determineOutcome } from '../../utils/aiEngine'
import { createBlankCharacter } from '../../store/useStore'
import { v4 as uuidv4 } from 'uuid'
import type { Campaign, RollRequest, RollOutcome } from '../../types'

const OUTCOME_CONFIG: Record<RollOutcome, {
  label: string
  color: string
  bgColor: string
  borderColor: string
  description: string
}> = {
  critical_fail: {
    label: 'Critical Failure',
    color: '#ef4444',
    bgColor: 'rgba(239,68,68,0.1)',
    borderColor: 'rgba(239,68,68,0.3)',
    description: 'Something goes terribly wrong.',
  },
  fail: {
    label: 'Failure',
    color: '#f87171',
    bgColor: 'rgba(248,113,113,0.08)',
    borderColor: 'rgba(248,113,113,0.2)',
    description: 'The attempt fails.',
  },
  partial: {
    label: 'Partial Success',
    color: '#fbbf24',
    bgColor: 'rgba(251,191,36,0.08)',
    borderColor: 'rgba(251,191,36,0.2)',
    description: 'Succeeds, but with a complication.',
  },
  success: {
    label: 'Success',
    color: '#4ade80',
    bgColor: 'rgba(74,222,128,0.08)',
    borderColor: 'rgba(74,222,128,0.2)',
    description: 'The action succeeds.',
  },
  critical_success: {
    label: 'Critical Success!',
    color: '#a78bfa',
    bgColor: 'rgba(167,139,250,0.1)',
    borderColor: 'rgba(167,139,250,0.3)',
    description: 'Exceptional. Beyond expectations.',
  },
}

// Big animated die face
function DieFace({ value, rolling }: { value: number; rolling: boolean }) {
  const DiceIcons = [Dice1, Dice2, Dice3, Dice4, Dice5, Dice6]
  const Icon = value > 0 && value <= 6 ? DiceIcons[value - 1] : Dice6

  return (
    <motion.div
      animate={rolling ? {
        rotate: [0, 15, -15, 20, -20, 10, -10, 0],
        scale: [1, 1.1, 0.95, 1.08, 0.97, 1],
      } : {}}
      transition={{ duration: 0.5 }}
      className="relative"
    >
      <div
        className="w-24 h-24 rounded-2xl flex items-center justify-center border-2"
        style={{
          background: 'linear-gradient(135deg, #1e1812, #141210)',
          borderColor: 'rgba(251,191,36,0.4)',
          boxShadow: '0 0 30px rgba(251,191,36,0.15), inset 0 2px 8px rgba(0,0,0,0.5)',
        }}
      >
        {value > 0 ? (
          <span
            className="font-display text-4xl"
            style={{ color: '#fbbf24', textShadow: '0 0 20px rgba(251,191,36,0.6)' }}
          >
            {value}
          </span>
        ) : (
          <Icon size={48} className="text-stone-600" />
        )}
      </div>
    </motion.div>
  )
}

interface Props {
  rollRequest: RollRequest
  campaign: Campaign
  onResolved: () => void
}

type Phase = 'rolling' | 'result' | 'narrate'

export default function RollGate({ rollRequest, campaign, onResolved }: Props) {
  const { resolveRoll, addNarrativeEntry, setPendingRoll, setGenerating, isGenerating } = useStore()

  const [phase, setPhase] = useState<Phase>('rolling')
  const [rawRoll, setRawRoll] = useState(0)
  const [modifier, setModifier] = useState(0)
  const [isRolling, setIsRolling] = useState(false)
  const [rigged, setRigged] = useState(false)
  const [forcedOutcome, setForcedOutcome] = useState<RollOutcome | null>(null)
  const [playerNarration, setPlayerNarration] = useState('')
  const [usePlayerNarration, setUsePlayerNarration] = useState(false)
  const [outcome, setOutcome] = useState<RollOutcome | null>(null)
  const [total, setTotal] = useState(0)

  // Get character's relevant modifier from the roll's skill or ability
  useEffect(() => {
    const char = campaign.characters.find(c => c.id === rollRequest.triggeringCharacterId)
    if (!char) return

    // Skill → governing ability mapping (RPG)
    const skillToAbility: Record<string, keyof typeof char.abilityScores> = {
      acrobatics: 'dexterity',
      animalHandling: 'wisdom',
      arcana: 'intelligence',
      athletics: 'strength',
      deception: 'charisma',
      history: 'intelligence',
      insight: 'wisdom',
      intimidation: 'charisma',
      investigation: 'intelligence',
      medicine: 'wisdom',
      nature: 'intelligence',
      perception: 'wisdom',
      performance: 'charisma',
      persuasion: 'charisma',
      religion: 'intelligence',
      sleightOfHand: 'dexterity',
      stealth: 'dexterity',
      survival: 'wisdom',
    }

    let abilityKey: keyof typeof char.abilityScores = 'strength'
    if (rollRequest.skill && skillToAbility[rollRequest.skill]) {
      abilityKey = skillToAbility[rollRequest.skill]
    } else if (rollRequest.ability) {
      abilityKey = rollRequest.ability as keyof typeof char.abilityScores
    }

    const score = char.abilityScores[abilityKey] ?? 10
    setModifier(Math.floor((score - 10) / 2))
  }, [rollRequest])

  const handleRoll = (value: number) => {
    setIsRolling(true)
    // Animate then set
    setTimeout(() => {
      setRawRoll(value)
      const calc = value + modifier
      setTotal(calc)
      const out = rigged && forcedOutcome
        ? forcedOutcome
        : determineOutcome(value, modifier, rollRequest.dc ?? 15)
      setOutcome(out)
      setIsRolling(false)
      setPhase('result')
    }, 400)
  }

  const handleDiceClick = () => {
    if (phase !== 'rolling') return
    // Simulated roll with animation
    const value = Math.floor(Math.random() * 20) + 1
    setIsRolling(true)
    setRawRoll(0)

    // Animate random numbers
    let count = 0
    const interval = setInterval(() => {
      setRawRoll(Math.floor(Math.random() * 20) + 1)
      count++
      if (count > 8) {
        clearInterval(interval)
        handleRoll(value)
      }
    }, 60)
  }

  const handleManualRoll = (value: number) => {
    if (value >= 1 && value <= 20) {
      handleRoll(value)
    }
  }

  const handleProceed = async () => {
    if (!outcome) return

    const result = {
      requestId: rollRequest.id,
      rawRoll,
      modifier,
      total,
      outcome,
      rigged,
      playerNarration: usePlayerNarration ? playerNarration : undefined,
      timestamp: Date.now(),
    }

    resolveRoll(result)

    if (usePlayerNarration && playerNarration.trim()) {
      // Player-written outcome
      addNarrativeEntry({
        id: uuidv4(),
        type: 'roll_result',
        content: playerNarration,
        timestamp: Date.now(),
      })
      setPendingRoll(null)
      onResolved()
    } else {
      // AI generates the outcome — always use fresh campaign snapshot
      const freshCampaignForRoll = useStore.getState().activeCampaign ?? campaign
      setPendingRoll(null)
      setGenerating(true)

      const entryId = uuidv4()
      addNarrativeEntry({
        id: entryId,
        type: 'roll_result',
        content: '',
        timestamp: Date.now(),
        isStreaming: true,
      })

      try {
        const { updateNarrativeEntry } = useStore.getState()
        let accumulated = ''

        const response = await resolveRollConsequence(
          freshCampaignForRoll,
          rollRequest,
          result,
          null,
          (chunk) => {
            accumulated += chunk
            const display = accumulated
              .replace(/\[ROLL_REQUEST\][\s\S]*?\[\/ROLL_REQUEST\]/g, '')
              .replace(/\[NPC_REGISTER\][\s\S]*?(\[\/NPC_REGISTER\]|$)/g, '')
              .trimEnd()
            updateNarrativeEntry(entryId, { content: display, isStreaming: true })
          }
        )

        const finalContent = response.content ||
          accumulated
            .replace(/\[ROLL_REQUEST\][\s\S]*?\[\/ROLL_REQUEST\]/g, '')
            .replace(/\[NPC_REGISTER\][\s\S]*?\[\/NPC_REGISTER\]/g, '')
            .trimEnd()
        updateNarrativeEntry(entryId, { content: finalContent, isStreaming: false })

        if (response.npcRegistrations && response.npcRegistrations.length > 0) {
          const latestCampaign = useStore.getState().activeCampaign
          if (latestCampaign) {
            const { addCharacter, addNarrativeEntry: addEntry } = useStore.getState()
            for (const reg of response.npcRegistrations) {
              if (!reg.name) continue
              const exists = latestCampaign.characters.some(
                c => c.name.toLowerCase() === reg.name.toLowerCase()
              )
              if (exists) continue
              addCharacter(createBlankCharacter({
                name: reg.name,
                occupation: reg.occupation,
                factions: reg.faction && reg.faction !== 'None' ? [reg.faction] : [],
                appearance: reg.appearance,
                npcTier: reg.tier,
                firstEncounter: reg.disposition
                  ? `Met during session ${latestCampaign.worldState.sessionNumber}. Disposition: ${reg.disposition}`
                  : `Met during session ${latestCampaign.worldState.sessionNumber}`,
                isPlayerCharacter: false,
                isMainCharacter: false,
              }))
              addEntry({
                id: uuidv4(),
                type: 'system',
                content: `NPC card created: ${reg.name}${reg.occupation ? ` — ${reg.occupation}` : ''}`,
                timestamp: Date.now(),
              })
            }
          }
        }
      } catch {
        const { updateNarrativeEntry } = useStore.getState()
        updateNarrativeEntry(entryId, {
          content: '[AI connection error during roll resolution]',
          isStreaming: false,
          type: 'system',
        })
      } finally {
        setGenerating(false)
        onResolved()
      }
    }
  }

  const outcomeConfig = outcome ? OUTCOME_CONFIG[outcome] : null

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="roll-overlay"
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, y: 20 }}
        className="parchment-card rounded-2xl w-full max-w-lg mx-6 overflow-hidden"
        style={{ border: '1px solid rgba(251,191,36,0.2)' }}
      >
        {/* Header */}
        <div className="px-8 pt-6 pb-4 border-b border-stone-800/60">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-2 h-2 rounded-full bg-gold-500 animate-pulse" />
            <span className="font-heading text-xs text-gold-500 tracking-widest uppercase">Roll Required</span>
          </div>
          <h3 className="font-heading text-xl text-parchment-100 mt-1">
            {rollRequest.triggeringCharacterName}
          </h3>
          <p className="font-body text-parchment-300/70 text-base mt-1">{rollRequest.action}</p>
          {rollRequest.context && (
            <p className="font-body text-stone-500 text-sm mt-1 italic">"{rollRequest.context}"</p>
          )}
          <div className="flex items-center gap-4 mt-3">
            <span className="stat-badge">
              <span className="value text-sm">{rollRequest.dc ?? 15}</span>
              <span className="label">DC</span>
            </span>
            <span className="stat-badge">
              <span className="value text-sm">{rollRequest.diceType.toUpperCase()}</span>
              <span className="label">Dice</span>
            </span>
            {modifier !== 0 && (
              <span className="stat-badge">
                <span className="value text-sm">{modifier >= 0 ? `+${modifier}` : modifier}</span>
                <span className="label">Modifier</span>
              </span>
            )}
          </div>
        </div>

        {/* Phase: Rolling */}
        <AnimatePresence mode="wait">
          {phase === 'rolling' && (
            <motion.div
              key="rolling"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="px-8 py-6 space-y-6"
            >
              {/* Die */}
              <div className="flex flex-col items-center gap-4">
                <DieFace value={rawRoll} rolling={isRolling} />

                <button
                  className="btn-primary text-sm flex items-center gap-2"
                  onClick={handleDiceClick}
                  disabled={isRolling}
                >
                  <Dice6 size={16} />
                  Roll the Die
                </button>

                {/* Manual entry */}
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-stone-800" />
                  <span className="text-xs text-stone-600 font-heading">or enter manually</span>
                  <div className="h-px flex-1 bg-stone-800" />
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={20}
                    className="chronicle-input text-center w-20 text-lg font-heading"
                    placeholder="1-20"
                    onChange={e => {
                      const v = parseInt(e.target.value)
                      if (v >= 1 && v <= 20) handleManualRoll(v)
                    }}
                  />
                  <span className="text-stone-600 font-body text-sm">roll value</span>
                </div>
              </div>

              {/* Rigging options */}
              <div className="border-t border-stone-800/50 pt-4">
                <button
                  className="flex items-center gap-2 text-xs text-stone-500 hover:text-gold-400 transition-colors font-heading"
                  onClick={() => setRigged(!rigged)}
                >
                  <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                    rigged ? 'bg-gold-500 border-gold-500' : 'border-stone-600'
                  }`}>
                    {rigged && <Check size={10} className="text-stone-950" />}
                  </div>
                  Rig the outcome (DM Override)
                </button>

                {rigged && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    className="mt-3 grid grid-cols-5 gap-2"
                  >
                    {(Object.keys(OUTCOME_CONFIG) as RollOutcome[]).map(key => {
                      const cfg = OUTCOME_CONFIG[key]
                      return (
                        <button
                          key={key}
                          onClick={() => setForcedOutcome(key)}
                          className="text-xs p-2 rounded border transition-all text-center"
                          style={{
                            borderColor: forcedOutcome === key ? cfg.color : 'rgba(58,46,30,0.8)',
                            background: forcedOutcome === key ? cfg.bgColor : 'transparent',
                            color: cfg.color,
                            fontSize: '0.6rem',
                            fontFamily: 'Cinzel, serif',
                          }}
                        >
                          {cfg.label}
                        </button>
                      )
                    })}
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}

          {/* Phase: Result */}
          {phase === 'result' && outcome && outcomeConfig && (
            <motion.div
              key="result"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="px-8 py-6 space-y-5"
            >
              {/* Outcome banner */}
              <div
                className="rounded-lg p-4 text-center border"
                style={{
                  background: outcomeConfig.bgColor,
                  borderColor: outcomeConfig.borderColor,
                }}
              >
                <div className="flex items-center justify-center gap-3 mb-2">
                  <span
                    className="font-display text-2xl"
                    style={{ color: outcomeConfig.color, textShadow: `0 0 20px ${outcomeConfig.color}66` }}
                  >
                    {total}
                  </span>
                  <span className="text-stone-500 font-heading text-sm">
                    ({rawRoll} {modifier >= 0 ? `+${modifier}` : modifier})
                  </span>
                  <span className="text-stone-600 font-heading text-sm">vs DC {rollRequest.dc}</span>
                </div>
                <p
                  className="font-heading text-lg tracking-wide"
                  style={{ color: outcomeConfig.color }}
                >
                  {outcomeConfig.label}
                </p>
                <p className="font-body text-sm text-stone-400 mt-1">{outcomeConfig.description}</p>
                {rigged && (
                  <span className="text-xs text-stone-600 font-heading mt-1 block">⚡ DM Override Applied</span>
                )}
              </div>

              {/* Narration choice */}
              <div className="space-y-3">
                <div className="ornate-divider"><span>What Happens?</span></div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    className={`p-3 rounded-lg border text-left transition-all ${
                      !usePlayerNarration
                        ? 'border-gold-600/40 bg-gold-600/5'
                        : 'border-stone-700 hover:border-stone-600'
                    }`}
                    onClick={() => setUsePlayerNarration(false)}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Sparkles size={12} className="text-gold-500" />
                      <span className="font-heading text-xs text-gold-500">AI Narrates</span>
                    </div>
                    <p className="font-body text-xs text-stone-500">Let the AI interpret and narrate the consequence.</p>
                  </button>

                  <button
                    className={`p-3 rounded-lg border text-left transition-all ${
                      usePlayerNarration
                        ? 'border-arcane-600/40 bg-arcane-600/5'
                        : 'border-stone-700 hover:border-stone-600'
                    }`}
                    onClick={() => setUsePlayerNarration(true)}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Edit3 size={12} className="text-arcane-400" />
                      <span className="font-heading text-xs text-arcane-400">I'll Write It</span>
                    </div>
                    <p className="font-body text-xs text-stone-500">Guide the story yourself.</p>
                  </button>
                </div>

                {usePlayerNarration && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                  >
                    <textarea
                      className="chronicle-input text-sm mt-2"
                      style={{ minHeight: 80 }}
                      value={playerNarration}
                      onChange={e => setPlayerNarration(e.target.value)}
                      placeholder="What happens as a result of this roll? The AI will continue from here..."
                    />
                  </motion.div>
                )}
              </div>

              {/* Proceed */}
              <button
                className="btn-primary w-full flex items-center justify-center gap-2"
                onClick={handleProceed}
                disabled={usePlayerNarration && !playerNarration.trim()}
              >
                <ChevronRight size={16} />
                {usePlayerNarration ? 'Apply & Continue Story' : 'Let AI Narrate Outcome'}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  )
}
