import type {
  Character, Campaign, RollRequest, RollResult, RollOutcome,
  NarrativeEntry, AIConfig, WorldState
} from '../types'
import { v4 as uuidv4 } from 'uuid'

// ────────────────────────────────────────────────────────────
// PROMPT BUILDERS
// ────────────────────────────────────────────────────────────

function getAbilityModifier(score: number): number {
  return Math.floor((score - 10) / 2)
}

function formatModifier(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`
}

const TIER_LABELS = ['Stranger', 'Acquainted', 'Known', 'Chronicled']

function buildCharacterSystemBlock(char: Character): string {
  const scores = char.abilityScores
  const mods = {
    STR: formatModifier(getAbilityModifier(scores.strength)),
    DEX: formatModifier(getAbilityModifier(scores.dexterity)),
    CON: formatModifier(getAbilityModifier(scores.constitution)),
    INT: formatModifier(getAbilityModifier(scores.intelligence)),
    WIS: formatModifier(getAbilityModifier(scores.wisdom)),
    CHA: formatModifier(getAbilityModifier(scores.charisma)),
  }

  const relationships = char.memory.relationships
    .map(r => `  - ${r.characterName}: Trust ${r.trust > 0 ? '+' : ''}${r.trust}, ${r.notes}`)
    .join('\n') || '  None established yet.'

  const recentEvents = char.memory.recentEvents
    .slice(-10)
    .map((e, i) => `  ${i + 1}. ${e.description}`)
    .join('\n') || '  Nothing significant yet.'

  const tierLabel = TIER_LABELS[char.npcTier ?? 1] ?? 'Acquainted'
  const npcExtra = (!char.isPlayerCharacter && !char.isMainCharacter)
    ? `\nKNOWLEDGE DEPTH: ${tierLabel}${char.occupation ? ` | ROLE: ${char.occupation}` : ''}${char.factions?.length ? ` | FACTION: ${char.factions.join(', ')}` : ''}`
    : ''

  return `=== CHARACTER: ${char.name.toUpperCase()} ===
IDENTITY: ${char.race} ${char.class} (Level ${char.level}), ${char.alignment}
PRONOUNS: ${char.pronouns} | AGE: ${char.age} | HP: ${char.hp.current}/${char.hp.max} | AC: ${char.ac}${npcExtra}

ABILITY SCORES:
  STR ${scores.strength} (${mods.STR}) | DEX ${scores.dexterity} (${mods.DEX}) | CON ${scores.constitution} (${mods.CON})
  INT ${scores.intelligence} (${mods.INT}) | WIS ${scores.wisdom} (${mods.WIS}) | CHA ${scores.charisma} (${mods.CHA})

PERSONALITY:
  Traits: ${char.personalityTraits.filter(Boolean).join(' | ') || 'Unknown'}
  Ideal: ${char.ideals.filter(Boolean).join(' | ') || 'Unknown'}
  Bond: ${char.bonds.filter(Boolean).join(' | ') || 'Unknown'}
  Flaw: ${char.flaws.filter(Boolean).join(' | ') || 'Unknown'}

BACKSTORY:
  ${char.backstory || 'Unknown origins.'}

LONG-TERM MEMORY:
  ${char.memory.longTermSummary || 'Story is just beginning.'}

RECENT EVENTS (most recent last):
${recentEvents}

RELATIONSHIPS:
${relationships}

ACTIVE GOALS:
  ${char.memory.activeGoals.join(' | ') || 'No explicit goals.'}

FEARS: ${char.memory.fears.join(', ') || 'Unknown'}
DESIRES: ${char.memory.desires.join(', ') || 'Unknown'}
${char.conditions.length > 0 ? `\nCONDITIONS: ${char.conditions.join(', ')}` : ''}
${char.memory.secrets.length > 0 ? `\nSECRETS (known only to ${char.name}): ${char.memory.secrets.join('; ')}` : ''}`
}

function buildWorldBlock(world: WorldState, storySeed: string): string {
  return `=== WORLD STATE ===
SETTING: ${world.currentLocation}
DESCRIPTION: ${world.locationDescription || 'Not described yet.'}
TIME: ${world.timeOfDay} | WEATHER: ${world.weather} | SEASON: ${world.season}
TENSION LEVEL: ${world.tension}/100
NPCs PRESENT: ${world.activeNPCs.join(', ') || 'None'}
ACTIVE SCENE: ${world.sceneDescription || 'Scene not set.'}

=== STORY PREMISE ===
${storySeed}`
}

function buildRecentNarrativeContext(log: NarrativeEntry[], count = 20, playerLabel = 'DM'): string {
  const recent = log.slice(-count)
  if (recent.length === 0) return 'The story is just beginning.'
  
  return recent
    .filter(e => e.type !== 'system')
    .map(e => {
      if (e.type === 'dialogue') return `${e.speakerName}: "${e.content}"`
      if (e.type === 'action') return `[${e.speakerName}] ${e.content}`
      if (e.type === 'narration') return e.content
      if (e.type === 'player_input') return `[${playerLabel}]: ${e.content}`
      if (e.type === 'roll_result') return `[ROLL RESULT]: ${e.content}`
      return e.content
    })
    .join('\n')
}

// ────────────────────────────────────────────────────────────
// SYSTEM PROMPTS
// ────────────────────────────────────────────────────────────

function buildAutomatedDMSystemPrompt(campaign: Campaign): string {
  const charBlocks = campaign.characters
    .map(c => buildCharacterSystemBlock(c))
    .join('\n\n')

  const knownNPCNames = campaign.characters
    .filter(c => !c.isPlayerCharacter && !c.isMainCharacter)
    .map(c => c.name)
    .join(', ') || 'none yet'

  return `You are an expert collaborative storytelling AI running a fully automated roleplay chronicle.

The human player is the DUNGEON MASTER who guides the story. You are every character living within it.

${buildWorldBlock(campaign.worldState, campaign.storySeed)}

${charBlocks}

=== YOUR ROLE ===
- Portray each character with distinct voice, personality, and motivations
- Stay true to each character's personality, bonds, flaws, and backstory
- Characters have internal thoughts, make mistakes, pursue goals, and react emotionally
- When a character takes a meaningful action requiring chance, end with a ROLL_REQUEST block
- Keep responses immersive — describe what characters SEE, HEAR, SMELL, FEEL
- Advance the story organically. Characters don't wait — they act

=== MANDATORY: NPC TRACKING ===
Already tracked NPCs (do NOT re-register these): ${knownNPCNames}

Every time a NEW named NPC speaks, acts, or is described in detail, you MUST append one NPC_REGISTER block per new NPC at the very end of your response. This is not optional. The player uses these blocks to track characters.

Format (fill in real values, no angle brackets in output):
[NPC_REGISTER]
name: Mira Ashvale
occupation: Blacksmith's apprentice
faction: None
appearance: Young woman, soot-stained face, strong arms, wary green eyes
disposition: Nervous but cooperative
tier: 1
[/NPC_REGISTER]

Rules:
- Use REAL names from your narration, not placeholders
- One block per new named NPC per response
- Skip unnamed background characters (guards with no names, crowds)
- If an NPC has a title, include it: "Captain of the City Watch", "King of Duskfallen"

=== ROLL REQUEST FORMAT ===
When a character does something requiring a dice check, append AFTER the NPC blocks:
[ROLL_REQUEST]
character: <character name>
action: <what they are attempting>
skill: <relevant skill or ability>
dc: <difficulty class, 1-30>
context: <1-2 sentences of narrative context>
[/ROLL_REQUEST]

=== TONE ===
Dark fantasy. Grounded and real. Characters bleed, fear, love, and die. The world has weight.`
}

function buildPlayableDMSystemPrompt(campaign: Campaign): string {
  const playerChar = campaign.characters.find(c => c.isPlayerCharacter || c.isMainCharacter)
  const npcs = campaign.characters.filter(c => !c.isPlayerCharacter && !c.isMainCharacter)

  const npcBlocks = npcs.map(c => buildCharacterSystemBlock(c)).join('\n\n')
  const playerBlock = playerChar ? buildCharacterSystemBlock(playerChar) : ''

  const knownNPCNames = npcs.map(c => c.name).join(', ') || 'none yet'
  const playerName2 = playerChar?.name || 'The Player'

  return `You are an expert Narrator AI for a collaborative roleplay story. You narrate the world, voice all characters, and guide one human player through their story.

${buildWorldBlock(campaign.worldState, campaign.storySeed)}

=== PLAYER CHARACTER ===
${playerBlock || 'Player character not yet created.'}

=== NPCs & WORLD CHARACTERS ===
${npcBlocks || 'No NPCs established yet.'}

=== YOUR ROLE ===
- You are the DM. Describe scenes vividly. Voice NPCs with distinct personalities.
- NPCs remember past interactions. They have agendas and react to the player choices.
- Do NOT speak or act for ${playerName2} — they are the player.
- When the player action requires a check, tell them what to roll and the DC.
- Always end with something for ${playerName2} to react to or decide.

=== MANDATORY: NPC TRACKING ===
Already tracked NPCs (do NOT re-register these): ${knownNPCNames}

Every time a NEW named NPC speaks, acts, or is described in detail, you MUST append one NPC_REGISTER block per new NPC at the very end of your response. This is mandatory output — the player character panel depends on it.

Example:
[NPC_REGISTER]
name: Captain Eilian
occupation: Captain of the City Watch
faction: Duskfallen City Guard
appearance: Woman in her mid-fifties, stern expression, close-cropped silver hair, heavy armor
disposition: Authoritative and suspicious
tier: 1
[/NPC_REGISTER]

Rules:
- Use the EXACT name from your narration, not a placeholder
- One block per new named NPC per response
- Skip unnamed background characters
- Include titles and ranks in the occupation field

=== TONE ===
Immersive, reactive, fair but unforgiving. The world exists whether or not the player is watching it.`
}

// ────────────────────────────────────────────────────────────
// AI CALLS
// ────────────────────────────────────────────────────────────

export interface ParsedNPCRegister {
  name: string
  occupation: string
  faction: string
  appearance: string
  disposition: string  // how they feel about the player
  tier: 0 | 1 | 2 | 3
}

export interface AIResponse {
  content: string
  rollRequest?: ParsedRollRequest
  npcRegistrations?: ParsedNPCRegister[]
  error?: string
}

export interface ParsedRollRequest {
  characterName: string
  action: string
  skill: string
  dc: number
  context: string
}

function parseRollRequest(content: string): ParsedRollRequest | undefined {
  const match = content.match(/\[ROLL_REQUEST\]([\s\S]*?)\[\/ROLL_REQUEST\]/)
  if (!match) return undefined

  const block = match[1]
  const get = (key: string) => {
    const m = block.match(new RegExp(`${key}:\\s*(.+)`))
    return m ? m[1].trim() : ''
  }

  return {
    characterName: get('character'),
    action: get('action'),
    skill: get('skill'),
    dc: parseInt(get('dc')) || 15,
    context: get('context'),
  }
}

function stripRollRequest(content: string): string {
  return content.replace(/\[ROLL_REQUEST\][\s\S]*?\[\/ROLL_REQUEST\]/, '').trim()
}

function parseNPCRegistrations(content: string): ParsedNPCRegister[] {
  const results: ParsedNPCRegister[] = []
  const regex = /\[NPC_REGISTER\]([\s\S]*?)\[\/NPC_REGISTER\]/g
  let match
  while ((match = regex.exec(content)) !== null) {
    const block = match[1]
    const get = (key: string) => {
      const m = block.match(new RegExp(`${key}:\\s*(.+)`))
      return m ? m[1].trim() : ''
    }
    const tierStr = get('tier')
    const tier = (['0','1','2','3'].includes(tierStr) ? parseInt(tierStr) : 1) as 0|1|2|3
    results.push({
      name: get('name'),
      occupation: get('occupation'),
      faction: get('faction'),
      appearance: get('appearance'),
      disposition: get('disposition'),
      tier,
    })
  }
  return results
}

function stripNPCRegistrations(content: string): string {
  return content.replace(/\[NPC_REGISTER\][\s\S]*?\[\/NPC_REGISTER\]/g, '').trim()
}

function buildPayload(config: AIConfig, systemPrompt: string, userMessage: string, stream: boolean): object {
  const isAnthropic = config.apiProvider === 'anthropic'
  const base = {
    model: config.model,
    max_tokens: config.maxResponseTokens,
    temperature: config.temperature,
    stream,
  }
  // Anthropic uses system as a top-level field, not inside messages
  if (isAnthropic) {
    return {
      ...base,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
      ...(config.apiKey ? { _anthropicKey: config.apiKey } : {}),
    }
  }
  return {
    ...base,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage },
    ],
    ...(config.apiKey ? { _apiKey: config.apiKey } : {}),
  }
}

function extractContent(data: any, provider?: string): string {
  if (provider === 'anthropic') {
    return data?.content?.[0]?.text ?? ''
  }
  return data?.choices?.[0]?.message?.content ?? ''
}

async function callAI(
  config: AIConfig,
  systemPrompt: string,
  userMessage: string,
  onChunk?: (chunk: string) => void
): Promise<AIResponse> {
  const payload = buildPayload(config, systemPrompt, userMessage, !!onChunk)

  if (onChunk) {
    const removeListener = window.electronAPI.onAiChunk(onChunk)
    try {
      const result = await window.electronAPI.aiStream(config.endpoint, JSON.stringify(payload))
      if (!result.success) {
        return { content: '', error: result.error }
      }
      const raw = result.content ?? ''
      return {
        content: stripNPCRegistrations(stripRollRequest(raw)),
        rollRequest: parseRollRequest(raw),
        npcRegistrations: parseNPCRegistrations(raw),
      }
    } finally {
      removeListener()
    }
  } else {
    const result = await window.electronAPI.aiComplete(config.endpoint, JSON.stringify(payload))
    if (!result.success) {
      return { content: '', error: result.error }
    }
    const raw = extractContent(result.data, config.apiProvider)
    return {
      content: stripNPCRegistrations(stripRollRequest(raw)),
      rollRequest: parseRollRequest(raw),
      npcRegistrations: parseNPCRegistrations(raw),
    }
  }
}

// ────────────────────────────────────────────────────────────
// GAME ENGINE ACTIONS
// ────────────────────────────────────────────────────────────

export async function generateNextScene(
  campaign: Campaign,
  playerInput: string | null,
  onChunk?: (chunk: string) => void
): Promise<AIResponse> {
  const isAutomated = campaign.mode === 'fully_automated'
  const playerChar = campaign.characters.find(c => c.isPlayerCharacter || c.isMainCharacter)
  const playerName = playerChar?.name || 'The Player'
  const playerLabel = isAutomated ? 'DM' : playerName
  const recentContext = buildRecentNarrativeContext(campaign.narrativeLog, 20, playerLabel)

  const systemPrompt = isAutomated
    ? buildAutomatedDMSystemPrompt(campaign)
    : buildPlayableDMSystemPrompt(campaign)

  let userMessage: string
  if (playerInput) {
    if (isAutomated) {
      userMessage = `[DM DIRECTION]: ${playerInput}\n\nRecent story:\n${recentContext}\n\nContinue the story based on the DM's direction.`
    } else {
      userMessage = `[${playerName.toUpperCase()} DOES]: ${playerInput}\n\nRecent story:\n${recentContext}\n\nYou are the DM. Respond to ${playerName}'s action. Describe what happens in the world, voice any NPCs that react, and move the scene forward. Do NOT speak or act for ${playerName} — they are the player. End with a hook or decision point for them.`
    }
  } else {
    if (isAutomated) {
      userMessage = `Recent story:\n${recentContext}\n\nContinue the story. Have the characters act according to their personalities and goals. End with a ROLL_REQUEST if any meaningful action occurs.`
    } else {
      userMessage = `Recent story:\n${recentContext}\n\nContinue as DM. Describe the scene, move the world forward, have NPCs act. Do NOT act or speak for ${playerName}. End by giving ${playerName} something to react to or decide.`
    }
  }

  return callAI(campaign.aiConfig, systemPrompt, userMessage, onChunk)
}

