import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Dice6, User, BookOpen, AlertCircle } from 'lucide-react'
import type { NarrativeEntry, Character } from '../../types'

interface Props {
  log: NarrativeEntry[]
  characters: Character[]
  isGenerating: boolean
}

function getCharacterColor(name: string): string {
  const colors = [
    '#fbbf24', '#a78bfa', '#34d399', '#f87171',
    '#60a5fa', '#fb923c', '#e879f9', '#4ade80',
  ]
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return colors[Math.abs(hash) % colors.length]
}

function NarrativeEntryView({ entry, characters }: { entry: NarrativeEntry; characters: Character[] }) {
  const char = characters.find(c => c.id === entry.speakerId)
  const color = entry.speakerName ? getCharacterColor(entry.speakerName) : '#e8c07d'

  if (entry.type === 'system') {
    return (
      <div className="flex items-center gap-2 py-2 px-4">
        <AlertCircle size={13} className="text-blood-400 flex-shrink-0" />
        <p className="font-body text-sm text-blood-400 italic">{entry.content}</p>
      </div>
    )
  }

  if (entry.type === 'player_input') {
    const playerChar = characters.find(c => c.isPlayerCharacter || c.isMainCharacter)
    const inputLabel = playerChar ? playerChar.name : 'Narrator'
    return (
      <motion.div
        initial={{ opacity: 0, x: -8 }}
        animate={{ opacity: 1, x: 0 }}
        className="flex gap-3 py-3 px-4 bg-stone-900/30 border-l-2 border-gold-600/40"
      >
        <div className="w-6 h-6 rounded-full bg-gold-600/20 border border-gold-600/30 flex items-center justify-center flex-shrink-0 mt-0.5">
          <User size={12} className="text-gold-500" />
        </div>
        <div>
          <span className="font-heading text-xs text-gold-500 tracking-widest uppercase block mb-1">{inputLabel}</span>
          <p className="narrative-text text-sm">{entry.content}</p>
        </div>
      </motion.div>
    )
  }

  if (entry.type === 'roll_request') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex items-center gap-3 py-3 px-4 my-2 mx-4 rounded-lg bg-stone-900/50 border border-gold-600/20"
      >
        <Dice6 size={18} className="text-gold-500 flex-shrink-0 animate-pulse" />
        <div>
          <p className="font-heading text-xs text-gold-500 tracking-wide">Roll Required</p>
          <p className="font-body text-sm text-parchment-200/80 mt-0.5">{entry.content}</p>
          {entry.rollRequest && (
            <p className="font-body text-xs text-stone-500 mt-0.5">
              {entry.rollRequest.skill ?? entry.rollRequest.ability ?? 'Check'} · DC {entry.rollRequest.dc}
            </p>
          )}
        </div>
      </motion.div>
    )
  }

  if (entry.type === 'roll_result') {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="py-2 px-4"
      >
        <div className="ornate-divider"><span>Roll Result</span></div>
        <p className="narrative-text text-sm mt-2">{entry.content}</p>
      </motion.div>
    )
  }

  if (entry.type === 'dialogue') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        className="py-2 px-4"
      >
        <span
          className="font-heading text-xs tracking-widest uppercase"
          style={{ color }}
        >
          {entry.speakerName}
        </span>
        <p className="narrative-text text-base mt-0.5">
          <span className="text-stone-400">"</span>
          {entry.content}
          <span className="text-stone-400">"</span>
        </p>
      </motion.div>
    )
  }

  // Default: narration
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className="py-3 px-4"
    >
      {entry.speakerName && (
        <span
          className="font-heading text-xs tracking-widest uppercase block mb-1"
          style={{ color }}
        >
          {entry.speakerName}
        </span>
      )}
      <p
        className={`narrative-text text-base leading-relaxed ${
          entry.isStreaming ? 'streaming-cursor' : ''
        }`}
      >
        {entry.content}
        {!entry.content && entry.isStreaming && (
          <span className="text-gold-500 animate-pulse">▊</span>
        )}
      </p>
    </motion.div>
  )
}

export default function NarrativePanel({ log, characters, isGenerating }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const userScrolled = useRef(false)

  // Auto-scroll to bottom unless user has scrolled up
  useEffect(() => {
    if (!userScrolled.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [log])

  const handleScroll = () => {
    if (!containerRef.current) return
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 80
    userScrolled.current = !isNearBottom
  }

  if (log.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 opacity-40">
        <BookOpen size={40} className="text-gold-600" />
        <p className="font-heading text-gold-600 text-sm tracking-wide">Your story awaits...</p>
        <div className="flex gap-1">
          <div className="w-1.5 h-1.5 bg-gold-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <div className="w-1.5 h-1.5 bg-gold-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <div className="w-1.5 h-1.5 bg-gold-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-y-auto"
      onScroll={handleScroll}
      style={{
        background: 'linear-gradient(to bottom, #0d0b09 0%, #0f0d0a 100%)',
      }}
    >
      {/* Session header */}
      <div className="px-4 pt-6 pb-2 text-center">
        <div className="ornate-divider"><span>Session Begins</span></div>
      </div>

      {/* Entries */}
      <div className="space-y-1 pb-4">
        <AnimatePresence initial={false}>
          {log.map((entry) => (
            <NarrativeEntryView
              key={entry.id}
              entry={entry}
              characters={characters}
            />
          ))}
        </AnimatePresence>
      </div>

      {/* Loading indicator when generating but no streaming entry yet */}
      {isGenerating && log[log.length - 1]?.isStreaming === false && (
        <div className="flex items-center gap-2 px-4 py-3 text-gold-600">
          <div className="flex gap-1">
            <div className="w-1.5 h-1.5 bg-gold-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
            <div className="w-1.5 h-1.5 bg-gold-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
            <div className="w-1.5 h-1.5 bg-gold-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
          <span className="font-body text-xs italic">The story continues...</span>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  )
}
