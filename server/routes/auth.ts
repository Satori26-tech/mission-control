import { Router, Response } from 'express'
import bcrypt from 'bcryptjs'
import { db } from '../db/index.js'
import { users } from '../db/schema.js'
import { signToken } from '../utils/jwt.js'
import { eq } from 'drizzle-orm'
import { AuthRequest, authMiddleware } from '../middleware/auth.js'

const router = Router()

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' })
    }
    
    const user = db.select().from(users).where(eq(users.email, email)).get()
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' })
    }
    
    const validPassword = await bcrypt.compare(password, user.passwordHash)
    
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' })
    }
    
    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role || 'user',
    })
    
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    })
  } catch (error) {
    console.error('Login error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Get current user
router.get('/me', authMiddleware, (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' })
    }
    
    const user = db.select().from(users).where(eq(users.id, req.user.userId)).get()
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }
    
    res.json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    })
  } catch (error) {
    console.error('Get user error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Change password
router.post('/change-password', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Not authenticated' })
    }
    
    const { currentPassword, newPassword } = req.body
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new password required' })
    }
    
    const user = db.select().from(users).where(eq(users.id, req.user.userId)).get()
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }
    
    const validPassword = await bcrypt.compare(currentPassword, user.passwordHash)
    
    if (!validPassword) {
      return res.status(401).json({ error: 'Current password is incorrect' })
    }
    
    const newHash = await bcrypt.hash(newPassword, 10)
    
    db.update(users)
      .set({ 
        passwordHash: newHash,
        updatedAt: new Date().toISOString() 
      })
      .where(eq(users.id, req.user.userId))
      .run()
    
    res.json({ message: 'Password updated successfully' })
  } catch (error) {
    console.error('Change password error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

export default router
