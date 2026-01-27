import { useState, useCallback, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Chat } from '@/components/chat'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/authStore'
import { useGatewayConnection, GatewayMessage } from '@/hooks/useGatewayConnection'
import { ChatMessageProps } from '@/components/chat/ChatMessage'
import { generateUUID } from '@/lib/uuid'

// Webchat session returns responses over WebSocket instead of Signal
const SESSION_KEY = 'agent:main:webchat:mission-control'

// Extract text content from various message formats
function extractText(message: any): string {
  if (typeof message === 'string') return message
  if (message?.content && Array.isArray(message.content)) {
    return message.content
      .filter((c: any) => c.type === 'text')
      .map((c: any) => c.text || '')
      .join('')
  }
  return ''
}

// Storage key for persistent chat history (24 hour sessions)
const CHAT_STORAGE_KEY = 'mission-control-chat-history'
const CHAT_EXPIRY_HOURS = 24

interface StoredChat {
  messages: ChatMessageProps[]
  timestamp: number
}

function loadChatHistory(): ChatMessageProps[] {
  try {
    const stored = localStorage.getItem(CHAT_STORAGE_KEY)
    if (!stored) return []
    
    const data: StoredChat = JSON.parse(stored)
    const ageHours = (Date.now() - data.timestamp) / (1000 * 60 * 60)
    
    // Expire after 24 hours
    if (ageHours > CHAT_EXPIRY_HOURS) {
      localStorage.removeItem(CHAT_STORAGE_KEY)
      return []
    }
    
    // Restore Date objects
    return data.messages.map(msg => ({
      ...msg,
      timestamp: new Date(msg.timestamp)
    }))
  } catch {
    return []
  }
}

function saveChatHistory(messages: ChatMessageProps[]) {
  try {
    const data: StoredChat = {
      messages,
      timestamp: Date.now()
    }
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(data))
  } catch (e) {
    console.warn('Failed to save chat history:', e)
  }
}

export function ChatPage() {
  const navigate = useNavigate()
  const { token, user } = useAuthStore()
  
  // Chat state - initialize from localStorage
  const [messages, setMessages] = useState<ChatMessageProps[]>(() => loadChatHistory())
  const [streamingContent, setStreamingContent] = useState('')
  const [hasShownConnected, setHasShownConnected] = useState(false)
  const lastRunIdRef = useRef<string | null>(null) // Dedupe final messages
  
  // Persist messages to localStorage when they change
  useEffect(() => {
    if (messages.length > 0) {
      saveChatHistory(messages)
    }
  }, [messages])

  // Redirect if not authenticated
  useEffect(() => {
    if (!token) {
      navigate('/login')
    }
  }, [token, navigate])

  // Add a message to the chat
  const addMessage = useCallback((msg: Omit<ChatMessageProps, 'id' | 'timestamp'>) => {
    const newMessage: ChatMessageProps = {
      id: generateUUID(),
      timestamp: new Date(),
      ...msg,
    }
    setMessages(prev => [...prev, newMessage])
    return newMessage.id
  }, [])

  // Handle messages from the gateway
  const handleGatewayMessage = useCallback((msg: GatewayMessage) => {
    if (!msg) return

    // Handle chat events (streaming responses)
    if (msg.type === 'event' && msg.event === 'chat') {
      const payload = msg.payload
      if (!payload) return
      
      switch (payload.state) {
        case 'delta':
          // Accumulate streaming content
          if (payload.message) {
            const text = extractText(payload.message)
            if (text) setStreamingContent(text)
          }
          break

        case 'final':
          // Add final message (dedupe by runId)
          const runId = payload.runId
          if (runId && runId === lastRunIdRef.current) {
            // Already processed this run's final message
            setStreamingContent('')
            break
          }
          lastRunIdRef.current = runId || null
          
          const finalText = extractText(payload.message) || streamingContent
          if (finalText) {
            addMessage({ content: finalText, sender: 'agent' })
          }
          setStreamingContent('')
          break

        case 'error':
          addMessage({ 
            content: `Error: ${payload.error || 'Unknown error'}`, 
            sender: 'system' 
          })
          setStreamingContent('')
          break

        case 'aborted':
          setStreamingContent('')
          break
      }
      return
    }

    // Handle agent tool calls (output is handled by 'chat' event)
    if (msg.type === 'event' && msg.event === 'agent') {
      // Only handle tool calls here - message output comes via 'chat' event
      if (msg.payload?.toolCall) {
        addMessage({ 
          content: `🔧 Using: ${msg.payload.toolCall.name}`, 
          sender: 'system' 
        })
      }
      return
    }

    // Handle request errors
    if (msg.type === 'res' && !msg.ok) {
      toast.error(msg.error?.message || 'Request failed')
    }
  }, [addMessage, streamingContent])

  // Gateway connection
  const { status, isConnected, connect, disconnect, send } = useGatewayConnection({
    token,
    autoConnect: true,
    onMessage: handleGatewayMessage,
    onConnected: () => {
      if (!hasShownConnected) {
        setHasShownConnected(true)
        toast.success('Connected to Gateway')
        addMessage({ content: 'Connected! You can now chat.', sender: 'system' })
      }
    },
    onDisconnected: (reason) => {
      if (reason) {
        addMessage({ content: `Disconnected: ${reason}`, sender: 'system' })
      }
    },
    onError: toast.error,
  })

  // Send a message to the agent
  const handleSendMessage = useCallback((content: string) => {
    if (!isConnected) {
      toast.error('Not connected')
      return
    }

    // Add user message
    addMessage({ content, sender: 'user' })

    // Send to gateway
    const idempotencyKey = generateUUID()
    const success = send({
      type: 'req',
      id: idempotencyKey,
      method: 'chat.send',
      params: {
        sessionKey: SESSION_KEY,
        message: content,
        deliver: false, // Return via WebSocket, not Signal
        idempotencyKey, // Required by Gateway protocol
      },
    })

    if (!success) {
      toast.error('Failed to send message')
    }
  }, [isConnected, addMessage, send])

  // Clear chat history (including localStorage)
  const handleClear = useCallback(() => {
    setMessages([])
    setStreamingContent('')
    localStorage.removeItem(CHAT_STORAGE_KEY)
  }, [])

  if (!token) return null

  return (
    <div className="flex flex-col h-full p-4 md:p-6 gap-4">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-2xl font-bold">Chat with Agent</h1>
          <p className="text-sm text-muted-foreground">
            Talk directly to your AI agent
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleClear}>
            Clear
          </Button>
          {status !== 'connected' ? (
            <Button onClick={connect} disabled={status === 'connecting'} size="sm">
              {status === 'connecting' ? 'Connecting...' : 'Connect'}
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={disconnect}>
              Disconnect
            </Button>
          )}
        </div>
      </div>

      {/* Chat */}
      <Chat
        messages={messages}
        connectionStatus={status}
        streamingContent={streamingContent}
        onSendMessage={handleSendMessage}
        className="flex-1 min-h-0"
        showVoiceMode={true}
        authToken={token || undefined}
      />

      {/* Debug info (collapsible) */}
      <details className="shrink-0">
        <summary className="text-xs text-muted-foreground cursor-pointer">
          Debug Info
        </summary>
        <Card className="mt-2">
          <CardContent className="pt-4">
            <div className="text-xs text-muted-foreground space-y-1 font-mono">
              <p>Status: {status}</p>
              <p>Messages: {messages.length}</p>
              <p>Session: {SESSION_KEY}</p>
              <p>User: {user?.email || 'N/A'}</p>
            </div>
          </CardContent>
        </Card>
      </details>
    </div>
  )
}
