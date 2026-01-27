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
    // Clean up subtasks only for our test tasks (use unique prefix)
    testTaskId = `subtask-test-${uuid()}`
    
    // Delete any orphaned subtasks for our test tasks
    sqlite.exec(`DELETE FROM subtasks WHERE task_id LIKE 'subtask-test-%'`)
    sqlite.exec(`DELETE FROM tasks WHERE id LIKE 'subtask-test-%'`)
    
    db.insert(tasks).values({
      id: testTaskId,
      title: 'Subtask Test Task',
      status: 'todo',
      priority: 'medium',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }).run()
  })

  afterAll(() => {
    sqlite.exec(`DELETE FROM subtasks WHERE task_id LIKE 'subtask-%'`)
    sqlite.exec(`DELETE FROM tasks WHERE id LIKE 'subtask-%'`)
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

    it('should return subtasks ordered by position', async () => {
      // Create subtasks out of order
      const subtask1Id = uuid()
      const subtask2Id = uuid()
      const subtask3Id = uuid()
      
      db.insert(subtasks).values({
        id: subtask2Id,
        taskId: testTaskId,
        title: 'Second',
        completed: false,
        position: 1,
        createdAt: new Date().toISOString(),
      }).run()
      
      db.insert(subtasks).values({
        id: subtask3Id,
        taskId: testTaskId,
        title: 'Third',
        completed: false,
        position: 2,
        createdAt: new Date().toISOString(),
      }).run()
      
      db.insert(subtasks).values({
        id: subtask1Id,
        taskId: testTaskId,
        title: 'First',
        completed: false,
        position: 0,
        createdAt: new Date().toISOString(),
      }).run()

      const res = await request(app)
        .get(`/api/subtasks/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(3)
      expect(res.body[0].title).toBe('First')
      expect(res.body[1].title).toBe('Second')
      expect(res.body[2].title).toBe('Third')
    })

    it('should return empty array for non-existent task', async () => {
      const res = await request(app)
        .get('/api/subtasks/task/non-existent-task-id')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body).toEqual([])
    })

    it('should require authentication', async () => {
      const res = await request(app)
        .get(`/api/subtasks/task/${testTaskId}`)
      
      expect(res.status).toBe(401)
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
      expect(res.body.taskId).toBe(testTaskId)
    })

    it('should create subtask with specified position', async () => {
      const res = await request(app)
        .post('/api/subtasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ taskId: testTaskId, title: 'Positioned Subtask', position: 5 })
      
      expect(res.status).toBe(201)
      expect(res.body.position).toBe(5)
    })

    it('should auto-assign position if not provided', async () => {
      // Create two subtasks without position
      const res1 = await request(app)
        .post('/api/subtasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ taskId: testTaskId, title: 'First Subtask' })
      
      expect(res1.status).toBe(201)
      expect(res1.body.position).toBe(0)

      const res2 = await request(app)
        .post('/api/subtasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ taskId: testTaskId, title: 'Second Subtask' })
      
      expect(res2.status).toBe(201)
      expect(res2.body.position).toBe(1)
    })

    it('should return 400 if title is missing', async () => {
      const res = await request(app)
        .post('/api/subtasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ taskId: testTaskId })
      
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('taskId and title are required')
    })

    it('should return 400 if taskId is missing', async () => {
      const res = await request(app)
        .post('/api/subtasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Test Subtask' })
      
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('taskId and title are required')
    })

    it('should return 400 if both taskId and title are missing', async () => {
      const res = await request(app)
        .post('/api/subtasks')
        .set('Authorization', `Bearer ${token}`)
        .send({})
      
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('taskId and title are required')
    })

    it('should return 404 if task does not exist', async () => {
      const res = await request(app)
        .post('/api/subtasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ taskId: 'non-existent', title: 'Test' })
      
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Task not found')
    })

    it('should require authentication', async () => {
      const res = await request(app)
        .post('/api/subtasks')
        .send({ taskId: testTaskId, title: 'Test' })
      
      expect(res.status).toBe(401)
    })
  })

  describe('PUT /api/subtasks/:id', () => {
    let testSubtaskId: string
    let localTaskId: string

    beforeEach(() => {
      // Create a local task for this test group to avoid race conditions
      localTaskId = `subtask-put-test-${uuid()}`
      db.insert(tasks).values({
        id: localTaskId,
        title: 'PUT Subtask Test Task',
        status: 'todo',
        priority: 'medium',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }).run()
      
      testSubtaskId = uuid()
      db.insert(subtasks).values({
        id: testSubtaskId,
        taskId: localTaskId,
        title: 'Original Title',
        completed: false,
        position: 0,
        createdAt: new Date().toISOString(),
      }).run()
    })

    it('should update subtask title', async () => {
      const res = await request(app)
        .put(`/api/subtasks/${testSubtaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Updated Title' })
      
      expect(res.status).toBe(200)
      expect(res.body.title).toBe('Updated Title')
      expect(res.body.completed).toBe(false)
    })

    it('should update subtask completed status', async () => {
      const res = await request(app)
        .put(`/api/subtasks/${testSubtaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ completed: true })
      
      expect(res.status).toBe(200)
      expect(res.body.completed).toBe(true)
      expect(res.body.title).toBe('Original Title')
    })

    it('should update subtask position', async () => {
      const res = await request(app)
        .put(`/api/subtasks/${testSubtaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ position: 10 })
      
      expect(res.status).toBe(200)
      expect(res.body.position).toBe(10)
    })

    it('should update multiple fields at once', async () => {
      const res = await request(app)
        .put(`/api/subtasks/${testSubtaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'New Title', completed: true, position: 5 })
      
      expect(res.status).toBe(200)
      expect(res.body.title).toBe('New Title')
      expect(res.body.completed).toBe(true)
      expect(res.body.position).toBe(5)
    })

    it('should return 200 with no changes if empty body', async () => {
      const res = await request(app)
        .put(`/api/subtasks/${testSubtaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({})
      
      expect(res.status).toBe(200)
      expect(res.body.title).toBe('Original Title')
    })

    it('should return 404 for non-existent subtask', async () => {
      const res = await request(app)
        .put('/api/subtasks/non-existent-id')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Updated' })
      
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Subtask not found')
    })

    it('should require authentication', async () => {
      const res = await request(app)
        .put(`/api/subtasks/${testSubtaskId}`)
        .send({ title: 'Updated' })
      
      expect(res.status).toBe(401)
    })
  })

  describe('POST /api/subtasks/:id/toggle', () => {
    let testSubtaskId: string
    let localTaskId: string

    beforeEach(() => {
      // Create a local task for this test group to avoid race conditions
      localTaskId = `subtask-toggle-test-${uuid()}`
      db.insert(tasks).values({
        id: localTaskId,
        title: 'Toggle Subtask Test Task',
        status: 'todo',
        priority: 'medium',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }).run()
      
      testSubtaskId = uuid()
      db.insert(subtasks).values({
        id: testSubtaskId,
        taskId: localTaskId,
        title: 'Test Subtask',
        completed: false,
        position: 0,
        createdAt: new Date().toISOString(),
      }).run()
    })

    it('should toggle subtask from incomplete to complete', async () => {
      const res = await request(app)
        .post(`/api/subtasks/${testSubtaskId}/toggle`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.completed).toBe(true)
    })

    it('should toggle subtask from complete to incomplete', async () => {
      // First toggle to complete
      await request(app)
        .post(`/api/subtasks/${testSubtaskId}/toggle`)
        .set('Authorization', `Bearer ${token}`)
      
      // Toggle again
      const res = await request(app)
        .post(`/api/subtasks/${testSubtaskId}/toggle`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.completed).toBe(false)
    })

    it('should toggle multiple times correctly', async () => {
      // Toggle 4 times
      for (let i = 0; i < 4; i++) {
        const res = await request(app)
          .post(`/api/subtasks/${testSubtaskId}/toggle`)
          .set('Authorization', `Bearer ${token}`)
        
        expect(res.status).toBe(200)
        expect(res.body.completed).toBe(i % 2 === 0) // true, false, true, false
      }
    })

    it('should return 404 for non-existent subtask', async () => {
      const res = await request(app)
        .post('/api/subtasks/non-existent-id/toggle')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Subtask not found')
    })

    it('should require authentication', async () => {
      const res = await request(app)
        .post(`/api/subtasks/${testSubtaskId}/toggle`)
      
      expect(res.status).toBe(401)
    })
  })

  describe('DELETE /api/subtasks/:id', () => {
    let testSubtaskId: string
    let localTaskId: string

    beforeEach(() => {
      // Create a local task for this test group to avoid race conditions
      localTaskId = `subtask-delete-test-${uuid()}`
      db.insert(tasks).values({
        id: localTaskId,
        title: 'Delete Subtask Test Task',
        status: 'todo',
        priority: 'medium',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }).run()
      
      testSubtaskId = uuid()
      db.insert(subtasks).values({
        id: testSubtaskId,
        taskId: localTaskId,
        title: 'Test Subtask',
        completed: false,
        position: 0,
        createdAt: new Date().toISOString(),
      }).run()
    })

    it('should delete a subtask', async () => {
      const res = await request(app)
        .delete(`/api/subtasks/${testSubtaskId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.success).toBe(true)

      // Verify deleted
      const subtask = db.select().from(subtasks).where(eq(subtasks.id, testSubtaskId)).get()
      expect(subtask).toBeUndefined()
    })

    it('should return 404 for non-existent subtask', async () => {
      const res = await request(app)
        .delete('/api/subtasks/non-existent-id')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Subtask not found')
    })

    it('should not affect other subtasks when deleting', async () => {
      // Create another subtask
      const anotherSubtaskId = uuid()
      db.insert(subtasks).values({
        id: anotherSubtaskId,
        taskId: testTaskId,
        title: 'Another Subtask',
        completed: false,
        position: 1,
        createdAt: new Date().toISOString(),
      }).run()

      // Delete first subtask
      const res = await request(app)
        .delete(`/api/subtasks/${testSubtaskId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)

      // Verify the other subtask still exists
      const remaining = db.select().from(subtasks).where(eq(subtasks.id, anotherSubtaskId)).get()
      expect(remaining).toBeDefined()
      expect(remaining?.title).toBe('Another Subtask')
    })

    it('should require authentication', async () => {
      const res = await request(app)
        .delete(`/api/subtasks/${testSubtaskId}`)
      
      expect(res.status).toBe(401)
    })
  })

  describe('POST /api/subtasks/task/:taskId/reorder', () => {
    let subtask1Id: string
    let subtask2Id: string
    let subtask3Id: string

    beforeEach(() => {
      subtask1Id = uuid()
      subtask2Id = uuid()
      subtask3Id = uuid()

      db.insert(subtasks).values({
        id: subtask1Id,
        taskId: testTaskId,
        title: 'First',
        completed: false,
        position: 0,
        createdAt: new Date().toISOString(),
      }).run()

      db.insert(subtasks).values({
        id: subtask2Id,
        taskId: testTaskId,
        title: 'Second',
        completed: false,
        position: 1,
        createdAt: new Date().toISOString(),
      }).run()

      db.insert(subtasks).values({
        id: subtask3Id,
        taskId: testTaskId,
        title: 'Third',
        completed: false,
        position: 2,
        createdAt: new Date().toISOString(),
      }).run()
    })

    it('should reorder subtasks', async () => {
      // Reverse the order
      const res = await request(app)
        .post(`/api/subtasks/task/${testTaskId}/reorder`)
        .set('Authorization', `Bearer ${token}`)
        .send({ subtaskIds: [subtask3Id, subtask2Id, subtask1Id] })
      
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(3)
      expect(res.body[0].title).toBe('Third')
      expect(res.body[0].position).toBe(0)
      expect(res.body[1].title).toBe('Second')
      expect(res.body[1].position).toBe(1)
      expect(res.body[2].title).toBe('First')
      expect(res.body[2].position).toBe(2)
    })

    it('should handle partial reorder', async () => {
      // Only reorder two of the three
      const res = await request(app)
        .post(`/api/subtasks/task/${testTaskId}/reorder`)
        .set('Authorization', `Bearer ${token}`)
        .send({ subtaskIds: [subtask2Id, subtask1Id] })
      
      expect(res.status).toBe(200)
      // subtask2 should be position 0, subtask1 should be position 1
      // subtask3 keeps its original position 2
      const s1 = res.body.find((s: any) => s.id === subtask1Id)
      const s2 = res.body.find((s: any) => s.id === subtask2Id)
      const s3 = res.body.find((s: any) => s.id === subtask3Id)
      
      expect(s2.position).toBe(0)
      expect(s1.position).toBe(1)
      expect(s3.position).toBe(2) // unchanged
    })

    it('should return 400 if subtaskIds is not an array', async () => {
      const res = await request(app)
        .post(`/api/subtasks/task/${testTaskId}/reorder`)
        .set('Authorization', `Bearer ${token}`)
        .send({ subtaskIds: 'not-an-array' })
      
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('subtaskIds array required')
    })

    it('should return 400 if subtaskIds is missing', async () => {
      const res = await request(app)
        .post(`/api/subtasks/task/${testTaskId}/reorder`)
        .set('Authorization', `Bearer ${token}`)
        .send({})
      
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('subtaskIds array required')
    })

    it('should handle empty array', async () => {
      const res = await request(app)
        .post(`/api/subtasks/task/${testTaskId}/reorder`)
        .set('Authorization', `Bearer ${token}`)
        .send({ subtaskIds: [] })
      
      expect(res.status).toBe(200)
      // Subtasks should be returned with original positions
      expect(res.body).toHaveLength(3)
    })

    it('should return empty array for non-existent task', async () => {
      const res = await request(app)
        .post('/api/subtasks/task/non-existent-task/reorder')
        .set('Authorization', `Bearer ${token}`)
        .send({ subtaskIds: [] })
      
      expect(res.status).toBe(200)
      expect(res.body).toEqual([])
    })

    it('should require authentication', async () => {
      const res = await request(app)
        .post(`/api/subtasks/task/${testTaskId}/reorder`)
        .send({ subtaskIds: [subtask1Id, subtask2Id, subtask3Id] })
      
      expect(res.status).toBe(401)
    })
  })
})
