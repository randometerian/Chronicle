import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, Send, User, Settings } from 'lucide-react'
import { useStore } from '../../store/useStore'
import { generateCompanionResponse, compressCharacterMemory } from '../../utils/aiEngine'
import { openSettings } from '../Shared/SettingsModal'
import CharacterCardModal from '../CharacterCard/CharacterCardModal'
import { v4 as uuidv4 } from 'uuid'
import type { NarrativeEntry, MemoryEvent } from '../../types'

// ── Individual log entry ─────────────────────────────────────
function CompanionEntry({ entry, companionName, isPlayer }: {
  entry: NarrativeEntry
  companionName: string
  isPlayer: boolean
}) {
  if (entry.type === 'system') return null

  if (entry.type === 'player_input') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        className="py-2 px-4 flex gap-3 bg-stone-900/30 border-l-2 border-gold-600/40"
      >
        <div className="w-6 h-6 rounded-full bg-gold-600/20 border border-gold-600/30 flex items-center justify-center flex-shrink-0 mt-0.5">
          <User size={12} className="text-gold-500" />
        </div>
        <p className="narrative-text text-sm">{entry.content}</p>
      </motion.div>
    )
  }

  // Companion narration / dialogue
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className="py-3 px-4"
    >
      {entry.speakerName && (
        <span className="font-heading text-xs text-gold-500 tracking-widest uppercase block mb-1">
          {entry.speakerName}
        </span>
      )}
      <p
        className={`narrative-text text-base leading-relaxed ${entry.isStreaming ? 'streaming-cursor' : ''}`}
        dangerouslySetInnerHTML={{
          __html: (entry.content || '')
            .replace(/\*([^*]+)\*/g, '<em>$1</em>')
        }}
      />
      {!entry.content && entry.isStreaming && (
        <span className="text-gold-500 animate-pulse">▊</span>
      )}
    </motion.div>
  )
}

