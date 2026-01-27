import { Router, Response } from 'express'
import { db } from '../db/index.js'
import { phases, tasks, activityLog } from '../db/schema.js'
import { eq, and, asc, sql } from 'drizzle-orm'
import { v4 as uuid } from 'uuid'
import { AuthRequest, authMiddleware } from '../middleware/auth.js'

const router = Router()

// Apply auth to all routes
router.use(authMiddleware)

// List phases for a project
router.get('/project/:projectId', (req: AuthRequest, res: Response) => {
  try {
    const projectPhases = db.select()
      .from(phases)
      .where(eq(phases.projectId, req.params.projectId))
      .orderBy(asc(phases.position))
      .all()
    
    // Get task counts for each phase
    const phasesWithCounts = projectPhases.map(phase => {
      const taskStats = db.select({
        total: sql<number>`count(*)`,
        completed: sql<number>`sum(case when status = 'completed' then 1 else 0 end)`,
      }).from(tasks).where(eq(tasks.phaseId, phase.id)).get()
      
      return {
        ...phase,
        taskCount: taskStats?.total || 0,
        completedCount: taskStats?.completed || 0,
      }
    })
    
    res.json(phasesWithCounts)
  } catch (error) {
    console.error('List phases error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Get single phase with tasks
router.get('/:id', (req: AuthRequest, res: Response) => {
  try {
    const phase = db.select().from(phases).where(eq(phases.id, req.params.id)).get()
    
    if (!phase) {
      return res.status(404).json({ error: 'Phase not found' })
    }
    
    const phaseTasks = db.select()
      .from(tasks)
      .where(eq(tasks.phaseId, phase.id))
      .orderBy(asc(tasks.position))
      .all()
    
    res.json({
      ...phase,
      tasks: phaseTasks,
    })
  } catch (error) {
    console.error('Get phase error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Create phase
router.post('/', (req: AuthRequest, res: Response) => {
  try {
    const { projectId, name, description, goal, idea } = req.body
    
    if (!projectId || !name) {
      return res.status(400).json({ error: 'Project ID and name are required' })
    }
    
    // Get max position for this project
    const maxPos = db.select({ max: sql<number>`max(position)` })
      .from(phases)
      .where(eq(phases.projectId, projectId))
      .get()
    
    const id = uuid()
    const now = new Date().toISOString()
    
    db.insert(phases).values({
      id,
      projectId,
      name,
      description,
      goal,
      idea,
      position: (maxPos?.max || 0) + 1,
      createdAt: now,
      updatedAt: now,
    }).run()
    
    // Log activity
    db.insert(activityLog).values({
      id: uuid(),
      entityType: 'phase',
      entityId: id,
      action: 'created',
      actor: req.user?.email?.includes('emma') ? 'emma' : 'human',
      details: JSON.stringify({ name, projectId }),
      createdAt: now,
    }).run()
    
    const phase = db.select().from(phases).where(eq(phases.id, id)).get()
    res.status(201).json(phase)
  } catch (error) {
    console.error('Create phase error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Reorder phases - MUST be before /:id to avoid matching "reorder" as an id
router.put('/reorder', (req: AuthRequest, res: Response) => {
  try {
    const { phaseIds } = req.body
    
    if (!Array.isArray(phaseIds)) {
      return res.status(400).json({ error: 'phaseIds array is required' })
    }
    
    phaseIds.forEach((id: string, index: number) => {
      db.update(phases)
        .set({ position: index, updatedAt: new Date().toISOString() })
        .where(eq(phases.id, id))
        .run()
    })
    
    res.json({ message: 'Phases reordered' })
  } catch (error) {
    console.error('Reorder phases error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Update phase
router.put('/:id', (req: AuthRequest, res: Response) => {
  try {
    const { name, description, goal, idea, position } = req.body
    const now = new Date().toISOString()
    
    const existing = db.select().from(phases).where(eq(phases.id, req.params.id)).get() as any
    
    if (!existing) {
      return res.status(404).json({ error: 'Phase not found' })
    }
    
    db.update(phases)
      .set({
        name: name ?? existing.name,
        description: description ?? existing.description,
        goal: goal ?? existing.goal,
        idea: idea ?? existing.idea,
        position: position ?? existing.position,
        updatedAt: now,
      })
      .where(eq(phases.id, req.params.id))
      .run()
    
    // Log activity
    db.insert(activityLog).values({
      id: uuid(),
      entityType: 'phase',
      entityId: req.params.id,
      action: 'updated',
      actor: req.user?.email?.includes('emma') ? 'emma' : 'human',
      details: JSON.stringify({ name }),
      createdAt: now,
    }).run()
    
    const phase = db.select().from(phases).where(eq(phases.id, req.params.id)).get()
    res.json(phase)
  } catch (error) {
    console.error('Update phase error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Delete phase (tasks become unphased)
router.delete('/:id', (req: AuthRequest, res: Response) => {
  try {
    const existing = db.select().from(phases).where(eq(phases.id, req.params.id)).get()
    
    if (!existing) {
      return res.status(404).json({ error: 'Phase not found' })
    }
    
    // Remove phase from tasks (don't delete tasks)
    db.update(tasks)
      .set({ phaseId: null, updatedAt: new Date().toISOString() })
      .where(eq(tasks.phaseId, req.params.id))
      .run()
    
    // Delete phase
    db.delete(phases).where(eq(phases.id, req.params.id)).run()
    
    // Log activity
    db.insert(activityLog).values({
      id: uuid(),
      entityType: 'phase',
      entityId: req.params.id,
      action: 'deleted',
      actor: req.user?.email?.includes('emma') ? 'emma' : 'human',
      details: JSON.stringify({ name: existing.name }),
      createdAt: new Date().toISOString(),
    }).run()
    
    res.json({ message: 'Phase deleted' })
  } catch (error) {
    console.error('Delete phase error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

export default router
