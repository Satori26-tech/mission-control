import { cn } from '@/lib/utils'
import { AudioPlayer } from './AudioPlayer'

export interface ChatMessageProps {
  id: string
  content: string
  sender: 'user' | 'agent' | 'system'
  timestamp: Date
  status?: 'sending' | 'sent' | 'error'
  audioUrl?: string // URL to audio file for TTS
}

export function ChatMessage({ content, sender, timestamp, status, audioUrl }: ChatMessageProps) {
  const isUser = sender === 'user'
  const isSystem = sender === 'system'

  return (
    <div
      className={cn(
        'flex w-full mb-4',
        isUser ? 'justify-end' : 'justify-start'
      )}
    >
      <div
        className={cn(
          'max-w-[80%] rounded-lg px-4 py-2',
          isUser && 'bg-primary text-primary-foreground',
          sender === 'agent' && 'bg-muted',
          isSystem && 'bg-yellow-500/20 text-yellow-500 text-sm italic'
        )}
      >
        {/* Sender label */}
        {!isUser && !isSystem && (
          <div className="text-xs text-muted-foreground mb-1 font-medium">
            🤖 Agent
          </div>
        )}
        
        {/* Message content */}
        <div className="whitespace-pre-wrap break-words">{content}</div>
        
        {/* Audio player for voice messages */}
        {audioUrl && (
          <div className="mt-2 pt-2 border-t border-border/50">
            <AudioPlayer src={audioUrl} />
          </div>
        )}
        
        {/* Timestamp and status */}
        <div className={cn(
          'text-xs mt-1 flex items-center gap-2',
          isUser ? 'text-primary-foreground/70 justify-end' : 'text-muted-foreground'
        )}>
          <span>{formatTime(timestamp)}</span>
          {status === 'sending' && <span className="animate-pulse">•••</span>}
          {status === 'error' && <span className="text-destructive">Failed</span>}
        </div>
      </div>
    </div>
  )
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}
