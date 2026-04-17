import { useState, useRef, useEffect } from 'react'
import { Send, ChevronRight, Dice6, Pause } from 'lucide-react'
import type { AppMode } from '../../types'

interface Props {
  mode: AppMode
  isGenerating: boolean
  hasPendingRoll: boolean
  onSubmit: (text: string) => void
  onContinue: () => void
}

export default function PlayerInputBar({ mode, isGenerating, hasPendingRoll, onSubmit, onContinue }: Props) {
  const [text, setText] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`
    }
  }, [text])

  const handleSubmit = () => {
    if (!text.trim() || isGenerating || hasPendingRoll) return
    onSubmit(text.trim())
    setText('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  if (hasPendingRoll) {
    return (
      <div
        className="flex items-center justify-center gap-3 px-6 py-4 border-t border-stone-800/60"
        style={{ background: 'linear-gradient(to top, #0f0d0a, #0d0b09)' }}
      >
        <Dice6 size={16} className="text-gold-500 animate-pulse" />
        <p className="font-heading text-xs text-gold-400 tracking-widest uppercase">
          Roll Required — See overlay above
        </p>
      </div>
    )
  }

  return (
    <div
      className="border-t border-stone-800/60 px-4 py-3"
      style={{ background: 'linear-gradient(to top, #0f0d0a, #0d0b09)' }}
    >
      {mode === 'fully_automated' ? (
        // Narrator Mode: directive input + continue button
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Direct the story... (Enter to send, Shift+Enter for new line)"
              className="chronicle-input resize-none text-sm leading-relaxed pr-10"
              style={{ minHeight: 42, maxHeight: 120 }}
              disabled={isGenerating}
            />
          </div>

          {/* Send / Continue buttons */}
          <div className="flex flex-col gap-2 flex-shrink-0">
            {text.trim() ? (
              <button
                className="btn-primary flex items-center gap-2 text-xs py-2 px-4 h-full"
                onClick={handleSubmit}
                disabled={isGenerating}
              >
                <Send size={13} />
                Direct
              </button>
            ) : (
              <button
                className="btn-secondary flex items-center gap-2 text-xs py-2 px-4 h-full"
                onClick={onContinue}
                disabled={isGenerating}
              >
                {isGenerating ? (
                  <div className="w-3.5 h-3.5 border border-gold-500 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <ChevronRight size={13} />
                )}
                {isGenerating ? 'Generating...' : 'Continue'}
              </button>
            )}
          </div>
        </div>
      ) : (
        // Playable Mode: player action input
        <div className="flex gap-3 items-end">
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="What do you do? (Enter to act, Shift+Enter for new line)"
              className="chronicle-input resize-none text-sm leading-relaxed"
              style={{ minHeight: 42, maxHeight: 120 }}
              disabled={isGenerating}
            />
          </div>
          <button
            className="btn-primary flex items-center gap-2 text-xs py-3 px-5 flex-shrink-0"
            onClick={handleSubmit}
            disabled={isGenerating || !text.trim()}
          >
            {isGenerating ? (
              <div className="w-3.5 h-3.5 border border-stone-900 border-t-transparent rounded-full animate-spin" />
            ) : (
              <Send size={13} />
            )}
            Act
          </button>
        </div>
      )}

      {/* Hint text */}
      <div className="flex items-center justify-between mt-1.5">
        <p className="font-body text-xs text-stone-700 italic">
          {mode === 'fully_automated'
            ? 'Leave blank and press Continue to let AI run the story autonomously'
            : 'Describe your action in detail for best results'}
        </p>
        {isGenerating && (
          <div className="flex items-center gap-1.5 text-xs text-gold-600">
            <div className="flex gap-0.5">
              {[0, 1, 2].map(i => (
                <div
                  key={i}
                  className="w-1 h-1 bg-gold-600 rounded-full animate-bounce"
                  style={{ animationDelay: `${i * 150}ms` }}
                />
              ))}
            </div>
            <span className="font-body">AI is writing...</span>
          </div>
        )}
      </div>
    </div>
  )
}
