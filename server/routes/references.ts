import { Router, Response } from 'express'
import { db } from '../db/index.js'
import { taskReferences, tasks, projects } from '../db/schema.js'
import { eq } from 'drizzle-orm'
import { v4 as uuid } from 'uuid'
import { AuthRequest, authMiddleware } from '../middleware/auth.js'
import fs from 'fs'
import path from 'path'

const router = Router()

// Apply auth to all routes
router.use(authMiddleware)

// Get all references for a task
router.get('/task/:taskId', async (req: AuthRequest, res: Response) => {
  try {
    const { taskId } = req.params
    
    const refs = db.select()
      .from(taskReferences)
      .where(eq(taskReferences.taskId, taskId))
      .all()
    
    res.json(refs)
  } catch (error) {
    console.error('Get task references error:', error)
    res.status(500).json({ error: 'Failed to get task references' })
  }
})

// Add a reference to a task
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const { taskId, filePath, description } = req.body
    
    if (!taskId || !filePath) {
      return res.status(400).json({ error: 'taskId and filePath are required' })
    }
    
    // Verify task exists
    const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get()
    if (!task) {
      return res.status(404).json({ error: 'Task not found' })
    }
    
    const id = uuid()
    const now = new Date().toISOString()
    
    db.insert(taskReferences).values({
      id,
      taskId,
      filePath,
      description: description || null,
      createdAt: now,
    }).run()
    
    const ref = db.select().from(taskReferences).where(eq(taskReferences.id, id)).get()
    res.status(201).json(ref)
  } catch (error) {
    console.error('Add task reference error:', error)
    res.status(500).json({ error: 'Failed to add task reference' })
  }
})

// Update a reference
router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { filePath, description } = req.body
    
    const existing = db.select().from(taskReferences).where(eq(taskReferences.id, id)).get()
    if (!existing) {
      return res.status(404).json({ error: 'Reference not found' })
    }
    
    const updates: Partial<typeof taskReferences.$inferInsert> = {}
    if (filePath !== undefined) updates.filePath = filePath
    if (description !== undefined) updates.description = description
    
    db.update(taskReferences)
      .set(updates)
      .where(eq(taskReferences.id, id))
      .run()
    
    const updated = db.select().from(taskReferences).where(eq(taskReferences.id, id)).get()
    res.json(updated)
  } catch (error) {
    console.error('Update task reference error:', error)
    res.status(500).json({ error: 'Failed to update task reference' })
  }
})

// Delete a reference
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    
    const existing = db.select().from(taskReferences).where(eq(taskReferences.id, id)).get()
    if (!existing) {
      return res.status(404).json({ error: 'Reference not found' })
    }
    
    db.delete(taskReferences).where(eq(taskReferences.id, id)).run()
    res.json({ success: true })
  } catch (error) {
    console.error('Delete task reference error:', error)
    res.status(500).json({ error: 'Failed to delete task reference' })
  }
})

