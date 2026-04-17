/**
 * DevPanel — Developer/Debug overlay for testing every subsystem.
 * Open with Ctrl+Shift+D (or Cmd+Shift+D on Mac).
 *
 * Sections:
 *  1. Store State — inspect live Zustand state
 *  2. Campaign — create/load/save/delete test campaigns
 *  3. Characters — add/update/remove test characters
 *  4. Narrative Log — inject every entry type
 *  5. Roll System — trigger roll requests, test all outcomes
 *  6. Memory — add memory events, test compression prompt
 *  7. World State — mutate world fields live
 *  8. AI Engine — call each AI function with mock or real AI
 *  9. IPC / Electron — test every main-process handler
 * 10. UI State — toggle modals, generating flag, errors
 */

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, ChevronDown, ChevronRight, CheckCircle, XCircle, Loader, Copy } from 'lucide-react'
import { useStore, createBlankCharacter } from '../../store/useStore'
import {
  generateNextScene,
  resolveRollConsequence,
  generateStorySeed,
  generateCharacterBackstory,
  compressCharacterMemory,
  determineOutcome,
  buildRollRequest,
} from '../../utils/aiEngine'
import { v4 as uuidv4 } from 'uuid'
import type {
  NarrativeEntry, RollRequest, RollResult, RollOutcome,
  MemoryEvent, Character, Campaign,
} from '../../types'

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

type ResultState = { status: 'idle' | 'running' | 'ok' | 'err'; msg: string }

function useResult(): [ResultState, (fn: () => Promise<string>) => void] {
  const [state, setState] = useState<ResultState>({ status: 'idle', msg: '' })
  const run = useCallback(async (fn: () => Promise<string>) => {
    setState({ status: 'running', msg: '...' })
    try {
      const msg = await fn()
      setState({ status: 'ok', msg })
    } catch (e: any) {
      setState({ status: 'err', msg: String(e?.message ?? e) })
    }
  }, [])
  return [state, run]
}

function ResultBadge({ r }: { r: ResultState }) {
  if (r.status === 'idle') return null
  if (r.status === 'running') return <span className="dev-result running"><Loader size={10} className="animate-spin" /> Running…</span>
  if (r.status === 'ok') return <span className="dev-result ok"><CheckCircle size={10} /> {r.msg}</span>
  return <span className="dev-result err"><XCircle size={10} /> {r.msg}</span>
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="dev-section">
      <button className="dev-section-header" onClick={() => setOpen(v => !v)}>
        {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
        {title}
      </button>
      {open && <div className="dev-section-body">{children}</div>}
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="dev-row">
      <span className="dev-label">{label}</span>
      <div className="dev-controls">{children}</div>
    </div>
  )
}

