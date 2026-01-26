import { Router, Response } from 'express'
import { db } from '../db/index.js'
import { agentStatus, tasks } from '../db/schema.js'
import { eq } from 'drizzle-orm'
import { AuthRequest, authMiddleware, optionalAuth } from '../middleware/auth.js'

const router = Router()

// Get agent's current status (public for agent to read)
router.get('/status', optionalAuth, (req: AuthRequest, res: Response) => {
  try {
    const status = db.select({
      status: agentStatus,
      taskTitle: tasks.title,
      taskId: tasks.id,
    })
      .from(agentStatus)
      .leftJoin(tasks, eq(agentStatus.currentTaskId, tasks.id))
      .where(eq(agentStatus.id, 1))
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
    console.error('Get agent status error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Update agent's status
router.put('/status', authMiddleware, (req: AuthRequest, res: Response) => {
  try {
    const { status, statusMessage, currentTaskId } = req.body
    const now = new Date().toISOString()
    
    db.update(agentStatus)
      .set({
        status: status || 'idle',
        statusMessage: statusMessage || null,
        currentTaskId: currentTaskId || null,
        updatedAt: now,
      })
      .where(eq(agentStatus.id, 1))
      .run()
    
    res.json({ message: 'Status updated', updatedAt: now })
  } catch (error) {
    console.error('Update agent status error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Get tasks assigned to agent that need work
router.get('/tasks', optionalAuth, (req: AuthRequest, res: Response) => {
  try {
    const { status } = req.query
    
    let query = db.select()
      .from(tasks)
      .where(eq(tasks.assignee, 'agent'))
    
    if (status) {
      query = db.select()
        .from(tasks)
        .where(eq(tasks.assignee, 'agent'))
    }
    
    const agentTasks = query.all()
    
    // Group by status
    const grouped = {
      todo: agentTasks.filter(t => t.status === 'todo'),
      inProgress: agentTasks.filter(t => t.status === 'in-progress'),
      blocked: agentTasks.filter(t => t.status === 'blocked'),
      backlog: agentTasks.filter(t => t.status === 'backlog'),
    }
    
    res.json(grouped)
  } catch (error) {
    console.error('Get agent tasks error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

export default router
