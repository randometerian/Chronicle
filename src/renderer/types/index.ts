// ============================================================
// CORE TYPES — Chronicle App
// ============================================================

export type AppMode = 'fully_automated' | 'playable' | 'companion'

export type CharacterClass =
  | 'Barbarian' | 'Bard' | 'Cleric' | 'Druid' | 'Fighter'
  | 'Monk' | 'Paladin' | 'Ranger' | 'Rogue' | 'Sorcerer'
  | 'Warlock' | 'Wizard' | 'Artificer' | 'Blood Hunter' | 'Custom'

export type CharacterRace =
  | 'Human' | 'Elf' | 'Dwarf' | 'Halfling' | 'Gnome'
  | 'Half-Elf' | 'Half-Orc' | 'Tiefling' | 'Dragonborn'
  | 'Aasimar' | 'Tabaxi' | 'Kenku' | 'Genasi' | 'Custom'

export type Alignment =
  | 'Lawful Good' | 'Neutral Good' | 'Chaotic Good'
  | 'Lawful Neutral' | 'True Neutral' | 'Chaotic Neutral'
  | 'Lawful Evil' | 'Neutral Evil' | 'Chaotic Evil'

export type DiceType = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'd100'

export type RollOutcome = 'critical_fail' | 'fail' | 'partial' | 'success' | 'critical_success'

// ────────────────────────────────────────────────────────────
// ABILITY SCORES
// ────────────────────────────────────────────────────────────
export interface AbilityScores {
  strength: number
  dexterity: number
  constitution: number
  intelligence: number
  wisdom: number
  charisma: number
}

export interface Skills {
  acrobatics: number
  animalHandling: number
  arcana: number
  athletics: number
  deception: number
  history: number
  insight: number
  intimidation: number
  investigation: number
  medicine: number
  nature: number
  perception: number
  performance: number
  persuasion: number
  religion: number
  sleightOfHand: number
  stealth: number
  survival: number
}

// ────────────────────────────────────────────────────────────
// MEMORY SYSTEM
// ────────────────────────────────────────────────────────────
export interface MemoryEvent {
  id: string
  timestamp: number
  sessionNumber: number
  description: string          // What happened
  emotional_weight: number     // 1-10, higher = more memorable
  tags: string[]               // ['combat', 'betrayal', 'discovery', etc]
  involvedCharacters: string[] // character ids
  location: string
}

export interface Relationship {
  characterId: string
  characterName: string
  trust: number        // -100 to 100
  fear: number         // 0 to 100
  affection: number    // -100 to 100
  rivalry: number      // 0 to 100
  notes: string        // freeform relationship description
  history: string[]    // key relationship events
}

export interface CharacterMemory {
  recentEvents: MemoryEvent[]       // Last 15 events, verbatim
  longTermSummary: string           // AI-compressed narrative of full history
  sessionSummaries: string[]        // End-of-session AI summaries
  relationships: Relationship[]
  activeGoals: string[]
  completedGoals: string[]
  secrets: string[]                 // Things only this character knows
  fears: string[]
  desires: string[]
}

// ────────────────────────────────────────────────────────────
// CHARACTER
// ────────────────────────────────────────────────────────────
export interface InventoryItem {
  id: string
  name: string
  description: string
  quantity: number
  weight: number
  value: string   // e.g. "50 gp"
  type: 'weapon' | 'armor' | 'spell_focus' | 'consumable' | 'tool' | 'treasure' | 'misc'
  equipped?: boolean
  notes?: string
}

export interface SpellSlots {
  [level: number]: { total: number; used: number }
}

export interface Character {
  id: string
  name: string
  race: CharacterRace
  class: CharacterClass
  subclass?: string
  level: number
  alignment: Alignment
  age: string
  pronouns: string
  appearance: string

  // Portrait
  portraitUrl?: string   // user-uploaded image path

  // Core Stats
  hp: { current: number; max: number; temp: number }
  ac: number
  speed: number
  initiative: number
  proficiencyBonus: number
  hitDice: DiceType

  // Ability Scores & Skills
  abilityScores: AbilityScores
  savingThrows: Partial<Record<keyof AbilityScores, boolean>> // proficient?
  skills: Partial<Record<keyof Skills, boolean>>             // proficient?

  // Spellcasting
  spellcastingAbility?: keyof AbilityScores
  spellSlots?: SpellSlots
  spellsKnown?: string[]
  cantripsKnown?: string[]

  // Personality (RPG framework)
  personalityTraits: string[]
  ideals: string[]
  bonds: string[]
  flaws: string[]
  backstory: string

  // Inventory
  inventory: InventoryItem[]
  gold: number
  silver: number
  copper: number

  // Conditions & Status
  conditions: string[]
  exhaustion: number  // 0-6

