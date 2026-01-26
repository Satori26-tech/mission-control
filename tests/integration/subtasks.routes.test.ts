import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import express from 'express'
import { db, initializeDatabase, sqlite } from '../../server/db/index.js'
import { tasks, subtasks } from '../../server/db/schema.js'
import subtasksRouter from '../../server/routes/subtasks.js'
import { signToken } from '../../server/utils/jwt.js'
import { v4 as uuid } from 'uuid'
import { eq } from 'drizzle-orm'

describe('Subtasks Routes', () => {
  let app: express.Express
  let token: string
  let testTaskId: string

  beforeAll(() => {
    initializeDatabase()
    
    app = express()
    app.use(express.json())
    app.use('/api/subtasks', subtasksRouter)
    
    token = signToken({ userId: 'test-user', email: 'test@test.com', role: 'admin' })
  })

  beforeEach(() => {
    // Clean up and create test task
    sqlite.exec("DELETE FROM subtasks")
    sqlite.exec("DELETE FROM tasks WHERE id LIKE 'test-%'")
    
    testTaskId = `test-${uuid()}`
    db.insert(tasks).values({
      id: testTaskId,
      title: 'Test Task',
      status: 'todo',
      priority: 'medium',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }).run()
  })

  afterAll(() => {
    sqlite.exec("DELETE FROM subtasks")
    sqlite.exec("DELETE FROM tasks WHERE id LIKE 'test-%'")
  })

  describe('GET /api/subtasks/task/:taskId', () => {
    it('should return empty array for task with no subtasks', async () => {
      const res = await request(app)
        .get(`/api/subtasks/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body).toEqual([])
    })

    it('should return subtasks for a task', async () => {
      // Create subtask
      const subtaskId = uuid()
      db.insert(subtasks).values({
        id: subtaskId,
        taskId: testTaskId,
        title: 'Test Subtask',
        completed: false,
        position: 0,
        createdAt: new Date().toISOString(),
      }).run()

      const res = await request(app)
        .get(`/api/subtasks/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(1)
      expect(res.body[0].title).toBe('Test Subtask')
    })
  })

  describe('POST /api/subtasks', () => {
    it('should create a new subtask', async () => {
      const res = await request(app)
        .post('/api/subtasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ taskId: testTaskId, title: 'New Subtask' })
      
      expect(res.status).toBe(201)
      expect(res.body.title).toBe('New Subtask')
      expect(res.body.completed).toBe(false)
    })

    it('should return 400 if title is missing', async () => {
      const res = await request(app)
        .post('/api/subtasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ taskId: testTaskId })
      
      expect(res.status).toBe(400)
    })

    it('should return 404 if task does not exist', async () => {
      const res = await request(app)
        .post('/api/subtasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ taskId: 'non-existent', title: 'Test' })
      
      expect(res.status).toBe(404)
    })
  })

  describe('POST /api/subtasks/:id/toggle', () => {
    it('should toggle subtask completion', async () => {
      const subtaskId = uuid()
      db.insert(subtasks).values({
        id: subtaskId,
        taskId: testTaskId,
        title: 'Test Subtask',
        completed: false,
        position: 0,
        createdAt: new Date().toISOString(),
      }).run()

      const res = await request(app)
        .post(`/api/subtasks/${subtaskId}/toggle`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.completed).toBe(true)

      // Toggle again
      const res2 = await request(app)
        .post(`/api/subtasks/${subtaskId}/toggle`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res2.body.completed).toBe(false)
    })
  })

  describe('DELETE /api/subtasks/:id', () => {
    it('should delete a subtask', async () => {
      const subtaskId = uuid()
      db.insert(subtasks).values({
        id: subtaskId,
        taskId: testTaskId,
        title: 'Test Subtask',
        completed: false,
        position: 0,
        createdAt: new Date().toISOString(),
      }).run()

      const res = await request(app)
        .delete(`/api/subtasks/${subtaskId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.success).toBe(true)

      // Verify deleted
      const subtask = db.select().from(subtasks).where(eq(subtasks.id, subtaskId)).get()
      expect(subtask).toBeUndefined()
    })
  })
})
