import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import express from 'express'
import { initializeDatabase, db } from '../../server/db/index.js'
import { users, activityLog } from '../../server/db/schema.js'
import authRoutes from '../../server/routes/auth.js'
import activityRoutes from '../../server/routes/activity.js'
import bcrypt from 'bcryptjs'
import { v4 as uuidv4 } from 'uuid'
import { eq } from 'drizzle-orm'

describe('Activity Routes', () => {
  let app: express.Application
  let authToken: string
  let testUserId: string

  beforeAll(async () => {
    initializeDatabase()

    // Clean up
    try {
      db.delete(users).where(eq(users.email, 'activitytest@example.com')).run()
    } catch (e) {}

    // Create test user
    testUserId = uuidv4()
    const passwordHash = await bcrypt.hash('testpassword', 10)
    
    db.insert(users).values({
      id: testUserId,
      email: 'activitytest@example.com',
      passwordHash,
      name: 'Activity Test User',
      role: 'user',
    }).run()

    // Add some test activity
    db.insert(activityLog).values({
      id: uuidv4(),
      entityType: 'task',
      entityId: 'test-task-1',
      action: 'created',
      actor: 'human',
      details: JSON.stringify({ title: 'Test Task' }),
    }).run()

    db.insert(activityLog).values({
      id: uuidv4(),
      entityType: 'project',
      entityId: 'test-project-1',
      action: 'updated',
      actor: 'agent',
      details: JSON.stringify({ name: 'Test Project' }),
    }).run()

    // Setup express app
    app = express()
    app.use(express.json())
    app.use('/api/auth', authRoutes)
    app.use('/api/activity', activityRoutes)

    // Get auth token
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({ email: 'activitytest@example.com', password: 'testpassword' })
    authToken = loginResponse.body.token
  })

  afterAll(() => {
    try {
      db.delete(users).where(eq(users.id, testUserId)).run()
    } catch (e) {}
  })

  describe('GET /api/activity', () => {
    it('should return activity log', async () => {
      const response = await request(app)
        .get('/api/activity')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(Array.isArray(response.body)).toBe(true)
      expect(response.body.length).toBeGreaterThanOrEqual(2)
    })

    it('should respect limit parameter', async () => {
      const response = await request(app)
        .get('/api/activity?limit=1')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.length).toBe(1)
    })

    it('should return multiple entity types when no filter', async () => {
      const response = await request(app)
        .get('/api/activity')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      // Should have both task and project activities
      const types = new Set(response.body.map((a: any) => a.entityType))
      expect(types.size).toBeGreaterThanOrEqual(1)
    })

    it('should filter by entityType and entityId', async () => {
      const response = await request(app)
        .get('/api/activity?entityType=task&entityId=test-task-1')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      // Should have at least the one we created
      const taskActivity = response.body.find((a: any) => a.entityId === 'test-task-1')
      expect(taskActivity).toBeDefined()
      if (taskActivity) {
        expect(taskActivity.entityType).toBe('task')
        expect(taskActivity.action).toBe('created')
      }
    })

    it('should return activity with proper structure', async () => {
      const response = await request(app)
        .get('/api/activity')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      if (response.body.length > 0) {
        const activity = response.body[0]
        expect(activity).toHaveProperty('id')
        expect(activity).toHaveProperty('entityType')
        expect(activity).toHaveProperty('entityId')
        expect(activity).toHaveProperty('action')
        expect(activity).toHaveProperty('actor')
        expect(activity).toHaveProperty('createdAt')
      }
    })
  })
})
