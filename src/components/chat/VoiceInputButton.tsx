import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useSpeechToText } from '@/hooks/useSpeechToText'

interface VoiceInputButtonProps {
  onTranscript: (text: string) => void
  disabled?: boolean
  className?: string
}

export function VoiceInputButton({ onTranscript, disabled, className }: VoiceInputButtonProps) {
  const [showUnsupported, setShowUnsupported] = useState(false)
  
  const {
    isListening,
    isSupported,
    transcript,
    error,
    startListening,
    stopListening,
  } = useSpeechToText({
    continuous: false,
    interimResults: true,
    language: 'en-US',
    onResult: (text, isFinal) => {
      if (isFinal && text.trim()) {
        onTranscript(text.trim())
      }
    },
  })
  
  const handleClick = () => {
    if (!isSupported) {
      setShowUnsupported(true)
      setTimeout(() => setShowUnsupported(false), 3000)
      return
    }
    
    if (isListening) {
      stopListening()
    } else {
      startListening()
    }
  }
  
  // Show interim transcript while listening
  useEffect(() => {
    if (isListening && transcript) {
      // Could show a preview here
    }
  }, [isListening, transcript])
  
  return (
    <div className="relative">
      <Button
        type="button"
        variant={isListening ? 'destructive' : 'ghost'}
        size="icon"
        onClick={handleClick}
        disabled={disabled}
        className={cn(
          'h-[44px] w-[44px] shrink-0 transition-all',
          isListening && 'animate-pulse',
          className
        )}
        title={isListening ? 'Stop listening' : 'Voice input'}
      >
        {isListening ? (
          <span className="text-xl">⏹️</span>
        ) : (
          <span className="text-xl">🎤</span>
        )}
      </Button>
      
      {/* Status indicators */}
      {isListening && (
        <div className="absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap">
          <span className="text-xs bg-primary text-primary-foreground px-2 py-1 rounded">
            Listening... {transcript && `"${transcript.slice(0, 30)}${transcript.length > 30 ? '...' : ''}"`}
          </span>
        </div>
      )}
      
      {showUnsupported && (
        <div className="absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap">
          <span className="text-xs bg-destructive text-destructive-foreground px-2 py-1 rounded">
            Voice input not supported in this browser
          </span>
        </div>
      )}
      
      {error && (
        <div className="absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap">
          <span className="text-xs bg-destructive text-destructive-foreground px-2 py-1 rounded">
            {error}
          </span>
        </div>
      )}
    </div>
  )
}
