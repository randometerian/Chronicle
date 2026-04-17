import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Scroll, Users, Sword, Heart, Settings, Trash2, ChevronRight, Clock, AlertTriangle, Wifi, WifiOff } from 'lucide-react'
import { useStore } from '../../store/useStore'
import { openSettings } from '../Shared/SettingsModal'

// ── Particle system ────────────────────────────────────────────────────────
type ParticleKind = 'ember' | 'spark' | 'ash'

interface Particle {
  id: number
  kind: ParticleKind
  x: number        // % from left (spawn position)
  startY: number   // % from bottom
  size: number
  duration: number
  color: string
  drift: number    // horizontal wander px
  wobble: number   // secondary x oscillation amplitude
}

let _particleId = 0

function spawnParticle(kind: ParticleKind): Particle {
  const id = _particleId++
  if (kind === 'ember') {
    const r = Math.random()
    return {
      id, kind,
      x: 3 + Math.random() * 94,
      startY: Math.random() * 20,
      size: 2.5 + Math.random() * 3.5,
      duration: 3500 + Math.random() * 4000,
      color: r > 0.55 ? '#fbbf24' : r > 0.3 ? '#f97316' : '#ef4444',
      drift: (Math.random() - 0.5) * 90,
      wobble: 10 + Math.random() * 20,
    }
  }
  if (kind === 'spark') {
    return {
      id, kind,
      x: 5 + Math.random() * 90,
      startY: Math.random() * 10,
      size: 1 + Math.random() * 1.5,
      duration: 800 + Math.random() * 1200,
      color: Math.random() > 0.5 ? '#fde68a' : '#fbbf24',
      drift: (Math.random() - 0.5) * 40,
      wobble: 0,
    }
  }
  // ash — slow, large, very faint
  return {
    id, kind,
    x: Math.random() * 100,
    startY: Math.random() * 40,
    size: 2 + Math.random() * 3,
    duration: 8000 + Math.random() * 8000,
    color: '#a8a29e',
    drift: (Math.random() - 0.5) * 120,
    wobble: 30 + Math.random() * 40,
  }
}

function useParticlePool(emberCount: number, sparkCount: number, ashCount: number) {
  const [particles, setParticles] = useState<Particle[]>([])

  useEffect(() => {
    const initial: Particle[] = [
      ...Array.from({ length: emberCount }, () => spawnParticle('ember')),
      ...Array.from({ length: sparkCount }, () => spawnParticle('spark')),
      ...Array.from({ length: ashCount }, () => spawnParticle('ash')),
    ]
    setParticles(initial)

    // Each particle loops independently — when its duration elapses, replace it in-place
    const timers = new Map<number, ReturnType<typeof setTimeout>>()

    const schedule = (p: Particle, delay: number) => {
      const t = setTimeout(() => {
        const next = spawnParticle(p.kind)
        setParticles(prev => prev.map(x => x.id === p.id ? { ...next, id: p.id } : x))
        schedule({ ...next, id: p.id }, next.duration)
      }, delay)
      timers.set(p.id, t)
    }

    // Stagger initial timers across [0, duration] so they don't all expire at once
    for (const p of initial) {
      schedule(p, Math.random() * p.duration)
    }

    return () => { timers.forEach(t => clearTimeout(t)) }
  }, [])

  return particles
}

