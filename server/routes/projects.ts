import { Router, Response } from 'express'
import { db } from '../db/index.js'
import { projects, tasks, activityLog, phases, knowledgeBase } from '../db/schema.js'
import { eq, sql } from 'drizzle-orm'
import { v4 as uuid } from 'uuid'
import { AuthRequest, authMiddleware } from '../middleware/auth.js'

const router = Router()

// Apply auth to all routes
router.use(authMiddleware)

// List all projects
router.get('/', (req: AuthRequest, res: Response) => {
  try {
    const allProjects = db.select().from(projects).all()
    
    // Get task counts for each project
    const projectsWithStats = allProjects.map(project => {
      const taskStats = db.select({
        total: sql<number>`count(*)`,
        completed: sql<number>`sum(case when status = 'completed' then 1 else 0 end)`,
      }).from(tasks).where(eq(tasks.projectId, project.id)).get()
      
      return {
        ...project,
        taskCount: taskStats?.total || 0,
        completedCount: taskStats?.completed || 0,
        progress: taskStats?.total ? Math.round(((taskStats.completed || 0) / taskStats.total) * 100) : 0,
      }
    })
    
    res.json(projectsWithStats)
  } catch (error) {
    console.error('List projects error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Get single project
router.get('/:id', (req: AuthRequest, res: Response) => {
  try {
    const project = db.select().from(projects).where(eq(projects.id, req.params.id)).get()
    
    if (!project) {
      return res.status(404).json({ error: 'Project not found' })
    }
    
    const projectTasks = db.select().from(tasks).where(eq(tasks.projectId, project.id)).all()
    
    res.json({
      ...project,
      tasks: projectTasks,
    })
  } catch (error) {
    console.error('Get project error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Create project
router.post('/', (req: AuthRequest, res: Response) => {
  try {
    const { name, description, goal, idea, status, color, dueDate, codebasePath, contextFiles } = req.body
    
    if (!name) {
      return res.status(400).json({ error: 'Name is required' })
    }
    
    const id = uuid()
    const now = new Date().toISOString()
    
    // Parse contextFiles if array
    const contextFilesJson = Array.isArray(contextFiles) ? JSON.stringify(contextFiles) : contextFiles
    
    db.insert(projects).values({
      id,
      name,
      description,
      goal,
      idea,
      status: status || 'active',
      color,
      dueDate,
      codebasePath,
      contextFiles: contextFilesJson,
      createdAt: now,
      updatedAt: now,
    }).run()
    
    // Log activity
    db.insert(activityLog).values({
      id: uuid(),
      entityType: 'project',
      entityId: id,
      action: 'created',
      actor: 'human',
      details: JSON.stringify({ name }),
      createdAt: now,
    }).run()
    
    const project = db.select().from(projects).where(eq(projects.id, id)).get()
    res.status(201).json(project)
  } catch (error) {
    console.error('Create project error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Update project
router.put('/:id', (req: AuthRequest, res: Response) => {
  try {
    const { name, description, goal, idea, status, color, dueDate, codebasePath, contextFiles } = req.body
    const now = new Date().toISOString()
    
    const existing = db.select().from(projects).where(eq(projects.id, req.params.id)).get() as any
    
    if (!existing) {
      return res.status(404).json({ error: 'Project not found' })
    }
    
    // Parse contextFiles if array
    let contextFilesJson = contextFiles
    if (Array.isArray(contextFiles)) {
      contextFilesJson = JSON.stringify(contextFiles)
    }
    
    db.update(projects)
      .set({
        name: name ?? existing.name,
        description: description ?? existing.description,
        goal: goal ?? existing.goal,
        idea: idea ?? existing.idea,
        status: status ?? existing.status,
        color: color ?? existing.color,
        dueDate: dueDate ?? existing.dueDate,
        codebasePath: codebasePath !== undefined ? codebasePath : existing.codebasePath,
        contextFiles: contextFilesJson !== undefined ? contextFilesJson : existing.contextFiles,
        updatedAt: now,
      })
      .where(eq(projects.id, req.params.id))
      .run()
    
    // Log activity
    db.insert(activityLog).values({
      id: uuid(),
      entityType: 'project',
      entityId: req.params.id,
      action: 'updated',
      actor: 'human',
      details: JSON.stringify({ name, status }),
      createdAt: now,
    }).run()
    
    const project = db.select().from(projects).where(eq(projects.id, req.params.id)).get()
    res.json(project)
  } catch (error) {
    console.error('Update project error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Delete project
router.delete('/:id', (req: AuthRequest, res: Response) => {
  try {
    const existing = db.select().from(projects).where(eq(projects.id, req.params.id)).get()
    
    if (!existing) {
      return res.status(404).json({ error: 'Project not found' })
    }
    
    // Delete associated records first (cascade)
    db.delete(tasks).where(eq(tasks.projectId, req.params.id)).run()
    db.delete(phases).where(eq(phases.projectId, req.params.id)).run()
    db.delete(knowledgeBase).where(eq(knowledgeBase.projectId, req.params.id)).run()
    
    // Delete project
    db.delete(projects).where(eq(projects.id, req.params.id)).run()
    
    // Log activity
    db.insert(activityLog).values({
      id: uuid(),
      entityType: 'project',
      entityId: req.params.id,
      action: 'deleted',
      actor: 'human',
      details: JSON.stringify({ name: existing.name }),
      createdAt: new Date().toISOString(),
    }).run()
    
    res.json({ message: 'Project deleted' })
  } catch (error) {
    console.error('Delete project error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

export default router
