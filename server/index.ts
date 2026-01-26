import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'
import { initializeDatabase } from './db/index.js'
import authRoutes from './routes/auth.js'
import projectRoutes from './routes/projects.js'
import phaseRoutes from './routes/phases.js'
import taskRoutes from './routes/tasks.js'
import agentRoutes from './routes/agent.js'
import claudeRoutes from './routes/claude.js'
import activityRoutes from './routes/activity.js'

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

app.listen(PORT, () => {
  console.log(`
🚀 Mission Control Server
================================
Mode: ${NODE_ENV}
Port: ${PORT}
API:  http://localhost:${PORT}/api

${NODE_ENV === 'development' ? '📝 Run frontend with: npm run dev:client' : ''}
  `)
})