function EmberParticle({ p }: { p: Particle }) {
  const maxOpacity = p.kind === 'ash' ? 0.18 : p.kind === 'spark' ? 1 : 0.85
  return (
    <motion.div
      key={p.id}
      initial={{ opacity: 0, x: 0, y: 0, scale: 1 }}
      animate={{
        opacity: [0, maxOpacity, maxOpacity * 0.8, 0],
        x: [0, p.drift * 0.4, p.drift, p.drift + (Math.random() - 0.5) * 30],
        y: [0, '-30vh', '-65vh', '-90vh'],
        scale: p.kind === 'spark' ? [1, 0.5, 0] : [1, 1.1, 0.7, 0],
      }}
      transition={{
        duration: p.duration / 1000,
        ease: 'easeOut',
        opacity: { times: [0, 0.08, 0.75, 1] },
        x: { times: [0, 0.3, 0.7, 1], ease: 'easeInOut' },
        y: { times: [0, 0.3, 0.7, 1] },
        scale: { times: [0, 0.15, 0.8, 1] },
      }}
      style={{
        position: 'absolute',
        bottom: `${p.startY}%`,
        left: `${p.x}%`,
        width: p.size,
        height: p.size,
        borderRadius: p.kind === 'ash' ? '2px' : '50%',
        background: p.color,
        boxShadow: p.kind !== 'ash' ? `0 0 ${p.size * 2.5}px ${p.color}, 0 0 ${p.size * 5}px ${p.color}88` : 'none',
        filter: p.kind === 'ash' ? 'blur(0.5px)' : 'none',
      }}
    />
  )
}

function Particles() {
  const particles = useParticlePool(22, 14, 8)
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Ground heat shimmer bar */}
      <div
        className="absolute bottom-0 left-0 right-0"
        style={{
          height: '80px',
          background: 'linear-gradient(to top, rgba(180,83,9,0.12) 0%, rgba(180,83,9,0.04) 60%, transparent 100%)',
          maskImage: 'linear-gradient(to right, transparent 0%, black 15%, black 85%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 15%, black 85%, transparent 100%)',
        }}
      />
      {particles.map(p => <EmberParticle key={p.id} p={p} />)}
    </div>
  )
}

// ── Background glow that slowly shifts ────────────────────────────────────
function BackgroundGlow() {
  return (
    <motion.div
      className="absolute inset-0 pointer-events-none"
      animate={{
        background: [
          'radial-gradient(ellipse at 20% 60%, rgba(180,83,9,0.09) 0%, transparent 50%), radial-gradient(ellipse at 80% 20%, rgba(124,58,237,0.06) 0%, transparent 40%), radial-gradient(ellipse at 50% 100%, rgba(180,83,9,0.13) 0%, transparent 40%), #0d0b09',
          'radial-gradient(ellipse at 30% 40%, rgba(180,83,9,0.07) 0%, transparent 50%), radial-gradient(ellipse at 70% 30%, rgba(124,58,237,0.08) 0%, transparent 40%), radial-gradient(ellipse at 40% 90%, rgba(180,83,9,0.10) 0%, transparent 40%), #0d0b09',
          'radial-gradient(ellipse at 15% 55%, rgba(180,83,9,0.11) 0%, transparent 50%), radial-gradient(ellipse at 85% 15%, rgba(124,58,237,0.05) 0%, transparent 40%), radial-gradient(ellipse at 55% 95%, rgba(180,83,9,0.12) 0%, transparent 40%), #0d0b09',
          'radial-gradient(ellipse at 20% 60%, rgba(180,83,9,0.09) 0%, transparent 50%), radial-gradient(ellipse at 80% 20%, rgba(124,58,237,0.06) 0%, transparent 40%), radial-gradient(ellipse at 50% 100%, rgba(180,83,9,0.13) 0%, transparent 40%), #0d0b09',
        ],
      }}
      transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
    />
  )
}

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  })
}