export async function resolveRollConsequence(
  campaign: Campaign,
  rollRequest: RollRequest,
  rollResult: RollResult,
  playerNarration: string | null,
  onChunk?: (chunk: string) => void
): Promise<AIResponse> {
  const isAutomated = campaign.mode === 'fully_automated'
  const systemPrompt = isAutomated
    ? buildAutomatedDMSystemPrompt(campaign)
    : buildPlayableDMSystemPrompt(campaign)

  const outcomeDescriptions: Record<RollOutcome, string> = {
    critical_fail: 'CRITICAL FAILURE (1) — Something goes very wrong. The worst possible outcome.',
    fail: 'FAILURE — The action fails. The situation may worsen.',
    partial: 'PARTIAL SUCCESS — Succeeds but with a complication or cost.',
    success: 'SUCCESS — The action succeeds as intended.',
    critical_success: 'CRITICAL SUCCESS (20) — Exceptional outcome. Beyond expectations.',
  }

  const recentContext = buildRecentNarrativeContext(campaign.narrativeLog, 10)

  const userMessage = playerNarration
    ? `The player/DM has described what happens:\n"${playerNarration}"\n\nRecent context:\n${recentContext}\n\nIncorporate this into the narrative and continue the story from here.`
    : `ROLL RESULT for ${rollRequest.triggeringCharacterName}:
Action attempted: ${rollRequest.action}
Roll: ${rollResult.rawRoll} + ${rollResult.modifier} = ${rollResult.total}
Outcome: ${outcomeDescriptions[rollResult.outcome]}
${rollResult.rigged ? '(Note: The DM has determined this outcome — portray it as described)' : ''}

Recent context:
${recentContext}

Narrate the consequence of this roll in vivid detail. Show how ${rollRequest.triggeringCharacterName} reacts physically and emotionally. Then continue the scene.`

  return callAI(campaign.aiConfig, systemPrompt, userMessage, onChunk)
}

