import { motion, AnimatePresence } from 'framer-motion'
import { Heart, Shield, Zap, User, Crown, Eye, Star, Users, Brain } from 'lucide-react'
import { useStore } from '../../store/useStore'
import type { Character, WorldState } from '../../types'

function getHPColor(current: number, max: number): string {
  const ratio = current / max
  if (ratio > 0.6) return '#4ade80'
  if (ratio > 0.3) return '#fbbf24'
  return '#ef4444'
}

function getModifier(score: number): string {
  const mod = Math.floor((score - 10) / 2)
  return mod >= 0 ? `+${mod}` : `${mod}`
}

function MiniCharacterCard({ char }: { char: Character }) {
  const { setSelectedCharacter, setShowCharacterCard } = useStore()

  const hpRatio = char.hp.current / char.hp.max
  const hpColor = getHPColor(char.hp.current, char.hp.max)

  const handleClick = () => {
    setSelectedCharacter(char.id)
    setShowCharacterCard(true)
  }

  return (
    <motion.button
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={{ x: 2 }}
      onClick={handleClick}
      className="w-full text-left parchment-card rounded-lg p-3 group cursor-pointer transition-all hover:border-gold-600/30"
      style={{ border: '1px solid #2a2010' }}
    >
      {/* Portrait + Name Row */}
      <div className="flex items-center gap-2.5 mb-2.5">
        <div className="w-10 h-10 rounded-lg bg-stone-900 border border-stone-700 flex items-center justify-center overflow-hidden flex-shrink-0">
          {char.portraitUrl ? (
            <img src={char.portraitUrl} className="w-full h-full object-cover" alt={char.name} />
          ) : (
            <User size={18} className="text-stone-600" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <p className="font-heading text-xs text-parchment-100 truncate">{char.name}</p>
            {char.isMainCharacter && (
              <span className="text-arcane-400 text-xs flex-shrink-0">★</span>
            )}
          </div>
          <p className="font-body text-xs text-stone-500 truncate">
            {char.race} {char.class}
          </p>
        </div>
        <span className="font-heading text-xs text-stone-600 flex-shrink-0">
          Lv{char.level}
        </span>
      </div>

      {/* HP Bar */}
      <div className="space-y-1 mb-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <Heart size={10} style={{ color: hpColor }} />
            <span className="font-heading text-xs" style={{ color: hpColor }}>
              {char.hp.current}/{char.hp.max}
            </span>
          </div>
          <div className="flex items-center gap-1 text-stone-500">
            <Shield size={10} />
            <span className="font-heading text-xs">{char.ac}</span>
          </div>
        </div>
        <div className="hp-bar">
          <div
            className="hp-fill"
            style={{
              width: `${Math.max(0, hpRatio * 100)}%`,
              background: `linear-gradient(to right, ${hpColor}88, ${hpColor})`,
            }}
          />
        </div>
      </div>

      {/* Mini ability scores */}
      <div className="grid grid-cols-6 gap-0.5">
        {(['strength','dexterity','constitution','intelligence','wisdom','charisma'] as const).map(key => (
          <div key={key} className="text-center">
            <div className="font-heading text-xs text-gold-500" style={{ fontSize: '0.6rem' }}>
              {getModifier(char.abilityScores[key])}
            </div>
            <div className="text-stone-600" style={{ fontSize: '0.5rem', fontFamily: 'Cinzel, serif' }}>
              {key.slice(0, 3).toUpperCase()}
            </div>
          </div>
        ))}
      </div>

      {/* Conditions */}
      {char.conditions.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {char.conditions.slice(0, 3).map(cond => (
            <span
              key={cond}
              className="text-xs px-1.5 py-0.5 rounded bg-blood-600/20 border border-blood-600/30 text-blood-400 font-heading"
              style={{ fontSize: '0.6rem' }}
            >
              {cond}
            </span>
          ))}
          {char.conditions.length > 3 && (
            <span className="text-xs text-stone-600" style={{ fontSize: '0.6rem' }}>
              +{char.conditions.length - 3}
            </span>
          )}
        </div>
      )}

      {/* Active goals preview */}
      {char.memory.activeGoals.length > 0 && char.memory.activeGoals[0] && (
        <div className="mt-2 pt-2 border-t border-stone-800/50">
          <p className="text-stone-600 italic truncate" style={{ fontSize: '0.65rem', fontFamily: 'Crimson Pro, serif' }}>
            ↳ {char.memory.activeGoals[0]}
          </p>
        </div>
      )}

      {/* Click hint */}
      <div className="mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <p className="text-gold-600 text-center" style={{ fontSize: '0.6rem', fontFamily: 'Cinzel, serif' }}>
          CLICK TO VIEW FULL CARD
        </p>
      </div>
    </motion.button>
  )
}

const TIER_CONFIG = [
  { label: 'Stranger', color: '#78716c', icon: Eye },
  { label: 'Acquainted', color: '#fbbf24', icon: Users },
  { label: 'Known', color: '#a78bfa', icon: Brain },
  { label: 'Chronicled', color: '#4ade80', icon: Star },
]

function getAutoTier(char: Character): 0|1|2|3 {
  const hasOccupation = !!char.occupation
  const hasFactions = (char.factions ?? []).filter(Boolean).length > 0
  const hasFirstEncounter = !!char.firstEncounter
  const hasRumors = (char.rumorsAndLore ?? []).filter(Boolean).length > 0
  const hasBackstory = !!char.backstory
  const hasPersonality = char.personalityTraits?.filter(Boolean).length > 0
  const hasMemory = char.memory.recentEvents.length > 0 || !!char.memory.longTermSummary
  const hasRelationships = char.memory.relationships.length > 0
  let t: 0|1|2|3 = 0
  if (hasOccupation || hasFactions || hasFirstEncounter) t = 1
  if (t >= 1 && (hasRumors || hasBackstory || hasPersonality)) t = 2
  if (t >= 2 && (hasMemory || hasRelationships)) t = 3
  return t
}

function NpcMiniCard({ char }: { char: Character }) {
  const { setSelectedCharacter, setShowCharacterCard } = useStore()
  const tier = getAutoTier(char)
  const tierCfg = TIER_CONFIG[tier]
  const TierIcon = tierCfg.icon

  const handleClick = () => {
    setSelectedCharacter(char.id)
    setShowCharacterCard(true)
  }

  return (
    <motion.button
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={{ x: 2 }}
      onClick={handleClick}
      className="w-full text-left parchment-card rounded-lg p-2.5 group cursor-pointer transition-all hover:border-gold-600/30"
      style={{ border: `1px solid ${tierCfg.color}30` }}
    >
      <div className="flex items-center gap-2">
        {/* Portrait */}
        <div className="w-8 h-8 rounded-lg bg-stone-900 border border-stone-800 flex items-center justify-center overflow-hidden flex-shrink-0">
          {char.portraitUrl ? (
            <img src={char.portraitUrl} className="w-full h-full object-cover" alt={char.name} />
          ) : (
            <User size={14} className="text-stone-600" />
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="font-heading text-xs text-parchment-100 truncate" style={{ fontSize: '0.7rem' }}>{char.name}</p>
            <div className="flex-shrink-0 flex items-center gap-0.5" style={{ color: tierCfg.color }}>
              <TierIcon size={9} />
            </div>
          </div>
          {char.occupation && (
            <p className="font-body text-xs text-stone-500 truncate" style={{ fontSize: '0.65rem' }}>{char.occupation}</p>
          )}
          {char.factions && char.factions[0] && !char.occupation && (
            <p className="font-body text-xs truncate" style={{ fontSize: '0.65rem', color: tierCfg.color + 'aa' }}>
              {char.factions[0]}
            </p>
          )}
        </div>

        {/* Tier dots */}
        <div className="flex flex-col gap-0.5 flex-shrink-0">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="w-1 h-1 rounded-full" style={{ background: i <= tier ? tierCfg.color : '#3a2e1e' }} />
          ))}
        </div>
      </div>

      {/* Factions row */}
      {char.factions && char.factions.length > 0 && char.occupation && (
        <div className="flex flex-wrap gap-1 mt-1.5">
          {char.factions.slice(0, 2).map((f, i) => (
            <span key={i} className="font-heading px-1 py-0.5 rounded border"
              style={{ fontSize: '0.55rem', color: tierCfg.color + 'cc', borderColor: tierCfg.color + '40', background: tierCfg.color + '0a' }}>
              {f}
            </span>
          ))}
          {char.factions.length > 2 && (
            <span className="text-stone-600" style={{ fontSize: '0.55rem', fontFamily: 'Cinzel, serif' }}>+{char.factions.length - 2}</span>
          )}
        </div>
      )}

      <div className="mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
        <p className="text-gold-600 text-center" style={{ fontSize: '0.55rem', fontFamily: 'Cinzel, serif' }}>VIEW NPC FILE</p>
      </div>
    </motion.button>
  )
}

interface Props {
  characters: Character[]
  worldState: WorldState
}

export default function CharacterPanel({ characters, worldState }: Props) {
  const playerChars = characters.filter(c => c.isPlayerCharacter || c.isMainCharacter)
  const npcs = characters.filter(c => !c.isPlayerCharacter && !c.isMainCharacter)

  // Sort NPCs: companions first, then by tier desc, then by name
  const sortedNpcs = [...npcs].sort((a, b) => getAutoTier(b) - getAutoTier(a))

  return (
    <div className="p-3 space-y-3">

      {/* Player Characters */}
      <div className="ornate-divider"><span>Party</span></div>
      {playerChars.length === 0 ? (
        <p className="text-center text-xs text-stone-600 font-body py-2">No player characters</p>
      ) : (
        playerChars.map(char => <MiniCharacterCard key={char.id} char={char} />)
      )}

      {/* NPCs */}
      {sortedNpcs.length > 0 && (
        <>
          <div className="ornate-divider"><span>Encountered</span></div>
          <div className="space-y-1.5">
            {sortedNpcs.map(char => <NpcMiniCard key={char.id} char={char} />)}
          </div>
        </>
      )}

    </div>
  )
}