export default function MainMenu() {
  const navigate = useNavigate()
  const { campaignList, loadCampaignList, loadCampaign, deleteCampaign, isAiConnected, checkAIConnection } = useStore()
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    loadCampaignList()
    checkAIConnection()
  }, [])

  const handleContinue = async (id: string, mode?: string) => {
    await loadCampaign(id)
    if (mode === 'companion') {
      navigate(`/companion/${id}`)
    } else {
      navigate(`/game/${id}`)
    }
  }

  const handleDelete = async (id: string) => {
    if (deletingId === id) {
      await deleteCampaign(id)
      setDeletingId(null)
    } else {
      setDeletingId(id)
      setTimeout(() => setDeletingId(null), 3000)
    }
  }

  return (
    <div className="h-screen w-screen flex flex-col relative overflow-hidden" style={{ background: '#0a0806' }}>
      <BackgroundGlow />
      <Particles />

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between px-8 pt-7 pb-3">
        <div>
          <motion.h1
            className="font-display text-4xl text-gold-400 select-none"
            style={{ textShadow: '0 0 30px rgba(251,191,36,0.6), 0 0 70px rgba(251,191,36,0.25), 0 0 120px rgba(251,191,36,0.1)' }}
            animate={{ textShadow: [
              '0 0 30px rgba(251,191,36,0.6), 0 0 70px rgba(251,191,36,0.25), 0 0 120px rgba(251,191,36,0.1)',
              '0 0 40px rgba(251,191,36,0.8), 0 0 90px rgba(251,191,36,0.35), 0 0 140px rgba(251,191,36,0.15)',
              '0 0 30px rgba(251,191,36,0.6), 0 0 70px rgba(251,191,36,0.25), 0 0 120px rgba(251,191,36,0.1)',
            ]}}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          >
            Chronicle
          </motion.h1>
          <p className="font-heading text-xs text-gold-700 tracking-[0.3em] mt-1 uppercase">AI Roleplay Engine</p>
        </div>

        <div className="flex items-center gap-3">
          <motion.button
            onClick={openSettings}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full border transition-colors text-xs font-heading"
            style={{
              borderColor: isAiConnected ? 'rgba(74,222,128,0.35)' : 'rgba(239,68,68,0.35)',
              background: isAiConnected ? 'rgba(74,222,128,0.06)' : 'rgba(239,68,68,0.06)',
              color: isAiConnected ? '#4ade80' : '#f87171',
            }}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
          >
            {isAiConnected ? <Wifi size={11} /> : <WifiOff size={11} />}
            {isAiConnected ? 'AI Connected' : 'AI Not Configured'}
          </motion.button>

          <motion.button
            className="btn-secondary flex items-center gap-2 text-xs"
            onClick={openSettings}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
          >
            <Settings size={13} />
            Settings
          </motion.button>
        </div>
      </div>

      {/* AI Setup Banner */}
      <AnimatePresence>
        {!isAiConnected && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="relative z-10 mx-8 mb-1"
          >
            <button
              onClick={openSettings}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg border text-left transition-all hover:border-gold-600/50"
              style={{ borderColor: 'rgba(251,191,36,0.2)', background: 'rgba(251,191,36,0.03)' }}
            >
              <AlertTriangle size={13} className="text-gold-500 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-heading text-xs text-gold-400 tracking-wide">No AI configured</p>
                <p className="font-body text-xs text-stone-500 mt-0.5">Chronicle needs an AI model to generate your story. Click to set one up.</p>
              </div>
              <ChevronRight size={13} className="text-gold-600 flex-shrink-0" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="relative z-10 flex flex-1 gap-6 px-8 pb-8 overflow-hidden pt-2">

        {/* Left — Mode Cards */}
        <div className="flex flex-col gap-3 w-80 flex-shrink-0">
          <div className="ornate-divider"><span>Begin</span></div>

          {/* Narrator Mode */}
          <motion.button
            className="parchment-card rounded-xl p-5 text-left group cursor-pointer relative overflow-hidden"
            whileHover={{ scale: 1.015, y: -3 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => navigate('/setup?mode=fully_automated')}
            style={{ border: '1px solid rgba(180,120,30,0.35)' }}
          >
            <motion.div
              className="absolute inset-0"
              style={{ background: 'linear-gradient(135deg, rgba(251,191,36,0.07) 0%, transparent 60%)' }}
              initial={{ opacity: 0 }}
              whileHover={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
            />
            {/* top-edge highlight on hover */}
            <motion.div
              className="absolute top-0 left-4 right-4 h-px"
              style={{ background: 'linear-gradient(to right, transparent, rgba(251,191,36,0.5), transparent)' }}
              initial={{ opacity: 0 }}
              whileHover={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
            />
            <div className="flex items-start gap-4 relative">
              <motion.div
                className="w-11 h-11 rounded-lg bg-gold-600/10 border border-gold-600/25 flex items-center justify-center flex-shrink-0"
                whileHover={{ borderColor: 'rgba(251,191,36,0.5)', background: 'rgba(251,191,36,0.15)' }}
              >
                <Users size={20} className="text-gold-400" />
              </motion.div>
              <div>
                <h3 className="font-heading text-gold-300 text-sm mb-1 tracking-wide">Narrator Mode</h3>
                <p className="text-xs text-parchment-300/65 leading-relaxed font-body">
                  You direct the story. AI plays every character — voicing them, acting on their goals, reacting to the world.
                </p>
                <div className="flex items-center gap-1 mt-2.5 text-gold-600/80 text-xs font-heading tracking-wide">
                  <span>Start as Narrator</span>
                  <ChevronRight size={11} />
                </div>
              </div>
            </div>
          </motion.button>

          {/* Player Mode */}
          <motion.button
            className="parchment-card rounded-xl p-5 text-left group cursor-pointer relative overflow-hidden"
            whileHover={{ scale: 1.015, y: -3 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => navigate('/setup?mode=playable')}
            style={{ border: '1px solid rgba(100,60,180,0.35)' }}
          >
            <motion.div
              className="absolute inset-0"
              style={{ background: 'linear-gradient(135deg, rgba(124,58,237,0.08) 0%, transparent 60%)' }}
              initial={{ opacity: 0 }}
              whileHover={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
            />
            <motion.div
              className="absolute top-0 left-4 right-4 h-px"
              style={{ background: 'linear-gradient(to right, transparent, rgba(124,58,237,0.5), transparent)' }}
              initial={{ opacity: 0 }}
              whileHover={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
            />
            <div className="flex items-start gap-4 relative">
              <motion.div
                className="w-11 h-11 rounded-lg bg-arcane-600/10 border border-arcane-600/25 flex items-center justify-center flex-shrink-0"
                whileHover={{ borderColor: 'rgba(124,58,237,0.5)', background: 'rgba(124,58,237,0.15)' }}
              >
                <Sword size={20} className="text-arcane-400" />
              </motion.div>
              <div>
                <h3 className="font-heading text-arcane-300 text-sm mb-1 tracking-wide">Player Mode</h3>
                <p className="text-xs text-parchment-300/65 leading-relaxed font-body">
                  You are the main character. AI runs the world, all other characters, and the unfolding story.
                </p>
                <div className="flex items-center gap-1 mt-2.5 text-arcane-500/80 text-xs font-heading tracking-wide">
                  <span>Play as Character</span>
                  <ChevronRight size={11} />
                </div>
              </div>
            </div>
          </motion.button>

          {/* Companion Mode */}
          <motion.button
            className="parchment-card rounded-xl p-5 text-left group cursor-pointer relative overflow-hidden"
            whileHover={{ scale: 1.015, y: -3 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => navigate('/companion-setup')}
            style={{ border: '1px solid rgba(120,50,150,0.35)' }}
          >
            <motion.div
              className="absolute inset-0"
              style={{ background: 'linear-gradient(135deg, rgba(168,85,247,0.07) 0%, transparent 60%)' }}
              initial={{ opacity: 0 }}
              whileHover={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
            />
            <motion.div
              className="absolute top-0 left-4 right-4 h-px"
              style={{ background: 'linear-gradient(to right, transparent, rgba(168,85,247,0.5), transparent)' }}
              initial={{ opacity: 0 }}
              whileHover={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
            />
            <div className="flex items-start gap-4 relative">
              <motion.div
                className="w-11 h-11 rounded-lg bg-purple-900/20 border border-purple-700/25 flex items-center justify-center flex-shrink-0"
                whileHover={{ borderColor: 'rgba(168,85,247,0.5)', background: 'rgba(168,85,247,0.15)' }}
              >
                <Heart size={20} className="text-purple-400" />
              </motion.div>
              <div>
                <h3 className="font-heading text-purple-300 text-sm mb-1 tracking-wide">Companion Mode</h3>
                <p className="text-xs text-parchment-300/65 leading-relaxed font-body">
                  Build one character in depth and have a personal, one-on-one conversation. They remember everything.
                </p>
                <div className="flex items-center gap-1 mt-2.5 text-purple-500/80 text-xs font-heading tracking-wide">
                  <span>Meet Your Companion</span>
                  <ChevronRight size={11} />
                </div>
              </div>
            </div>
          </motion.button>
        </div>

        {/* Right — Story List */}
        <div className="flex flex-col flex-1 min-w-0">
          <div className="ornate-divider"><span>Your Stories</span></div>

          {campaignList.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-4 opacity-30">
              <Scroll size={44} className="text-gold-600" />
              <p className="font-heading text-gold-600 text-sm tracking-widest">No stories yet</p>
              <p className="font-body text-parchment-300/60 text-xs">Choose a mode on the left to begin</p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              <AnimatePresence>
                {[...campaignList]
                  .sort((a, b) => b.updatedAt - a.updatedAt)
                  .map((meta, i) => (
                    <motion.div
                      key={meta.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20, height: 0 }}
                      transition={{ delay: i * 0.04 }}
                      className="group relative"
                      onClick={() => handleContinue(meta.id, meta.mode)}
                    >
                      <div
                        className="parchment-card rounded-xl p-4 flex items-center gap-4 cursor-pointer transition-all"
                        style={{ border: '1px solid rgba(60,46,30,0.8)' }}
                      >
                        {/* Mode icon */}
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 transition-all group-hover:scale-110 ${
                          meta.mode === 'fully_automated' ? 'bg-gold-600/10 border border-gold-600/20 group-hover:border-gold-500/40'
                          : meta.mode === 'companion' ? 'bg-purple-900/20 border border-purple-700/20 group-hover:border-purple-500/40'
                          : 'bg-arcane-600/10 border border-arcane-600/20 group-hover:border-arcane-400/40'
                        }`}>
                          {meta.mode === 'fully_automated' ? <Users size={16} className="text-gold-500" />
                            : meta.mode === 'companion' ? <Heart size={16} className="text-purple-400" />
                            : <Sword size={16} className="text-arcane-400" />}
                        </div>

                        <div className="flex-1 min-w-0">
                          <h4 className="font-heading text-parchment-100 text-sm truncate group-hover:text-gold-200 transition-colors">{meta.title}</h4>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="text-xs text-stone-600 font-body">
                              {meta.mode === 'fully_automated' ? 'Narrator' : meta.mode === 'companion' ? 'Companion' : 'Player'}
                            </span>
                            <span className="text-stone-700">·</span>
                            <span className="text-xs text-stone-600 font-body">{meta.characterCount} char{meta.characterCount !== 1 ? 's' : ''}</span>
                            <span className="text-stone-700">·</span>
                            <span className="text-xs text-stone-600 font-body flex items-center gap-1">
                              <Clock size={9} />{formatDate(meta.updatedAt)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="font-heading text-xs text-stone-700 group-hover:text-gold-600 transition-colors flex items-center gap-1">
                            Continue <ChevronRight size={11} />
                          </span>
                          <button
                            className={`p-1.5 rounded border transition-all ml-1 ${
                              deletingId === meta.id
                                ? 'border-blood-500/60 text-blood-400 bg-blood-600/10'
                                : 'border-stone-800 text-stone-700 hover:border-blood-600/50 hover:text-blood-400'
                            }`}
                            onClick={e => { e.stopPropagation(); handleDelete(meta.id) }}
                            title={deletingId === meta.id ? 'Click again to confirm delete' : 'Delete story'}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>

                      {/* hover left-edge accent */}
                      <motion.div
                        className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full"
                        style={{
                          background: meta.mode === 'fully_automated' ? '#d97706'
                            : meta.mode === 'companion' ? '#9333ea'
                            : '#7c3aed',
                        }}
                        initial={{ opacity: 0, scaleY: 0 }}
                        whileHover={{ opacity: 1, scaleY: 1 }}
                        transition={{ duration: 0.15 }}
                      />
                    </motion.div>
                  ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