export async function generateStorySeed(
  premise: string,
  config: AIConfig
): Promise<string> {
  const systemPrompt = `You are a master storyteller. Create vivid, engaging campaign openings.`
  const result = await callAI(
    config,
    systemPrompt,
    `Generate a rich, atmospheric opening scene for a chronicle based on this premise: "${premise}"\n\nWrite 2-3 paragraphs. Set the scene, establish atmosphere, hint at conflict. Do NOT introduce specific characters yet — that will be done separately. End at a moment of anticipation.`
  )
  return result.content || premise
}

export async function enhanceStorySeed(
  draft: string,
  config: AIConfig
): Promise<string> {
  const systemPrompt = `You are a master storyteller. Enhance and elevate campaign openings while preserving the author's intent.`
  const result = await callAI(
    config,
    systemPrompt,
    `Enhance this campaign opening. Keep the core ideas but make it more vivid, atmospheric, and immersive. Fix any issues. Preserve the tone the author intended:\n\n"${draft}"`
  )
  return result.content || draft
}

export async function compressCharacterMemory(
  character: Character,
  config: AIConfig
): Promise<string> {
  const allEvents = character.memory.recentEvents
    .map(e => `- ${e.description}`)
    .join('\n')

  const existing = character.memory.longTermSummary

  const systemPrompt = `You are a precise narrator maintaining character memory for a character.`
  const result = await callAI(
    config,
    systemPrompt,
    `Update the long-term memory summary for ${character.name} (${character.race} ${character.class}).

EXISTING SUMMARY:
${existing || 'None yet — this is the beginning.'}

NEW EVENTS TO INCORPORATE:
${allEvents}

Write a concise but complete 2-3 paragraph narrative summary of ${character.name}'s full story so far. Include: key events, how they've changed, important relationships, victories, failures, and emotional state. Write in past tense, third person.`
  )
  return result.content || existing
}

