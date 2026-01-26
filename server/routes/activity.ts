import { Router, Response } from 'express'
import { db } from '../db/index.js'
import { activityLog } from '../db/schema.js'
import { desc, eq } from 'drizzle-orm'
import { AuthRequest, authMiddleware } from '../middleware/auth.js'

const router = Router()

router.use(authMiddleware)

// Get activity log
router.get('/', (req: AuthRequest, res: Response) => {
  try {
    const { limit = '50', entityType, entityId } = req.query
    
    let query = db.select()
      .from(activityLog)
      .orderBy(desc(activityLog.createdAt))
      .limit(parseInt(limit as string))
    
    if (entityType && entityId) {
      query = db.select()
        .from(activityLog)
        .where(eq(activityLog.entityId, entityId as string))
        .orderBy(desc(activityLog.createdAt))
        .limit(parseInt(limit as string))
    }
    
    const activities = query.all()
    
    // Parse details JSON
    const formatted = activities.map(a => ({
      ...a,
      details: a.details ? JSON.parse(a.details) : null,
    }))
    
    res.json(formatted)
  } catch (error) {
    console.error('Get activity error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

export default router
