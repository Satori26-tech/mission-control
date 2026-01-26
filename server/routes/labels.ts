import { Router, Response } from 'express'
import { db } from '../db/index.js'
import { tags, taskTags, tasks } from '../db/schema.js'
import { eq, inArray } from 'drizzle-orm'
import { v4 as uuid } from 'uuid'
import { AuthRequest, authMiddleware } from '../middleware/auth.js'

const router = Router()

// Apply auth to all routes
router.use(authMiddleware)

// Get all labels/tags
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const allTags = db.select().from(tags).all()
    res.json(allTags)
  } catch (error) {
    console.error('Get labels error:', error)
    res.status(500).json({ error: 'Failed to get labels' })
  }
})

// Create a new label
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const { name, color } = req.body
    
    if (!name) {
      return res.status(400).json({ error: 'name is required' })
    }
    
    // Check for duplicate
    const existing = db.select().from(tags).where(eq(tags.name, name)).get()
    if (existing) {
      return res.status(409).json({ error: 'Label with this name already exists' })
    }
    
    const id = uuid()
    
    db.insert(tags).values({
      id,
      name,
      color: color || '#6366f1', // Default to indigo
    }).run()
    
    const tag = db.select().from(tags).where(eq(tags.id, id)).get()
    res.status(201).json(tag)
  } catch (error) {
    console.error('Create label error:', error)
    res.status(500).json({ error: 'Failed to create label' })
  }
})

// Update a label
router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { name, color } = req.body
    
    const existing = db.select().from(tags).where(eq(tags.id, id)).get()
    if (!existing) {
      return res.status(404).json({ error: 'Label not found' })
    }
    
    // Check for duplicate name
    if (name && name !== existing.name) {
      const duplicate = db.select().from(tags).where(eq(tags.name, name)).get()
      if (duplicate) {
        return res.status(409).json({ error: 'Label with this name already exists' })
      }
    }
    
    const updates: Partial<typeof tags.$inferInsert> = {}
    if (name !== undefined) updates.name = name
    if (color !== undefined) updates.color = color
    
    db.update(tags)
      .set(updates)
      .where(eq(tags.id, id))
      .run()
    
    const updated = db.select().from(tags).where(eq(tags.id, id)).get()
    res.json(updated)
  } catch (error) {
    console.error('Update label error:', error)
    res.status(500).json({ error: 'Failed to update label' })
  }
})

// Delete a label
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    
    const existing = db.select().from(tags).where(eq(tags.id, id)).get()
    if (!existing) {
      return res.status(404).json({ error: 'Label not found' })
    }
    
    // Remove all task associations first
    db.delete(taskTags).where(eq(taskTags.tagId, id)).run()
    
    // Delete the label
    db.delete(tags).where(eq(tags.id, id)).run()
    
    res.json({ success: true })
  } catch (error) {
    console.error('Delete label error:', error)
    res.status(500).json({ error: 'Failed to delete label' })
  }
})

// Get labels for a specific task
router.get('/task/:taskId', async (req: AuthRequest, res: Response) => {
  try {
    const { taskId } = req.params
    
    const taskLabels = db.select({
      id: tags.id,
      name: tags.name,
      color: tags.color,
    })
      .from(taskTags)
      .innerJoin(tags, eq(taskTags.tagId, tags.id))
      .where(eq(taskTags.taskId, taskId))
      .all()
    
    res.json(taskLabels)
  } catch (error) {
    console.error('Get task labels error:', error)
    res.status(500).json({ error: 'Failed to get task labels' })
  }
})

// Add label to a task
router.post('/task/:taskId', async (req: AuthRequest, res: Response) => {
  try {
    const { taskId } = req.params
    const { labelId } = req.body
    
    if (!labelId) {
      return res.status(400).json({ error: 'labelId is required' })
    }
    
    // Verify task exists
    const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get()
    if (!task) {
      return res.status(404).json({ error: 'Task not found' })
    }
    
    // Verify label exists
    const label = db.select().from(tags).where(eq(tags.id, labelId)).get()
    if (!label) {
      return res.status(404).json({ error: 'Label not found' })
    }
    
    // Check if already associated
    const existing = db.select()
      .from(taskTags)
      .where(eq(taskTags.taskId, taskId))
      .all()
      .find(tt => tt.tagId === labelId)
    
    if (existing) {
      return res.status(409).json({ error: 'Label already added to task' })
    }
    
    db.insert(taskTags).values({
      taskId,
      tagId: labelId,
    }).run()
    
    // Return updated labels for task
    const taskLabels = db.select({
      id: tags.id,
      name: tags.name,
      color: tags.color,
    })
      .from(taskTags)
      .innerJoin(tags, eq(taskTags.tagId, tags.id))
      .where(eq(taskTags.taskId, taskId))
      .all()
    
    res.json(taskLabels)
  } catch (error) {
    console.error('Add label to task error:', error)
    res.status(500).json({ error: 'Failed to add label to task' })
  }
})

// Remove label from a task
router.delete('/task/:taskId/:labelId', async (req: AuthRequest, res: Response) => {
  try {
    const { taskId, labelId } = req.params
    
    // First, get all task_tags for this task
    const allTaskTags = db.select()
      .from(taskTags)
      .where(eq(taskTags.taskId, taskId))
      .all()
    
    // Check if the label is associated
    const toDelete = allTaskTags.find(tt => tt.tagId === labelId)
    if (!toDelete) {
      return res.status(404).json({ error: 'Label not associated with task' })
    }
    
    // SQLite doesn't have compound primary key delete easily, so we delete all and re-add
    db.delete(taskTags).where(eq(taskTags.taskId, taskId)).run()
    
    for (const tt of allTaskTags) {
      if (tt.tagId !== labelId) {
        db.insert(taskTags).values({ taskId: tt.taskId, tagId: tt.tagId }).run()
      }
    }
    
    // Return updated labels for task
    const taskLabels = db.select({
      id: tags.id,
      name: tags.name,
      color: tags.color,
    })
      .from(taskTags)
      .innerJoin(tags, eq(taskTags.tagId, tags.id))
      .where(eq(taskTags.taskId, taskId))
      .all()
    
    res.json(taskLabels)
  } catch (error) {
    console.error('Remove label from task error:', error)
    res.status(500).json({ error: 'Failed to remove label from task' })
  }
})

// Set all labels for a task (replace)
router.put('/task/:taskId', async (req: AuthRequest, res: Response) => {
  try {
    const { taskId } = req.params
    const { labelIds } = req.body
    
    if (!Array.isArray(labelIds)) {
      return res.status(400).json({ error: 'labelIds array required' })
    }
    
    // Verify task exists
    const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get()
    if (!task) {
      return res.status(404).json({ error: 'Task not found' })
    }
    
    // Remove all existing associations
    db.delete(taskTags).where(eq(taskTags.taskId, taskId)).run()
    
    // Add new associations
    for (const labelId of labelIds) {
      const label = db.select().from(tags).where(eq(tags.id, labelId)).get()
      if (label) {
        db.insert(taskTags).values({ taskId, tagId: labelId }).run()
      }
    }
    
    // Return updated labels for task
    const taskLabels = db.select({
      id: tags.id,
      name: tags.name,
      color: tags.color,
    })
      .from(taskTags)
      .innerJoin(tags, eq(taskTags.tagId, tags.id))
      .where(eq(taskTags.taskId, taskId))
      .all()
    
    res.json(taskLabels)
  } catch (error) {
    console.error('Set task labels error:', error)
    res.status(500).json({ error: 'Failed to set task labels' })
  }
})

export default router
