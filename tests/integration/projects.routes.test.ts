import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import express from 'express'
import { initializeDatabase, db } from '../../server/db/index.js'
import { users, projects } from '../../server/db/schema.js'
import authRoutes from '../../server/routes/auth.js'
import projectRoutes from '../../server/routes/projects.js'
import bcrypt from 'bcryptjs'
import { v4 as uuidv4 } from 'uuid'
import { eq } from 'drizzle-orm'

describe('Projects Routes', () => {
  let app: express.Application
  let authToken: string
  let testUserId: string
  let testProjectId: string

  beforeAll(async () => {
    initializeDatabase()

    // Clean up existing test user
    try {
      db.delete(users).where(eq(users.email, 'projecttest@example.com')).run()
    } catch (e) {}

    // Create test user
    testUserId = uuidv4()
    const passwordHash = await bcrypt.hash('testpassword', 10)
    
    db.insert(users).values({
      id: testUserId,
      email: 'projecttest@example.com',
      passwordHash,
      name: 'Project Test User',
      role: 'user',
    }).run()

    // Setup express app
    app = express()
    app.use(express.json())
    app.use('/api/auth', authRoutes)
    app.use('/api/projects', projectRoutes)

    // Get auth token
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({ email: 'projecttest@example.com', password: 'testpassword' })
    authToken = loginResponse.body.token
  })

  afterAll(() => {
    try {
      db.delete(users).where(eq(users.id, testUserId)).run()
    } catch (e) {}
  })

  beforeEach(() => {
    // Clean up test projects before each test
    try {
      db.delete(projects).where(eq(projects.name, 'Test Project')).run()
      db.delete(projects).where(eq(projects.name, 'Updated Project')).run()
      if (testProjectId) {
        db.delete(projects).where(eq(projects.id, testProjectId)).run()
      }
    } catch (e) {}
  })

  describe('POST /api/projects', () => {
    it('should create a new project', async () => {
      const response = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Test Project',
          description: 'A test project',
          color: '#ff0000',
        })
        .expect(201)

      expect(response.body).toHaveProperty('id')
      expect(response.body.name).toBe('Test Project')
      expect(response.body.description).toBe('A test project')
      expect(response.body.color).toBe('#ff0000')
      expect(response.body.status).toBe('active')
      testProjectId = response.body.id
    })

    it('should create a project with goal and idea (GISMO)', async () => {
      const response = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Test Project',
          description: 'A test project',
          goal: 'Build something amazing in 2-3 sentences.',
          idea: 'This is the broader context explaining why this project matters and how it fits into the bigger picture.',
        })
        .expect(201)

      expect(response.body.goal).toBe('Build something amazing in 2-3 sentences.')
      expect(response.body.idea).toBe('This is the broader context explaining why this project matters and how it fits into the bigger picture.')
      testProjectId = response.body.id
    })

    it('should return 400 without name', async () => {
      const response = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          description: 'A test project',
        })
        .expect(400)

      expect(response.body.error).toBe('Name is required')
    })

    it('should return 401 without auth', async () => {
      await request(app)
        .post('/api/projects')
        .send({ name: 'Test Project' })
        .expect(401)
    })
  })

  describe('GET /api/projects', () => {
    beforeEach(async () => {
      // Create a test project
      const response = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Test Project' })
      testProjectId = response.body.id
    })

    it('should return all projects', async () => {
      const response = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(Array.isArray(response.body)).toBe(true)
      const testProject = response.body.find((p: any) => p.id === testProjectId)
      expect(testProject).toBeDefined()
      expect(testProject.name).toBe('Test Project')
    })

    it('should include task counts', async () => {
      const response = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      const testProject = response.body.find((p: any) => p.id === testProjectId)
      expect(testProject).toHaveProperty('taskCount')
      expect(testProject).toHaveProperty('completedCount')
    })
  })

  describe('GET /api/projects/:id', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Test Project', description: 'Details test' })
      testProjectId = response.body.id
    })

    it('should return project details', async () => {
      const response = await request(app)
        .get(`/api/projects/${testProjectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.id).toBe(testProjectId)
      expect(response.body.name).toBe('Test Project')
      expect(response.body.description).toBe('Details test')
    })

    it('should return 404 for non-existent project', async () => {
      const response = await request(app)
        .get('/api/projects/non-existent-id')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404)

      expect(response.body.error).toBe('Project not found')
    })
  })

  describe('PUT /api/projects/:id', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Test Project' })
      testProjectId = response.body.id
    })

    it('should update project', async () => {
      const response = await request(app)
        .put(`/api/projects/${testProjectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Updated Project',
          description: 'Updated description',
          status: 'completed',
        })
        .expect(200)

      expect(response.body.name).toBe('Updated Project')
      expect(response.body.description).toBe('Updated description')
      expect(response.body.status).toBe('completed')
    })

    it('should update project goal and idea (GISMO)', async () => {
      const response = await request(app)
        .put(`/api/projects/${testProjectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          goal: 'Updated goal statement.',
          idea: 'Updated idea with more context about the project vision.',
        })
        .expect(200)

      expect(response.body.goal).toBe('Updated goal statement.')
      expect(response.body.idea).toBe('Updated idea with more context about the project vision.')
    })

    it('should return 404 for non-existent project', async () => {
      await request(app)
        .put('/api/projects/non-existent-id')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Updated' })
        .expect(404)
    })
  })

  describe('DELETE /api/projects/:id', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Test Project' })
      testProjectId = response.body.id
    })

    it('should delete project', async () => {
      await request(app)
        .delete(`/api/projects/${testProjectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      // Verify project is deleted
      await request(app)
        .get(`/api/projects/${testProjectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404)
    })

    it('should return 404 for non-existent project', async () => {
      await request(app)
        .delete('/api/projects/non-existent-id')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404)
    })
  })
})
