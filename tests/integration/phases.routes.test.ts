import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import express from 'express'
import { initializeDatabase, db } from '../../server/db/index.js'
import { users, projects, phases } from '../../server/db/schema.js'
import authRoutes from '../../server/routes/auth.js'
import projectRoutes from '../../server/routes/projects.js'
import phaseRoutes from '../../server/routes/phases.js'
import bcrypt from 'bcryptjs'
import { v4 as uuidv4 } from 'uuid'
import { eq } from 'drizzle-orm'

describe('Phases Routes', () => {
  let app: express.Application
  let authToken: string
  let testUserId: string
  let testProjectId: string
  let testPhaseId: string

  beforeAll(async () => {
    initializeDatabase()

    // Clean up existing test user
    try {
      db.delete(users).where(eq(users.email, 'phasetest@example.com')).run()
    } catch (e) {}

    // Create test user
    testUserId = uuidv4()
    const passwordHash = await bcrypt.hash('testpassword', 10)
    
    db.insert(users).values({
      id: testUserId,
      email: 'phasetest@example.com',
      passwordHash,
      name: 'Phase Test User',
      role: 'user',
    }).run()

    // Setup express app
    app = express()
    app.use(express.json())
    app.use('/api/auth', authRoutes)
    app.use('/api/projects', projectRoutes)
    app.use('/api/phases', phaseRoutes)

    // Get auth token
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({ email: 'phasetest@example.com', password: 'testpassword' })
    authToken = loginResponse.body.token

    // Create a test project
    const projectResponse = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Phase Test Project' })
    testProjectId = projectResponse.body.id
  })

  afterAll(() => {
    try {
      db.delete(phases).where(eq(phases.projectId, testProjectId)).run()
      db.delete(projects).where(eq(projects.id, testProjectId)).run()
      db.delete(users).where(eq(users.id, testUserId)).run()
    } catch (e) {}
  })

  beforeEach(() => {
    // Clean up test phases before each test
    try {
      if (testPhaseId) {
        db.delete(phases).where(eq(phases.id, testPhaseId)).run()
      }
      db.delete(phases).where(eq(phases.name, 'Test Phase')).run()
      db.delete(phases).where(eq(phases.name, 'Updated Phase')).run()
    } catch (e) {}
  })

  describe('POST /api/phases', () => {
    it('should create a new phase', async () => {
      const response = await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          projectId: testProjectId,
          name: 'Test Phase',
          description: 'A test phase',
        })
        .expect(201)

      expect(response.body).toHaveProperty('id')
      expect(response.body.name).toBe('Test Phase')
      expect(response.body.description).toBe('A test phase')
      expect(response.body.projectId).toBe(testProjectId)
      testPhaseId = response.body.id
    })

    it('should create a phase with goal and idea (GISMO)', async () => {
      const response = await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          projectId: testProjectId,
          name: 'Test Phase',
          description: 'A test phase',
          goal: 'Complete this phase to achieve X. This should be 2-3 sentences.',
          idea: 'This phase is important because it establishes the foundation for future work. The approach will be to focus on core functionality first, then iterate.',
        })
        .expect(201)

      expect(response.body.goal).toBe('Complete this phase to achieve X. This should be 2-3 sentences.')
      expect(response.body.idea).toBe('This phase is important because it establishes the foundation for future work. The approach will be to focus on core functionality first, then iterate.')
      testPhaseId = response.body.id
    })

    it('should return 400 without projectId', async () => {
      const response = await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Test Phase',
        })
        .expect(400)

      expect(response.body.error).toBe('Project ID and name are required')
    })

    it('should return 401 without auth', async () => {
      await request(app)
        .post('/api/phases')
        .send({ projectId: testProjectId, name: 'Test Phase' })
        .expect(401)
    })
  })

  describe('GET /api/phases/project/:projectId', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: testProjectId, name: 'Test Phase' })
      testPhaseId = response.body.id
    })

    it('should return all phases for a project', async () => {
      const response = await request(app)
        .get(`/api/phases/project/${testProjectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(Array.isArray(response.body)).toBe(true)
      const testPhase = response.body.find((p: any) => p.id === testPhaseId)
      expect(testPhase).toBeDefined()
      expect(testPhase.name).toBe('Test Phase')
    })

    it('should include task counts', async () => {
      const response = await request(app)
        .get(`/api/phases/project/${testProjectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      const testPhase = response.body.find((p: any) => p.id === testPhaseId)
      expect(testPhase).toHaveProperty('taskCount')
      expect(testPhase).toHaveProperty('completedCount')
    })
  })

  describe('GET /api/phases/:id', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: testProjectId, name: 'Test Phase', description: 'Details test' })
      testPhaseId = response.body.id
    })

    it('should return phase details', async () => {
      const response = await request(app)
        .get(`/api/phases/${testPhaseId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.id).toBe(testPhaseId)
      expect(response.body.name).toBe('Test Phase')
      expect(response.body.description).toBe('Details test')
    })

    it('should return 404 for non-existent phase', async () => {
      const response = await request(app)
        .get('/api/phases/non-existent-id')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404)

      expect(response.body.error).toBe('Phase not found')
    })
  })

  describe('PUT /api/phases/:id', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: testProjectId, name: 'Test Phase' })
      testPhaseId = response.body.id
    })

    it('should update phase', async () => {
      const response = await request(app)
        .put(`/api/phases/${testPhaseId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Updated Phase',
          description: 'Updated description',
        })
        .expect(200)

      expect(response.body.name).toBe('Updated Phase')
      expect(response.body.description).toBe('Updated description')
    })

    it('should update phase goal and idea (GISMO)', async () => {
      const response = await request(app)
        .put(`/api/phases/${testPhaseId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          goal: 'Updated goal for this phase.',
          idea: 'Updated idea explaining the broader context and approach for this phase of work.',
        })
        .expect(200)

      expect(response.body.goal).toBe('Updated goal for this phase.')
      expect(response.body.idea).toBe('Updated idea explaining the broader context and approach for this phase of work.')
    })

    it('should return 404 for non-existent phase', async () => {
      await request(app)
        .put('/api/phases/non-existent-id')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Updated' })
        .expect(404)
    })
  })

  describe('DELETE /api/phases/:id', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: testProjectId, name: 'Test Phase' })
      testPhaseId = response.body.id
    })

    it('should delete phase', async () => {
      await request(app)
        .delete(`/api/phases/${testPhaseId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      // Verify phase is deleted
      await request(app)
        .get(`/api/phases/${testPhaseId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404)
    })

    it('should return 404 for non-existent phase', async () => {
      await request(app)
        .delete('/api/phases/non-existent-id')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404)
    })
  })
})
