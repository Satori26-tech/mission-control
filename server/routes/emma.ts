import { Router, Response } from 'express'
import { db } from '../db/index.js'
import { emmaStatus, tasks } from '../db/schema.js'
import { eq } from 'drizzle-orm'
import { AuthRequest, authMiddleware, optionalAuth } from '../middleware/auth.js'

const router = Router()

// Get Emma's current status (public for Emma to read)
router.get('/status', optionalAuth, (req: AuthRequest, res: Response) => {
  try {
    const status = db.select({
      status: emmaStatus,
      taskTitle: tasks.title,
      taskId: tasks.id,
    })
      .from(emmaStatus)
      .leftJoin(tasks, eq(emmaStatus.currentTaskId, tasks.id))
      .where(eq(emmaStatus.id, 1))
      .get()
    
    if (!status) {
      return res.json({
        status: 'idle',
        statusMessage: null,
        currentTask: null,
      })
    }
    
    res.json({
      status: status.status.status,
      statusMessage: status.status.statusMessage,
      currentTask: status.taskId ? {
        id: status.taskId,
        title: status.taskTitle,
      } : null,
      updatedAt: status.status.updatedAt,
    })
  } catch (error) {
    console.error('Get Emma status error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Update Emma's status
router.put('/status', authMiddleware, (req: AuthRequest, res: Response) => {
  try {
    const { status, statusMessage, currentTaskId } = req.body
    const now = new Date().toISOString()
    
    db.update(emmaStatus)
      .set({
        status: status || 'idle',
        statusMessage: statusMessage || null,
        currentTaskId: currentTaskId || null,
        updatedAt: now,
      })
      .where(eq(emmaStatus.id, 1))
      .run()
    
    res.json({ message: 'Status updated', updatedAt: now })
  } catch (error) {
    console.error('Update Emma status error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Get tasks assigned to Emma that need work
router.get('/tasks', optionalAuth, (req: AuthRequest, res: Response) => {
  try {
    const { status } = req.query
    
    let query = db.select()
      .from(tasks)
      .where(eq(tasks.assignee, 'emma'))
    
    if (status) {
      query = db.select()
        .from(tasks)
        .where(eq(tasks.assignee, 'emma'))
        // Note: Would need to add status filter properly
    }
    
    const emmaTasks = query.all()
    
    // Group by status
    const grouped = {
      todo: emmaTasks.filter(t => t.status === 'todo'),
      inProgress: emmaTasks.filter(t => t.status === 'in-progress'),
      blocked: emmaTasks.filter(t => t.status === 'blocked'),
      backlog: emmaTasks.filter(t => t.status === 'backlog'),
    }
    
    res.json(grouped)
  } catch (error) {
    console.error('Get Emma tasks error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

export default router
