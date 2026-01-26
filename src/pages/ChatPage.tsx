import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Chat, ConnectionStatus } from '@/components/chat'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { useChatHistory } from '@/hooks/useChatHistory'
import { useAuthStore } from '@/stores/authStore'

const DEFAULT_SESSION_ID = 'default'

// Parse MEDIA: lines from agent output
function parseMediaFromContent(content: string): { text: string; audioUrl?: string } {
  const mediaMatch = content.match(/MEDIA:\s*(.+?)(?:\n|$)/i)
  if (mediaMatch) {
    const audioUrl = mediaMatch[1].trim()
    const text = content.replace(/MEDIA:\s*.+?(?:\n|$)/i, '').trim()
    return { text: text || 'Voice message', audioUrl }
  }
  return { text: content }
}

export function ChatPage() {
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected')
  const wsRef = useRef<WebSocket | null>(null)
  const navigate = useNavigate()
  const { token, user } = useAuthStore()
  
  const {
    messages,
    loading,
    addMessage,
    updateMessageStatus,
    clearMessages,
  } = useChatHistory({ sessionId: DEFAULT_SESSION_ID })

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!token) {
      toast.error('Please log in to access chat')
      navigate('/login')
    }
  }, [token, navigate])

  const connect = useCallback(() => {
    if (!token) {
      toast.error('Not authenticated')
      return
    }

    if (wsRef.current) {
      wsRef.current.close()
    }

    setConnectionStatus('connecting')
    
    try {
      // Connect to Mission Control's WebSocket proxy with JWT token
      const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/chat?token=${encodeURIComponent(token)}`
      console.log('Connecting to WebSocket (authenticated)')
      const socket = new WebSocket(wsUrl)
      
      socket.onopen = () => {
        console.log('Connected to Mission Control WebSocket')
      }

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          console.log('Received:', msg)

          switch (msg.type) {
            case 'welcome':
              // Connected to MC, now connect to gateway
              socket.send(JSON.stringify({ type: 'connect' }))
              break

            case 'connected':
              setConnectionStatus('connected')
              toast.success('Connected to Clawdbot Gateway!')
              addMessage({
                content: 'Connected to agent. You can now chat!',
                sender: 'system',
              })
              break

            case 'disconnected':
              setConnectionStatus('disconnected')
              addMessage({
                content: `Disconnected: ${msg.reason || 'Connection closed'}`,
                sender: 'system',
              })
              break

            case 'error':
              toast.error(msg.error)
              if (connectionStatus === 'connecting') {
                setConnectionStatus('error')
              }
              break

            case 'gateway':
              handleGatewayMessage(msg.payload)
              break
          }
        } catch (e) {
          console.error('Failed to parse message:', e)
        }
      }

      socket.onerror = (error) => {
        console.error('WebSocket error:', error)
        setConnectionStatus('error')
        toast.error('Connection error')
      }

      socket.onclose = () => {
        console.log('WebSocket closed')
        setConnectionStatus('disconnected')
        wsRef.current = null
      }

      wsRef.current = socket
    } catch (error) {
      console.error('Failed to connect:', error)
      setConnectionStatus('error')
      toast.error('Failed to connect')
    }
  }, [token, addMessage, connectionStatus])

  const handleGatewayMessage = useCallback((msg: any) => {
    // Handle agent events
    if (msg.type === 'event' && msg.event === 'agent') {
      if (msg.payload?.output) {
        // Parse for MEDIA: audio URLs
        const { text, audioUrl } = parseMediaFromContent(msg.payload.output)
        addMessage({
          content: text,
          sender: 'agent',
          audioUrl,
        })
      }
      // Handle tool calls
      if (msg.payload?.toolCall) {
        addMessage({
          content: `🔧 Using tool: ${msg.payload.toolCall.name}`,
          sender: 'system',
        })
      }
    }

    // Handle agent response completion
    if (msg.type === 'res' && msg.payload?.runId) {
      if (msg.payload?.status === 'ok' && msg.payload?.summary) {
        const { text, audioUrl } = parseMediaFromContent(msg.payload.summary)
        addMessage({
          content: text,
          sender: 'agent',
          audioUrl,
        })
      }

      if (msg.payload?.status === 'error') {
        addMessage({
          content: `Error: ${msg.payload.error || 'Unknown error'}`,
          sender: 'system',
        })
      }
    }

    // Handle tick events (keepalive) - just log
    if (msg.type === 'event' && msg.event === 'tick') {
      console.log('Gateway tick')
    }
  }, [addMessage])

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.send(JSON.stringify({ type: 'disconnect' }))
      wsRef.current.close()
      wsRef.current = null
      setConnectionStatus('disconnected')
    }
  }, [])

  const handleSendMessage = useCallback((content: string) => {
    if (!wsRef.current || connectionStatus !== 'connected') {
      toast.error('Not connected to Gateway')
      return
    }

    // Add user message with persistence
    const messageId = addMessage({
      content,
      sender: 'user',
      status: 'sending',
    })

    // Send agent request
    const reqId = crypto.randomUUID()
    const agentReq = {
      type: 'req',
      id: reqId,
      method: 'agent',
      params: {
        message: content,
      },
    }
    
    wsRef.current.send(JSON.stringify({
      type: 'send',
      payload: agentReq,
    }))

    // Update message status
    setTimeout(() => {
      updateMessageStatus(messageId, 'sent')
    }, 200)
  }, [connectionStatus, addMessage, updateMessageStatus])

  // Connect automatically on mount
  useEffect(() => {
    connect()
    return () => {
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Chat with Agent</h1>
          <p className="text-muted-foreground">
            Talk directly to your AI agent via the Clawdbot Gateway
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={clearMessages} size="sm">
            Clear History
          </Button>
          {connectionStatus !== 'connected' ? (
            <Button onClick={connect} disabled={connectionStatus === 'connecting'}>
              {connectionStatus === 'connecting' ? 'Connecting...' : 'Connect'}
            </Button>
          ) : (
            <Button variant="outline" onClick={disconnect}>
              Disconnect
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {/* Chat Component */}
        <Chat
          messages={messages}
          connectionStatus={connectionStatus}
          onSendMessage={handleSendMessage}
        />
      </div>

      {/* Debug info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm text-muted-foreground">Connection Info</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-muted-foreground space-y-1">
            <p>Status: {connectionStatus}</p>
            <p>WebSocket: {wsRef.current ? 'Connected' : 'Disconnected'}</p>
            <p>Messages: {messages.length}</p>
            <p>Session: {DEFAULT_SESSION_ID}</p>
            <p>User: {user?.email || 'Not authenticated'}</p>
            {loading && <p>Loading history...</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
