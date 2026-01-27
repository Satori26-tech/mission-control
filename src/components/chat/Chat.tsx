import { useRef, useEffect } from 'react'
import { ChatMessage, ChatMessageProps } from './ChatMessage'
import { ChatInput } from './ChatInput'
import { VoiceChat } from './VoiceChat'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

interface ChatProps {
  messages: ChatMessageProps[]
  onSendMessage: (message: string) => void
  connectionStatus?: ConnectionStatus
  streamingContent?: string
  className?: string
  showVoiceMode?: boolean
  authToken?: string
}

const statusConfig: Record<ConnectionStatus, { color: string; label: string }> = {
  disconnected: { color: 'bg-zinc-500', label: 'Disconnected' },
  connecting: { color: 'bg-amber-500 animate-pulse', label: 'Connecting...' },
  connected: { color: 'bg-emerald-500', label: 'Connected' },
  error: { color: 'bg-red-500', label: 'Error' },
}

export function Chat({ 
  messages, 
  onSendMessage, 
  connectionStatus = 'disconnected',
  streamingContent,
  className,
  showVoiceMode = true,
  authToken,
}: ChatProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streamingContent])

  const { color, label } = statusConfig[connectionStatus]

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader className="pb-3 shrink-0">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Chat with Agent</CardTitle>
          <Badge variant="outline" className="flex items-center gap-2">
            <span className={cn('w-2 h-2 rounded-full', color)} />
            {label}
          </Badge>
        </div>
      </CardHeader>
      
      <CardContent className="flex-1 flex flex-col p-0 min-h-0">
        {/* Messages area - flexible height with scroll */}
        <div 
          ref={containerRef}
          className="flex-1 overflow-y-auto px-4 py-2"
          style={{ minHeight: '300px', maxHeight: 'calc(100vh - 300px)' }}
        >
          {messages.length === 0 && !streamingContent ? (
            <div className="h-full flex items-center justify-center text-muted-foreground">
              <p>No messages yet. Start a conversation!</p>
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <ChatMessage key={msg.id} {...msg} />
              ))}
              
              {/* Streaming indicator */}
              {streamingContent && (
                <div className="flex w-full mb-4 justify-start">
                  <div className="max-w-[80%] rounded-lg px-4 py-2 bg-muted">
                    <div className="text-xs text-muted-foreground mb-1 font-medium">
                      🤖 Agent
                    </div>
                    <div className="whitespace-pre-wrap break-words text-sm">
                      {streamingContent}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 animate-pulse">
                      typing...
                    </div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Voice mode controls */}
        {showVoiceMode && connectionStatus === 'connected' && (
          <div className="px-4 py-2 border-t">
            <VoiceChat
              onSendMessage={onSendMessage}
              disabled={connectionStatus !== 'connected'}
              authToken={authToken}
            />
          </div>
        )}

        {/* Input area - wrapped for z-index stacking above mobile nav */}
        <div className="relative z-10 shrink-0">
          <ChatInput
            onSend={onSendMessage}
            disabled={connectionStatus !== 'connected'}
            placeholder={
              connectionStatus === 'connected'
                ? 'Type a message... (Enter to send)'
                : connectionStatus === 'connecting'
                  ? 'Connecting to agent...'
                  : 'Connect to start chatting...'
            }
          />
        </div>
      </CardContent>
    </Card>
  )
}

export type { ChatMessageProps }
