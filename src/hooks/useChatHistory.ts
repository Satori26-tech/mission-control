import { useState, useCallback, useEffect } from 'react'
import { ChatMessageProps } from '@/components/chat'
import { useAuthStore } from '@/stores/authStore'
import { generateUUID } from '@/lib/uuid'

const API_BASE = '/api/chat'

interface UseChatHistoryOptions {
  sessionId: string
  autoLoad?: boolean
}

export function useChatHistory({ sessionId, autoLoad = true }: UseChatHistoryOptions) {
  const [messages, setMessages] = useState<ChatMessageProps[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { token } = useAuthStore()

  const loadMessages = useCallback(async () => {
    if (!token) return
    
    setLoading(true)
    setError(null)
    
    try {
      const res = await fetch(`${API_BASE}/sessions/${sessionId}/messages`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })
      
      if (!res.ok) {
        throw new Error('Failed to load messages')
      }
      
      const data = await res.json()
      
      // Transform to ChatMessageProps format
      const transformed: ChatMessageProps[] = data.map((msg: any) => ({
        id: msg.id,
        content: msg.content,
        sender: msg.sender as 'user' | 'agent' | 'system',
        timestamp: new Date(msg.createdAt),
        status: msg.status as ChatMessageProps['status'],
      }))
      
      setMessages(transformed)
    } catch (err: any) {
      setError(err.message)
      console.error('Error loading chat history:', err)
    } finally {
      setLoading(false)
    }
  }, [sessionId, token])

  const saveMessage = useCallback(async (message: ChatMessageProps) => {
    if (!token) return
    
    try {
      await fetch(`${API_BASE}/sessions/${sessionId}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: message.id,
          content: message.content,
          sender: message.sender,
          status: message.status,
        }),
      })
    } catch (err) {
      console.error('Error saving message:', err)
    }
  }, [sessionId, token])

  const addMessage = useCallback((msg: Omit<ChatMessageProps, 'id' | 'timestamp'> & { id?: string; audioUrl?: string }) => {
    const newMessage: ChatMessageProps = {
      id: msg.id || generateUUID(),
      content: msg.content,
      sender: msg.sender,
      timestamp: new Date(),
      status: msg.status,
      audioUrl: msg.audioUrl,
    }
    
    setMessages(prev => [...prev, newMessage])
    saveMessage(newMessage)
    
    return newMessage.id
  }, [saveMessage])

  const updateMessageStatus = useCallback((id: string, status: ChatMessageProps['status']) => {
    setMessages(prev => prev.map(m => m.id === id ? { ...m, status } : m))
  }, [])

  const clearMessages = useCallback(async () => {
    if (!token) return
    
    try {
      await fetch(`${API_BASE}/sessions/${sessionId}/messages`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })
      setMessages([])
    } catch (err) {
      console.error('Error clearing messages:', err)
    }
  }, [sessionId, token])

  // Auto-load on mount
  useEffect(() => {
    if (autoLoad && token) {
      loadMessages()
    }
  }, [autoLoad, loadMessages, token])

  return {
    messages,
    loading,
    error,
    loadMessages,
    addMessage,
    updateMessageStatus,
    clearMessages,
    setMessages,
  }
}
