import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Scroll, Users, Sword, Settings, Trash2, ChevronRight, Clock, AlertTriangle, Wifi, WifiOff } from 'lucide-react'
import { useStore } from '../../store/useStore'
import { openSettings } from '../Shared/SettingsModal'

// ── Particle system ────────────────────────────────────────────────────────
interface Particle {
  id: number
  x: number
  size: number
  duration: number
  delay: number
  color: string
  drift: number
}

function useParticles(count: number) {
  const [particles, setParticles] = useState<Particle[]>([])
  const nextId = useRef(0)

  const spawn = (): Particle => ({
    id: nextId.current++,
    x: 5 + Math.random() * 90,
    size: 1.5 + Math.random() * 3,
    duration: 3000 + Math.random() * 4000,
    delay: 0,
    color: Math.random() > 0.6 ? '#fbbf24' : Math.random() > 0.5 ? '#d97706' : '#f97316',
    drift: (Math.random() - 0.5) * 60,
  })

  useEffect(() => {
    // Initial batch
    setParticles(Array.from({ length: count }, spawn))

    // Stagger respawns so they don't all expire together
    const timers: ReturnType<typeof setTimeout>[] = []
    for (let i = 0; i < count; i++) {
      const stagger = Math.random() * 6000
      const scheduleRespawn = (delay: number) => {
        const t = setTimeout(() => {
          setParticles(prev => {
            const next = [...prev]
            const idx = next.findIndex(p => p.id === i + (nextId.current - count))
            const fresh = spawn()
            if (idx !== -1) next[idx] = fresh
            else next.push(fresh)
            return next
          })
          scheduleRespawn(fresh.duration)
          var fresh = spawn()
        }, delay)
        timers.push(t)
      }
      const initial = spawn()
      // Replace particle i after its duration
      const t = setTimeout(() => {
        const loop = () => {
          const p = spawn()
          setParticles(prev => [...prev.slice(-count + 1), p])
          timers.push(setTimeout(loop, p.duration))
        }
        loop()
      }, stagger)
      timers.push(t)
    }

    return () => timers.forEach(clearTimeout)
  }, [])

  return particles
}