// Get context for a task (read all referenced files + project context files)
router.get('/task/:taskId/context', async (req: AuthRequest, res: Response) => {
  try {
    const { taskId } = req.params
    
    // Get task and project
    const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get()
    if (!task) {
      return res.status(404).json({ error: 'Task not found' })
    }
    
    let project = null
    let codebasePath = ''
    let projectContextFiles: string[] = []
    
    if (task.projectId) {
      project = db.select().from(projects).where(eq(projects.id, task.projectId)).get()
      if (project) {
        codebasePath = project.codebasePath || ''
        try {
          projectContextFiles = project.contextFiles ? JSON.parse(project.contextFiles) : []
        } catch {
          projectContextFiles = []
        }
      }
    }
    
    // Get task-specific references
    const taskRefs = db.select()
      .from(taskReferences)
      .where(eq(taskReferences.taskId, taskId))
      .all()
    
    // Build context
    const context: {
      task: typeof task,
      project: typeof project | null,
      codebasePath: string,
      files: Array<{
        path: string,
        description: string | null,
        content: string | null,
        error: string | null,
        source: 'task' | 'project',
      }>,
    } = {
      task,
      project,
      codebasePath,
      files: [],
    }
    
    // Read project context files first
    for (const file of projectContextFiles) {
      const fullPath = codebasePath ? path.join(codebasePath.replace('~', process.env.HOME || ''), file) : file
      let content: string | null = null
      let error: string | null = null
      
      try {
        if (fs.existsSync(fullPath)) {
          content = fs.readFileSync(fullPath, 'utf-8')
          // Truncate if too large
          if (content.length > 50000) {
            content = content.substring(0, 50000) + '\n\n[... truncated ...]'
          }
        } else {
          error = 'File not found'
        }
      } catch (e: any) {
        error = e.message
      }
      
      context.files.push({
        path: file,
        description: `Project context file`,
        content,
        error,
        source: 'project',
      })
    }
    
    // Read task-specific references
    for (const ref of taskRefs) {
      const fullPath = codebasePath 
        ? path.join(codebasePath.replace('~', process.env.HOME || ''), ref.filePath)
        : ref.filePath.replace('~', process.env.HOME || '')
      
      let content: string | null = null
      let error: string | null = null
      
      try {
        if (fs.existsSync(fullPath)) {
          content = fs.readFileSync(fullPath, 'utf-8')
          // Truncate if too large
          if (content.length > 50000) {
            content = content.substring(0, 50000) + '\n\n[... truncated ...]'
          }
        } else {
          error = 'File not found'
        }
      } catch (e: any) {
        error = e.message
      }
      
      context.files.push({
        path: ref.filePath,
        description: ref.description,
        content,
        error,
        source: 'task',
      })
    }
    
    res.json(context)
  } catch (error) {
    console.error('Get task context error:', error)
    res.status(500).json({ error: 'Failed to get task context' })
  }
})

// Suggest common reference files based on project type
router.get('/suggestions/:projectId', async (req: AuthRequest, res: Response) => {
  try {
    const { projectId } = req.params
    
    const project = db.select().from(projects).where(eq(projects.id, projectId)).get()
    if (!project) {
      return res.status(404).json({ error: 'Project not found' })
    }
    
    const codebasePath = project.codebasePath?.replace('~', process.env.HOME || '') || ''
    
    // Common documentation files to look for
    const commonFiles = [
      'README.md',
      'ARCHITECTURE.md',
      'CLAUDE.md',
      'AGENTS.md',
      'CONTRIBUTING.md',
      'docs/README.md',
      'docs/architecture.md',
      'package.json',
      'pyproject.toml',
      'Cargo.toml',
      'go.mod',
    ]
    
    const suggestions: Array<{ path: string, exists: boolean, description: string }> = []
    
    for (const file of commonFiles) {
      const fullPath = codebasePath ? path.join(codebasePath, file) : file
      const exists = fs.existsSync(fullPath)
      
      suggestions.push({
        path: file,
        exists,
        description: getFileDescription(file),
      })
    }
    
    // Filter to only existing files and sort them first
    const sorted = [
      ...suggestions.filter(s => s.exists),
      ...suggestions.filter(s => !s.exists),
    ]
    
    res.json(sorted)
  } catch (error) {
    console.error('Get suggestions error:', error)
    res.status(500).json({ error: 'Failed to get suggestions' })
  }
})

function getFileDescription(filename: string): string {
  const descriptions: Record<string, string> = {
    'README.md': 'Project overview and setup instructions',
    'ARCHITECTURE.md': 'System architecture documentation',
    'CLAUDE.md': 'AI assistant context and guidelines',
    'AGENTS.md': 'Agent workspace configuration',
    'CONTRIBUTING.md': 'Contribution guidelines',
    'docs/README.md': 'Documentation index',
    'docs/architecture.md': 'Architecture documentation',
    'package.json': 'Node.js project configuration',
    'pyproject.toml': 'Python project configuration',
    'Cargo.toml': 'Rust project configuration',
    'go.mod': 'Go project configuration',
  }
  return descriptions[filename] || 'Reference file'
}

export default router