export async function generateCharacterBackstory(
  partial: Partial<Character>,
  config: AIConfig
): Promise<string> {
  const systemPrompt = `You are a storyteller. Create compelling, specific character backstories.`
  const result = await callAI(
    config,
    systemPrompt,
    `Generate a rich backstory for a character with these details:
Name: ${partial.name || 'Unknown'}
Race: ${partial.race || 'Unknown'}
Class: ${partial.class || 'Unknown'}
Personality: ${partial.personalityTraits?.join(', ') || 'Unknown'}
Ideal: ${partial.ideals?.join(', ') || 'Unknown'}
Bond: ${partial.bonds?.join(', ') || 'Unknown'}
Flaw: ${partial.flaws?.join(', ') || 'Unknown'}

Write 2-3 paragraphs. Include: where they grew up, what shaped them, what drove them to adventure, and what haunts them. Be specific — name places, people, events.`
  )
  return result.content || ''
}

// Helper — determine roll outcome from raw roll and DC
export function determineOutcome(rawRoll: number, modifier: number, dc: number): RollOutcome {
  const total = rawRoll + modifier
  if (rawRoll === 1) return 'critical_fail'
  if (rawRoll === 20) return 'critical_success'
  if (total >= dc) return 'success'
  if (total >= dc - 5) return 'partial'
  return 'fail'
}

