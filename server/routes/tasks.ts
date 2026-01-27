import { Router, Response } from 'express'
import { db } from '../db/index.js'
import { tasks, taskNotes, activityLog, projects, phases, subtasks, taskDependencies, taskReferences, taskTags } from '../db/schema.js'
import { eq, and, sql, desc, asc, or } from 'drizzle-orm'
import { v4 as uuid } from 'uuid'
import { AuthRequest, authMiddleware } from '../middleware/auth.js'

const router = Router()

// Apply auth to all routes
router.use(authMiddleware)

// List tasks with filters
router.get('/', (req: AuthRequest, res: Response) => {
  try {
    const { status, priority, projectId, phaseId, assignee } = req.query
    
    let query = db.select({
      task: tasks,
      projectName: projects.name,
      projectColor: projects.color,
      phaseName: phases.name,
      phasePosition: phases.position,
    })
      .from(tasks)
      .leftJoin(projects, eq(tasks.projectId, projects.id))
      .leftJoin(phases, eq(tasks.phaseId, phases.id))
      .orderBy(asc(tasks.position), desc(tasks.createdAt))
    
    // Build conditions
    const conditions = []
    if (status) conditions.push(eq(tasks.status, status as string))
    if (priority) conditions.push(eq(tasks.priority, priority as string))
    if (projectId) conditions.push(eq(tasks.projectId, projectId as string))
    if (phaseId) conditions.push(eq(tasks.phaseId, phaseId as string))
    if (assignee) conditions.push(eq(tasks.assignee, assignee as string))
    
    const results = conditions.length > 0 
      ? query.where(and(...conditions)).all()
      : query.all()
    
    const formatted = results.map(r => ({
      ...r.task,
      project: r.projectName ? { name: r.projectName, color: r.projectColor } : null,
      phase: r.phaseName ? { name: r.phaseName, position: r.phasePosition } : null,
    }))
    
    res.json(formatted)
  } catch (error) {
    console.error('List tasks error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Create task
router.post('/', (req: AuthRequest, res: Response) => {
  try {
    const { title, description, status, priority, projectId, phaseId, assignee, dueDate, workingNotes, estimatedMinutes } = req.body
    
    if (!title) {
      return res.status(400).json({ error: 'Title is required' })
    }
    
    // Get max position
    const maxPos = db.select({ max: sql<number>`max(position)` })
      .from(tasks)
      .get()
    
    const id = uuid()
    const now = new Date().toISOString()
    
    db.insert(tasks).values({
      id,
      title,
      description,
      workingNotes,
      status: status || 'backlog',
      priority: priority || 'medium',
      projectId,
      phaseId,
      assignee: assignee || 'emma',
      dueDate,
      estimatedMinutes,
      position: (maxPos?.max || 0) + 1,
      createdAt: now,
      updatedAt: now,
    }).run()
    
    // Log activity
    db.insert(activityLog).values({
      id: uuid(),
      entityType: 'task',
      entityId: id,
      action: 'created',
      actor: 'human',
      details: JSON.stringify({ title }),
      createdAt: now,
    }).run()
    
    const task = db.select().from(tasks).where(eq(tasks.id, id)).get()
    res.status(201).json(task)
  } catch (error) {
    console.error('Create task error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Bulk reorder tasks - MUST be before /:id routes to avoid matching 'reorder' as an id
router.put('/reorder', (req: AuthRequest, res: Response) => {
  try {
    const { taskIds } = req.body
    
    if (!Array.isArray(taskIds)) {
      return res.status(400).json({ error: 'taskIds array is required' })
    }
    
    taskIds.forEach((id: string, index: number) => {
      db.update(tasks)
        .set({ position: index, updatedAt: new Date().toISOString() })
        .where(eq(tasks.id, id))
        .run()
    })
    
    res.json({ message: 'Tasks reordered' })
  } catch (error) {
    console.error('Reorder tasks error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Get single task with notes
router.get('/:id', (req: AuthRequest, res: Response) => {
  try {
    const task = db.select({
      task: tasks,
      projectName: projects.name,
      projectColor: projects.color,
    })
      .from(tasks)
      .leftJoin(projects, eq(tasks.projectId, projects.id))
      .where(eq(tasks.id, req.params.id))
      .get()
    
    if (!task) {
      return res.status(404).json({ error: 'Task not found' })
    }
    
    const notes = db.select()
      .from(taskNotes)
      .where(eq(taskNotes.taskId, req.params.id))
      .orderBy(desc(taskNotes.createdAt))
      .all()
    
    res.json({
      ...task.task,
      project: task.projectName ? { name: task.projectName, color: task.projectColor } : null,
      notes,
    })
  } catch (error) {
    console.error('Get task error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Update task
router.put('/:id', (req: AuthRequest, res: Response) => {
  try {
    const { title, description, status, priority, projectId, phaseId, assignee, dueDate, position, subAgentSession, workingNotes, estimatedMinutes, actualMinutes } = req.body
    const now = new Date().toISOString()
    
    const existing = db.select().from(tasks).where(eq(tasks.id, req.params.id)).get()
    
    if (!existing) {
      return res.status(404).json({ error: 'Task not found' })
    }
    
    const oldStatus = existing.status
    
    db.update(tasks)
      .set({
        title: title ?? existing.title,
        description: description ?? existing.description,
        workingNotes: workingNotes !== undefined ? workingNotes : existing.workingNotes,
        status: status ?? existing.status,
        priority: priority ?? existing.priority,
        projectId: projectId !== undefined ? projectId : existing.projectId,
        phaseId: phaseId !== undefined ? phaseId : existing.phaseId,
        assignee: assignee ?? existing.assignee,
        dueDate: dueDate !== undefined ? dueDate : existing.dueDate,
        position: position ?? existing.position,
        subAgentSession: subAgentSession ?? existing.subAgentSession,
        estimatedMinutes: estimatedMinutes !== undefined ? estimatedMinutes : existing.estimatedMinutes,
        actualMinutes: actualMinutes !== undefined ? actualMinutes : existing.actualMinutes,
        updatedAt: now,
      })
      .where(eq(tasks.id, req.params.id))
      .run()
    
    // Log activity
    const action = status && status !== oldStatus ? 'status_changed' : 'updated'
    db.insert(activityLog).values({
      id: uuid(),
      entityType: 'task',
      entityId: req.params.id,
      action,
      actor: 'human',
      details: JSON.stringify({ 
        title: title ?? existing.title,
        oldStatus,
        newStatus: status ?? existing.status,
      }),
      createdAt: now,
    }).run()
    
    const task = db.select().from(tasks).where(eq(tasks.id, req.params.id)).get()
    res.json(task)
  } catch (error) {
    console.error('Update task error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Delete task
router.delete('/:id', (req: AuthRequest, res: Response) => {
  try {
    const existing = db.select().from(tasks).where(eq(tasks.id, req.params.id)).get()
    
    if (!existing) {
      return res.status(404).json({ error: 'Task not found' })
    }
    
    // Delete related records first
    db.delete(taskNotes).where(eq(taskNotes.taskId, req.params.id)).run()
    db.delete(subtasks).where(eq(subtasks.taskId, req.params.id)).run()
    db.delete(taskReferences).where(eq(taskReferences.taskId, req.params.id)).run()
    db.delete(taskTags).where(eq(taskTags.taskId, req.params.id)).run()
    // Delete dependencies where this task is involved
    db.delete(taskDependencies).where(
      or(
        eq(taskDependencies.taskId, req.params.id),
        eq(taskDependencies.dependsOnTaskId, req.params.id)
      )
    ).run()
    
    // Delete task
    db.delete(tasks).where(eq(tasks.id, req.params.id)).run()
    
    // Log activity
    db.insert(activityLog).values({
      id: uuid(),
      entityType: 'task',
      entityId: req.params.id,
      action: 'deleted',
      actor: 'human',
      details: JSON.stringify({ title: existing.title }),
      createdAt: new Date().toISOString(),
    }).run()
    
    res.json({ message: 'Task deleted' })
  } catch (error) {
    console.error('Delete task error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Add note to task
router.post('/:id/notes', (req: AuthRequest, res: Response) => {
  try {
    const { content, author } = req.body
    
    if (!content) {
      return res.status(400).json({ error: 'Content is required' })
    }
    
    const task = db.select().from(tasks).where(eq(tasks.id, req.params.id)).get()
    
    if (!task) {
      return res.status(404).json({ error: 'Task not found' })
    }
    
    const id = uuid()
    const now = new Date().toISOString()
    
    db.insert(taskNotes).values({
      id,
      taskId: req.params.id,
      content,
      author: author || 'human',
      createdAt: now,
    }).run()
    
    // Update task timestamp
    db.update(tasks)
      .set({ updatedAt: now })
      .where(eq(tasks.id, req.params.id))
      .run()
    
    const note = db.select().from(taskNotes).where(eq(taskNotes.id, id)).get()
    res.status(201).json(note)
  } catch (error) {
    console.error('Add note error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

export default router
