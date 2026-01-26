import { Router, Response } from 'express'
import { db } from '../db/index.js'
import { taskDependencies, tasks } from '../db/schema.js'
import { eq, or } from 'drizzle-orm'
import { v4 as uuid } from 'uuid'
import { AuthRequest, authMiddleware } from '../middleware/auth.js'

const router = Router()

// Apply auth to all routes
router.use(authMiddleware)

// Get all dependencies for a task (both what it depends on and what depends on it)
router.get('/task/:taskId', async (req: AuthRequest, res: Response) => {
  try {
    const { taskId } = req.params
    
    // Tasks this task depends on (blockers)
    const blockers = db.select({
      id: taskDependencies.id,
      dependsOnTaskId: taskDependencies.dependsOnTaskId,
      createdAt: taskDependencies.createdAt,
    })
      .from(taskDependencies)
      .where(eq(taskDependencies.taskId, taskId))
      .all()
    
    // Get full task info for blockers
    const blockerTasks = blockers.map(b => {
      const task = db.select().from(tasks).where(eq(tasks.id, b.dependsOnTaskId)).get()
      return {
        dependencyId: b.id,
        task,
      }
    }).filter(b => b.task)
    
    // Tasks that depend on this task (blocked by this)
    const blocking = db.select({
      id: taskDependencies.id,
      taskId: taskDependencies.taskId,
      createdAt: taskDependencies.createdAt,
    })
      .from(taskDependencies)
      .where(eq(taskDependencies.dependsOnTaskId, taskId))
      .all()
    
    // Get full task info for blocked tasks
    const blockedTasks = blocking.map(b => {
      const task = db.select().from(tasks).where(eq(tasks.id, b.taskId)).get()
      return {
        dependencyId: b.id,
        task,
      }
    }).filter(b => b.task)
    
    res.json({
      blockedBy: blockerTasks, // Tasks that must be completed first
      blocking: blockedTasks,   // Tasks waiting on this task
    })
  } catch (error) {
    console.error('Get dependencies error:', error)
    res.status(500).json({ error: 'Failed to get dependencies' })
  }
})

// Add a dependency (task depends on another task)
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const { taskId, dependsOnTaskId } = req.body
    
    if (!taskId || !dependsOnTaskId) {
      return res.status(400).json({ error: 'taskId and dependsOnTaskId are required' })
    }
    
    if (taskId === dependsOnTaskId) {
      return res.status(400).json({ error: 'A task cannot depend on itself' })
    }
    
    // Verify both tasks exist
    const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get()
    if (!task) {
      return res.status(404).json({ error: 'Task not found' })
    }
    
    const dependsOnTask = db.select().from(tasks).where(eq(tasks.id, dependsOnTaskId)).get()
    if (!dependsOnTask) {
      return res.status(404).json({ error: 'Dependency task not found' })
    }
    
    // Check for existing dependency
    const existing = db.select()
      .from(taskDependencies)
      .where(eq(taskDependencies.taskId, taskId))
      .all()
      .find(d => d.dependsOnTaskId === dependsOnTaskId)
    
    if (existing) {
      return res.status(409).json({ error: 'Dependency already exists' })
    }
    
    // Check for circular dependency
    const wouldCreateCycle = checkCircularDependency(taskId, dependsOnTaskId)
    if (wouldCreateCycle) {
      return res.status(400).json({ error: 'This would create a circular dependency' })
    }
    
    const id = uuid()
    const now = new Date().toISOString()
    
    db.insert(taskDependencies).values({
      id,
      taskId,
      dependsOnTaskId,
      createdAt: now,
    }).run()
    
    const dependency = db.select().from(taskDependencies).where(eq(taskDependencies.id, id)).get()
    res.status(201).json({
      ...dependency,
      dependsOnTask,
    })
  } catch (error) {
    console.error('Add dependency error:', error)
    res.status(500).json({ error: 'Failed to add dependency' })
  }
})

// Remove a dependency
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    
    const existing = db.select().from(taskDependencies).where(eq(taskDependencies.id, id)).get()
    if (!existing) {
      return res.status(404).json({ error: 'Dependency not found' })
    }
    
    db.delete(taskDependencies).where(eq(taskDependencies.id, id)).run()
    res.json({ success: true })
  } catch (error) {
    console.error('Delete dependency error:', error)
    res.status(500).json({ error: 'Failed to delete dependency' })
  }
})

// Get tasks that are ready to work on (no incomplete dependencies)
router.get('/ready', async (req: AuthRequest, res: Response) => {
  try {
    // Get all incomplete tasks
    const incompleteTasks = db.select()
      .from(tasks)
      .all()
      .filter(t => !['completed'].includes(t.status || ''))
    
    // Get all dependencies
    const allDeps = db.select().from(taskDependencies).all()
    
    // Find tasks with no incomplete blockers
    const readyTasks = incompleteTasks.filter(task => {
      const blockers = allDeps.filter(d => d.taskId === task.id)
      if (blockers.length === 0) return true
      
      // Check if all blockers are complete
      return blockers.every(blocker => {
        const blockerTask = db.select().from(tasks).where(eq(tasks.id, blocker.dependsOnTaskId)).get()
        return blockerTask?.status === 'completed'
      })
    })
    
    res.json(readyTasks)
  } catch (error) {
    console.error('Get ready tasks error:', error)
    res.status(500).json({ error: 'Failed to get ready tasks' })
  }
})

// Get blocked tasks (have incomplete dependencies)
router.get('/blocked', async (req: AuthRequest, res: Response) => {
  try {
    // Get all incomplete tasks
    const incompleteTasks = db.select()
      .from(tasks)
      .all()
      .filter(t => !['completed'].includes(t.status || ''))
    
    // Get all dependencies
    const allDeps = db.select().from(taskDependencies).all()
    
    // Find tasks with incomplete blockers
    const blockedTasks = incompleteTasks.filter(task => {
      const blockers = allDeps.filter(d => d.taskId === task.id)
      if (blockers.length === 0) return false
      
      // Check if any blocker is incomplete
      return blockers.some(blocker => {
        const blockerTask = db.select().from(tasks).where(eq(tasks.id, blocker.dependsOnTaskId)).get()
        return blockerTask?.status !== 'completed'
      })
    }).map(task => {
      const blockers = allDeps.filter(d => d.taskId === task.id)
      const blockerTasks = blockers.map(b => 
        db.select().from(tasks).where(eq(tasks.id, b.dependsOnTaskId)).get()
      ).filter(Boolean)
      
      return {
        ...task,
        blockedBy: blockerTasks,
      }
    })
    
    res.json(blockedTasks)
  } catch (error) {
    console.error('Get blocked tasks error:', error)
    res.status(500).json({ error: 'Failed to get blocked tasks' })
  }
})

// Helper function to check for circular dependencies
function checkCircularDependency(taskId: string, newDependsOnId: string): boolean {
  const visited = new Set<string>()
  const stack = [newDependsOnId]
  
  while (stack.length > 0) {
    const current = stack.pop()!
    if (current === taskId) return true
    if (visited.has(current)) continue
    visited.add(current)
    
    // Get what this task depends on
    const deps = db.select()
      .from(taskDependencies)
      .where(eq(taskDependencies.taskId, current))
      .all()
    
    for (const dep of deps) {
      stack.push(dep.dependsOnTaskId)
    }
  }
  
  return false
}

export default router