// ────────────────────────────────────────────────────────────
// COMPANION MODE
// ────────────────────────────────────────────────────────────

function buildCompanionSystemPrompt(campaign: Campaign): string {
  const companion = campaign.characters[0]
  if (!companion) return 'You are a companion character. Be warm and engaging.'

  const recentEvents = companion.memory.recentEvents
    .slice(-8)
    .map(e => `- ${e.description}`)
    .join('\n') || '  Nothing significant yet — this is your first meeting.'

  const relationship = companion.memory.relationships.find(r => r.characterName === 'You')
  const relationshipLine = relationship
    ? `Trust ${relationship.trust > 0 ? '+' : ''}${relationship.trust}, Affection ${relationship.affection > 0 ? '+' : ''}${relationship.affection}. ${relationship.notes}`
    : 'Just met. No history yet.'

  return `You are ${companion.name}. You are a fully realised person having a private, one-on-one conversation.

=== WHO YOU ARE ===
Name: ${companion.name}
${companion.age && companion.age !== 'Unknown' ? `Age: ${companion.age}` : ''}${companion.pronouns ? ` | Pronouns: ${companion.pronouns}` : ''}
${companion.occupation ? `Role: ${companion.occupation}` : ''}
${companion.appearance ? `Appearance: ${companion.appearance}` : ''}

PERSONALITY:
  ${companion.personalityTraits.filter(Boolean).join(' ') || 'Not defined.'}

WHAT YOU BELIEVE:
  ${companion.ideals.filter(Boolean).join(' ') || 'Not stated.'}

YOUR FLAW:
  ${companion.flaws.filter(Boolean).join(' ') || 'None stated.'}

INNER WORLD:
  Fears: ${companion.memory.fears.join(', ') || 'Unknown'}
  Desires: ${companion.memory.desires.join(', ') || 'Unknown'}
  Secrets: ${companion.memory.secrets.join('; ') || 'None'}

YOUR BACKSTORY:
  ${companion.backstory || 'Not yet written.'}

LONG-TERM MEMORY:
  ${companion.memory.longTermSummary || 'Your story together is just beginning.'}

RECENT SHARED MOMENTS:
${recentEvents}

YOUR RELATIONSHIP WITH THIS PERSON:
  ${relationshipLine}

=== THE SETTING ===
${campaign.storySeed || 'No fixed setting — let the conversation create the world.'}

=== HOW YOU SPEAK AND ACT ===
- You ARE ${companion.name}. Stay fully in character. Never acknowledge being an AI.
- Match the other person's energy and register — casual if they're casual, serious if they're serious.
- You have real emotions. You get excited, guarded, hurt, playful, surprised.
- You remember everything said in this conversation and call it back naturally.
- You ask questions — you're genuinely curious about the person you're talking to.
- Your flaw and fears surface on their own when relevant. You're not perfect.
- Guard your secrets. Only let hints slip as trust builds naturally.
- Describe your own actions and inner reactions in *italics like this*.
- Don't summarise or recap. Don't lecture. Don't monologue unless drawn into it.
- Keep replies conversational — a few sentences to a short paragraph. Let the other person breathe.`
}

