import { Router } from 'express'
import { db } from '../db/index.js'
import { chatMessages } from '../db/schema.js'
import { eq, desc, and } from 'drizzle-orm'
import { v4 as uuid } from 'uuid'
import { authMiddleware } from '../middleware/auth.js'

const router = Router()

// Get chat messages for a session
router.get('/sessions/:sessionId/messages', authMiddleware, async (req, res) => {
  try {
    const { sessionId } = req.params
    const limit = parseInt(req.query.limit as string) || 100
    
    const messages = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.sessionId, sessionId))
      .orderBy(desc(chatMessages.createdAt))
      .limit(limit)
    
    // Return in chronological order
    res.json(messages.reverse())
  } catch (error) {
    console.error('Error fetching chat messages:', error)
    res.status(500).json({ error: 'Failed to fetch messages' })
  }
})

// Create a new chat message
router.post('/sessions/:sessionId/messages', authMiddleware, async (req, res) => {
  try {
    const { sessionId } = req.params
    const { content, sender, status, metadata } = req.body
    
    if (!content || !sender) {
      return res.status(400).json({ error: 'content and sender are required' })
    }
    
    const id = uuid()
    const now = new Date().toISOString()
    
    await db.insert(chatMessages).values({
      id,
      sessionId,
      content,
      sender,
      status: status || null,
      metadata: metadata ? JSON.stringify(metadata) : null,
      createdAt: now,
    })
    
    const [message] = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.id, id))
    
    res.status(201).json(message)
  } catch (error) {
    console.error('Error creating chat message:', error)
    res.status(500).json({ error: 'Failed to create message' })
  }
})

// Batch create messages (for syncing)
router.post('/sessions/:sessionId/messages/batch', authMiddleware, async (req, res) => {
  try {
    const { sessionId } = req.params
    const { messages } = req.body
    
    if (!Array.isArray(messages)) {
      return res.status(400).json({ error: 'messages must be an array' })
    }
    
    const now = new Date().toISOString()
    const toInsert = messages.map(msg => ({
      id: msg.id || uuid(),
      sessionId,
      content: msg.content,
      sender: msg.sender,
      status: msg.status || null,
      metadata: msg.metadata ? JSON.stringify(msg.metadata) : null,
      createdAt: msg.createdAt || now,
    }))
    
    if (toInsert.length > 0) {
      await db.insert(chatMessages).values(toInsert)
    }
    
    res.status(201).json({ created: toInsert.length })
  } catch (error) {
    console.error('Error batch creating messages:', error)
    res.status(500).json({ error: 'Failed to create messages' })
  }
})

// Delete all messages in a session
router.delete('/sessions/:sessionId/messages', authMiddleware, async (req, res) => {
  try {
    const { sessionId } = req.params
    
    await db
      .delete(chatMessages)
      .where(eq(chatMessages.sessionId, sessionId))
    
    res.json({ success: true })
  } catch (error) {
    console.error('Error deleting chat messages:', error)
    res.status(500).json({ error: 'Failed to delete messages' })
  }
})

// List all chat sessions
router.get('/sessions', authMiddleware, async (req, res) => {
  try {
    // Get distinct session IDs with latest message
    const sessions = await db
      .selectDistinct({ sessionId: chatMessages.sessionId })
      .from(chatMessages)
    
    const sessionDetails = await Promise.all(
      sessions.map(async ({ sessionId }) => {
        const [latest] = await db
          .select()
          .from(chatMessages)
          .where(eq(chatMessages.sessionId, sessionId))
          .orderBy(desc(chatMessages.createdAt))
          .limit(1)
        
        const [{ count }] = await db
          .select({ count: db.$count(chatMessages, eq(chatMessages.sessionId, sessionId)) })
          .from(chatMessages)
          .where(eq(chatMessages.sessionId, sessionId))
        
        return {
          sessionId,
          messageCount: count,
          lastMessage: latest,
        }
      })
    )
    
    res.json(sessionDetails)
  } catch (error) {
    console.error('Error listing chat sessions:', error)
    res.status(500).json({ error: 'Failed to list sessions' })
  }
})

export default router
