import { useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface PushToTalkButtonProps {
  onStartRecording: () => void
  onStopRecording: () => void
  isRecording: boolean
  isProcessing: boolean
  disabled?: boolean
  className?: string
}

export function PushToTalkButton({
  onStartRecording,
  onStopRecording,
  isRecording,
  isProcessing,
  disabled = false,
  className,
}: PushToTalkButtonProps) {
  const isDisabled = disabled || isProcessing
  
  const handleMouseDown = useCallback(() => {
    if (!isDisabled && !isRecording) {
      onStartRecording()
    }
  }, [isDisabled, isRecording, onStartRecording])
  
  const handleMouseUp = useCallback(() => {
    if (isRecording) {
      onStopRecording()
    }
  }, [isRecording, onStopRecording])
  
  const handleMouseLeave = useCallback(() => {
    if (isRecording) {
      onStopRecording()
    }
  }, [isRecording, onStopRecording])
  
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    e.preventDefault()
    if (!isDisabled && !isRecording) {
      onStartRecording()
    }
  }, [isDisabled, isRecording, onStartRecording])
  
  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    e.preventDefault()
    if (isRecording) {
      onStopRecording()
    }
  }, [isRecording, onStopRecording])
  
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === ' ' && !isDisabled && !isRecording) {
      e.preventDefault()
      onStartRecording()
    }
  }, [isDisabled, isRecording, onStartRecording])
  
  const handleKeyUp = useCallback((e: React.KeyboardEvent) => {
    if (e.key === ' ' && isRecording) {
      e.preventDefault()
      onStopRecording()
    }
  }, [isRecording, onStopRecording])
  
  // Determine button state and content
  let buttonLabel = 'Hold to Talk'
  let buttonIcon = '🎤'
  let variant: 'default' | 'destructive' | 'secondary' = 'default'
  
  if (isRecording) {
    buttonLabel = 'Recording...'
    buttonIcon = '⏺️'
    variant = 'destructive'
  } else if (isProcessing) {
    buttonLabel = 'Processing...'
    buttonIcon = '⏳'
    variant = 'secondary'
  }
  
  return (
    <Button
      variant={variant}
      size="lg"
      disabled={isDisabled}
      aria-label={buttonLabel}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      className={cn(
        'relative min-w-[140px] h-14 text-base font-medium select-none touch-none',
        isRecording && 'animate-pulse ring-2 ring-red-500 ring-offset-2',
        isProcessing && 'animate-pulse',
        className
      )}
    >
      <span className="flex items-center gap-2">
        <span className="text-xl">{buttonIcon}</span>
        <span>{buttonLabel}</span>
      </span>
      
      {/* Recording indicator ring */}
      {isRecording && (
        <span className="absolute inset-0 rounded-md border-2 border-red-500 animate-ping opacity-50" />
      )}
    </Button>
  )
}
