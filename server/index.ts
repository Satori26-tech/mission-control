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
import { createChatWebSocketServer } from './ws/chatProxy.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Load environment variables
const PORT = process.env.PORT || 3847
const NODE_ENV = process.env.NODE_ENV || 'development'

// Initialize database
initializeDatabase()

const app = express()

// Middleware
app.use(cors())
app.use(express.json())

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

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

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

// Handle WebSocket upgrade
server.on('upgrade', (request, socket, head) => {
  const { url } = request
  
  // Only handle /ws/chat path
  if (url === '/ws/chat') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request)
    })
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
