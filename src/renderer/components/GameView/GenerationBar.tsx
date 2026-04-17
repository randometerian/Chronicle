import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useStore } from '../../store/useStore'

interface Props {
  // The live streaming content from the active entry — used to count tokens
  streamingContent: string
}

// Rough token estimator: ~4 chars per token on average
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}

export default function GenerationBar({ streamingContent }: Props) {
  const { isGenerating, activeCampaign } = useStore()
  const maxTokens = activeCampaign?.aiConfig.maxResponseTokens ?? 1024

  const [displayPct, setDisplayPct] = useState(0)
  const [phase, setPhase] = useState<'idle' | 'filling' | 'finishing'>('idle')
  const animFrameRef = useRef<number | null>(null)
  const targetRef = useRef(0)
  const displayRef = useRef(0)

  // Compute target % from streamed tokens
  useEffect(() => {
    if (!isGenerating) return
    const tokens = estimateTokens(streamingContent)
    // Never exceed 92% while still streaming — leave room for the "finishing" sweep
    const raw = tokens / maxTokens
    targetRef.current = Math.min(raw * 100, 92)
  }, [streamingContent, isGenerating, maxTokens])

  // Smooth animation loop — display chases target with easing
  useEffect(() => {
    if (!isGenerating) return

    setPhase('filling')
    setDisplayPct(0)
    displayRef.current = 0
    targetRef.current = 0

    const tick = () => {
      const diff = targetRef.current - displayRef.current
      // Ease toward target: faster when far, slower when close
      const step = diff > 0 ? Math.max(0.15, diff * 0.06) : 0
      displayRef.current = Math.min(displayRef.current + step, targetRef.current)
      setDisplayPct(displayRef.current)
      animFrameRef.current = requestAnimationFrame(tick)
    }

    animFrameRef.current = requestAnimationFrame(tick)
    return () => {
      if (animFrameRef.current !== null) cancelAnimationFrame(animFrameRef.current)
    }
  }, [isGenerating])

  // When generation ends, sweep to 100% then fade out
  useEffect(() => {
    if (isGenerating) return
    if (phase === 'idle') return

    // Stop the chase loop
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current)
      animFrameRef.current = null
    }

    setPhase('finishing')
    setDisplayPct(100)

    const timer = setTimeout(() => {
      setPhase('idle')
      setDisplayPct(0)
      displayRef.current = 0
      targetRef.current = 0
    }, 600)

    return () => clearTimeout(timer)
  }, [isGenerating])

  const tokenCount = estimateTokens(streamingContent)
  const visible = phase !== 'idle'

  // Color shifts from calm blue-gold → amber → red as we approach the token limit
  const pct = displayPct
  const barColor = pct < 50
    ? '#fbbf24'                      // gold
    : pct < 80
    ? `hsl(${40 - (pct - 50) * 0.8}, 90%, 55%)`   // gold → orange
    : `hsl(${16 - (pct - 80) * 0.4}, 85%, 52%)`   // orange → red

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, scaleY: 0 }}
          animate={{ opacity: 1, scaleY: 1 }}
          exit={{ opacity: 0, scaleY: 0 }}
          style={{ transformOrigin: 'top' }}
          className="relative overflow-hidden flex-shrink-0"
        >
          {/* Track */}
          <div
            className="w-full relative"
            style={{ height: 3, background: 'rgba(255,255,255,0.04)' }}
          >
            {/* Fill */}
            <motion.div
              className="absolute inset-y-0 left-0"
              style={{
                width: `${displayPct}%`,
                background: phase === 'finishing'
                  ? `linear-gradient(to right, ${barColor}40, ${barColor})`
                  : `linear-gradient(to right, ${barColor}60, ${barColor})`,
                boxShadow: `0 0 8px ${barColor}80`,
                transition: phase === 'finishing' ? 'width 0.4s ease-out' : undefined,
              }}
            />

            {/* Shimmer sweep on the leading edge */}
            {phase === 'filling' && (
              <motion.div
                className="absolute inset-y-0"
                style={{
                  left: `${Math.max(0, displayPct - 6)}%`,
                  width: '6%',
                  background: `linear-gradient(to right, transparent, ${barColor}ff, transparent)`,
                  filter: 'blur(1px)',
                }}
              />
            )}
          </div>

          {/* Token counter label */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2"
            style={{ top: 3, transform: 'translateY(-50%)' }}
          >
            <span
              className="font-mono text-[0.55rem] tracking-widest select-none"
              style={{ color: `${barColor}cc` }}
            >
              {phase === 'finishing'
                ? 'done'
                : `~${tokenCount} / ${maxTokens} tok`}
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
