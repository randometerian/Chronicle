import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useStore } from '../../store/useStore'
import NarrativePanel from './NarrativePanel'
import CharacterPanel from './CharacterPanel'
import WorldPanel from './WorldPanel'
import RollGate from './RollGate'
import CharacterCardModal from '../CharacterCard/CharacterCardModal'
import { openSettings } from "../Shared/SettingsModal"
import TopBar from './TopBar'
import PlayerInputBar from './PlayerInputBar'
import GenerationBar from './GenerationBar'
import { generateNextScene, buildRollRequest } from '../../utils/aiEngine'
import { createBlankCharacter } from '../../store/useStore'
import { v4 as uuidv4 } from 'uuid'
import type { NarrativeEntry, RollRequest } from '../../types'

export default function GameView() {
  const { campaignId } = useParams<{ campaignId: string }>()
  const navigate = useNavigate()

  const {
    activeCampaign,
    loadCampaign,
    addNarrativeEntry,
    updateNarrativeEntry,
    setPendingRoll,
    setGenerating,
    isGenerating,
    pendingRoll,
    showCharacterCard,
    selectedCharacterId,
  } = useStore()

  const [hasStarted, setHasStarted] = useState(false)
  const isInitializing = useRef(false)
  // Tracks the raw accumulated stream content for the progress bar
  const [streamingContent, setStreamingContent] = useState('')

  // Load campaign if not already loaded
  useEffect(() => {
    if (!activeCampaign && campaignId) {
      loadCampaign(campaignId)
    }
  }, [campaignId])

  // Auto-start: generate opening scene ONLY for brand new campaigns (never loaded before)
  // We detect "new" by checking: log is empty AND campaign was created very recently (within 10s)
  // This prevents re-generation when navigating back to an existing campaign that briefly
  // shows an empty log state while loading from disk
  useEffect(() => {
    if (
      activeCampaign &&
      activeCampaign.narrativeLog.length === 0 &&
      !hasStarted &&
      !isInitializing.current &&
      Date.now() - activeCampaign.createdAt < 10000  // only if created within last 10 seconds
    ) {
      isInitializing.current = true
      setHasStarted(true)
      handleGenerateScene(null)
    }
  }, [activeCampaign])

  const handleGenerateScene = async (playerInput: string | null) => {
    if (!activeCampaign || isGenerating) return

    setGenerating(true)
    setStreamingContent('')

    // Create a streaming entry
    const entryId = uuidv4()
    const streamingEntry: NarrativeEntry = {
      id: entryId,
      type: 'narration',
      content: '',
      timestamp: Date.now(),
      isStreaming: true,
    }
    addNarrativeEntry(streamingEntry)

    let accumulated = ''

    try {
      const response = await generateNextScene(
        activeCampaign,
        playerInput,
        (chunk) => {
          accumulated += chunk
          // Feed raw accumulated to the progress bar (includes ROLL_REQUEST tokens)
          setStreamingContent(accumulated)
          // Strip roll request block from live display so it never flashes on screen
          const display = accumulated.replace(/\[ROLL_REQUEST\][\s\S]*?\[\/ROLL_REQUEST\]/g, '').replace(/\[NPC_REGISTER\][\s\S]*?(\[\/NPC_REGISTER\]|$)/g, '').trimEnd()
          updateNarrativeEntry(entryId, {
            content: display,
            isStreaming: true,
          })
        }
      )

      // Finalize — prefer the fully-processed response content, fall back to stripped accumulated
      const finalContent = response.content || accumulated.replace(/\[ROLL_REQUEST\][\s\S]*?\[\/ROLL_REQUEST\]/g, '').replace(/\[NPC_REGISTER\][\s\S]*?\[\/NPC_REGISTER\]/g, '').trimEnd()
      updateNarrativeEntry(entryId, {
        content: finalContent,
        isStreaming: false,
      })

      // If there's a roll request, set it as pending
      if (response.rollRequest) {
        const campaign = useStore.getState().activeCampaign
        if (!campaign) return

        const char = campaign.characters.find(
          c => c.name.toLowerCase() === response.rollRequest!.characterName.toLowerCase()
        ) ?? campaign.characters[0]

        if (char) {
          const rollReq = buildRollRequest(
            response.rollRequest,
            char.id,
            campaign.worldState.sessionNumber
          )
          setPendingRoll(rollReq)

          // Add a roll request narrative entry
          addNarrativeEntry({
            id: uuidv4(),
            type: 'roll_request',
            speakerId: char.id,
            speakerName: char.name,
            content: `${char.name} attempts to ${response.rollRequest.action}`,
            rollRequest: rollReq,
            timestamp: Date.now(),
          })
        }
      }

      // Auto-register new NPCs from the AI response
      if (response.npcRegistrations && response.npcRegistrations.length > 0) {
        const campaign = useStore.getState().activeCampaign
        if (campaign) {
          const { addCharacter } = useStore.getState()
          for (const reg of response.npcRegistrations) {
            if (!reg.name) continue
            // Don't duplicate — check if already exists by name
            const exists = campaign.characters.some(
              c => c.name.toLowerCase() === reg.name.toLowerCase()
            )
            if (exists) continue

            const npc = createBlankCharacter({
              name: reg.name,
              occupation: reg.occupation,
              factions: reg.faction && reg.faction !== 'None' ? [reg.faction] : [],
              appearance: reg.appearance,
              npcTier: reg.tier,
              firstEncounter: reg.disposition
                ? `Met during session ${campaign.worldState.sessionNumber}. Initial disposition: ${reg.disposition}`
                : `Met during session ${campaign.worldState.sessionNumber}`,
              isPlayerCharacter: false,
              isMainCharacter: false,
            })
            addCharacter(npc)

            // Add a subtle system note to the narrative log
            addNarrativeEntry({
              id: uuidv4(),
              type: 'system',
              content: `NPC card created: ${reg.name}${reg.occupation ? ` — ${reg.occupation}` : ''}`,
              timestamp: Date.now(),
            })
          }
        }
      }
    } catch (err) {
      updateNarrativeEntry(entryId, {
        content: `[Connection error — make sure your AI server is running at ${activeCampaign.aiConfig.endpoint}]`,
        isStreaming: false,
        type: 'system',
      })
    }

    setGenerating(false)
    setStreamingContent('')
  }

  const handlePlayerInput = async (text: string) => {
    if (!text.trim()) return

    // Add player entry to log
    addNarrativeEntry({
      id: uuidv4(),
      type: 'player_input',
      content: text,
      timestamp: Date.now(),
    })

    await handleGenerateScene(text)
  }

  if (!activeCampaign) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-stone-950">
        <div className="text-center space-y-4">
          <div className="w-8 h-8 border-2 border-gold-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="font-heading text-gold-600 text-sm tracking-widest">Loading Campaign...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-stone-950 relative">
      {/* Ambient background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `
            radial-gradient(ellipse at 0% 100%, rgba(180,83,9,0.06) 0%, transparent 40%),
            radial-gradient(ellipse at 100% 0%, rgba(124,58,237,0.04) 0%, transparent 40%)
          `,
        }}
      />

      {/* Top Bar */}
      <TopBar campaign={activeCampaign} onBack={() => navigate('/')} />

      {/* Main 3-panel layout */}
      <div className="flex flex-1 overflow-hidden relative z-10">
        {/* LEFT — Character Panel */}
        <div className="w-64 flex-shrink-0 border-r border-stone-800/60 overflow-y-auto">
          <CharacterPanel
            characters={activeCampaign.characters}
            worldState={activeCampaign.worldState}
          />
        </div>

        {/* CENTER — Narrative Feed + Input */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <NarrativePanel
            log={activeCampaign.narrativeLog}
            characters={activeCampaign.characters}
            isGenerating={isGenerating}
          />
          <GenerationBar streamingContent={streamingContent} />
          <PlayerInputBar
            mode={activeCampaign.mode}
            isGenerating={isGenerating}
            hasPendingRoll={!!pendingRoll}
            onSubmit={handlePlayerInput}
            onContinue={() => handleGenerateScene(null)}
          />
        </div>

        {/* RIGHT — World Panel */}
        <div className="w-64 flex-shrink-0 border-l border-stone-800/60 overflow-y-auto">
          <WorldPanel
            worldState={activeCampaign.worldState}
            sessionNumber={activeCampaign.sessionNumber}
          />
        </div>
      </div>

      {/* Roll Gate Overlay */}
      <AnimatePresence>
        {pendingRoll && (
          <RollGate
            rollRequest={pendingRoll}
            campaign={activeCampaign}
            onResolved={() => handleGenerateScene(null)}
          />
        )}
      </AnimatePresence>

      {/* Character Card Modal */}
      <AnimatePresence>
        {showCharacterCard && selectedCharacterId && (
          <CharacterCardModal
            characterId={selectedCharacterId}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