function Btn({ onClick, children, danger }: { onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return (
    <button
      className={`dev-btn ${danger ? 'dev-btn-danger' : ''}`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

// ─────────────────────────────────────────────────────────────
// Section 1 — Store State Inspector
// ─────────────────────────────────────────────────────────────

function StoreInspector() {
  const store = useStore()
  const [copied, setCopied] = useState(false)

  const snapshot = {
    activeCampaignId: store.activeCampaign?.id ?? null,
    activeCampaignTitle: store.activeCampaign?.title ?? null,
    characterCount: store.activeCampaign?.characters.length ?? 0,
    narrativeLogLength: store.activeCampaign?.narrativeLog.length ?? 0,
    rollHistoryLength: store.activeCampaign?.rollHistory.length ?? 0,
    campaignListCount: store.campaignList.length,
    isGenerating: store.isGenerating,
    pendingRoll: store.pendingRoll ? `${store.pendingRoll.triggeringCharacterName} — ${store.pendingRoll.action}` : null,
    isAiConnected: store.isAiConnected,
    error: store.error,
    selectedCharacterId: store.selectedCharacterId,
    showCharacterCard: store.showCharacterCard,
    aiEndpoint: store.aiConfig.endpoint,
    aiModel: store.aiConfig.model,
    temperature: store.aiConfig.temperature,
  }

  const copy = () => {
    navigator.clipboard.writeText(JSON.stringify(snapshot, null, 2))
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="dev-label">Live snapshot</span>
        <button className="dev-btn" onClick={copy}>
          <Copy size={10} /> {copied ? 'Copied!' : 'Copy JSON'}
        </button>
      </div>
      <pre className="dev-pre">{JSON.stringify(snapshot, null, 2)}</pre>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// Section 2 — Campaign
// ─────────────────────────────────────────────────────────────

function CampaignSection() {
  const { createCampaign, loadCampaignList, saveCampaign, deleteCampaign, activeCampaign, campaignList } = useStore()
  const [r, run] = useResult()

  return (
    <>
      <Row label="Create test campaign">
        <Btn onClick={() => run(async () => {
          await createCampaign('TEST Campaign ' + Date.now(), 'fully_automated', 'A test story seed for debugging.')
          return 'Created'
        })}>Create</Btn>
        <ResultBadge r={r} />
      </Row>
      <Row label="Reload campaign list">
        <Btn onClick={() => run(async () => { await loadCampaignList(); return `${useStore.getState().campaignList.length} campaigns` })}>
          Reload
        </Btn>
        <ResultBadge r={r} />
      </Row>
      <Row label="Save active campaign">
        <Btn onClick={() => run(async () => {
          if (!activeCampaign) throw new Error('No active campaign')
          await saveCampaign()
          return 'Saved'
        })}>Save</Btn>
        <ResultBadge r={r} />
      </Row>
      <Row label="Delete active campaign">
        <Btn danger onClick={() => run(async () => {
          if (!activeCampaign) throw new Error('No active campaign')
          await deleteCampaign(activeCampaign.id)
          return 'Deleted'
        })}>Delete Active</Btn>
        <ResultBadge r={r} />
      </Row>
      {campaignList.length > 0 && (
        <div className="dev-info">
          {campaignList.map(c => (
            <div key={c.id} className="dev-list-item">
              <span className="text-gold-400">{c.title}</span>
              <span className="text-stone-500">{c.mode} · {c.characterCount} chars</span>
            </div>
          ))}
        </div>
      )}
    </>
  )
}

// ─────────────────────────────────────────────────────────────
// Section 3 — Characters
// ─────────────────────────────────────────────────────────────

function CharactersSection() {
  const { addCharacter, updateCharacter, removeCharacter, activeCampaign } = useStore()
  const [r, run] = useResult()
  const [lastCharId, setLastCharId] = useState<string | null>(null)

  const chars = activeCampaign?.characters ?? []

  const addTest = () => run(async () => {
    if (!activeCampaign) throw new Error('No active campaign')
    const char = createBlankCharacter({
      name: 'TestChar_' + Math.floor(Math.random() * 1000),
      race: 'Elf',
      class: 'Wizard',
      level: 5,
      isPlayerCharacter: false,
      abilityScores: { strength: 8, dexterity: 14, constitution: 12, intelligence: 18, wisdom: 13, charisma: 10 },
      hp: { current: 28, max: 28, temp: 0 },
      ac: 13,
      backstory: 'A test character added by DevPanel.',
      memory: {
        recentEvents: [],
        longTermSummary: '',
        sessionSummaries: [],
        relationships: [],
        activeGoals: ['Find the artifact'],
        completedGoals: [],
        secrets: ['Is actually a dragon in disguise'],
        fears: ['Fire'],
        desires: ['Forbidden knowledge'],
      },
    })
    setLastCharId(char.id)
    addCharacter(char)
    return `Added: ${char.name} (${char.id.slice(0, 8)})`
  })

  const updateFirst = () => run(async () => {
    if (!chars[0]) throw new Error('No characters')
    updateCharacter(chars[0].id, { hp: { current: 1, max: chars[0].hp.max, temp: 0 }, conditions: ['Poisoned'] })
    return `Updated ${chars[0].name}: HP→1, Poisoned`
  })

  const healAll = () => run(async () => {
    if (!chars.length) throw new Error('No characters')
    chars.forEach(c => updateCharacter(c.id, { hp: { current: c.hp.max, max: c.hp.max, temp: 0 }, conditions: [] }))
    return `Healed ${chars.length} characters`
  })

  const removeLast = () => run(async () => {
    const target = lastCharId ? chars.find(c => c.id === lastCharId) : chars[chars.length - 1]
    if (!target) throw new Error('No character to remove')
    removeCharacter(target.id)
    setLastCharId(null)
    return `Removed: ${target.name}`
  })

  return (
    <>
      <Row label={`Characters (${chars.length})`}>
        <Btn onClick={addTest}>Add Test Char</Btn>
        <Btn onClick={updateFirst}>Wound First</Btn>
        <Btn onClick={healAll}>Heal All</Btn>
        <Btn danger onClick={removeLast}>Remove Last</Btn>
      </Row>
      <ResultBadge r={r} />
      {chars.length > 0 && (
        <div className="dev-info mt-2">
          {chars.map(c => (
            <div key={c.id} className="dev-list-item">
              <span className="text-parchment-200">{c.name}</span>
              <span className="text-stone-500">{c.race} {c.class} L{c.level} · HP {c.hp.current}/{c.hp.max}</span>
            </div>
          ))}
        </div>
      )}
    </>
  )
}

// ─────────────────────────────────────────────────────────────
// Section 4 — Narrative Log
// ─────────────────────────────────────────────────────────────

function NarrativeSection() {
  const { addNarrativeEntry, activeCampaign } = useStore()
  const [r, run] = useResult()

  const inject = (type: NarrativeEntry['type'], content: string, extra: Partial<NarrativeEntry> = {}) =>
    run(async () => {
      if (!activeCampaign) throw new Error('No active campaign')
      addNarrativeEntry({ id: uuidv4(), type, content, timestamp: Date.now(), ...extra })
      return `Injected ${type}`
    })

  const sampleChar = activeCampaign?.characters[0]

  return (
    <>
      <Row label="Narration">
        <Btn onClick={() => inject('narration', 'The torchlight flickers as shadows dance across ancient stone walls. Something moves in the darkness.')}>
          Add Narration
        </Btn>
      </Row>
      <Row label="Dialogue">
        <Btn onClick={() => inject('dialogue', 'I told you we should have taken the eastern road!', {
          speakerId: sampleChar?.id,
          speakerName: sampleChar?.name ?? 'Unknown',
        })}>
          Add Dialogue
        </Btn>
      </Row>
      <Row label="Action">
        <Btn onClick={() => inject('action', 'draws their blade and steps into a defensive stance', {
          speakerId: sampleChar?.id,
          speakerName: sampleChar?.name ?? 'Unknown',
        })}>
          Add Action
        </Btn>
      </Row>
      <Row label="Player Input">
        <Btn onClick={() => inject('player_input', 'The party searches the room carefully for any hidden compartments or traps.')}>
          Add Player Input
        </Btn>
      </Row>
      <Row label="Roll Request">
        <Btn onClick={() => inject('roll_request', `${sampleChar?.name ?? 'Unknown'} attempts to pick the lock`, {
          speakerId: sampleChar?.id,
          speakerName: sampleChar?.name ?? 'Unknown',
        })}>
          Add Roll Request
        </Btn>
      </Row>
      <Row label="Roll Result">
        <Btn onClick={() => inject('roll_result', 'With trembling hands, the rogue coaxes the final tumbler into place. The lock clicks open.')}>
          Add Roll Result
        </Btn>
      </Row>
      <Row label="System Message">
        <Btn onClick={() => inject('system', '[Connection error — test system message from DevPanel]')}>
          Add System Msg
        </Btn>
      </Row>
      <Row label="Streaming entry">
        <Btn onClick={() => run(async () => {
          if (!activeCampaign) throw new Error('No active campaign')
          const { updateNarrativeEntry } = useStore.getState()
          const id = uuidv4()
          addNarrativeEntry({ id, type: 'narration', content: '', timestamp: Date.now(), isStreaming: true })
          const text = 'This text streams in word by word to simulate live AI generation...'
          const words = text.split(' ')
          for (let i = 0; i < words.length; i++) {
            await new Promise(r => setTimeout(r, 120))
            updateNarrativeEntry(id, { content: words.slice(0, i + 1).join(' '), isStreaming: i < words.length - 1 })
          }
          return 'Streaming complete'
        })}>
          Simulate Stream
        </Btn>
      </Row>
      <ResultBadge r={r} />
    </>
  )
}

// ─────────────────────────────────────────────────────────────
// Section 5 — Roll System
// ─────────────────────────────────────────────────────────────

function RollSection() {
  const { setPendingRoll, activeCampaign } = useStore()
  const [r, run] = useResult()
  const [manualRoll, setManualRoll] = useState(10)
  const [manualDC, setManualDC] = useState(15)

  const triggerRoll = (override?: Partial<RollRequest>) => run(async () => {
    if (!activeCampaign) throw new Error('No active campaign')
    const char = activeCampaign.characters[0]
    const req: RollRequest = {
      id: uuidv4(),
      triggeringCharacterId: char?.id ?? 'test-id',
      triggeringCharacterName: char?.name ?? 'Test Character',
      action: 'pick the ancient lock',
      skill: 'sleightOfHand',
      dc: manualDC,
      diceType: 'd20',
      context: 'A rusted iron door stands between the party and escape. Every second counts.',
      timestamp: Date.now(),
      ...override,
    }
    setPendingRoll(req)
    return `Pending roll set (DC ${req.dc})`
  })

  const outcomes: RollOutcome[] = ['critical_fail', 'fail', 'partial', 'success', 'critical_success']

  return (
    <>
      <Row label="Trigger roll (uses first char)">
        <div className="flex items-center gap-2">
          <label className="text-stone-500 text-xs">DC</label>
          <input
            type="number" min={1} max={30} value={manualDC}
            onChange={e => setManualDC(parseInt(e.target.value) || 15)}
            className="dev-input w-12"
          />
        </div>
        <Btn onClick={() => triggerRoll()}>Trigger Roll</Btn>
      </Row>
      <Row label="Test outcome calculation">
        <div className="flex items-center gap-2">
          <label className="text-stone-500 text-xs">Roll</label>
          <input
            type="number" min={1} max={20} value={manualRoll}
            onChange={e => setManualRoll(parseInt(e.target.value) || 1)}
            className="dev-input w-12"
          />
          <label className="text-stone-500 text-xs">vs DC</label>
          <input
            type="number" min={1} max={30} value={manualDC}
            onChange={e => setManualDC(parseInt(e.target.value) || 15)}
            className="dev-input w-12"
          />
        </div>
        <Btn onClick={() => run(async () => {
          const outcome = determineOutcome(manualRoll, 0, manualDC)
          return `Roll ${manualRoll} vs DC ${manualDC} → ${outcome}`
        })}>
          Check
        </Btn>
      </Row>
      <div className="dev-label mb-1 mt-2">All outcome types (for visual testing):</div>
      <div className="flex flex-wrap gap-1">
        {outcomes.map(o => (
          <button
            key={o}
            className="dev-btn"
            onClick={() => run(async () => {
              if (!activeCampaign) throw new Error('No active campaign')
              const char = activeCampaign.characters[0]
              const req: RollRequest = {
                id: uuidv4(),
                triggeringCharacterId: char?.id ?? 'test',
                triggeringCharacterName: char?.name ?? 'Tester',
                action: `test action (${o})`,
                dc: manualDC,
                diceType: 'd20',
                context: `Testing outcome: ${o}`,
                timestamp: Date.now(),
              }
              setPendingRoll(req)
              return `Roll gate open → ${o}`
            })}
          >
            {o.replace('_', ' ')}
          </button>
        ))}
      </div>
      <ResultBadge r={r} />
    </>
  )
}

// ─────────────────────────────────────────────────────────────
// Section 6 — Memory
// ─────────────────────────────────────────────────────────────

function MemorySection() {
  const { addMemoryEvent, updateLongTermSummary, activeCampaign, aiConfig } = useStore()
  const [r, run] = useResult()

  const char = activeCampaign?.characters[0]

  const addEvent = () => run(async () => {
    if (!char) throw new Error('No character in active campaign')
    const event: MemoryEvent = {
      id: uuidv4(),
      timestamp: Date.now(),
      sessionNumber: activeCampaign!.sessionNumber,
      description: 'Defeated a goblin ambush and found a strange amulet in the wreckage.',
      emotional_weight: 7,
      tags: ['combat', 'discovery'],
      involvedCharacters: [char.id],
      location: activeCampaign!.worldState.currentLocation,
    }
    addMemoryEvent(char.id, event)
    return `Memory event added to ${char.name}`
  })

  const fillEvents = () => run(async () => {
    if (!char) throw new Error('No character in active campaign')
    const descriptions = [
      'Spoke with the mysterious traveler at the crossroads.',
      'Survived a trap in the crypt — barely.',
      'Discovered a secret passage behind the tapestry.',
      'Lost a comrade to the shadow beast.',
      'Earned the trust of the village elder.',
    ]
    descriptions.forEach((desc, i) => {
      const event: MemoryEvent = {
        id: uuidv4(),
        timestamp: Date.now() + i,
        sessionNumber: activeCampaign!.sessionNumber,
        description: desc,
        emotional_weight: 5 + i,
        tags: ['test'],
        involvedCharacters: [char.id],
        location: 'Test Location',
      }
      addMemoryEvent(char.id, event)
    })
    return `Added 5 events to ${char.name}`
  })

  const setLongTerm = () => run(async () => {
    if (!char) throw new Error('No character')
    updateLongTermSummary(char.id, 'A hardened wanderer who has seen the face of war. Carries guilt for lives lost under their command. Seeks redemption through service, though they doubt they deserve it.')
    return `Long-term summary set for ${char.name}`
  })

  const testCompress = () => run(async () => {
    if (!char) throw new Error('No character')
    const result = await compressCharacterMemory(char, aiConfig)
    return result.length > 0 ? `Compressed (${result.length} chars)` : 'Empty response (AI not connected?)'
  })

  return (
    <>
      <Row label={`Target: ${char?.name ?? '(no characters)'}`}>
        <Btn onClick={addEvent}>Add 1 Event</Btn>
        <Btn onClick={fillEvents}>Add 5 Events</Btn>
        <Btn onClick={setLongTerm}>Set Long-Term</Btn>
      </Row>
      <Row label="AI Memory Compression">
        <Btn onClick={testCompress}>Compress Memory (needs AI)</Btn>
      </Row>
      <ResultBadge r={r} />
      {char && (
        <div className="dev-info mt-2">
          <div className="dev-list-item">
            <span className="text-stone-500">Recent events:</span>
            <span className="text-gold-400">{char.memory.recentEvents.length}</span>
          </div>
          <div className="dev-list-item">
            <span className="text-stone-500">Long-term summary:</span>
            <span className="text-parchment-200">{char.memory.longTermSummary ? `${char.memory.longTermSummary.slice(0, 60)}…` : '(empty)'}</span>
          </div>
        </div>
      )}
    </>
  )
}

// ─────────────────────────────────────────────────────────────
// Section 7 — World State
// ─────────────────────────────────────────────────────────────

function WorldSection() {
  const { updateWorldState, activeCampaign } = useStore()
  const [r, run] = useResult()

  const w = activeCampaign?.worldState

  const presets = [
    { label: 'Tavern', patch: { currentLocation: 'The Rusty Flagon Tavern', timeOfDay: 'evening' as const, weather: 'Rainy', tension: 15 } },
    { label: 'Dungeon', patch: { currentLocation: 'Sunken Crypt of Malgrath', timeOfDay: 'midnight' as const, weather: 'Stagnant', tension: 80 } },
    { label: 'Battle', patch: { currentLocation: 'Ashfield Plains', timeOfDay: 'afternoon' as const, weather: 'Stormy', tension: 95, activeNPCs: ['Enemy Commander', 'Undead Horde'] } },
    { label: 'Dawn', patch: { timeOfDay: 'dawn' as const, weather: 'Misty', tension: 30 } },
  ]

  return (
    <>
      <Row label="Quick presets">
        {presets.map(p => (
          <Btn key={p.label} onClick={() => run(async () => {
            if (!activeCampaign) throw new Error('No active campaign')
            updateWorldState(p.patch)
            return `World → ${p.label}`
          })}>{p.label}</Btn>
        ))}
      </Row>
      <Row label="Tension +/-">
        <Btn onClick={() => run(async () => {
          if (!w) throw new Error('No world')
          updateWorldState({ tension: Math.min(100, w.tension + 20) })
          return `Tension → ${Math.min(100, w.tension + 20)}`
        })}>+20</Btn>
        <Btn onClick={() => run(async () => {
          if (!w) throw new Error('No world')
          updateWorldState({ tension: Math.max(0, w.tension - 20) })
          return `Tension → ${Math.max(0, w.tension - 20)}`
        })}>-20</Btn>
      </Row>
      <ResultBadge r={r} />
      {w && (
        <div className="dev-info mt-2">
          <div className="dev-list-item"><span className="text-stone-500">Location:</span><span className="text-parchment-200">{w.currentLocation}</span></div>
          <div className="dev-list-item"><span className="text-stone-500">Time:</span><span className="text-parchment-200">{w.timeOfDay}</span></div>
          <div className="dev-list-item"><span className="text-stone-500">Weather:</span><span className="text-parchment-200">{w.weather}</span></div>
          <div className="dev-list-item"><span className="text-stone-500">Tension:</span><span className="text-gold-400">{w.tension}/100</span></div>
          <div className="dev-list-item"><span className="text-stone-500">Session:</span><span className="text-parchment-200">{w.sessionNumber}</span></div>
        </div>
      )}
    </>
  )
}

// ─────────────────────────────────────────────────────────────
// Section 8 — AI Engine
// ─────────────────────────────────────────────────────────────

function AIEngineSection() {
  const { activeCampaign, aiConfig, addNarrativeEntry, updateNarrativeEntry, setGenerating } = useStore()
  const [r, run] = useResult()
  const [output, setOutput] = useState('')

  const testGenerateScene = () => run(async () => {
    if (!activeCampaign) throw new Error('No active campaign')
    setOutput('')
    setGenerating(true)
    const entryId = uuidv4()
    addNarrativeEntry({ id: entryId, type: 'narration', content: '', timestamp: Date.now(), isStreaming: true })
    let acc = ''
    const resp = await generateNextScene(activeCampaign, 'The party enters a dimly lit chamber.', chunk => {
      acc += chunk
      updateNarrativeEntry(entryId, { content: acc, isStreaming: true })
    })
    updateNarrativeEntry(entryId, { content: resp.content || acc, isStreaming: false })
    setGenerating(false)
    setOutput(resp.content.slice(0, 120) + '…')
    return resp.error ? `Error: ${resp.error}` : `OK (${resp.content.length} chars)${resp.rollRequest ? ' + ROLL_REQUEST' : ''}`
  })

  const testRollConsequence = () => run(async () => {
    if (!activeCampaign) throw new Error('No active campaign')
    const char = activeCampaign.characters[0]
    if (!char) throw new Error('No characters')
    const mockReq: RollRequest = {
      id: uuidv4(),
      triggeringCharacterId: char.id,
      triggeringCharacterName: char.name,
      action: 'leap across the crumbling chasm',
      dc: 14,
      diceType: 'd20',
      context: 'One wrong step means a 40-foot drop.',
      timestamp: Date.now(),
    }
    const mockRes: RollResult = {
      requestId: mockReq.id,
      rawRoll: 12,
      modifier: 2,
      total: 14,
      outcome: 'success',
      rigged: false,
      timestamp: Date.now(),
    }
    setGenerating(true)
    const entryId = uuidv4()
    addNarrativeEntry({ id: entryId, type: 'roll_result', content: '', timestamp: Date.now(), isStreaming: true })
    let acc = ''
    const resp = await resolveRollConsequence(activeCampaign, mockReq, mockRes, null, chunk => {
      acc += chunk
      updateNarrativeEntry(entryId, { content: acc, isStreaming: true })
    })
    updateNarrativeEntry(entryId, { content: resp.content || acc, isStreaming: false })
    setGenerating(false)
    return resp.error ? `Error: ${resp.error}` : `OK (${resp.content.length} chars)`
  })

  const testStorySeed = () => run(async () => {
    const result = await generateStorySeed('A plague sweeps through a kingdom ruled by a god-king who cannot die.', aiConfig)
    setOutput(result.slice(0, 200) + '…')
    return result.length > 0 ? `OK (${result.length} chars)` : 'Empty — AI not connected?'
  })

  const testBackstory = () => run(async () => {
    if (!activeCampaign?.characters[0]) throw new Error('No characters in campaign')
    const char = activeCampaign.characters[0]
    const result = await generateCharacterBackstory(char, aiConfig)
    setOutput(result.slice(0, 200) + '…')
    return result.length > 0 ? `OK (${result.length} chars)` : 'Empty — AI not connected?'
  })

  return (
    <>
      <Row label="generateNextScene (streams to log)">
        <Btn onClick={testGenerateScene}>Run</Btn>
      </Row>
      <Row label="resolveRollConsequence (streams to log)">
        <Btn onClick={testRollConsequence}>Run</Btn>
      </Row>
      <Row label="generateStorySeed (no log)">
        <Btn onClick={testStorySeed}>Run</Btn>
      </Row>
      <Row label="generateCharacterBackstory (no log)">
        <Btn onClick={testBackstory}>Run</Btn>
      </Row>
      <ResultBadge r={r} />
      {output && <pre className="dev-pre mt-2 text-parchment-300/70">{output}</pre>}
    </>
  )
}

// ─────────────────────────────────────────────────────────────
// Section 9 — IPC / Electron
// ─────────────────────────────────────────────────────────────

function IPCSection() {
  const [r, run] = useResult()
  const { aiConfig } = useStore()

  return (
    <>
      <Row label="campaign:list">
        <Btn onClick={() => run(async () => {
          const res = await window.electronAPI.listCampaigns()
          return res.success ? `${res.campaigns.length} campaigns` : `Error: ${res.error}`
        })}>Test</Btn>
      </Row>
      <Row label="config:load">
        <Btn onClick={() => run(async () => {
          const res = await window.electronAPI.loadConfig()
          return res.success ? `OK (${res.data?.length ?? 0} chars)` : `Error: ${res.error}`
        })}>Test</Btn>
      </Row>
      <Row label="config:save">
        <Btn onClick={() => run(async () => {
          const res = await window.electronAPI.saveConfig(JSON.stringify({ _devPanelTest: true, ts: Date.now() }))
          return res.success ? 'Saved test config' : `Error: ${res.error}`
        })}>Test</Btn>
      </Row>
      <Row label="ai:complete (ping)">
        <Btn onClick={() => run(async () => {
          const payload = JSON.stringify({ model: aiConfig.model, max_tokens: 5, messages: [{ role: 'user', content: 'Hi' }] })
          const res = await window.electronAPI.aiComplete(aiConfig.endpoint, payload)
          return res.success ? 'Connected!' : `Error: ${res.error}`
        })}>Ping AI</Btn>
      </Row>
      <Row label="models:list">
        <Btn onClick={() => run(async () => {
          const folder = localStorage.getItem('chronicle-models-folder') || ''
          if (!folder) return 'No folder saved in localStorage (open Settings first)'
          const res = await window.electronAPI.listModels(folder)
          return res.success ? `${res.models.length} .gguf files` : `Error: ${res.error}`
        })}>List Models</Btn>
      </Row>
      <Row label="ai:stop-server">
        <Btn danger onClick={() => run(async () => {
          const res = await window.electronAPI.stopServer()
          return res.success ? 'Server stopped' : 'No server running'
        })}>Stop Server</Btn>
      </Row>
      <ResultBadge r={r} />
    </>
  )
}

// ─────────────────────────────────────────────────────────────
// Section 10 — UI State
// ─────────────────────────────────────────────────────────────

function UIStateSection() {
  const {
    setGenerating, setError, setShowCharacterCard, setSelectedCharacter,
    setPendingRoll, isGenerating, error, showCharacterCard, activeCampaign,
  } = useStore()

  const char = activeCampaign?.characters[0]

  return (
    <>
      <Row label={`isGenerating: ${isGenerating}`}>
        <Btn onClick={() => setGenerating(true)}>Set True</Btn>
        <Btn onClick={() => setGenerating(false)}>Set False</Btn>
      </Row>
      <Row label={`error: ${error ?? 'null'}`}>
        <Btn onClick={() => setError('Test error message from DevPanel — can you see me?')}>Set Error</Btn>
        <Btn onClick={() => setError(null)}>Clear</Btn>
      </Row>
      <Row label={`showCharacterCard: ${showCharacterCard}`}>
        <Btn onClick={() => {
          if (char) { setSelectedCharacter(char.id); setShowCharacterCard(true) }
        }}>Open Card</Btn>
        <Btn onClick={() => setShowCharacterCard(false)}>Close</Btn>
      </Row>
      <Row label="Clear pendingRoll">
        <Btn danger onClick={() => setPendingRoll(null)}>Clear Roll</Btn>
      </Row>
    </>
  )
}

// ─────────────────────────────────────────────────────────────
// Main DevPanel
// ─────────────────────────────────────────────────────────────

export default function DevPanel() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'D') {
        e.preventDefault()
        setOpen(v => !v)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  return (
    <>
      {/* Toggle button — always visible in corner */}
      <button
        onClick={() => setOpen(v => !v)}
        className="dev-toggle-btn"
        title="DevPanel (Ctrl+Shift+D)"
      >
        DEV
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="dev-panel"
          >
            {/* Header */}
            <div className="dev-header">
              <span className="dev-title">DevPanel</span>
              <span className="dev-hint">Ctrl+Shift+D</span>
              <button onClick={() => setOpen(false)} className="dev-close">
                <X size={13} />
              </button>
            </div>

            {/* Sections */}
            <div className="dev-body">
              <Section title="1. Store State Inspector"><StoreInspector /></Section>
              <Section title="2. Campaign CRUD"><CampaignSection /></Section>
              <Section title="3. Characters"><CharactersSection /></Section>
              <Section title="4. Narrative Log"><NarrativeSection /></Section>
              <Section title="5. Roll System"><RollSection /></Section>
              <Section title="6. Character Memory"><MemorySection /></Section>
              <Section title="7. World State"><WorldSection /></Section>
              <Section title="8. AI Engine (needs AI server)"><AIEngineSection /></Section>
              <Section title="9. IPC / Electron Handlers"><IPCSection /></Section>
              <Section title="10. UI State Toggles"><UIStateSection /></Section>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
