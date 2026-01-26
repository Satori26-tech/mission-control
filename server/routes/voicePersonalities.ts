import { Router } from 'express'
import { db } from '../db/index.js'
import { v4 as uuid } from 'uuid'
import { authMiddleware } from '../middleware/auth.js'
import { sql } from 'drizzle-orm'

const router = Router()

// Voice personalities are stored in a simple JSON file or could be in DB
// For now, using a simple in-memory store with localStorage-like persistence

interface VoicePersonality {
  id: string
  name: string
  description: string
  provider: 'elevenlabs' | 'openai' | 'edge'
  voiceId?: string
  voiceName?: string
  settings: {
    stability?: number
    similarityBoost?: number
    style?: number
    speed?: number
  }
  isDefault?: boolean
  createdAt: string
  updatedAt: string
}

// Default personalities
const defaultPersonalities: VoicePersonality[] = [
  {
    id: 'professional',
    name: 'Professional',
    description: 'Clear, articulate voice for business and formal communication',
    provider: 'edge',
    voiceName: 'en-US-GuyNeural',
    settings: { speed: 1.0 },
    isDefault: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'friendly',
    name: 'Friendly',
    description: 'Warm, approachable tone for casual conversations',
    provider: 'edge',
    voiceName: 'en-US-JennyNeural',
    settings: { speed: 1.1 },
    isDefault: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'storyteller',
    name: 'Storyteller',
    description: 'Expressive, engaging voice for narratives and explanations',
    provider: 'edge',
    voiceName: 'en-US-AriaNeural',
    settings: { speed: 0.95 },
    isDefault: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
]

// In-memory store (would be persisted to DB in production)
let personalities: VoicePersonality[] = [...defaultPersonalities]

// Get all voice personalities
router.get('/', authMiddleware, async (req, res) => {
  res.json(personalities)
})

// Get a specific personality
router.get('/:id', authMiddleware, async (req, res) => {
  const personality = personalities.find(p => p.id === req.params.id)
  
  if (!personality) {
    return res.status(404).json({ error: 'Voice personality not found' })
  }
  
  res.json(personality)
})

// Create a new personality
router.post('/', authMiddleware, async (req, res) => {
  const { name, description, provider, voiceId, voiceName, settings } = req.body
  
  if (!name || !provider) {
    return res.status(400).json({ error: 'name and provider are required' })
  }
  
  const now = new Date().toISOString()
  const personality: VoicePersonality = {
    id: uuid(),
    name,
    description: description || '',
    provider,
    voiceId,
    voiceName,
    settings: settings || {},
    isDefault: false,
    createdAt: now,
    updatedAt: now,
  }
  
  personalities.push(personality)
  res.status(201).json(personality)
})

// Update a personality
router.put('/:id', authMiddleware, async (req, res) => {
  const index = personalities.findIndex(p => p.id === req.params.id)
  
  if (index === -1) {
    return res.status(404).json({ error: 'Voice personality not found' })
  }
  
  const { name, description, provider, voiceId, voiceName, settings, isDefault } = req.body
  
  personalities[index] = {
    ...personalities[index],
    name: name ?? personalities[index].name,
    description: description ?? personalities[index].description,
    provider: provider ?? personalities[index].provider,
    voiceId: voiceId ?? personalities[index].voiceId,
    voiceName: voiceName ?? personalities[index].voiceName,
    settings: settings ?? personalities[index].settings,
    isDefault: isDefault ?? personalities[index].isDefault,
    updatedAt: new Date().toISOString(),
  }
  
  // If setting as default, unset others
  if (isDefault) {
    personalities = personalities.map(p => ({
      ...p,
      isDefault: p.id === req.params.id,
    }))
  }
  
  res.json(personalities[index])
})

// Delete a personality
router.delete('/:id', authMiddleware, async (req, res) => {
  const index = personalities.findIndex(p => p.id === req.params.id)
  
  if (index === -1) {
    return res.status(404).json({ error: 'Voice personality not found' })
  }
  
  // Don't allow deleting built-in personalities
  if (['professional', 'friendly', 'storyteller'].includes(req.params.id)) {
    return res.status(400).json({ error: 'Cannot delete built-in personality' })
  }
  
  personalities.splice(index, 1)
  res.json({ success: true })
})

// Set default personality
router.post('/:id/set-default', authMiddleware, async (req, res) => {
  const personality = personalities.find(p => p.id === req.params.id)
  
  if (!personality) {
    return res.status(404).json({ error: 'Voice personality not found' })
  }
  
  personalities = personalities.map(p => ({
    ...p,
    isDefault: p.id === req.params.id,
  }))
  
  res.json(personalities.find(p => p.id === req.params.id))
})

export default router
