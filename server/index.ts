// Load environment variables FIRST before any other imports
import 'dotenv/config'

import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'
import { createServer } from 'http'
import { initializeDatabase } from './db/index.js'
import authRoutes from './routes/auth.js'
import projectRoutes from './routes/projects.js'
import phaseRoutes from './routes/phases.js'
import taskRoutes from './routes/tasks.js'
import agentRoutes from './routes/agent.js'
import claudeRoutes from './routes/claude.js'
import activityRoutes from './routes/activity.js'
import chatRoutes from './routes/chat.js'
import ttsRoutes from './routes/tts.js'
import voicePersonalitiesRoutes from './routes/voicePersonalities.js'
import subtasksRoutes from './routes/subtasks.js'
import labelsRoutes from './routes/labels.js'
import dependenciesRoutes from './routes/dependencies.js'
import knowledgeRoutes from './routes/knowledge.js'
import referencesRoutes from './routes/references.js'
import sttRoutes from './routes/stt.js'
import orchestrationRoutes from './routes/orchestration.js'
import { createChatWebSocketServer, handleChatUpgrade } from './ws/chatProxy.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Load environment variables
const PORT = process.env.PORT || 3847
const NODE_ENV = process.env.NODE_ENV || 'development'

// CORS configuration
// In development/LAN: allow local network (192.168.x.x, 10.x.x.x, localhost)
// JWT authentication is the real security layer
const isLocalNetworkOrigin = (origin: string): boolean => {
  try {
    const url = new URL(origin)
    const host = url.hostname
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.startsWith('192.168.') ||
      host.startsWith('10.') ||
      host.startsWith('100.') ||  // Tailscale CGNAT range
      host.match(/^172\.(1[6-9]|2[0-9]|3[01])\./) !== null ||  // 172.16-31.x.x
      host.endsWith('.ts.net')  // Tailscale MagicDNS domains
    )
  } catch {
    return false
  }
}

// Initialize database
initializeDatabase()

const app = express()

// Middleware - CORS allowing local network (auth is via JWT)
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (server-to-server, curl, mobile apps, etc.)
    if (!origin) {
      callback(null, true)
      return
    }
    // Allow all local network origins - JWT handles real auth
    if (isLocalNetworkOrigin(origin)) {
      callback(null, true)
    } else if (process.env.ALLOWED_ORIGINS?.split(',').map(o => o.trim()).includes(origin)) {
      // Allow explicitly configured origins (for Cloudflare tunnel, etc.)
      callback(null, true)
    } else {
      console.warn(`[CORS] Blocked request from origin: ${origin}`)
      callback(new Error('Not allowed by CORS'))
    }
  },
  credentials: true,
}))
app.use(express.json({ limit: '10mb' })) // Increased for audio data

// API Routes
app.use('/api/auth', authRoutes)
app.use('/api/projects', projectRoutes)
app.use('/api/phases', phaseRoutes)
app.use('/api/tasks', taskRoutes)
app.use('/api/agent', agentRoutes)
app.use('/api/claude', claudeRoutes)
app.use('/api/activity', activityRoutes)
app.use('/api/chat', chatRoutes)
app.use('/api/tts', ttsRoutes)
app.use('/api/voice-personalities', voicePersonalitiesRoutes)
app.use('/api/subtasks', subtasksRoutes)
app.use('/api/labels', labelsRoutes)
app.use('/api/dependencies', dependenciesRoutes)
app.use('/api/knowledge', knowledgeRoutes)
app.use('/api/references', referencesRoutes)
app.use('/api/stt', sttRoutes)
app.use('/api', orchestrationRoutes) // Orchestration routes (tasks/:id/spawn, etc.)

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// Serve public files (test pages, etc.) in development
if (NODE_ENV === 'development') {
  const publicPath = path.join(__dirname, '../public')
  app.use('/public', express.static(publicPath))
}

// Serve static files in production
if (NODE_ENV === 'production') {
  const staticPath = path.join(__dirname, '../dist')
  app.use(express.static(staticPath))
  
  // SPA fallback
  app.get('*', (req, res) => {
    res.sendFile(path.join(staticPath, 'index.html'))
  })
}

// Error handling
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err)
  res.status(500).json({ error: 'Internal server error' })
})

// Create HTTP server and WebSocket server
const server = createServer(app)
const wss = createChatWebSocketServer()

// Handle WebSocket upgrade with authentication
server.on('upgrade', (request, socket, head) => {
  const url = request.url?.split('?')[0] // Remove query params for path matching
  
  // Only handle /ws/chat path
  if (url === '/ws/chat') {
    // handleChatUpgrade will authenticate and reject if unauthorized
    handleChatUpgrade(wss, request, socket, head)
  } else {
    socket.destroy()
  }
})

server.listen(PORT, () => {
  console.log(`
🚀 Mission Control Server
================================
Mode: ${NODE_ENV}
Port: ${PORT}
API:  http://localhost:${PORT}/api
WS:   ws://localhost:${PORT}/ws/chat

${NODE_ENV === 'development' ? '📝 Run frontend with: npm run dev:client' : ''}
  `)
})
