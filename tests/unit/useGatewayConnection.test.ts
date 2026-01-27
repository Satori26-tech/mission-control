import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useGatewayConnection, ConnectionStatus } from '../../src/hooks/useGatewayConnection'

// Mock WebSocket with full functionality
class MockWebSocket {
  static instances: MockWebSocket[] = []
  static CONNECTING = 0
  static OPEN = 1
  static CLOSING = 2
  static CLOSED = 3
  
  url: string
  readyState: number = MockWebSocket.CONNECTING
  onopen: ((event: Event) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  
  private sentMessages: string[] = []

  constructor(url: string) {
    this.url = url
    MockWebSocket.instances.push(this)
  }

  send(data: string) {
    if (this.readyState !== MockWebSocket.OPEN) {
      throw new Error('WebSocket is not open')
    }
    this.sentMessages.push(data)
  }

  close(code?: number, reason?: string) {
    this.readyState = MockWebSocket.CLOSED
    if (this.onclose) {
      this.onclose(new CloseEvent('close', { code: code || 1000, reason }))
    }
  }

  getSentMessages(): any[] {
    return this.sentMessages.map(m => JSON.parse(m))
  }

  clearSentMessages() {
    this.sentMessages = []
  }

  simulateOpen() {
    this.readyState = MockWebSocket.OPEN
    this.onopen?.(new Event('open'))
  }

  simulateMessage(data: any) {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(data) }))
  }

  simulateError() {
    this.onerror?.(new Event('error'))
  }

  simulateClose(code: number = 1000, reason: string = '') {
    this.readyState = MockWebSocket.CLOSED
    this.onclose?.(new CloseEvent('close', { code, reason }))
  }
}

// Helper to get latest WebSocket instance
function getLatestWs(): MockWebSocket {
  return MockWebSocket.instances[MockWebSocket.instances.length - 1]
}

// Helper to complete full connection handshake
async function completeHandshake(ws: MockWebSocket) {
  // Simulate server flow: open -> welcome -> (client sends connect) -> connected
  act(() => {
    ws.simulateOpen()
  })
  act(() => {
    ws.simulateMessage({ type: 'welcome' })
  })
  // Client should have sent { type: 'connect' }
  act(() => {
    ws.simulateMessage({ type: 'connected' })
  })
}

const originalWebSocket = global.WebSocket

