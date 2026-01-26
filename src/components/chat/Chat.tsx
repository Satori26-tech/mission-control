import { useRef, useEffect } from 'react'
import { ChatMessage, ChatMessageProps } from './ChatMessage'
import { ChatInput } from './ChatInput'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

interface ChatProps {
  messages: ChatMessageProps[]
  onSendMessage: (message: string) => void
  connectionStatus?: ConnectionStatus
  className?: string
}

export function Chat({ messages, onSendMessage, connectionStatus = 'disconnected', className }: ChatProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const statusColors: Record<ConnectionStatus, string> = {
    disconnected: 'bg-gray-500',
    connecting: 'bg-yellow-500 animate-pulse',
    connected: 'bg-green-500',
    error: 'bg-red-500',
  }

  const statusLabels: Record<ConnectionStatus, string> = {
    disconnected: 'Disconnected',
    connecting: 'Connecting...',
    connected: 'Connected',
    error: 'Error',
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Chat with Agent</CardTitle>
          <Badge variant="outline" className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${statusColors[connectionStatus]}`} />
            {statusLabels[connectionStatus]}
          </Badge>
        </div>
      </CardHeader>
      
      <CardContent className="p-0">
        {/* Messages area */}
        <div className="h-[500px] overflow-y-auto px-4 py-2">
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-muted-foreground">
              <p>No messages yet. Start a conversation!</p>
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <ChatMessage key={msg.id} {...msg} />
              ))}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Input area */}
        <ChatInput
          onSend={onSendMessage}
          disabled={connectionStatus !== 'connected'}
          placeholder={
            connectionStatus === 'connected'
              ? 'Type a message...'
              : connectionStatus === 'connecting'
                ? 'Connecting to agent...'
                : 'Connect to start chatting...'
          }
        />
      </CardContent>
    </Card>
  )
}

// Export types for external use
export type { ChatMessageProps }
