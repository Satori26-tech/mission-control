import { Router, Response } from 'express'
import { db } from '../db/index.js'
import { knowledgeBase, projects } from '../db/schema.js'
import { eq, like, or, desc } from 'drizzle-orm'
import { v4 as uuid } from 'uuid'
import { AuthRequest, authMiddleware } from '../middleware/auth.js'

const router = Router()

// Apply auth to all routes
router.use(authMiddleware)

// Get all knowledge base entries (optionally filtered by project)
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const { projectId, category, search } = req.query
    
    let entries = db.select()
      .from(knowledgeBase)
      .orderBy(desc(knowledgeBase.updatedAt))
      .all()
    
    // Filter by project
    if (projectId) {
      if (projectId === 'global') {
        entries = entries.filter(e => !e.projectId)
      } else {
        entries = entries.filter(e => e.projectId === projectId)
      }
    }
    
    // Filter by category
    if (category) {
      entries = entries.filter(e => e.category === category)
    }
    
    // Search in title, content, and tags
    if (search && typeof search === 'string') {
      const searchLower = search.toLowerCase()
      entries = entries.filter(e => 
        e.title.toLowerCase().includes(searchLower) ||
        e.content.toLowerCase().includes(searchLower) ||
        (e.tags && e.tags.toLowerCase().includes(searchLower))
      )
    }
    
    // Add project info
    const entriesWithProject = entries.map(entry => {
      if (entry.projectId) {
        const project = db.select().from(projects).where(eq(projects.id, entry.projectId)).get()
        return { ...entry, project }
      }
      return { ...entry, project: null }
    })
    
    res.json(entriesWithProject)
  } catch (error) {
    console.error('Get knowledge base error:', error)
    res.status(500).json({ error: 'Failed to get knowledge base entries' })
  }
})

// Get a single knowledge base entry
router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    
    const entry = db.select().from(knowledgeBase).where(eq(knowledgeBase.id, id)).get()
    if (!entry) {
      return res.status(404).json({ error: 'Knowledge base entry not found' })
    }
    
    // Add project info
    let project = null
    if (entry.projectId) {
      project = db.select().from(projects).where(eq(projects.id, entry.projectId)).get()
    }
    
    res.json({ ...entry, project })
  } catch (error) {
    console.error('Get knowledge base entry error:', error)
    res.status(500).json({ error: 'Failed to get knowledge base entry' })
  }
})

// Create a new knowledge base entry
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const { projectId, title, content, category, tags } = req.body
    
    if (!title || !content) {
      return res.status(400).json({ error: 'title and content are required' })
    }
    
    // Verify project exists if provided
    if (projectId) {
      const project = db.select().from(projects).where(eq(projects.id, projectId)).get()
      if (!project) {
        return res.status(404).json({ error: 'Project not found' })
      }
    }
    
    const id = uuid()
    const now = new Date().toISOString()
    
    // Parse tags if provided as array
    const tagsJson = Array.isArray(tags) ? JSON.stringify(tags) : tags
    
    db.insert(knowledgeBase).values({
      id,
      projectId: projectId || null,
      title,
      content,
      category: category || 'general',
      tags: tagsJson,
      createdAt: now,
      updatedAt: now,
    }).run()
    
    const entry = db.select().from(knowledgeBase).where(eq(knowledgeBase.id, id)).get()
    res.status(201).json(entry)
  } catch (error) {
    console.error('Create knowledge base entry error:', error)
    res.status(500).json({ error: 'Failed to create knowledge base entry' })
  }
})

// Update a knowledge base entry
router.put('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { projectId, title, content, category, tags } = req.body
    
    const existing = db.select().from(knowledgeBase).where(eq(knowledgeBase.id, id)).get()
    if (!existing) {
      return res.status(404).json({ error: 'Knowledge base entry not found' })
    }
    
    // Verify project exists if provided
    if (projectId) {
      const project = db.select().from(projects).where(eq(projects.id, projectId)).get()
      if (!project) {
        return res.status(404).json({ error: 'Project not found' })
      }
    }
    
    const updates: Partial<typeof knowledgeBase.$inferInsert> = {
      updatedAt: new Date().toISOString(),
    }
    
    if (projectId !== undefined) updates.projectId = projectId || null
    if (title !== undefined) updates.title = title
    if (content !== undefined) updates.content = content
    if (category !== undefined) updates.category = category
    if (tags !== undefined) {
      updates.tags = Array.isArray(tags) ? JSON.stringify(tags) : tags
    }
    
    db.update(knowledgeBase)
      .set(updates)
      .where(eq(knowledgeBase.id, id))
      .run()
    
    const updated = db.select().from(knowledgeBase).where(eq(knowledgeBase.id, id)).get()
    res.json(updated)
  } catch (error) {
    console.error('Update knowledge base entry error:', error)
    res.status(500).json({ error: 'Failed to update knowledge base entry' })
  }
})

// Delete a knowledge base entry
router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    
    const existing = db.select().from(knowledgeBase).where(eq(knowledgeBase.id, id)).get()
    if (!existing) {
      return res.status(404).json({ error: 'Knowledge base entry not found' })
    }
    
    db.delete(knowledgeBase).where(eq(knowledgeBase.id, id)).run()
    res.json({ success: true })
  } catch (error) {
    console.error('Delete knowledge base entry error:', error)
    res.status(500).json({ error: 'Failed to delete knowledge base entry' })
  }
})

// Get categories
router.get('/meta/categories', async (req: AuthRequest, res: Response) => {
  try {
    const entries = db.select({ category: knowledgeBase.category }).from(knowledgeBase).all()
    const categories = [...new Set(entries.map(e => e.category).filter(Boolean))]
    res.json(categories)
  } catch (error) {
    console.error('Get categories error:', error)
    res.status(500).json({ error: 'Failed to get categories' })
  }
})

// Predefined categories for UI
router.get('/meta/category-options', async (req: AuthRequest, res: Response) => {
  res.json([
    { value: 'architecture', label: 'Architecture', description: 'System design and structure' },
    { value: 'decisions', label: 'Decisions', description: 'Important decisions and rationale' },
    { value: 'how-to', label: 'How-To', description: 'Guides and tutorials' },
    { value: 'reference', label: 'Reference', description: 'Quick reference material' },
    { value: 'troubleshooting', label: 'Troubleshooting', description: 'Common issues and solutions' },
    { value: 'best-practices', label: 'Best Practices', description: 'Recommended approaches' },
    { value: 'general', label: 'General', description: 'General knowledge' },
  ])
})

export default router
