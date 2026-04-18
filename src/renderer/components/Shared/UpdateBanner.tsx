import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Download } from 'lucide-react'

export default function UpdateBanner() {
  const [downloaded, setDownloaded] = useState(false)

  useEffect(() => {
    const offAvailable = window.electronAPI.onUpdateAvailable?.(() => {
      // available but not yet downloaded — no UI needed
    })
    const offDownloaded = window.electronAPI.onUpdateDownloaded?.(() => {
      setDownloaded(true)
    })
    return () => {
      offAvailable?.()
      offDownloaded?.()
    }
  }, [])

  return (
    <AnimatePresence>
      {downloaded && (
        <motion.div
          initial={{ y: -56, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -56, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className="fixed top-0 left-0 right-0 z-[9999] flex items-center justify-between gap-4 px-6 py-3 bg-stone-900 border-b border-amber-500/40 shadow-lg"
        >
          <div className="flex items-center gap-3 text-sm font-ui text-amber-200">
            <Download size={16} className="text-amber-400 shrink-0" />
            <span>A new version of Chronicle has been downloaded and is ready to install.</span>
          </div>
          <button
            onClick={() => window.electronAPI.installUpdate()}
            className="shrink-0 px-4 py-1.5 rounded text-sm font-ui font-semibold bg-amber-500 hover:bg-amber-400 text-stone-950 transition-colors"
          >
            Restart &amp; Install
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