  // Languages & Proficiencies
  languages: string[]
  weaponProficiencies: string[]
  armorProficiencies: string[]
  toolProficiencies: string[]
  otherProficiencies: string[]

  // Features & Traits
  features: string[]
  attacks: AttackAction[]

  // Memory — the brain of the character
  memory: CharacterMemory

  // Meta
  isPlayerCharacter: boolean
  isMainCharacter: boolean

  // NPC card tier system
  // 0 = glimpsed (name only), 1 = acquainted (basic info), 2 = known (full personality), 3 = companion (everything)
  npcTier: 0 | 1 | 2 | 3
  occupation: string
  knownLocation: string
  firstEncounter: string       // brief description of how they met
  factions: string[]           // groups, guilds, tribes, parties they belong to
  rumorsAndLore: string[]      // things heard about them secondhand
  npcNotes: string             // DM/player freeform notes

  createdAt: number
  updatedAt: number
}

export interface AttackAction {
  id: string
  name: string
  attackBonus: number
  damage: string   // e.g. "1d8+3"
  damageType: string
  range: string
  notes?: string
}

// ────────────────────────────────────────────────────────────
// WORLD & SCENE
// ────────────────────────────────────────────────────────────
export interface WorldState {
  currentLocation: string
  locationDescription: string
  timeOfDay: 'dawn' | 'morning' | 'afternoon' | 'evening' | 'night' | 'midnight'
  weather: string
  season: string
  activeNPCs: string[]    // NPC names present in scene
  sceneDescription: string
  tension: number         // 0-100, affects AI narration tone
  sessionNumber: number
}

// ────────────────────────────────────────────────────────────
// ROLL SYSTEM
// ────────────────────────────────────────────────────────────
export interface RollRequest {
  id: string
  triggeringCharacterId: string
  triggeringCharacterName: string
  action: string           // What they're trying to do
  skill?: keyof Skills
  ability?: keyof AbilityScores
  dc?: number              // Difficulty class
  diceType: DiceType
  context: string          // Full narrative context
  timestamp: number
}

export interface RollResult {
  requestId: string
  rawRoll: number
  modifier: number
  total: number
  outcome: RollOutcome
  rigged: boolean          // Player forced the result
  playerNarration?: string // Player override of what happens
  aiNarration?: string     // AI-generated consequence
  timestamp: number
}

// ────────────────────────────────────────────────────────────
// NARRATIVE LOG
// ────────────────────────────────────────────────────────────
export type NarrativeEntryType =
  | 'narration'      // DM/world description
  | 'dialogue'       // Character speaking
  | 'action'         // Character doing something
  | 'roll_request'   // Pausing for a roll
  | 'roll_result'    // What happened after roll
  | 'player_input'   // DM/player wrote something
  | 'system'         // App messages

export interface NarrativeEntry {
  id: string
  type: NarrativeEntryType
  speakerId?: string       // Character id if dialogue/action
  speakerName?: string
  content: string
  rollRequest?: RollRequest
  rollResult?: RollResult
  timestamp: number
  isStreaming?: boolean    // AI is currently generating this
}

// ────────────────────────────────────────────────────────────
// CAMPAIGN
// ────────────────────────────────────────────────────────────
export interface Campaign {
  id: string
  title: string
  mode: AppMode
  storySeed: string        // The initial story premise/opener
  worldState: WorldState
  characters: Character[]
  narrativeLog: NarrativeEntry[]
  rollHistory: { request: RollRequest; result: RollResult }[]
  sessionNumber: number
  isActive: boolean
  createdAt: number
  updatedAt: number
  aiConfig: AIConfig
}

// ────────────────────────────────────────────────────────────
// AI CONFIG
// ────────────────────────────────────────────────────────────
export type AIProvider = 'local' | 'openai' | 'anthropic' | 'custom'

export interface AIConfig {
  endpoint: string         // e.g. http://localhost:8080/v1/chat/completions
  model: string            // model name the server expects
  contextWindow: number    // max tokens
  temperature: number      // 0.1 - 1.5
  maxResponseTokens: number
  systemPromptAdditions?: string  // custom instructions
  apiProvider?: AIProvider        // which backend type
  apiKey?: string                 // cloud API key (stored locally only)
}

// ────────────────────────────────────────────────────────────
// APP STATE
// ────────────────────────────────────────────────────────────
export interface AppState {
  campaigns: Campaign[]
  activeCampaignId: string | null
  aiConfig: AIConfig
  isGenerating: boolean
  pendingRoll: RollRequest | null
  error: string | null
}

// ────────────────────────────────────────────────────────────
// HELPER TYPES
// ────────────────────────────────────────────────────────────
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P]
}
