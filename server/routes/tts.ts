import { Router } from 'express'
import WebSocket from 'ws'
import { v4 as uuid } from 'uuid'
import { authMiddleware } from '../middleware/auth.js'

const router = Router()

// Gateway WebSocket configuration
const GATEWAY_URL = process.env.CLAWDBOT_GATEWAY_URL || 'ws://127.0.0.1:18789'
const GATEWAY_TOKEN = process.env.CLAWDBOT_GATEWAY_TOKEN

interface GatewayResponse {
  type: string
  id: string
  ok: boolean
  payload?: any
  error?: { code: string; message: string }
}

// Helper to make a Gateway RPC call
async function gatewayRPC(method: string, params: any = {}): Promise<any> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(GATEWAY_URL)
    const reqId = uuid()
    let connected = false
    
    const timeout = setTimeout(() => {
      ws.close()
      reject(new Error('Gateway request timeout'))
    }, 30000)
    
    ws.on('open', () => {
      // Wait for challenge
    })
    
    ws.on('message', (data: Buffer) => {
      try {
        const msg = JSON.parse(data.toString())
        
        // Handle connect challenge
        if (msg.type === 'event' && msg.event === 'connect.challenge') {
          ws.send(JSON.stringify({
            type: 'req',
            id: uuid(),
            method: 'connect',
            params: {
              minProtocol: 3,
              maxProtocol: 3,
              client: {
                id: 'mission-control-tts',
                version: '1.0.0',
                platform: 'nodejs',
                mode: 'operator',
              },
              role: 'operator',
              scopes: ['operator.read', 'operator.write'],
              auth: GATEWAY_TOKEN ? { token: GATEWAY_TOKEN } : undefined,
            },
          }))
        }
        
        // Handle hello-ok
        if (msg.type === 'res' && msg.payload?.type === 'hello-ok') {
          connected = true
          // Now send our actual request
          ws.send(JSON.stringify({
            type: 'req',
            id: reqId,
            method,
            params,
          }))
        }
        
        // Handle our request response
        if (msg.type === 'res' && msg.id === reqId) {
          clearTimeout(timeout)
          ws.close()
          
          if (msg.ok) {
            resolve(msg.payload)
          } else {
            reject(new Error(msg.error?.message || 'Gateway request failed'))
          }
        }
        
        // Handle connection error
        if (msg.type === 'res' && !msg.ok && !connected) {
          clearTimeout(timeout)
          ws.close()
          reject(new Error(msg.error?.message || 'Gateway connection failed'))
        }
      } catch (e) {
        console.error('Failed to parse gateway message:', e)
      }
    })
    
    ws.on('error', (error) => {
      clearTimeout(timeout)
      reject(error)
    })
    
    ws.on('close', () => {
      clearTimeout(timeout)
    })
  })
}

// Get TTS status
router.get('/status', authMiddleware, async (req, res) => {
  try {
    const status = await gatewayRPC('tts.status')
    res.json(status)
  } catch (error: any) {
    console.error('TTS status error:', error)
    res.status(500).json({ error: error.message || 'Failed to get TTS status' })
  }
})

// Get available providers
router.get('/providers', authMiddleware, async (req, res) => {
  try {
    const providers = await gatewayRPC('tts.providers')
    res.json(providers)
  } catch (error: any) {
    console.error('TTS providers error:', error)
    res.status(500).json({ error: error.message || 'Failed to get TTS providers' })
  }
})

// Enable TTS
router.post('/enable', authMiddleware, async (req, res) => {
  try {
    const result = await gatewayRPC('tts.enable', req.body)
    res.json(result)
  } catch (error: any) {
    console.error('TTS enable error:', error)
    res.status(500).json({ error: error.message || 'Failed to enable TTS' })
  }
})

// Disable TTS
router.post('/disable', authMiddleware, async (req, res) => {
  try {
    const result = await gatewayRPC('tts.disable')
    res.json(result)
  } catch (error: any) {
    console.error('TTS disable error:', error)
    res.status(500).json({ error: error.message || 'Failed to disable TTS' })
  }
})

// Set TTS provider
router.post('/provider', authMiddleware, async (req, res) => {
  try {
    const { provider } = req.body
    if (!provider) {
      return res.status(400).json({ error: 'Provider is required' })
    }
    const result = await gatewayRPC('tts.setProvider', { provider })
    res.json(result)
  } catch (error: any) {
    console.error('TTS setProvider error:', error)
    res.status(500).json({ error: error.message || 'Failed to set TTS provider' })
  }
})

// Convert text to speech
router.post('/convert', authMiddleware, async (req, res) => {
  try {
    const { text, options } = req.body
    if (!text) {
      return res.status(400).json({ error: 'Text is required' })
    }
    
    const result = await gatewayRPC('tts.convert', { text, ...options })
    res.json(result)
  } catch (error: any) {
    console.error('TTS convert error:', error)
    res.status(500).json({ error: error.message || 'Failed to convert text to speech' })
  }
})

export default router
