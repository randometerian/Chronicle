import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import { v4 as uuidv4 } from 'uuid'
import type {
  Campaign, Character, NarrativeEntry, RollRequest, RollResult,
  AppMode, AIConfig, WorldState, CharacterMemory, MemoryEvent
} from '../types'

const DEFAULT_AI_CONFIG: AIConfig = {
  endpoint: 'http://localhost:8080/v1/chat/completions',
  model: 'local-model',
  contextWindow: 32768,
  temperature: 0.85,
  maxResponseTokens: 1024,
}

const DEFAULT_WORLD_STATE: WorldState = {
  currentLocation: 'Unknown',
  locationDescription: '',
  timeOfDay: 'morning',
  weather: 'Clear',
  season: 'Spring',
  activeNPCs: [],
  sceneDescription: '',
  tension: 20,
  sessionNumber: 1,
}

const EMPTY_MEMORY = (): CharacterMemory => ({
  recentEvents: [],
  longTermSummary: '',
  sessionSummaries: [],
  relationships: [],
  activeGoals: [],
  completedGoals: [],
  secrets: [],
  fears: [],
  desires: [],
})

interface CampaignMeta {
  id: string
  title: string
  mode: AppMode
  sessionNumber: number
  updatedAt: number
  characterCount: number
}

interface Store {
  // Data
  campaignList: CampaignMeta[]
  activeCampaign: Campaign | null
  aiConfig: AIConfig

  // UI State
  isGenerating: boolean
  pendingRoll: RollRequest | null
  error: string | null
  selectedCharacterId: string | null
  showCharacterCard: boolean
  isAiConnected: boolean

  // Actions — Campaigns
  loadCampaignList: () => Promise<void>
  createCampaign: (title: string, mode: AppMode, storySeed: string) => Promise<Campaign>
  loadCampaign: (id: string) => Promise<void>
  saveCampaign: () => Promise<void>
  deleteCampaign: (id: string) => Promise<void>
  setActiveCampaign: (campaign: Campaign) => void

  // Actions — Characters
  addCharacter: (character: Character) => void
  updateCharacter: (id: string, updates: Partial<Character>) => void
  removeCharacter: (id: string) => void

  // Actions — Narrative
  addNarrativeEntry: (entry: NarrativeEntry) => void
  updateNarrativeEntry: (id: string, updates: Partial<NarrativeEntry>) => void

  // Actions — Rolls
  setPendingRoll: (roll: RollRequest | null) => void
  resolveRoll: (result: RollResult) => void

  // Actions — Memory
  addMemoryEvent: (characterId: string, event: MemoryEvent) => void
  updateLongTermSummary: (characterId: string, summary: string) => void

  // Actions — World
  updateWorldState: (updates: Partial<WorldState>) => void

  // Actions — Config
  updateAIConfig: (updates: Partial<AIConfig>) => void
  checkAIConnection: () => Promise<boolean>
  loadConfig: () => Promise<void>
  saveConfig: () => Promise<void>

  // Actions — UI
  setSelectedCharacter: (id: string | null) => void
  setShowCharacterCard: (show: boolean) => void
  setAiConnected: (v: boolean) => void
  setGenerating: (v: boolean) => void
  setError: (err: string | null) => void
}

