// Minimal touch test page for iOS Safari debugging
import { useState, FormEvent } from 'react'

export default function TouchTest() {
  const [log, setLog] = useState<string[]>([])
  const [inputValue, setInputValue] = useState('')
  
  const addLog = (msg: string) => {
    setLog(prev => [...prev, `${new Date().toISOString().slice(11,19)}: ${msg}`])
  }
  
  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault()
    addLog(`Form submitted! value: ${inputValue}`)
    setInputValue('')
  }
  
  return (
    <div style={{ padding: 20, maxWidth: 400, margin: '0 auto' }}>
      <h1>Touch Event Test</h1>
      <p>Tap the buttons below to test touch events on iOS Safari</p>
      
      {/* Test 1: Plain button */}
      <div style={{ marginBottom: 20, padding: 10, border: '1px solid #ccc' }}>
        <h3>Test 1: Plain Button</h3>
        <button
          onClick={() => addLog('Plain button clicked')}
          style={{ 
            padding: '12px 24px', 
            fontSize: 16,
            background: '#007AFF',
            color: 'white',
            border: 'none',
            borderRadius: 8,
          }}
        >
          Tap Me (Plain)
        </button>
      </div>
      
      {/* Test 2: Button with touch-action */}
      <div style={{ marginBottom: 20, padding: 10, border: '1px solid #ccc' }}>
        <h3>Test 2: With touch-action: manipulation</h3>
        <button
          onClick={() => addLog('Touch-action button clicked')}
          style={{ 
            padding: '12px 24px', 
            fontSize: 16,
            background: '#34C759',
            color: 'white',
            border: 'none',
            borderRadius: 8,
            touchAction: 'manipulation',
            cursor: 'pointer',
            WebkitTapHighlightColor: 'rgba(0,0,0,0.1)',
          }}
        >
          Tap Me (touch-action)
        </button>
      </div>
      
      {/* Test 3: Form with submit button */}
      <div style={{ marginBottom: 20, padding: 10, border: '1px solid #ccc' }}>
        <h3>Test 3: Form Submit</h3>
        <form onSubmit={handleFormSubmit} style={{ display: 'flex', gap: 8 }}>
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Type something..."
            style={{ 
              flex: 1, 
              padding: 12, 
              fontSize: 16,
              border: '1px solid #ccc',
              borderRadius: 8,
            }}
          />
          <button
            type="submit"
            style={{ 
              padding: '12px 24px', 
              fontSize: 16,
              background: '#FF9500',
              color: 'white',
              border: 'none',
              borderRadius: 8,
              touchAction: 'manipulation',
              cursor: 'pointer',
              WebkitTapHighlightColor: 'rgba(0,0,0,0.1)',
            }}
          >
            Send
          </button>
        </form>
      </div>
      
      {/* Test 4: Button with onTouchEnd */}
      <div style={{ marginBottom: 20, padding: 10, border: '1px solid #ccc' }}>
        <h3>Test 4: With onTouchEnd handler</h3>
        <button
          onClick={() => addLog('onClick fired')}
          onTouchEnd={(e) => {
            e.preventDefault()
            addLog('onTouchEnd fired')
          }}
          style={{ 
            padding: '12px 24px', 
            fontSize: 16,
            background: '#AF52DE',
            color: 'white',
            border: 'none',
            borderRadius: 8,
            touchAction: 'manipulation',
            cursor: 'pointer',
          }}
        >
          Tap Me (touchEnd)
        </button>
      </div>
      
      {/* Event Log */}
      <div style={{ 
        marginTop: 20, 
        padding: 10, 
        background: '#f0f0f0', 
        borderRadius: 8,
        maxHeight: 200,
        overflow: 'auto',
      }}>
        <h3>Event Log:</h3>
        {log.length === 0 ? (
          <p style={{ color: '#666' }}>No events yet...</p>
        ) : (
          log.map((entry, i) => (
            <div key={i} style={{ fontFamily: 'monospace', fontSize: 12 }}>{entry}</div>
          ))
        )}
        {log.length > 0 && (
          <button 
            onClick={() => setLog([])}
            style={{ marginTop: 8, padding: '4px 8px', fontSize: 12 }}
          >
            Clear Log
          </button>
        )}
      </div>
    </div>
  )
}
