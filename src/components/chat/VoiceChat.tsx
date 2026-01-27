import { useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { PushToTalkButton } from './PushToTalkButton'
import { useVoiceChat } from '@/hooks/useVoiceChat'
import { cn } from '@/lib/utils'

interface VoiceChatProps {
  onSendMessage: (message: string) => void
  disabled?: boolean
  className?: string
  authToken?: string
}

export function VoiceChat({
  onSendMessage,
  disabled = false,
  className,
  authToken,
}: VoiceChatProps) {
  // Get auth token from localStorage if not provided
  const token = authToken || (typeof localStorage !== 'undefined' 
    ? localStorage.getItem('auth_token') || undefined 
    : undefined)
  
  const {
    voiceModeEnabled,
    isRecording,
    isSpeaking,
    isProcessing,
    error,
    toggleVoiceMode,
    startRecording,
    stopRecording,
    stopSpeaking,
  } = useVoiceChat({
    authToken: token,
    onTranscript: (text) => {
      onSendMessage(text)
    },
    onError: (err) => {
      console.error('Voice chat error:', err)
    },
  })
  
  const handleToggleVoiceMode = useCallback(() => {
    toggleVoiceMode()
  }, [toggleVoiceMode])
  
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {/* Voice Mode Toggle */}
      <div className="flex items-center gap-2">
        <Button
          variant={voiceModeEnabled ? 'default' : 'outline'}
          size="sm"
          onClick={handleToggleVoiceMode}
          disabled={disabled}
          aria-label="Voice Mode"
          data-active={voiceModeEnabled}
          className={cn(
            'flex items-center gap-2',
            voiceModeEnabled && 'bg-primary text-primary-foreground'
          )}
        >
          <span className="text-lg">🎤</span>
          <span>Voice Mode</span>
        </Button>
        
        {/* Status indicators */}
        {voiceModeEnabled && (
          <span className="text-sm text-muted-foreground">
            Voice mode active
          </span>
        )}
        
        {isSpeaking && (
          <span className="flex items-center gap-1 text-sm text-emerald-400">
            <span className="text-lg animate-bounce">🔊</span>
            Speaking...
          </span>
        )}
      </div>
      
      {/* Push-to-Talk Button (only shown when voice mode is enabled) */}
      {voiceModeEnabled && (
        <div className="flex items-center gap-2">
          <PushToTalkButton
            onStartRecording={startRecording}
            onStopRecording={stopRecording}
            isRecording={isRecording}
            isProcessing={isProcessing}
            disabled={disabled || isSpeaking}
          />
          
          {/* Stop Speaking button */}
          {isSpeaking && (
            <Button
              variant="outline"
              size="sm"
              onClick={stopSpeaking}
              className="h-14"
            >
              <span className="text-lg">⏹️</span>
              <span className="ml-1">Stop</span>
            </Button>
          )}
        </div>
      )}
      
      {/* Error display */}
      {error && (
        <div className="text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">
          {error}
        </div>
      )}
    </div>
  )
}

// Export hook for external use (e.g., to trigger TTS from parent component)
export { useVoiceChat } from '@/hooks/useVoiceChat'