export const useStore = create<Store>()(
  immer((set, get) => ({
    campaignList: [],
    activeCampaign: null,
    aiConfig: DEFAULT_AI_CONFIG,
    isGenerating: false,
    pendingRoll: null,
    error: null,
    selectedCharacterId: null,
    showCharacterCard: false,
    isAiConnected: false,

    // ─────────────────────────────────────────────
    // CAMPAIGNS
    // ─────────────────────────────────────────────
    loadCampaignList: async () => {
      const result = await window.electronAPI.listCampaigns()
      if (result.success) {
        set(state => { state.campaignList = result.campaigns })
      }
    },

    createCampaign: async (title, mode, storySeed) => {
      const id = uuidv4()
      const now = Date.now()
      const campaign: Campaign = {
        id,
        title,
        mode,
        storySeed,
        worldState: { ...DEFAULT_WORLD_STATE },
        characters: [],
        narrativeLog: [],
        rollHistory: [],
        sessionNumber: 1,
        isActive: true,
        createdAt: now,
        updatedAt: now,
        aiConfig: get().aiConfig,
      }
      set(state => { state.activeCampaign = campaign })
      await get().saveCampaign()
      await get().loadCampaignList()
      return campaign
    },

    loadCampaign: async (id) => {
      const result = await window.electronAPI.loadCampaign(id)
      if (result.success && result.data) {
        const campaign: Campaign = JSON.parse(result.data)
        set(state => { state.activeCampaign = campaign })
      } else {
        set(state => { state.error = result.error ?? 'Failed to load campaign' })
      }
    },

    saveCampaign: async () => {
      const campaign = get().activeCampaign
      if (!campaign) return
      const now = Date.now()
      set(state => { if (state.activeCampaign) state.activeCampaign.updatedAt = now })
      // Re-read after mutation so the saved JSON matches in-memory state exactly
      const updated = get().activeCampaign
      if (!updated) return
      await window.electronAPI.saveCampaign(updated.id, JSON.stringify(updated, null, 2))
    },

    deleteCampaign: async (id) => {
      await window.electronAPI.deleteCampaign(id)
      if (get().activeCampaign?.id === id) {
        set(state => { state.activeCampaign = null })
      }
      await get().loadCampaignList()
    },

    setActiveCampaign: (campaign) => {
      set(state => { state.activeCampaign = campaign })
    },

    // ─────────────────────────────────────────────
    // CHARACTERS
    // ─────────────────────────────────────────────
    addCharacter: (character) => {
      set(state => {
        state.activeCampaign?.characters.push(character)
      })
      get().saveCampaign()
    },

    updateCharacter: (id, updates) => {
      set(state => {
        if (!state.activeCampaign) return
        const idx = state.activeCampaign.characters.findIndex(c => c.id === id)
        if (idx !== -1) {
          Object.assign(state.activeCampaign.characters[idx], updates, { updatedAt: Date.now() })
        }
      })
      get().saveCampaign()
    },

    removeCharacter: (id) => {
      set(state => {
        if (!state.activeCampaign) return
        state.activeCampaign.characters = state.activeCampaign.characters.filter(c => c.id !== id)
      })
      get().saveCampaign()
    },

    // ─────────────────────────────────────────────
    // NARRATIVE
    // ─────────────────────────────────────────────
    addNarrativeEntry: (entry) => {
      set(state => {
        state.activeCampaign?.narrativeLog.push(entry)
      })
      // Autosave every 5 entries
      const logLength = get().activeCampaign?.narrativeLog.length ?? 0
      if (logLength % 5 === 0) get().saveCampaign()
    },

    updateNarrativeEntry: (id, updates) => {
      set(state => {
        if (!state.activeCampaign) return
        const idx = state.activeCampaign.narrativeLog.findIndex(e => e.id === id)
        if (idx !== -1) Object.assign(state.activeCampaign.narrativeLog[idx], updates)
      })
    },

    // ─────────────────────────────────────────────
    // ROLLS
    // ─────────────────────────────────────────────
    setPendingRoll: (roll) => {
      set(state => { state.pendingRoll = roll })
    },

    resolveRoll: (result) => {
      set(state => {
        if (!state.activeCampaign) return
        const req = state.pendingRoll
        if (req) {
          state.activeCampaign.rollHistory.push({ request: req, result })
          state.pendingRoll = null
        }
      })
      get().saveCampaign()
    },

    // ─────────────────────────────────────────────
    // MEMORY
    // ─────────────────────────────────────────────
    addMemoryEvent: (characterId, event) => {
      set(state => {
        if (!state.activeCampaign) return
        const char = state.activeCampaign.characters.find(c => c.id === characterId)
        if (!char) return
        char.memory.recentEvents.push(event)
        // Keep only last 15 recent events
        if (char.memory.recentEvents.length > 15) {
          char.memory.recentEvents = char.memory.recentEvents.slice(-15)
        }
      })
    },

    updateLongTermSummary: (characterId, summary) => {
      set(state => {
        if (!state.activeCampaign) return
        const char = state.activeCampaign.characters.find(c => c.id === characterId)
        if (char) char.memory.longTermSummary = summary
      })
    },

    // ─────────────────────────────────────────────
    // WORLD
    // ─────────────────────────────────────────────
    updateWorldState: (updates) => {
      set(state => {
        if (!state.activeCampaign) return
        Object.assign(state.activeCampaign.worldState, updates)
      })
    },

    // ─────────────────────────────────────────────
    // CONFIG
    // ─────────────────────────────────────────────
    updateAIConfig: (updates) => {
      set(state => { Object.assign(state.aiConfig, updates) })
      get().saveConfig()
    },

    checkAIConnection: async () => {
      try {
        const config = get().aiConfig
        // Route through main process to avoid CORS — renderer can't fetch cross-origin
        const result = await window.electronAPI.aiComplete(
          config.endpoint,
          JSON.stringify({
            model: config.model,
            max_tokens: 1,
            messages: [{ role: 'user', content: 'Hi' }],
            stream: false,
          })
        )
        if (!result.success) {
          // Treat OOM/memory errors as connected — server is reachable
          const isResourceError = result.error && (
            result.error.includes('system memory') ||
            result.error.includes('out of memory') ||
            result.error.includes('OOM') ||
            result.error.includes('ENOMEM')
          )
          if (isResourceError) {
            set(state => { state.isAiConnected = true })
            return true
          }
          set(state => { state.isAiConnected = false })
          return false
        }
        set(state => { state.isAiConnected = true })
        return true
      } catch {
        set(state => { state.isAiConnected = false })
        return false
      }
    },

    loadConfig: async () => {
      const result = await window.electronAPI.loadConfig()
      if (result.success && result.data) {
        const config = JSON.parse(result.data)
        set(state => { state.aiConfig = { ...DEFAULT_AI_CONFIG, ...config } })
      }
    },

    saveConfig: async () => {
      await window.electronAPI.saveConfig(JSON.stringify(get().aiConfig, null, 2))
    },

    // ─────────────────────────────────────────────
    // UI
    // ─────────────────────────────────────────────
    setSelectedCharacter: (id) => {
      set(state => { state.selectedCharacterId = id })
    },
    setShowCharacterCard: (show) => {
      set(state => { state.showCharacterCard = show })
    },
    setAiConnected: (v) => {
      set(state => { state.isAiConnected = v })
    },
    setGenerating: (v) => {
      set(state => { state.isGenerating = v })
    },
    setError: (err) => {
      set(state => { state.error = err })
    },
  }))
)

