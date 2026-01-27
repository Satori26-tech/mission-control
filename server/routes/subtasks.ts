import { Router, Response } from 'express'
import { db } from '../db/index.js'
import { subtasks, tasks } from '../db/schema.js'
import { eq, asc } from 'drizzle-orm'
import { v4 as uuid } from 'uuid'
import { AuthRequest, authMiddleware } from '../middleware/auth.js'

const router = Router()

// Apply auth to all routes
router.use(authMiddleware)

// Get all subtasks for a task
router.get('/task/:taskId', async (req: AuthRequest, res: Response) => {
  try {
    const { taskId } = req.params
    
    const taskSubtasks = db.select()
      .from(subtasks)
      .where(eq(subtasks.taskId, taskId))
      .orderBy(asc(subtasks.position))
      .all()
    
    res.json(taskSubtasks)
  } catch (error) {
    console.error('Get subtasks error:', error)
    res.status(500).json({ error: 'Failed to get subtasks' })
  }
})

// Create a new subtask
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const { taskId, title, position } = req.body
    
    if (!taskId || !title) {
      return res.status(400).json({ error: 'taskId and title are required' })
    }
    
    // Verify task exists
    const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get()
    if (!task) {
      return res.status(404).json({ error: 'Task not found' })
    }
    
    // Get max position if not provided
    let pos = position
    if (pos === undefined) {
      const existing = db.select()
        .from(subtasks)
        .where(eq(subtasks.taskId, taskId))
        .all()
      pos = existing.length
    }
    
    const id = uuid()
    const now = new Date().toISOString()
    
    db.insert(subtasks).values({
      id,
      taskId,
      title,
      completed: false,
      position: pos,
      createdAt: now,
    }).run()
    
    const subtask = db.select().from(subtasks).where(eq(subtasks.id, id)).get()
    res.status(201).json(subtask)
  } catch (error) {
    console.error('Create subtask error:', error)
    res.status(500).json({ error: 'Failed to create subtask' })
  }
})

// Update a subtask
router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { title, completed, position } = req.body
    
    const existing = db.select().from(subtasks).where(eq(subtasks.id, id)).get()
    if (!existing) {
      return res.status(404).json({ error: 'Subtask not found' })
    }
    
    const updates: Partial<typeof subtasks.$inferInsert> = {}
    if (title !== undefined) updates.title = title
    if (completed !== undefined) updates.completed = completed
    if (position !== undefined) updates.position = position
    
    // Only run update if there are changes
    if (Object.keys(updates).length > 0) {
      db.update(subtasks)
        .set(updates)
        .where(eq(subtasks.id, id))
        .run()
    }
    
    const updated = db.select().from(subtasks).where(eq(subtasks.id, id)).get()
    res.json(updated)
  } catch (error) {
    console.error('Update subtask error:', error)
    res.status(500).json({ error: 'Failed to update subtask' })
  }
})

// Toggle subtask completion
router.post('/:id/toggle', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    
    const existing = db.select().from(subtasks).where(eq(subtasks.id, id)).get()
    if (!existing) {
      return res.status(404).json({ error: 'Subtask not found' })
    }
    
    db.update(subtasks)
      .set({ completed: !existing.completed })
      .where(eq(subtasks.id, id))
      .run()
    
    const updated = db.select().from(subtasks).where(eq(subtasks.id, id)).get()
    res.json(updated)
  } catch (error) {
    console.error('Toggle subtask error:', error)
    res.status(500).json({ error: 'Failed to toggle subtask' })
  }
})

// Delete a subtask
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    
    const existing = db.select().from(subtasks).where(eq(subtasks.id, id)).get()
    if (!existing) {
      return res.status(404).json({ error: 'Subtask not found' })
    }
    
    db.delete(subtasks).where(eq(subtasks.id, id)).run()
    res.json({ success: true })
  } catch (error) {
    console.error('Delete subtask error:', error)
    res.status(500).json({ error: 'Failed to delete subtask' })
  }
})

// Reorder subtasks
router.post('/task/:taskId/reorder', async (req: AuthRequest, res: Response) => {
  try {
    const { taskId } = req.params
    const { subtaskIds } = req.body
    
    if (!Array.isArray(subtaskIds)) {
      return res.status(400).json({ error: 'subtaskIds array required' })
    }
    
    // Update positions
    subtaskIds.forEach((id: string, index: number) => {
      db.update(subtasks)
        .set({ position: index })
        .where(eq(subtasks.id, id))
        .run()
    })
    
    const updated = db.select()
      .from(subtasks)
      .where(eq(subtasks.taskId, taskId))
      .orderBy(asc(subtasks.position))
      .all()
    
    res.json(updated)
  } catch (error) {
    console.error('Reorder subtasks error:', error)
    res.status(500).json({ error: 'Failed to reorder subtasks' })
  }
})

export default router