function Particles() {
  const particles = useParticles(18)
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {particles.map(p => (
        <motion.div
          key={p.id}
          initial={{ y: '100vh', x: 0, opacity: 0, scale: 1 }}
          animate={{
            y: '-20vh',
            x: p.drift,
            opacity: [0, 0.9, 0.7, 0],
            scale: [1, 1.2, 0.6, 0],
          }}
          transition={{
            duration: p.duration / 1000,
            ease: 'easeOut',
            opacity: { times: [0, 0.1, 0.7, 1] },
            scale: { times: [0, 0.2, 0.8, 1] },
          }}
          style={{
            position: 'absolute',
            bottom: `${Math.random() * 35}%`,
            left: `${p.x}%`,
            width: p.size,
            height: p.size,
            borderRadius: '50%',
            background: p.color,
            boxShadow: `0 0 ${p.size * 3}px ${p.color}`,
          }}
        />
      ))}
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
  const { campaignList, loadCampaignList, loadCampaign, deleteCampaign, isAiConnected, checkAIConnection, aiConfig } = useStore()
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    loadCampaignList()
    checkAIConnection()
  }, [])

  const handleContinue = async (id: string) => {
    await loadCampaign(id)
    navigate(`/game/${id}`)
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

  const isDefaultEndpoint = aiConfig.endpoint === 'http://localhost:8080/v1/chat/completions'

  return (
    <div className="h-screen w-screen flex flex-col relative overflow-hidden">
      <BackgroundGlow />
      <Particles />

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between px-8 pt-8 pb-4">
        <div>
          <h1 className="font-display text-3xl text-gold-400" style={{ textShadow: '0 0 40px rgba(251,191,36,0.5), 0 0 80px rgba(251,191,36,0.2)' }}>
            Chronicle
          </h1>
          <p className="font-heading text-xs text-gold-600 tracking-widest mt-1">AI ROLEPLAY ENGINE</p>
        </div>

        <div className="flex items-center gap-3">
          {/* AI status pill */}
          <button
            onClick={openSettings}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all text-xs font-heading"
            style={{
              borderColor: isAiConnected ? 'rgba(74,222,128,0.3)' : 'rgba(239,68,68,0.3)',
              background: isAiConnected ? 'rgba(74,222,128,0.05)' : 'rgba(239,68,68,0.05)',
              color: isAiConnected ? '#4ade80' : '#ef4444',
            }}
          >
            {isAiConnected
              ? <><Wifi size={11} /> AI Connected</>
              : <><WifiOff size={11} /> AI Not Configured</>
            }
          </button>

          <button className="btn-secondary flex items-center gap-2 text-xs" onClick={openSettings}>
            <Settings size={14} />
            Settings
          </button>
        </div>
      </div>

      {/* AI Setup Banner — shown when not connected */}
      <AnimatePresence>
        {!isAiConnected && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="relative z-10 mx-8 mb-2"
          >
            <button
              onClick={openSettings}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg border text-left transition-all hover:border-gold-600/40"
              style={{
                borderColor: 'rgba(251,191,36,0.2)',
                background: 'rgba(251,191,36,0.04)',
              }}
            >
              <AlertTriangle size={15} className="text-gold-500 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-heading text-xs text-gold-400 tracking-wide">No AI configured</p>
                <p className="font-body text-xs text-stone-500 mt-0.5">
                  Chronicle needs a local AI model to generate your story. Click to set one up — it only takes a minute.
                </p>
              </div>
              <ChevronRight size={14} className="text-gold-600 flex-shrink-0" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="relative z-10 flex flex-1 gap-8 px-8 pb-8 overflow-hidden">
        {/* Left — Mode Cards */}
        <div className="flex flex-col gap-4 w-80 flex-shrink-0">
          <div className="ornate-divider"><span>Begin</span></div>

          {/* Narrator Mode */}
          <motion.button
            className="parchment-card rounded-lg p-6 text-left group cursor-pointer relative overflow-hidden"
            whileHover={{ scale: 1.02, y: -2 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => navigate('/setup?mode=fully_automated')}
            style={{ border: '1px solid #3a2e1e' }}
          >
            <motion.div
              className="absolute inset-0 bg-gradient-to-br from-gold-600/5 to-transparent"
              initial={{ opacity: 0 }}
              whileHover={{ opacity: 1 }}
            />
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-lg bg-gold-600/10 border border-gold-600/20 flex items-center justify-center flex-shrink-0 group-hover:border-gold-400/40 transition-colors">
                <Users size={22} className="text-gold-500" />
              </div>
              <div>
                <h3 className="font-heading text-gold-300 text-base mb-1">Narrator Mode</h3>
                <p className="text-sm text-parchment-300/70 leading-relaxed font-body">
                  You direct the story. AI plays every character — voicing them, acting on their goals, reacting to the world.
                </p>
                <div className="flex items-center gap-1 mt-3 text-gold-600 text-xs font-heading">
                  <span>Start as Narrator</span>
                  <ChevronRight size={12} />
                </div>
              </div>
            </div>
          </motion.button>

          {/* Player Mode */}
          <motion.button
            className="parchment-card rounded-lg p-6 text-left group cursor-pointer relative overflow-hidden"
            whileHover={{ scale: 1.02, y: -2 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => navigate('/setup?mode=playable')}
            style={{ border: '1px solid #3a2e1e' }}
          >
            <motion.div
              className="absolute inset-0 bg-gradient-to-br from-arcane-600/5 to-transparent"
              initial={{ opacity: 0 }}
              whileHover={{ opacity: 1 }}
            />
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-lg bg-arcane-600/10 border border-arcane-600/20 flex items-center justify-center flex-shrink-0 group-hover:border-arcane-400/40 transition-colors">
                <Sword size={22} className="text-arcane-400" />
              </div>
              <div>
                <h3 className="font-heading text-arcane-300 text-base mb-1">Player Mode</h3>
                <p className="text-sm text-parchment-300/70 leading-relaxed font-body">
                  You are the main character. AI runs the world, all other characters, and the unfolding story.
                </p>
                <div className="flex items-center gap-1 mt-3 text-arcane-500 text-xs font-heading">
                  <span>Play as Character</span>
                  <ChevronRight size={12} />
                </div>
              </div>
            </div>
          </motion.button>
        </div>

        {/* Right — Story List */}
        <div className="flex flex-col flex-1 min-w-0">
          <div className="ornate-divider"><span>Your Stories</span></div>

          {campaignList.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-4 opacity-40">
              <Scroll size={48} className="text-gold-600" />
              <p className="font-heading text-gold-600 text-sm tracking-wide">No stories yet</p>
              <p className="font-body text-parchment-300/60 text-sm">Start a new story above</p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-3 pr-2">
              <AnimatePresence>
                {[...campaignList]
                  .sort((a, b) => b.updatedAt - a.updatedAt)
                  .map((meta, i) => (
                    <motion.div
                      key={meta.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ delay: i * 0.05 }}
                      className="parchment-card rounded-lg p-4 flex items-center gap-4 group"
                    >
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        meta.mode === 'fully_automated'
                          ? 'bg-gold-600/10 border border-gold-600/20'
                          : 'bg-arcane-600/10 border border-arcane-600/20'
                      }`}>
                        {meta.mode === 'fully_automated'
                          ? <Users size={18} className="text-gold-500" />
                          : <Sword size={18} className="text-arcane-400" />
                        }
                      </div>

                      <div className="flex-1 min-w-0">
                        <h4 className="font-heading text-parchment-100 text-sm truncate">{meta.title}</h4>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="text-xs text-parchment-300/50 font-body">
                            {meta.mode === 'fully_automated' ? 'Narrator Mode' : 'Player Mode'}
                          </span>
                          <span className="text-xs text-parchment-300/30">·</span>
                          <span className="text-xs text-parchment-300/50 font-body">
                            {meta.characterCount} character{meta.characterCount !== 1 ? 's' : ''}
                          </span>
                          <span className="text-xs text-parchment-300/30">·</span>
                          <span className="text-xs text-parchment-300/50 font-body flex items-center gap-1">
                            <Clock size={10} />
                            {formatDate(meta.updatedAt)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button className="btn-secondary text-xs py-2 px-4" onClick={() => handleContinue(meta.id)}>
                          Continue
                        </button>
                        <button
                          className={`p-2 rounded border transition-all ${
                            deletingId === meta.id
                              ? 'border-blood-500 text-blood-400 bg-blood-600/10'
                              : 'border-stone-700 text-stone-500 hover:border-blood-600 hover:text-blood-400'
                          }`}
                          onClick={() => handleDelete(meta.id)}
                          title={deletingId === meta.id ? 'Click again to confirm' : 'Delete story'}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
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