// Helper to create a blank character template
export function createBlankCharacter(overrides: Partial<Character> = {}): Character {
  const id = uuidv4()
  return {
    id,
    name: '',
    race: 'Human',
    class: 'Fighter',
    level: 1,
    alignment: 'True Neutral',
    age: 'Unknown',
    pronouns: 'they/them',
    appearance: '',
    hp: { current: 10, max: 10, temp: 0 },
    ac: 10,
    speed: 30,
    initiative: 0,
    proficiencyBonus: 2,
    hitDice: 'd8',
    abilityScores: {
      strength: 10,
      dexterity: 10,
      constitution: 10,
      intelligence: 10,
      wisdom: 10,
      charisma: 10,
    },
    savingThrows: {},
    skills: {},
    personalityTraits: [''],
    ideals: [''],
    bonds: [''],
    flaws: [''],
    backstory: '',
    inventory: [],
    gold: 0,
    silver: 0,
    copper: 0,
    conditions: [],
    exhaustion: 0,
    languages: ['Common'],
    weaponProficiencies: [],
    armorProficiencies: [],
    toolProficiencies: [],
    otherProficiencies: [],
    features: [],
    attacks: [],
    memory: {
      recentEvents: [],
      longTermSummary: '',
      sessionSummaries: [],
      relationships: [],
      activeGoals: [],
      completedGoals: [],
      secrets: [],
      fears: [],
      desires: [],
    },
    isPlayerCharacter: false,
    isMainCharacter: false,
    npcTier: 1 as const,
    occupation: '',
    knownLocation: '',
    firstEncounter: '',
    factions: [],
    rumorsAndLore: [],
    npcNotes: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    ...overrides,
  }
}