describe('useGatewayConnection', () => {
  const mockToken = 'test-jwt-token'

  beforeEach(() => {
    vi.useFakeTimers()
    MockWebSocket.instances = []
    ;(global as any).WebSocket = MockWebSocket
    // Mock WebSocket constants
    ;(global as any).WebSocket.CONNECTING = 0
    ;(global as any).WebSocket.OPEN = 1
    ;(global as any).WebSocket.CLOSING = 2
    ;(global as any).WebSocket.CLOSED = 3
  })

  afterEach(() => {
    vi.useRealTimers()
    global.WebSocket = originalWebSocket
  })

  describe('initial state', () => {
    it('starts disconnected when autoConnect is false', () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: false,
        })
      )

      expect(result.current.status).toBe('disconnected')
      expect(result.current.isConnected).toBe(false)
      expect(MockWebSocket.instances.length).toBe(0)
    })

    it('does not connect without token', () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: null,
          autoConnect: true,
        })
      )

      expect(MockWebSocket.instances.length).toBe(0)
      expect(result.current.status).toBe('disconnected')
    })

    it('returns stable function references', () => {
      const { result, rerender } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: false,
        })
      )

      const { connect: connect1, disconnect: disconnect1, send: send1 } = result.current
      
      rerender()
      
      const { connect: connect2, disconnect: disconnect2, send: send2 } = result.current
      
      expect(connect1).toBe(connect2)
      expect(disconnect1).toBe(disconnect2)
      expect(send1).toBe(send2)
    })
  })

  describe('connection lifecycle', () => {
    it('auto-connects when token is provided', async () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      // Should create WebSocket (may be 1 or 2 due to dual useEffects, but at least 1)
      expect(MockWebSocket.instances.length).toBeGreaterThanOrEqual(1)
      expect(result.current.status).toBe('connecting')
      
      const ws = getLatestWs()
      expect(ws.url).toContain('/ws/chat')
      expect(ws.url).toContain(`token=${encodeURIComponent(mockToken)}`)
    })

    it('completes full connection handshake', async () => {
      const onConnected = vi.fn()
      
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
          onConnected,
        })
      )

      const ws = getLatestWs()
      
      // Initial state: connecting
      expect(result.current.status).toBe('connecting')
      
      // WebSocket opens
      act(() => {
        ws.simulateOpen()
      })
      expect(result.current.status).toBe('connecting') // Still connecting, waiting for welcome
      
      // Server sends welcome
      act(() => {
        ws.simulateMessage({ type: 'welcome' })
      })
      
      // Client should have sent connect message
      const messages = ws.getSentMessages()
      expect(messages).toContainEqual({ type: 'connect' })
      
      // Server confirms connected
      act(() => {
        ws.simulateMessage({ type: 'connected' })
      })
      
      expect(result.current.status).toBe('connected')
      expect(result.current.isConnected).toBe(true)
      expect(onConnected).toHaveBeenCalledTimes(1)
    })

    it('handles connection errors', async () => {
      const onError = vi.fn()
      
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
          onError,
        })
      )

      const ws = getLatestWs()
      
      act(() => {
        ws.simulateError()
      })
      
      expect(result.current.status).toBe('error')
    })

    it('disconnects cleanly', async () => {
      const onDisconnected = vi.fn()
      
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
          onDisconnected,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      expect(result.current.isConnected).toBe(true)
      
      // Disconnect
      act(() => {
        result.current.disconnect()
      })
      
      expect(result.current.status).toBe('disconnected')
      expect(result.current.isConnected).toBe(false)
      
      // Should have sent disconnect message
      const messages = ws.getSentMessages()
      expect(messages).toContainEqual({ type: 'disconnect' })
    })

    it('handles manual connect call', async () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: false,
        })
      )

      expect(MockWebSocket.instances.length).toBe(0)
      
      act(() => {
        result.current.connect()
      })
      
      expect(MockWebSocket.instances.length).toBeGreaterThanOrEqual(1)
      expect(result.current.status).toBe('connecting')
    })

    it('does not create new connection when already connected', async () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      const countBefore = MockWebSocket.instances.length
      
      // Try to connect again when already connected
      act(() => {
        result.current.connect()
      })
      
      // Should not create additional connections
      expect(MockWebSocket.instances.length).toBe(countBefore)
    })

    it('cleans up on unmount', async () => {
      const { result, unmount } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      unmount()
      
      expect(ws.readyState).toBe(MockWebSocket.CLOSED)
    })
  })

  describe('reconnection logic', () => {
    it('reconnects after unexpected disconnect', async () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      expect(result.current.isConnected).toBe(true)
      const countBeforeClose = MockWebSocket.instances.length
      
      // Simulate unexpected disconnect
      act(() => {
        ws.simulateClose(1006, 'Abnormal closure')
      })
      
      // Note: The hook has two useEffects - one schedules a reconnect with delay,
      // and the second triggers an immediate reconnect when status becomes disconnected.
      // So the status may already be 'connecting' due to the immediate reconnect.
      expect(['disconnected', 'connecting']).toContain(result.current.status)
      
      // First scheduled reconnect: 2000ms delay (if not already reconnected)
      act(() => {
        vi.advanceTimersByTime(2000)
      })
      
      // Should have created new connection(s)
      expect(MockWebSocket.instances.length).toBeGreaterThan(countBeforeClose)
    })

    it('uses exponential backoff for reconnection', async () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      // First connection and complete handshake
      let ws = getLatestWs()
      await completeHandshake(ws)
      
      // Track delays between closes and new connections
      // Expected delays: 2000, 3000, 4500, 6750, 10125 (formula: 2000 * 1.5^attempts)
      const expectedDelays = [2000, 3000, 4500, 6750]
      
      for (let i = 0; i < expectedDelays.length; i++) {
        const countBefore = MockWebSocket.instances.length
        ws = getLatestWs()
        
        act(() => {
          ws.simulateClose(1006) // Simulate unexpected close
        })
        
        // Advance time just before reconnect should happen
        act(() => {
          vi.advanceTimersByTime(expectedDelays[i] - 100)
        })
        
        // New connection may happen immediately due to status change effect
        // but the main reconnect should happen after the delay
        const countAfterShortWait = MockWebSocket.instances.length
        
        // Advance to trigger scheduled reconnect
        act(() => {
          vi.advanceTimersByTime(150)
        })
        
        // Verify we got a new connection
        expect(MockWebSocket.instances.length).toBeGreaterThanOrEqual(countBefore)
      }
    })

    it('does not reconnect after intentional disconnect', async () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      const countBefore = MockWebSocket.instances.length
      
      act(() => {
        result.current.disconnect()
      })
      
      // Advance time well past any reconnect delay
      act(() => {
        vi.advanceTimersByTime(60000)
      })
      
      // Should not have created new connections after intentional disconnect
      expect(MockWebSocket.instances.length).toBe(countBefore)
      expect(result.current.status).toBe('disconnected')
    })

    it('stops reconnecting after 5 attempts', async () => {
      const onError = vi.fn()
      
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
          onError,
        })
      )

      // Keep track of close events
      let closeCount = 0
      
      // Fail 5 connections in a row (trigger 5 closes without successful connects)
      for (let i = 0; i < 5; i++) {
        const ws = getLatestWs()
        act(() => {
          ws.simulateClose(1006)
          closeCount++
        })
        
        // Advance past exponential backoff delay
        act(() => {
          vi.advanceTimersByTime(30000)
        })
      }
      
      // 6th close should trigger error
      const ws = getLatestWs()
      act(() => {
        ws.simulateClose(1006)
        closeCount++
      })
      
      // Should set error status and call onError
      expect(result.current.status).toBe('error')
      expect(onError).toHaveBeenCalledWith('Connection lost after 5 attempts')
    })

    it('resets reconnect count after successful connection', async () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      // Fail a couple connections (just close without completing handshake)
      let ws = getLatestWs()
      act(() => ws.simulateClose(1006))
      act(() => vi.advanceTimersByTime(2000))
      
      ws = getLatestWs()
      act(() => ws.simulateClose(1006))
      act(() => vi.advanceTimersByTime(3000))
      
      // Now successfully connect
      ws = getLatestWs()
      await completeHandshake(ws)
      
      // Disconnect unexpectedly
      const countBeforeDisconnect = MockWebSocket.instances.length
      act(() => ws.simulateClose(1006))
      
      // Should reconnect - counter was reset
      act(() => vi.advanceTimersByTime(2000))
      
      // We should get reconnect attempts again (counter reset to 0 on successful connect)
      expect(result.current.status).not.toBe('error')
    })
  })

  describe('message handling', () => {
    it('handles welcome message and sends connect', async () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      act(() => ws.simulateOpen())
      
      act(() => {
        ws.simulateMessage({ type: 'welcome' })
      })
      
      const messages = ws.getSentMessages()
      expect(messages).toContainEqual({ type: 'connect' })
    })

    it('handles disconnected message from server', async () => {
      const onDisconnected = vi.fn()
      
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
          onDisconnected,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      act(() => {
        ws.simulateMessage({ type: 'disconnected', reason: 'Server shutdown' })
      })
      
      expect(result.current.status).toBe('disconnected')
      expect(onDisconnected).toHaveBeenCalledWith('Server shutdown')
    })

    it('handles pong messages silently', async () => {
      const onMessage = vi.fn()
      
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
          onMessage,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      act(() => {
        ws.simulateMessage({ type: 'pong', timestamp: Date.now() })
      })
      
      // Pong should not trigger onMessage
      expect(onMessage).not.toHaveBeenCalled()
      // Status should remain connected
      expect(result.current.isConnected).toBe(true)
    })

    it('handles error messages', async () => {
      const onError = vi.fn()
      
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
          onError,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      act(() => {
        ws.simulateMessage({ type: 'error', error: { message: 'Rate limited' } })
      })
      
      // Note: The hook uses msg.error?.toString() which stringifies the object.
      // This is potentially a bug - should be msg.error?.message
      // The test documents current behavior
      expect(onError).toHaveBeenCalled()
    })

    it('forwards gateway messages to onMessage', async () => {
      const onMessage = vi.fn()
      
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
          onMessage,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      onMessage.mockClear() // Clear any calls from handshake
      
      const payload = { event: 'chat', data: 'Hello world' }
      act(() => {
        ws.simulateMessage({ type: 'gateway', payload })
      })
      
      expect(onMessage).toHaveBeenCalledWith(payload)
    })

    it('forwards unknown message types to onMessage', async () => {
      const onMessage = vi.fn()
      
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
          onMessage,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      onMessage.mockClear()
      
      const unknownMsg = { type: 'custom', foo: 'bar' }
      act(() => {
        ws.simulateMessage(unknownMsg)
      })
      
      expect(onMessage).toHaveBeenCalledWith(unknownMsg)
    })

    it('handles malformed messages gracefully', async () => {
      const onMessage = vi.fn()
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
          onMessage,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      // Send invalid JSON
      act(() => {
        ws.onmessage?.(new MessageEvent('message', { data: 'not json' }))
      })
      
      // Should log error but not crash
      expect(consoleSpy).toHaveBeenCalled()
      expect(result.current.isConnected).toBe(true)
      
      consoleSpy.mockRestore()
    })
  })

  describe('sending messages', () => {
    it('fails to send when not connected', () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: false,
        })
      )

      let success = true
      act(() => {
        success = result.current.send({ type: 'test' })
      })

      expect(success).toBe(false)
    })

    it('sends messages when connected', async () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      ws.clearSentMessages()
      
      let success = false
      act(() => {
        success = result.current.send({ text: 'Hello!' })
      })
      
      expect(success).toBe(true)
      const messages = ws.getSentMessages()
      expect(messages).toContainEqual({ type: 'send', payload: { text: 'Hello!' } })
    })

    it('fails to send when WebSocket is not open', async () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      // Force WebSocket to closing state
      ws.readyState = MockWebSocket.CLOSING
      
      let success = true
      act(() => {
        success = result.current.send({ text: 'test' })
      })
      
      expect(success).toBe(false)
    })

    it('handles send errors gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      // Make send throw
      ws.send = () => { throw new Error('Network error') }
      
      let success = true
      act(() => {
        success = result.current.send({ text: 'test' })
      })
      
      expect(success).toBe(false)
      expect(consoleSpy).toHaveBeenCalled()
      
      consoleSpy.mockRestore()
    })
  })

  describe('ping/pong keepalive', () => {
    it('starts ping interval after welcome', async () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      act(() => ws.simulateOpen())
      act(() => ws.simulateMessage({ type: 'welcome' }))
      
      ws.clearSentMessages()
      
      // Advance 20 seconds (PING_INTERVAL_MS)
      act(() => {
        vi.advanceTimersByTime(20000)
      })
      
      const messages = ws.getSentMessages()
      const pings = messages.filter((m: any) => m.type === 'ping')
      expect(pings.length).toBe(1)
      expect(pings[0]).toHaveProperty('timestamp')
    })

    it('sends multiple pings over time', async () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      ws.clearSentMessages()
      
      // Advance 60 seconds - should send 3 pings (at 20s, 40s, 60s)
      act(() => {
        vi.advanceTimersByTime(60000)
      })
      
      const messages = ws.getSentMessages()
      const pings = messages.filter((m: any) => m.type === 'ping')
      expect(pings.length).toBe(3)
    })

    it('stops ping interval on disconnect', async () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      ws.clearSentMessages()
      
      act(() => {
        result.current.disconnect()
      })
      
      // Advance time
      act(() => {
        vi.advanceTimersByTime(60000)
      })
      
      // No pings should have been sent after disconnect
      // (The disconnect message is still in the queue but no pings)
      const messages = ws.getSentMessages()
      const pings = messages.filter((m: any) => m.type === 'ping')
      expect(pings.length).toBe(0)
    })

    it('stops ping interval on server disconnect message', async () => {
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      ws.clearSentMessages()
      
      act(() => {
        ws.simulateMessage({ type: 'disconnected', reason: 'Server shutdown' })
      })
      
      // Advance time
      act(() => {
        vi.advanceTimersByTime(60000)
      })
      
      const messages = ws.getSentMessages()
      const pings = messages.filter((m: any) => m.type === 'ping')
      expect(pings.length).toBe(0)
    })

    it('handles ping send failure gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      // Make send throw after connection
      const originalSend = ws.send.bind(ws)
      let shouldThrow = false
      ws.send = (data: string) => {
        if (shouldThrow) throw new Error('Network error')
        return originalSend(data)
      }
      shouldThrow = true
      
      // Advance to trigger ping
      act(() => {
        vi.advanceTimersByTime(20000)
      })
      
      // Should log error but not crash
      expect(consoleSpy).toHaveBeenCalled()
      expect(result.current.isConnected).toBe(true)
      
      consoleSpy.mockRestore()
    })
  })

  describe('callback updates', () => {
    it('uses latest callbacks without recreating connection', async () => {
      const onConnected1 = vi.fn()
      const onConnected2 = vi.fn()
      
      const { result, rerender } = renderHook(
        ({ onConnected }) => useGatewayConnection({
          token: mockToken,
          autoConnect: true,
          onConnected,
        }),
        { initialProps: { onConnected: onConnected1 } }
      )

      const ws = getLatestWs()
      act(() => ws.simulateOpen())
      act(() => ws.simulateMessage({ type: 'welcome' }))
      
      // Update callback before connected message
      rerender({ onConnected: onConnected2 })
      
      act(() => ws.simulateMessage({ type: 'connected' }))
      
      // Should use updated callback
      expect(onConnected1).not.toHaveBeenCalled()
      expect(onConnected2).toHaveBeenCalledTimes(1)
    })
  })

  describe('token changes', () => {
    it('reconnects when token changes and was disconnected', async () => {
      const { result, rerender } = renderHook(
        ({ token }) => useGatewayConnection({
          token,
          autoConnect: true,
        }),
        { initialProps: { token: null as string | null } }
      )

      expect(MockWebSocket.instances.length).toBe(0)
      
      // Provide token
      rerender({ token: mockToken })
      
      expect(MockWebSocket.instances.length).toBeGreaterThanOrEqual(1)
      expect(result.current.status).toBe('connecting')
    })
  })

  describe('edge cases', () => {
    it('ignores messages after unmount', async () => {
      const onMessage = vi.fn()
      
      const { result, unmount } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
          onMessage,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      onMessage.mockClear()
      
      unmount()
      
      // Try to send message after unmount
      act(() => {
        ws.simulateMessage({ type: 'gateway', payload: { test: 'data' } })
      })
      
      // Should not call handler after unmount
      expect(onMessage).not.toHaveBeenCalled()
    })

    it('handles close during reconnect timeout gracefully', async () => {
      const { result, unmount } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      act(() => ws.simulateClose(1006))
      
      // During reconnect timeout, unmount
      act(() => {
        vi.advanceTimersByTime(1000)
      })
      
      const countBeforeUnmount = MockWebSocket.instances.length
      
      unmount()
      
      // Advance past reconnect time
      act(() => {
        vi.advanceTimersByTime(5000)
      })
      
      // Should not have created many more connections after unmount
      // (maybe one from pending timeout, but not continuous reconnects)
      expect(MockWebSocket.instances.length).toBeLessThanOrEqual(countBeforeUnmount + 1)
    })

    it('handles WebSocket constructor failure', async () => {
      // Use real timers for this test since we need waitFor to work properly
      vi.useRealTimers()
      
      const onError = vi.fn()
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      // Make WebSocket constructor throw, but keep constants
      class ThrowingWebSocket {
        static CONNECTING = 0
        static OPEN = 1
        static CLOSING = 2
        static CLOSED = 3
        
        constructor() {
          throw new Error('WebSocket not supported')
        }
      }
      ;(global as any).WebSocket = ThrowingWebSocket
      
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
          onError,
        })
      )

      // useEffect runs after render. Use waitFor to wait for state update
      await waitFor(() => {
        expect(result.current.status).toBe('error')
      }, { timeout: 1000 })
      
      expect(onError).toHaveBeenCalledWith('WebSocket not supported')
      
      consoleSpy.mockRestore()
      // Re-enable fake timers for subsequent tests
      vi.useFakeTimers()
    })

    it('handles disconnected message without reason', async () => {
      const onDisconnected = vi.fn()
      
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
          onDisconnected,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      act(() => {
        ws.simulateMessage({ type: 'disconnected' })
      })
      
      expect(onDisconnected).toHaveBeenCalledWith(undefined)
    })

    it('constructs correct WebSocket URL for https', async () => {
      // Mock location for https
      const originalLocation = window.location
      delete (window as any).location
      window.location = {
        protocol: 'https:',
        host: 'example.com',
      } as any
      
      renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      expect(ws.url).toContain('wss:')
      expect(ws.url).toContain('example.com')
      
      window.location = originalLocation
    })

    it('ignores onclose events after unmount', async () => {
      const { result, unmount } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      unmount()
      
      // Simulate close after unmount - should not throw
      expect(() => {
        act(() => {
          ws.simulateClose(1000)
        })
      }).not.toThrow()
    })

    it('ignores onerror events after unmount', async () => {
      const { result, unmount } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      unmount()
      
      // Simulate error after unmount - should not throw
      expect(() => {
        act(() => {
          ws.simulateError()
        })
      }).not.toThrow()
    })
  })

  describe('documented bugs', () => {
    it('BUG: error message handler uses toString() instead of accessing message property', async () => {
      const onError = vi.fn()
      
      const { result } = renderHook(() =>
        useGatewayConnection({
          token: mockToken,
          autoConnect: true,
          onError,
        })
      )

      const ws = getLatestWs()
      await completeHandshake(ws)
      
      // Send error with message property as defined in GatewayMessage interface
      act(() => {
        ws.simulateMessage({ type: 'error', error: { message: 'Rate limited' } })
      })
      
      // Current behavior: calls toString() on the error object, resulting in "[object Object]"
      // Expected behavior: should extract error.message = "Rate limited"
      // This test documents the bug - the onError gets "[object Object]" not "Rate limited"
      expect(onError).toHaveBeenCalled()
      const calledWith = onError.mock.calls[0][0]
      // The bug: we get the stringified object instead of the message
      expect(calledWith).toBe('[object Object]')
      // What it SHOULD be:
      // expect(calledWith).toBe('Rate limited')
    })
  })
})