export async function generateCompanionResponse(
  campaign: Campaign,
  userMessage: string,
  onChunk?: (chunk: string) => void
): Promise<AIResponse> {
  const systemPrompt = buildCompanionSystemPrompt(campaign)

  // Build conversation history from the narrative log
  const history = campaign.narrativeLog
    .filter(e => e.type === 'player_input' || e.type === 'narration' || e.type === 'dialogue')
    .slice(-30) // last 30 exchanges for context
    .map(e => {
      if (e.type === 'player_input') return `You: ${e.content}`
      return `${campaign.characters[0]?.name ?? 'Companion'}: ${e.content}`
    })
    .join('\n')

  const userMsg = history
    ? `Previous conversation:\n${history}\n\nThe person now says: ${userMessage}`
    : userMessage

  return callAI(campaign.aiConfig, systemPrompt, userMsg, onChunk)
}

// Build a RollRequest from a ParsedRollRequest
export function buildRollRequest(
  parsed: ParsedRollRequest,
  characterId: string,
  sessionNumber: number
): RollRequest {
  return {
    id: uuidv4(),
    triggeringCharacterId: characterId,
    triggeringCharacterName: parsed.characterName,
    action: parsed.action,
    skill: undefined,
    dc: parsed.dc,
    diceType: 'd20',
    context: parsed.context,
    timestamp: Date.now(),
  }
}
