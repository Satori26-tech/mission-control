import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import express from 'express'
import { db, initializeDatabase, sqlite } from '../../server/db/index.js'
import { tasks, tags, taskTags } from '../../server/db/schema.js'
import labelsRouter from '../../server/routes/labels.js'
import { signToken } from '../../server/utils/jwt.js'
import { v4 as uuid } from 'uuid'
import { eq } from 'drizzle-orm'

describe('Labels Routes', () => {
  let app: express.Express
  let token: string
  let testTaskId: string

  beforeAll(() => {
    initializeDatabase()
    
    app = express()
    app.use(express.json())
    app.use('/api/labels', labelsRouter)
    
    token = signToken({ userId: 'test-user', email: 'test@test.com', role: 'admin' })
  })

  beforeEach(() => {
    // Clean up in correct order (respect foreign keys)
    sqlite.exec("DELETE FROM task_tags WHERE task_id LIKE 'test-%'")
    sqlite.exec("DELETE FROM subtasks WHERE task_id LIKE 'test-%'")
    sqlite.exec("DELETE FROM task_dependencies WHERE task_id LIKE 'test-%' OR depends_on_task_id LIKE 'test-%'")
    sqlite.exec("DELETE FROM task_references WHERE task_id LIKE 'test-%'")
    sqlite.exec("DELETE FROM tasks WHERE id LIKE 'test-%'")
    sqlite.exec("DELETE FROM tags WHERE name LIKE 'Test%'")
    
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
    // Clean up in correct order (respect foreign keys)
    sqlite.exec("DELETE FROM task_tags WHERE task_id LIKE 'test-%'")
    sqlite.exec("DELETE FROM subtasks WHERE task_id LIKE 'test-%'")
    sqlite.exec("DELETE FROM task_dependencies WHERE task_id LIKE 'test-%' OR depends_on_task_id LIKE 'test-%'")
    sqlite.exec("DELETE FROM task_references WHERE task_id LIKE 'test-%'")
    sqlite.exec("DELETE FROM tasks WHERE id LIKE 'test-%'")
    sqlite.exec("DELETE FROM tags WHERE name LIKE 'Test%'")
  })

  describe('GET /api/labels', () => {
    it('should return all labels', async () => {
      const res = await request(app)
        .get('/api/labels')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(Array.isArray(res.body)).toBe(true)
    })
  })

  describe('POST /api/labels', () => {
    it('should create a new label', async () => {
      const res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Test Label', color: '#ff0000' })
      
      expect(res.status).toBe(201)
      expect(res.body.name).toBe('Test Label')
      expect(res.body.color).toBe('#ff0000')
    })

    it('should return 400 if name is missing', async () => {
      const res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ color: '#ff0000' })
      
      expect(res.status).toBe(400)
    })

    it('should return 409 for duplicate name', async () => {
      await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Test Duplicate' })

      const res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Test Duplicate' })
      
      expect(res.status).toBe(409)
    })
  })

  describe('POST /api/labels/task/:taskId', () => {
    it('should add label to task', async () => {
      // Create label
      const labelRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Test Task Label' })
      
      const labelId = labelRes.body.id

      // Add to task
      const res = await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId })
      
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(1)
      expect(res.body[0].name).toBe('Test Task Label')
    })
  })

  describe('DELETE /api/labels/task/:taskId/:labelId', () => {
    it('should remove label from task', async () => {
      // Create label
      const labelRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Test Remove Label' })
      
      const labelId = labelRes.body.id

      // Add to task
      await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId })

      // Remove from task
      const res = await request(app)
        .delete(`/api/labels/task/${testTaskId}/${labelId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(0)
    })
  })

  describe('DELETE /api/labels/:id', () => {
    it('should delete a label', async () => {
      const labelRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Test Delete Label' })
      
      const labelId = labelRes.body.id

      const res = await request(app)
        .delete(`/api/labels/${labelId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.success).toBe(true)
    })
  })
})
