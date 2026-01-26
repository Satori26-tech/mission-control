import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import express from 'express'
import { initializeDatabase, db } from '../../server/db/index.js'
import { users, projects, tasks } from '../../server/db/schema.js'
import authRoutes from '../../server/routes/auth.js'
import projectRoutes from '../../server/routes/projects.js'
import taskRoutes from '../../server/routes/tasks.js'
import bcrypt from 'bcryptjs'
import { v4 as uuidv4 } from 'uuid'
import { eq, like } from 'drizzle-orm'

describe('Tasks Routes', () => {
  let app: express.Application
  let authToken: string
  let testUserId: string
  let testProjectId: string
  let testTaskId: string

  beforeAll(async () => {
    initializeDatabase()

    // Clean up
    try {
      db.delete(users).where(eq(users.email, 'tasktest@example.com')).run()
    } catch (e) {}

    // Create test user
    testUserId = uuidv4()
    const passwordHash = await bcrypt.hash('testpassword', 10)
    
    db.insert(users).values({
      id: testUserId,
      email: 'tasktest@example.com',
      passwordHash,
      name: 'Task Test User',
      role: 'user',
    }).run()

    // Setup express app
    app = express()
    app.use(express.json())
    app.use('/api/auth', authRoutes)
    app.use('/api/projects', projectRoutes)
    app.use('/api/tasks', taskRoutes)

    // Get auth token
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({ email: 'tasktest@example.com', password: 'testpassword' })
    authToken = loginResponse.body.token

    // Create test project
    const projectResponse = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Task Test Project' })
    testProjectId = projectResponse.body.id
  })

  afterAll(() => {
    try {
      db.delete(projects).where(eq(projects.id, testProjectId)).run()
      db.delete(users).where(eq(users.id, testUserId)).run()
    } catch (e) {}
  })

  beforeEach(() => {
    // Clean up test tasks
    try {
      db.delete(tasks).where(like(tasks.title, 'Test Task%')).run()
      if (testTaskId) {
        db.delete(tasks).where(eq(tasks.id, testTaskId)).run()
      }
    } catch (e) {}
  })

  describe('POST /api/tasks', () => {
    it('should create a new task', async () => {
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Test Task',
          description: 'A test task',
          status: 'todo',
          priority: 'high',
          projectId: testProjectId,
        })
        .expect(201)

      expect(response.body).toHaveProperty('id')
      expect(response.body.title).toBe('Test Task')
      expect(response.body.description).toBe('A test task')
      expect(response.body.status).toBe('todo')
      expect(response.body.priority).toBe('high')
      expect(response.body.projectId).toBe(testProjectId)
      testTaskId = response.body.id
    })

    it('should create task with defaults', async () => {
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'Test Task Minimal' })
        .expect(201)

      expect(response.body.status).toBe('backlog')
      expect(response.body.priority).toBe('medium')
      expect(response.body.assignee).toBe('emma')
    })

    it('should return 400 without title', async () => {
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ description: 'No title' })
        .expect(400)

      expect(response.body.error).toBe('Title is required')
    })
  })

  describe('GET /api/tasks', () => {
    beforeEach(async () => {
      // Create test tasks
      await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'Test Task 1', status: 'todo', priority: 'high' })
      
      await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'Test Task 2', status: 'completed', priority: 'low' })
    })

    it('should return all tasks', async () => {
      const response = await request(app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(Array.isArray(response.body)).toBe(true)
      expect(response.body.length).toBeGreaterThanOrEqual(2)
    })

    it('should filter by status', async () => {
      const response = await request(app)
        .get('/api/tasks?status=todo')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      response.body.forEach((task: any) => {
        expect(task.status).toBe('todo')
      })
    })

    it('should filter by priority', async () => {
      const response = await request(app)
        .get('/api/tasks?priority=high')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      response.body.forEach((task: any) => {
        expect(task.priority).toBe('high')
      })
    })
  })

  describe('GET /api/tasks/:id', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'Test Task Detail', description: 'Detail test' })
      testTaskId = response.body.id
    })

    it('should return task details', async () => {
      const response = await request(app)
        .get(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.id).toBe(testTaskId)
      expect(response.body.title).toBe('Test Task Detail')
    })

    it('should return 404 for non-existent task', async () => {
      await request(app)
        .get('/api/tasks/non-existent-id')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404)
    })
  })

  describe('PUT /api/tasks/:id', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'Test Task Update', status: 'backlog' })
      testTaskId = response.body.id
    })

    it('should update task', async () => {
      const response = await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Test Task Updated',
          status: 'completed',
          priority: 'urgent',
        })
        .expect(200)

      expect(response.body.title).toBe('Test Task Updated')
      expect(response.body.status).toBe('completed')
      expect(response.body.priority).toBe('urgent')
    })

    it('should return 404 for non-existent task', async () => {
      await request(app)
        .put('/api/tasks/non-existent-id')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'Updated' })
        .expect(404)
    })
  })

  describe('DELETE /api/tasks/:id', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'Test Task Delete' })
      testTaskId = response.body.id
    })

    it('should delete task', async () => {
      await request(app)
        .delete(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      // Verify task is deleted
      await request(app)
        .get(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404)
    })
  })

  describe('POST /api/tasks/:id/notes', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'Test Task Notes' })
      testTaskId = response.body.id
    })

    it('should add note to task', async () => {
      const response = await request(app)
        .post(`/api/tasks/${testTaskId}/notes`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ content: 'This is a test note', author: 'human' })
        .expect(201)

      expect(response.body.content).toBe('This is a test note')
      expect(response.body.author).toBe('human')
      expect(response.body.taskId).toBe(testTaskId)
    })

    it('should return 400 without content', async () => {
      await request(app)
        .post(`/api/tasks/${testTaskId}/notes`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ author: 'human' })
        .expect(400)
    })
  })
})