// ── Main view ────────────────────────────────────────────────
export default function CompanionView() {
  const { campaignId } = useParams<{ campaignId: string }>()
  const navigate = useNavigate()

  const {
    activeCampaign,
    loadCampaign,
    addNarrativeEntry,
    updateNarrativeEntry,
    setGenerating,
    isGenerating,
    setShowCharacterCard,
    setSelectedCharacter,
    showCharacterCard,
    selectedCharacterId,
    addMemoryEvent,
    updateLongTermSummary,
    saveCampaign,
  } = useStore()

  const [text, setText] = useState('')
  const [hasOpened, setHasOpened] = useState(false)
  const isInitializing = useRef(false)
  // Seed exchangeCount from the existing log so it survives remounts
  const exchangeCount = useRef(0)
  const bottomRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const userScrolled = useRef(false)

  useEffect(() => {
    if (!activeCampaign && campaignId) loadCampaign(campaignId)
  }, [campaignId])

  // Seed exchangeCount from persisted log so memory/compression triggers correctly on remount
  useEffect(() => {
    if (activeCampaign) {
      exchangeCount.current = activeCampaign.narrativeLog.filter(e => e.type === 'player_input').length
    }
  }, [activeCampaign?.id])

  useEffect(() => {
    if (
      activeCampaign &&
      activeCampaign.mode === 'companion' &&
      activeCampaign.narrativeLog.length === 0 &&
      !hasOpened &&
      !isInitializing.current &&
      Date.now() - activeCampaign.createdAt < 10000
    ) {
      isInitializing.current = true
      setHasOpened(true)
      handleGenerateGreeting()
    }
  }, [activeCampaign])

  useEffect(() => {
    if (!userScrolled.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [activeCampaign?.narrativeLog.length])

  const handleScroll = () => {
    if (!containerRef.current) return
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current
    userScrolled.current = scrollHeight - scrollTop - clientHeight > 80
  }

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`
    }
  }, [text])

  const handleGenerateGreeting = async () => {
    if (!activeCampaign || isGenerating) return
    const companion = activeCampaign.characters[0]
    if (!companion) return

    setGenerating(true)
    const entryId = uuidv4()

    addNarrativeEntry({
      id: entryId,
      type: 'narration',
      speakerId: companion.id,
      speakerName: companion.name,
      content: '',
      timestamp: Date.now(),
      isStreaming: true,
    })

    let accumulated = ''
    try {
      const greetingTrigger = activeCampaign.storySeed
        ? `[The scene opens. ${activeCampaign.storySeed}. You notice the person and it feels like the right moment to say something first.]`
        : `[The conversation is beginning. This is your first meeting, or they've just arrived. Open naturally — say something to start the moment.]`

      await generateCompanionResponse(activeCampaign, greetingTrigger, (chunk) => {
        accumulated += chunk
        updateNarrativeEntry(entryId, { content: accumulated, isStreaming: true })
      })

      updateNarrativeEntry(entryId, { content: accumulated, isStreaming: false })
    } catch {
      updateNarrativeEntry(entryId, {
        content: `*The silence holds. Something seems to be preventing the connection — check your AI server at ${activeCampaign.aiConfig.endpoint}.*`,
        isStreaming: false,
      })
    } finally {
      setGenerating(false)
    }
  }

  const handleSend = async () => {
    if (!text.trim() || isGenerating || !activeCampaign) return
    const companion = activeCampaign.characters[0]
    if (!companion) return

    const userText = text.trim()
    setText('')
    userScrolled.current = false

    addNarrativeEntry({
      id: uuidv4(),
      type: 'player_input',
      content: userText,
      timestamp: Date.now(),
    })

    setGenerating(true)
    const entryId = uuidv4()

    addNarrativeEntry({
      id: entryId,
      type: 'narration',
      speakerId: companion.id,
      speakerName: companion.name,
      content: '',
      timestamp: Date.now(),
      isStreaming: true,
    })

    let accumulated = ''
    try {
      await generateCompanionResponse(activeCampaign, userText, (chunk) => {
        accumulated += chunk
        updateNarrativeEntry(entryId, { content: accumulated, isStreaming: true })
      })

      updateNarrativeEntry(entryId, { content: accumulated, isStreaming: false })

      // Always read fresh store state after await — companion object from closure is stale
      const freshCampaign = useStore.getState().activeCampaign
      const freshCompanion = freshCampaign?.characters[0]
      if (!freshCompanion || !freshCampaign) return

      exchangeCount.current += 1

      if (exchangeCount.current % 5 === 0 && accumulated) {
        const memEvent: MemoryEvent = {
          id: uuidv4(),
          timestamp: Date.now(),
          sessionNumber: freshCampaign.worldState.sessionNumber,
          description: `"${userText.slice(0, 80)}${userText.length > 80 ? '...' : ''}" — ${freshCompanion.name}: "${accumulated.slice(0, 80)}${accumulated.length > 80 ? '...' : ''}"`,
          emotional_weight: detectEmotionalWeight(userText, accumulated),
          tags: detectTags(userText, accumulated),
          involvedCharacters: [freshCompanion.id],
          location: freshCampaign.worldState.currentLocation,
        }
        addMemoryEvent(freshCompanion.id, memEvent)
      }

      // Relationship drift — use fresh companion memory to avoid overwriting concurrent updates
      const hasWarmth = /\b(laugh|smile|warmth|trust|glad|happy|care|love|friend|together|grateful)\b/i.test(accumulated)
      const hasTension = /\b(angry|hurt|betray|lie|cold|distant|afraid|leave|alone)\b/i.test(accumulated)
      if (hasWarmth || hasTension) {
        const { updateCharacter } = useStore.getState()
        const affDelta = hasWarmth ? 2 : -1
        const trustDelta = hasWarmth ? 1 : -2
        const existingIdx = freshCompanion.memory.relationships.findIndex(r => r.characterName === 'You')
        if (existingIdx >= 0) {
          const updatedRels = [...freshCompanion.memory.relationships]
          updatedRels[existingIdx] = {
            ...updatedRels[existingIdx],
            affection: Math.max(-100, Math.min(100, updatedRels[existingIdx].affection + affDelta)),
            trust: Math.max(-100, Math.min(100, updatedRels[existingIdx].trust + trustDelta)),
          }
          updateCharacter(freshCompanion.id, { memory: { ...freshCompanion.memory, relationships: updatedRels } })
        } else {
          updateCharacter(freshCompanion.id, {
            memory: {
              ...freshCompanion.memory,
              relationships: [...freshCompanion.memory.relationships, {
                characterId: 'player',
                characterName: 'You',
                trust: 10 + trustDelta,
                fear: 0,
                affection: 10 + affDelta,
                rivalry: 0,
                notes: 'The person I speak with.',
                history: ['First meeting.'],
              }],
            },
          })
        }
      }

      // Memory compression every 20 exchanges
      if (exchangeCount.current % 20 === 0) {
        const summary = await compressCharacterMemory(freshCompanion, freshCampaign.aiConfig)
        updateLongTermSummary(freshCompanion.id, summary)
      }

      saveCampaign()
    } catch {
      updateNarrativeEntry(entryId, { content: `*A strange silence falls...*`, isStreaming: false })
    } finally {
      setGenerating(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleShowCard = () => {
    const companion = activeCampaign?.characters[0]
    if (!companion) return
    setSelectedCharacter(companion.id)
    setShowCharacterCard(true)
  }

  if (!activeCampaign) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-stone-950">
        <div className="text-center space-y-4">
          <div className="w-8 h-8 border-2 border-gold-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="font-heading text-gold-600 text-sm tracking-widest">Loading...</p>
        </div>
      </div>
    )
  }

  const companion = activeCampaign.characters[0]
  const log = activeCampaign.narrativeLog.filter(e => e.type !== 'system')

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-stone-950 relative">
      {/* Ambient background — same as GameView */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: `
          radial-gradient(ellipse at 0% 100%, rgba(180,83,9,0.06) 0%, transparent 40%),
          radial-gradient(ellipse at 100% 0%, rgba(124,58,237,0.04) 0%, transparent 40%)
        `
      }} />

      {/* Top Bar — matches GameView TopBar style */}
      <div className="relative z-10 flex items-center gap-3 px-5 py-3 border-b border-stone-800/60 flex-shrink-0"
        style={{ background: 'rgba(13,11,9,0.8)' }}
      >
        <button
          className="btn-secondary flex items-center gap-2 text-xs py-2 px-3"
          onClick={() => navigate('/')}
        >
          <ArrowLeft size={13} />
          Back
        </button>

        {/* Companion nameplate — clickable to open card */}
        <button
          className="flex items-center gap-3 flex-1 text-left px-3 py-1.5 rounded border border-transparent hover:border-stone-700 transition-colors"
          onClick={handleShowCard}
          title="View character card"
        >
          <div className="w-8 h-8 rounded border border-stone-700 bg-stone-900 flex items-center justify-center overflow-hidden flex-shrink-0">
            {companion?.portraitUrl
              ? <img src={companion.portraitUrl} className="w-full h-full object-cover" />
              : <User size={14} className="text-stone-500" />}
          </div>
          <div>
            <p className="font-heading text-parchment-100 text-sm leading-none">{companion?.name || 'Companion'}</p>
            {companion?.occupation && (
              <p className="font-body text-xs text-stone-500 mt-0.5">{companion.occupation}</p>
            )}
          </div>
        </button>

        <button className="btn-secondary flex items-center gap-2 text-xs py-2 px-3" onClick={openSettings}>
          <Settings size={13} />
          Settings
        </button>
      </div>

      {/* Narrative log — same scrolling container as NarrativePanel */}
      <div
        ref={containerRef}
        className="relative z-10 flex-1 overflow-y-auto"
        onScroll={handleScroll}
        style={{ background: 'linear-gradient(to bottom, #0d0b09 0%, #0f0d0a 100%)' }}
      >
        <div className="px-4 pt-6 pb-2 text-center">
          <div className="ornate-divider"><span>{companion?.name ?? 'Companion'}</span></div>
        </div>

        {log.length === 0 && !isGenerating && (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 opacity-40 py-20">
            <User size={40} className="text-gold-600" />
            <p className="font-heading text-gold-600 text-sm tracking-wide">The conversation awaits...</p>
            <div className="flex gap-1">
              {[0, 150, 300].map(d => (
                <div key={d} className="w-1.5 h-1.5 bg-gold-600 rounded-full animate-bounce" style={{ animationDelay: `${d}ms` }} />
              ))}
            </div>
          </div>
        )}

        <div className="space-y-1 pb-4">
          <AnimatePresence initial={false}>
            {log.map(entry => (
              <CompanionEntry
                key={entry.id}
                entry={entry}
                companionName={companion?.name ?? 'Companion'}
                isPlayer={entry.type === 'player_input'}
              />
            ))}
          </AnimatePresence>
        </div>

        {/* Generating indicator — same style as NarrativePanel */}
        {isGenerating && log[log.length - 1]?.isStreaming === false && (
          <div className="flex items-center gap-2 px-4 py-3 text-gold-600">
            <div className="flex gap-1">
              {[0, 150, 300].map(d => (
                <div key={d} className="w-1.5 h-1.5 bg-gold-600 rounded-full animate-bounce" style={{ animationDelay: `${d}ms` }} />
              ))}
            </div>
            <span className="font-body text-xs italic">{companion?.name ?? 'Companion'} is thinking...</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input bar — same structure as PlayerInputBar */}
      <div
        className="relative z-10 border-t border-stone-800/60 px-4 py-3 flex-shrink-0"
        style={{ background: 'linear-gradient(to top, #0f0d0a, #0d0b09)' }}
      >
        <div className="flex gap-3 items-end">
          <div className="flex-1">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Say something to ${companion?.name || 'them'}...`}
              disabled={isGenerating}
              className="chronicle-input resize-none text-sm leading-relaxed"
              style={{ minHeight: 42, maxHeight: 140 }}
            />
          </div>
          <button
            className="btn-primary flex items-center gap-2 text-xs py-3 px-5 flex-shrink-0"
            onClick={handleSend}
            disabled={isGenerating || !text.trim()}
          >
            {isGenerating
              ? <div className="w-3.5 h-3.5 border border-stone-900 border-t-transparent rounded-full animate-spin" />
              : <Send size={13} />
            }
            Say
          </button>
        </div>
        <div className="flex items-center justify-between mt-1.5">
          <p className="font-body text-xs text-stone-700 italic">
            Enter to send · Shift+Enter for new line · Click their name above to view their card
          </p>
          {isGenerating && (
            <div className="flex items-center gap-1.5 text-xs text-gold-600">
              <div className="flex gap-0.5">
                {[0, 1, 2].map(i => (
                  <div key={i} className="w-1 h-1 bg-gold-600 rounded-full animate-bounce" style={{ animationDelay: `${i * 150}ms` }} />
                ))}
              </div>
              <span className="font-body">Writing...</span>
            </div>
          )}
        </div>
      </div>

      {/* Character Card Modal */}
      <AnimatePresence>
        {showCharacterCard && selectedCharacterId && (
          <CharacterCardModal characterId={selectedCharacterId} />
        )}
      </AnimatePresence>
    </div>
  )
}

function detectEmotionalWeight(userMsg: string, reply: string): number {
  const combined = (userMsg + ' ' + reply).toLowerCase()
  const matches = combined.match(/\b(love|hate|afraid|die|kill|secret|truth|betray|never|always|please|sorry|forgive|cry|tears|heart|soul|alone)\b/g)?.length ?? 0
  return Math.min(10, Math.max(1, 3 + matches * 1.5))
}

function detectTags(userMsg: string, reply: string): string[] {
  const combined = (userMsg + ' ' + reply).toLowerCase()
  const tags: string[] = []
  if (/\b(fight|attack|danger|threat|weapon|blood|wound)\b/.test(combined)) tags.push('conflict')
  if (/\b(secret|truth|reveal|confess|admit|honest)\b/.test(combined)) tags.push('revelation')
  if (/\b(laugh|joke|funny|tease|play|smile)\b/.test(combined)) tags.push('levity')
  if (/\b(sad|cry|hurt|pain|loss|grief|mourn)\b/.test(combined)) tags.push('emotional')
  if (/\b(love|care|trust|bond|together|close|friend)\b/.test(combined)) tags.push('bonding')
  return tags.length > 0 ? tags : ['conversation']
}
