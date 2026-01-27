import { useEffect, useRef, useState } from 'react'

export function TestMobilePage() {
  const [logs, setLogs] = useState<string[]>([])
  const [wsStatus, setWsStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected')
  const [formValue, setFormValue] = useState('')
  const [submitCount, setSubmitCount] = useState(0)
  const wsRef = useRef<WebSocket | null>(null)
  const logRef = useRef<HTMLDivElement>(null)

  const log = (msg: string) => {
    const timestamp = new Date().toLocaleTimeString()
    const entry = `[${timestamp}] ${msg}`
    console.log(entry)
    setLogs(prev => [...prev, entry])
  }

  useEffect(() => {
    log('Page loaded')
    log(`User Agent: ${navigator.userAgent.slice(0, 80)}...`)
    log(`Platform: ${navigator.platform}`)
    log(`Touch: ${'ontouchstart' in window}`)
    
    return () => {
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, [])

  useEffect(() => {
    // Auto-scroll log
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight
    }
  }, [logs])

  const connectWebSocket = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      log('WebSocket already connected')
      return
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}/ws`
    
    log(`Connecting to WebSocket: ${wsUrl}`)
    setWsStatus('connecting')

    try {
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        log('✅ WebSocket OPEN')
        setWsStatus('connected')
      }

      ws.onmessage = (event) => {
        log(`📨 WS Message: ${event.data.slice(0, 100)}`)
      }

      ws.onerror = (event) => {
        log(`❌ WS Error: ${JSON.stringify(event)}`)
        setWsStatus('error')
      }

      ws.onclose = (event) => {
        log(`🔴 WS Closed: code=${event.code}, reason=${event.reason || 'none'}, clean=${event.wasClean}`)
        setWsStatus('disconnected')
        wsRef.current = null
      }
    } catch (err) {
      log(`❌ WS Exception: ${err}`)
      setWsStatus('error')
    }
  }

  const disconnectWebSocket = () => {
    if (wsRef.current) {
      log('Closing WebSocket...')
      wsRef.current.close()
    }
  }

  const sendWsMessage = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const msg = JSON.stringify({ type: 'ping', time: Date.now() })
      wsRef.current.send(msg)
      log(`📤 Sent: ${msg}`)
    } else {
      log('❌ Cannot send - WebSocket not connected')
    }
  }

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    log(`📝 Form submitted with value: "${formValue}"`)
    setSubmitCount(prev => prev + 1)
    log(`Submit count: ${submitCount + 1}`)
  }

  const handleButtonClick = () => {
    log('🔘 Button clicked (not form submit)')
  }

  const testFetch = async () => {
    log('Testing fetch to /api/health...')
    try {
      const res = await fetch('/api/health')
      const data = await res.json()
      log(`✅ Fetch success: ${JSON.stringify(data)}`)
    } catch (err) {
      log(`❌ Fetch error: ${err}`)
    }
  }

  const clearLogs = () => {
    setLogs([])
  }

  const statusColors = {
    disconnected: '#888',
    connecting: '#f90',
    connected: '#0c0',
    error: '#f00'
  }

  return (
    <div style={{ 
      padding: '16px', 
      fontFamily: 'system-ui, -apple-system, sans-serif',
      maxWidth: '100%',
      minHeight: '100vh',
      backgroundColor: '#1a1a2e',
      color: '#eee'
    }}>
      <h1 style={{ fontSize: '24px', marginBottom: '16px' }}>📱 Mobile Safari Test</h1>
      
      {/* Connection Status */}
      <div style={{ 
        padding: '12px', 
        marginBottom: '16px', 
        backgroundColor: '#2a2a4e',
        borderRadius: '8px',
        border: `2px solid ${statusColors[wsStatus]}`
      }}>
        <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>
          WebSocket Status: 
          <span style={{ color: statusColors[wsStatus], marginLeft: '8px' }}>
            {wsStatus.toUpperCase()}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button 
            onClick={connectWebSocket}
            style={{ 
              padding: '8px 16px', 
              backgroundColor: '#4a4a7e',
              border: 'none',
              borderRadius: '4px',
              color: '#fff',
              fontSize: '16px'
            }}
          >
            Connect
          </button>
          <button 
            onClick={disconnectWebSocket}
            style={{ 
              padding: '8px 16px', 
              backgroundColor: '#4a4a7e',
              border: 'none',
              borderRadius: '4px',
              color: '#fff',
              fontSize: '16px'
            }}
          >
            Disconnect
          </button>
          <button 
            onClick={sendWsMessage}
            style={{ 
              padding: '8px 16px', 
              backgroundColor: '#4a4a7e',
              border: 'none',
              borderRadius: '4px',
              color: '#fff',
              fontSize: '16px'
            }}
          >
            Send Ping
          </button>
        </div>
      </div>

      {/* Form Test */}
      <div style={{ 
        padding: '12px', 
        marginBottom: '16px', 
        backgroundColor: '#2a2a4e',
        borderRadius: '8px'
      }}>
        <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>
          Form Test (Submits: {submitCount})
        </div>
        <form onSubmit={handleFormSubmit}>
          <input 
            type="text"
            value={formValue}
            onChange={(e) => setFormValue(e.target.value)}
            placeholder="Type something..."
            style={{ 
              padding: '12px',
              fontSize: '16px',
              width: '100%',
              boxSizing: 'border-box',
              marginBottom: '8px',
              backgroundColor: '#3a3a6e',
              border: '1px solid #5a5a8e',
              borderRadius: '4px',
              color: '#fff'
            }}
          />
          <div style={{ display: 'flex', gap: '8px' }}>
            <button 
              type="submit"
              style={{ 
                padding: '12px 24px', 
                backgroundColor: '#0066cc',
                border: 'none',
                borderRadius: '4px',
                color: '#fff',
                fontSize: '16px',
                flex: 1
              }}
            >
              Submit Form
            </button>
            <button 
              type="button"
              onClick={handleButtonClick}
              style={{ 
                padding: '12px 24px', 
                backgroundColor: '#666',
                border: 'none',
                borderRadius: '4px',
                color: '#fff',
                fontSize: '16px'
              }}
            >
              Click Only
            </button>
          </div>
        </form>
      </div>

      {/* Fetch Test */}
      <div style={{ 
        padding: '12px', 
        marginBottom: '16px', 
        backgroundColor: '#2a2a4e',
        borderRadius: '8px'
      }}>
        <button 
          onClick={testFetch}
          style={{ 
            padding: '12px 24px', 
            backgroundColor: '#4a4a7e',
            border: 'none',
            borderRadius: '4px',
            color: '#fff',
            fontSize: '16px',
            width: '100%'
          }}
        >
          Test API Fetch (/api/health)
        </button>
      </div>

      {/* Event Log */}
      <div style={{ 
        backgroundColor: '#0a0a1e',
        borderRadius: '8px',
        overflow: 'hidden'
      }}>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          padding: '8px 12px',
          backgroundColor: '#2a2a4e'
        }}>
          <span style={{ fontWeight: 'bold' }}>Event Log ({logs.length})</span>
          <button 
            onClick={clearLogs}
            style={{ 
              padding: '4px 12px', 
              backgroundColor: '#666',
              border: 'none',
              borderRadius: '4px',
              color: '#fff',
              fontSize: '14px'
            }}
          >
            Clear
          </button>
        </div>
        <div 
          ref={logRef}
          style={{ 
            height: '300px',
            overflow: 'auto',
            padding: '8px 12px',
            fontFamily: 'monospace',
            fontSize: '12px',
            lineHeight: '1.4'
          }}
        >
          {logs.map((log, i) => (
            <div key={i} style={{ 
              borderBottom: '1px solid #222',
              paddingBottom: '4px',
              marginBottom: '4px'
            }}>
              {log}
            </div>
          ))}
          {logs.length === 0 && (
            <div style={{ color: '#666' }}>No events yet...</div>
          )}
        </div>
      </div>

      {/* Debug Info */}
      <div style={{ 
        marginTop: '16px',
        padding: '12px',
        backgroundColor: '#2a2a4e',
        borderRadius: '8px',
        fontSize: '12px'
      }}>
        <div><strong>Page URL:</strong> {window.location.href}</div>
        <div><strong>Viewport:</strong> {window.innerWidth} x {window.innerHeight}</div>
        <div><strong>Pixel Ratio:</strong> {window.devicePixelRatio}</div>
      </div>
    </div>
  )
}
