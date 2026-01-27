import { useState, useEffect, useCallback, useRef } from 'react'

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error'

export interface GatewayMessage {
  type: string
  event?: string
  payload?: any
  error?: { message?: string }
  ok?: boolean
  [key: string]: any
}

export interface UseGatewayConnectionOptions {
  token: string | null
  autoConnect?: boolean
  onMessage?: (message: GatewayMessage) => void
  onConnected?: () => void
  onDisconnected?: (reason?: string) => void
  onError?: (error: string) => void
}

/**
 * Simple hook for Gateway WebSocket connection.
 * Handles connection lifecycle, reconnection, and message routing.
 */
export function useGatewayConnection(options: UseGatewayConnectionOptions) {
  const {
    token,
    autoConnect = true,
    onMessage,
    onConnected,
    onDisconnected,
    onError,
  } = options

  const [status, setStatus] = useState<ConnectionStatus>('disconnected')
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const pingIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const reconnectAttemptsRef = useRef(0)
  const intentionalDisconnectRef = useRef(false)
  const mountedRef = useRef(true)
  const hasConnectedOnceRef = useRef(false) // Prevent multiple initial connects
  
  // Client ping interval (20 seconds - keeps connection alive on mobile Safari)
  const PING_INTERVAL_MS = 20000

  // Store callbacks in refs to avoid re-creating effects
  const callbacksRef = useRef({ onMessage, onConnected, onDisconnected, onError })
  useEffect(() => {
    callbacksRef.current = { onMessage, onConnected, onDisconnected, onError }
  }, [onMessage, onConnected, onDisconnected, onError])

  const clearReconnectTimeout = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current)
      reconnectTimeoutRef.current = null
    }
  }, [])

  const startPingInterval = useCallback(() => {
    // Clear any existing interval
    if (pingIntervalRef.current) {
      clearInterval(pingIntervalRef.current)
    }

    pingIntervalRef.current = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        try {
          wsRef.current.send(JSON.stringify({ type: 'ping', timestamp: Date.now() }))
        } catch (e) {
          console.error('[Gateway] Failed to send ping:', e)
        }
      }
    }, PING_INTERVAL_MS)
    
    console.log('[Gateway] Started client ping interval')
  }, [])

  const stopPingInterval = useCallback(() => {
    if (pingIntervalRef.current) {
      clearInterval(pingIntervalRef.current)
      pingIntervalRef.current = null
    }
  }, [])

  const connect = useCallback(() => {
    if (!token || !mountedRef.current) return
    // Prevent duplicate connections - check OPEN or CONNECTING
    if (wsRef.current?.readyState === WebSocket.OPEN || 
        wsRef.current?.readyState === WebSocket.CONNECTING) return

    intentionalDisconnectRef.current = false
    clearReconnectTimeout()
    setStatus('connecting')

    const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/chat?token=${encodeURIComponent(token)}`
    
    try {
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        console.log('[Gateway] WebSocket opened')
      }

      ws.onmessage = (event) => {
        if (!mountedRef.current) return
        
        try {
          const msg = JSON.parse(event.data) as GatewayMessage

          switch (msg.type) {
            case 'welcome':
              // Server acknowledged connection, request gateway connect
              ws.send(JSON.stringify({ type: 'connect' }))
              // Start ping interval to keep connection alive (critical for mobile Safari)
              startPingInterval()
              break

            case 'connected':
              reconnectAttemptsRef.current = 0
              setStatus('connected')
              callbacksRef.current.onConnected?.()
              break

            case 'disconnected':
              stopPingInterval()
              setStatus('disconnected')
              callbacksRef.current.onDisconnected?.(msg.reason || undefined)
              break

            case 'pong':
              // Server responded to our ping - connection is alive
              // (No action needed, just acknowledgment)
              break

            case 'error':
              callbacksRef.current.onError?.(msg.error?.toString() || 'Unknown error')
              break

            case 'gateway':
              // Forward gateway messages to handler
              callbacksRef.current.onMessage?.(msg.payload)
              break

            default:
              // Forward unknown messages
              callbacksRef.current.onMessage?.(msg)
          }
        } catch (e) {
          console.error('[Gateway] Failed to parse message:', e)
        }
      }

      ws.onerror = () => {
        if (!mountedRef.current) return
        console.error('[Gateway] WebSocket error')
        setStatus('error')
      }

      ws.onclose = (event) => {
        if (!mountedRef.current) return
        
        // Log close code meaning for debugging mobile Safari issues
        const closeCodeMeaning: Record<number, string> = {
          1000: 'Normal closure',
          1001: 'Going away',
          1005: 'No status (abnormal)',
          1006: 'Abnormal closure (no close frame)',
        }
        const meaning = closeCodeMeaning[event.code] || ''
        console.log(`[Gateway] WebSocket closed: ${event.code} ${meaning}`, event.reason)
        
        stopPingInterval()
        wsRef.current = null
        setStatus('disconnected')

        // Auto-reconnect unless intentionally disconnected
        if (!intentionalDisconnectRef.current && reconnectAttemptsRef.current < 5) {
          const delay = Math.min(2000 * Math.pow(1.5, reconnectAttemptsRef.current), 30000)
          reconnectAttemptsRef.current++
          console.log(`[Gateway] Reconnecting in ${delay}ms (attempt ${reconnectAttemptsRef.current})`)
          
          reconnectTimeoutRef.current = setTimeout(() => {
            if (mountedRef.current && !intentionalDisconnectRef.current) {
              connect()
            }
          }, delay)
        } else if (reconnectAttemptsRef.current >= 5) {
          setStatus('error')
          callbacksRef.current.onError?.('Connection lost after 5 attempts')
        }
      }
    } catch (error: any) {
      console.error('[Gateway] Failed to create WebSocket:', error)
      setStatus('error')
      callbacksRef.current.onError?.(error.message || 'Failed to connect')
    }
  }, [token, clearReconnectTimeout, startPingInterval, stopPingInterval])

  const disconnect = useCallback(() => {
    intentionalDisconnectRef.current = true
    clearReconnectTimeout()
    stopPingInterval()
    reconnectAttemptsRef.current = 0

    if (wsRef.current) {
      try {
        wsRef.current.send(JSON.stringify({ type: 'disconnect' }))
      } catch (e) {
        // Ignore send errors during disconnect
      }
      wsRef.current.close()
      wsRef.current = null
    }

    setStatus('disconnected')
  }, [clearReconnectTimeout, stopPingInterval])

  const send = useCallback((payload: any): boolean => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      console.warn('[Gateway] Cannot send - not connected')
      return false
    }

    try {
      wsRef.current.send(JSON.stringify({ type: 'send', payload }))
      return true
    } catch (error) {
      console.error('[Gateway] Send error:', error)
      return false
    }
  }, [])

  // Auto-connect on mount (only once)
  useEffect(() => {
    mountedRef.current = true
    
    if (autoConnect && token && !hasConnectedOnceRef.current) {
      hasConnectedOnceRef.current = true
      connect()
    }

    return () => {
      mountedRef.current = false
      clearReconnectTimeout()
      stopPingInterval()
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
    }
  }, []) // Empty deps - only on mount/unmount

  // Reconnect when token changes (but not on initial mount)
  useEffect(() => {
    // If token becomes available and we haven't connected yet, connect now
    if (token && autoConnect && !hasConnectedOnceRef.current) {
      hasConnectedOnceRef.current = true
      connect()
      return
    }
    
    // Skip if this is the initial connection (handled by mount effect)
    if (!hasConnectedOnceRef.current) return
    
    if (token && autoConnect && status === 'disconnected' && !intentionalDisconnectRef.current) {
      connect()
    }
  }, [token]) // Only react to token changes, not status

  return {
    status,
    isConnected: status === 'connected',
    connect,
    disconnect,
    send,
  }
}
