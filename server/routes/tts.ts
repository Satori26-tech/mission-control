import { Router, Response } from 'express'
import { AuthRequest, authMiddleware } from '../middleware/auth.js'
import WebSocket from 'ws'
import { v4 as uuid } from 'uuid'
import { exec } from 'child_process'
import { promisify } from 'util'
import { readFile, unlink } from 'fs/promises'
import path from 'path'

const execAsync = promisify(exec)
const router = Router()

// Gateway WebSocket configuration
const GATEWAY_URL = process.env.CLAWDBOT_GATEWAY_URL || 'ws://127.0.0.1:18789'
const GATEWAY_TOKEN = process.env.CLAWDBOT_GATEWAY_TOKEN

// Local TTS configuration
const TTS_SCRIPT = process.env.TTS_SCRIPT || '/home/jared/tools/xtts/coqui-tts-for-clawdbot.sh'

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
                id: 'clawdbot-control-ui',
                version: '1.0.0',
                platform: 'linux',
                mode: 'ui',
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

router.use(authMiddleware)

// Get TTS status
router.get('/status', async (req: AuthRequest, res: Response) => {
  try {
    // Check local TTS script
    let localEnabled = false
    try {
      const { stdout } = await execAsync(`test -x "${TTS_SCRIPT}" && echo "ok"`)
      localEnabled = stdout.trim() === 'ok'
    } catch {
      localEnabled = false
    }

    res.json({
      local: {
        enabled: localEnabled,
        script: TTS_SCRIPT,
        provider: 'coqui-xtts'
      }
    })
  } catch (error: any) {
    console.error('TTS status error:', error)
    res.status(500).json({ error: error.message || 'Failed to get TTS status' })
  }
})

// Convert text to speech using local Coqui XTTS
router.post('/convert', async (req: AuthRequest, res: Response) => {
  try {
    const { text } = req.body
    if (!text) {
      return res.status(400).json({ error: 'Text is required' })
    }
    
    // Run Coqui TTS script
    const { stdout, stderr } = await execAsync(`"${TTS_SCRIPT}" "${text.replace(/"/g, '\\"')}"`, {
      timeout: 60000, // 1 minute timeout
    })
    
    const outputPath = stdout.trim()
    
    if (!outputPath || !outputPath.startsWith('/')) {
      console.error('TTS error:', stderr)
      return res.status(500).json({ error: 'TTS generation failed' })
    }
    
    // Read the audio file and return as base64
    const audioBuffer = await readFile(outputPath)
    const base64Audio = audioBuffer.toString('base64')
    
    // Clean up temp file
    await unlink(outputPath).catch(() => {})
    
    res.json({
      audio: base64Audio,
      mimeType: 'audio/wav',
      provider: 'coqui-xtts'
    })
  } catch (error: any) {
    console.error('TTS convert error:', error)
    res.status(500).json({ error: error.message || 'Failed to convert text to speech' })
  }
})

// Stream audio file directly
router.post('/speak', async (req: AuthRequest, res: Response) => {
  try {
    const { text } = req.body
    if (!text) {
      return res.status(400).json({ error: 'Text is required' })
    }
    
    // Run Coqui TTS script
    const { stdout, stderr } = await execAsync(`"${TTS_SCRIPT}" "${text.replace(/"/g, '\\"')}"`, {
      timeout: 60000,
    })
    
    const outputPath = stdout.trim()
    
    if (!outputPath || !outputPath.startsWith('/')) {
      console.error('TTS error:', stderr)
      return res.status(500).json({ error: 'TTS generation failed' })
    }
    
    // Stream the audio file
    const audioBuffer = await readFile(outputPath)
    
    res.setHeader('Content-Type', 'audio/wav')
    res.setHeader('Content-Length', audioBuffer.length)
    res.send(audioBuffer)
    
    // Clean up temp file after sending
    await unlink(outputPath).catch(() => {})
  } catch (error: any) {
    console.error('TTS speak error:', error)
    res.status(500).json({ error: error.message || 'Failed to generate speech' })
  }
})

export default router
