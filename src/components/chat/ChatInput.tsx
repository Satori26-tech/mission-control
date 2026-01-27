import { useState, FormEvent, KeyboardEvent, useRef, useEffect, useCallback } from 'react'
import { Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface ChatInputProps {
  onSend: (message: string) => void
  disabled?: boolean
  placeholder?: string
  className?: string
}

export function ChatInput({ 
  onSend, 
  disabled = false, 
  placeholder = 'Type a message...',
  className,
}: ChatInputProps) {
  const [message, setMessage] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current
    if (textarea) {
      textarea.style.height = 'auto'
      textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px'
    }
  }, [message])

  const handleSubmit = useCallback((e?: FormEvent) => {
    e?.preventDefault()
    
    console.log('[ChatInput] handleSubmit called, message:', message, 'disabled:', disabled)
    
    const trimmed = message.trim()
    if (!trimmed) {
      console.log('[ChatInput] Empty message, ignoring')
      return
    }
    
    if (disabled) {
      console.log('[ChatInput] Disabled, but attempting send anyway')
    }
    
    onSend(trimmed)
    setMessage('')
    
    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }, [message, disabled, onSend])

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Submit on Enter (without Shift)
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  // Explicit click handler - don't rely on form submission alone (iOS Safari issues)
  const handleButtonClick = useCallback((e: React.MouseEvent) => {
    e.preventDefault() // Prevent form double-submit
    console.log('[ChatInput] Button clicked! message:', message, 'disabled:', disabled)
    handleSubmit()
  }, [message, disabled, handleSubmit])

  // Touch handler for iOS Safari - direct submit fallback
  // iOS Safari sometimes doesn't fire click on buttons, so we handle touchend directly
  const handleButtonTouchEnd = useCallback((e: React.TouchEvent) => {
    e.preventDefault() // Prevent the delayed click that might double-submit
    console.log('[ChatInput] Button touch end! Directly submitting...')
    
    const trimmed = message.trim()
    if (!trimmed || disabled) {
      console.log('[ChatInput] Touch end - nothing to send')
      return
    }
    
    // Direct send without waiting for click
    onSend(trimmed)
    setMessage('')
    
    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }, [message, disabled, onSend])

  return (
    <form 
      onSubmit={handleSubmit}
      className={cn('flex items-end gap-2 p-3 border-t bg-background', className)}
      style={{ touchAction: 'manipulation' }}
    >
      <textarea
        ref={textareaRef}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        rows={1}
        className={cn(
          'flex-1 resize-none rounded-md border bg-background px-3 py-2',
          'focus:outline-none focus:ring-2 focus:ring-ring',
          'disabled:cursor-not-allowed disabled:opacity-50',
          'text-base', // Prevents zoom on iOS (16px)
        )}
        style={{ 
          minHeight: '40px', 
          maxHeight: '120px',
          fontSize: '16px', // Explicitly set to prevent iOS zoom
          touchAction: 'manipulation',
        }}
      />
      <Button
        type="submit"
        size="icon"
        // Don't disable based on message content - it blocks touch events on iOS Safari!
        // The button has pointer-events-none when disabled, which prevents touch events
        // Instead, we validate in the handlers
        disabled={disabled}
        onClick={handleButtonClick}
        onTouchEnd={handleButtonTouchEnd}
        className={cn(
          "h-11 w-11 shrink-0", // 44px for proper iOS touch target
          // Visual feedback for "no message" state without actually disabling
          !message.trim() && !disabled && "opacity-50"
        )}
        style={{
          touchAction: 'manipulation',
          WebkitTapHighlightColor: 'rgba(0, 0, 0, 0.1)',
          cursor: 'pointer',
        }}
      >
        <Send className="h-4 w-4" />
        <span className="sr-only">Send message</span>
      </Button>
    </form>
  )
}
