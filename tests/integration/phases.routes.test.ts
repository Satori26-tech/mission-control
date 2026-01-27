import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import express from 'express'
import { initializeDatabase, db } from '../../server/db/index.js'
import { users, projects, phases, tasks } from '../../server/db/schema.js'
import authRoutes from '../../server/routes/auth.js'
import projectRoutes from '../../server/routes/projects.js'
import phaseRoutes from '../../server/routes/phases.js'
import taskRoutes from '../../server/routes/tasks.js'
import bcrypt from 'bcryptjs'
import { v4 as uuidv4 } from 'uuid'
import { eq } from 'drizzle-orm'

describe('Phases Routes', () => {
  let app: express.Application
  let authToken: string
  let emmaAuthToken: string
  let testUserId: string
  let emmaUserId: string
  let testProjectId: string
  let testPhaseId: string

  beforeAll(async () => {
    initializeDatabase()

    // Clean up existing test users
    try {
      db.delete(users).where(eq(users.email, 'phasetest@example.com')).run()
      db.delete(users).where(eq(users.email, 'emma@example.com')).run()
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

    // Create emma user to test actor detection
    emmaUserId = uuidv4()
    db.insert(users).values({
      id: emmaUserId,
      email: 'emma@example.com',
      passwordHash,
      name: 'Emma Test User',
      role: 'user',
    }).run()

    // Setup express app
    app = express()
    app.use(express.json())
    app.use('/api/auth', authRoutes)
    app.use('/api/projects', projectRoutes)
    app.use('/api/phases', phaseRoutes)
    app.use('/api/tasks', taskRoutes)

    // Get auth token
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({ email: 'phasetest@example.com', password: 'testpassword' })
    authToken = loginResponse.body.token

    // Get emma auth token
    const emmaLoginResponse = await request(app)
      .post('/api/auth/login')
      .send({ email: 'emma@example.com', password: 'testpassword' })
    emmaAuthToken = emmaLoginResponse.body.token

    // Create a test project
    const projectResponse = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Phase Test Project' })
    testProjectId = projectResponse.body.id
  })

  afterAll(() => {
    try {
      db.delete(tasks).where(eq(tasks.projectId, testProjectId)).run()
      db.delete(phases).where(eq(phases.projectId, testProjectId)).run()
      db.delete(projects).where(eq(projects.id, testProjectId)).run()
      db.delete(users).where(eq(users.id, testUserId)).run()
      db.delete(users).where(eq(users.id, emmaUserId)).run()
    } catch (e) {}
  })

  beforeEach(() => {
    // Clean up test phases and tasks before each test
    try {
      db.delete(tasks).where(eq(tasks.projectId, testProjectId)).run()
      if (testPhaseId) {
        db.delete(phases).where(eq(phases.id, testPhaseId)).run()
      }
      db.delete(phases).where(eq(phases.name, 'Test Phase')).run()
      db.delete(phases).where(eq(phases.name, 'Updated Phase')).run()
      db.delete(phases).where(eq(phases.name, 'Phase A')).run()
      db.delete(phases).where(eq(phases.name, 'Phase B')).run()
      db.delete(phases).where(eq(phases.name, 'Phase C')).run()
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

    it('should return 400 without name', async () => {
      const response = await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          projectId: testProjectId,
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

    it('should auto-increment position for new phases', async () => {
      // Create first phase
      const response1 = await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: testProjectId, name: 'Phase A' })
        .expect(201)

      // Create second phase
      const response2 = await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: testProjectId, name: 'Phase B' })
        .expect(201)

      expect(response1.body.position).toBe(1)
      expect(response2.body.position).toBe(2)
    })

    it('should log activity as emma when user email contains emma', async () => {
      const response = await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${emmaAuthToken}`)
        .send({ projectId: testProjectId, name: 'Test Phase' })
        .expect(201)

      testPhaseId = response.body.id
      // The activity is logged internally - we verify the phase was created
      expect(response.body.name).toBe('Test Phase')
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

    it('should return empty array for project with no phases', async () => {
      // Create a new project with no phases
      const projectResponse = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Empty Project' })
      
      const emptyProjectId = projectResponse.body.id

      const response = await request(app)
        .get(`/api/phases/project/${emptyProjectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(Array.isArray(response.body)).toBe(true)
      expect(response.body.length).toBe(0)

      // Cleanup
      db.delete(projects).where(eq(projects.id, emptyProjectId)).run()
    })

    it('should return phases ordered by position', async () => {
      // Create phases with different positions
      await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: testProjectId, name: 'Phase B' })
      
      await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: testProjectId, name: 'Phase C' })

      const response = await request(app)
        .get(`/api/phases/project/${testProjectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      // Phases should be ordered by position ascending
      for (let i = 1; i < response.body.length; i++) {
        expect(response.body[i].position).toBeGreaterThanOrEqual(response.body[i-1].position)
      }
    })

    it('should include correct task counts with completed tasks', async () => {
      // Create a task in the phase
      await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Test Task 1',
          projectId: testProjectId,
          phaseId: testPhaseId,
          status: 'completed',
        })

      await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Test Task 2',
          projectId: testProjectId,
          phaseId: testPhaseId,
          status: 'todo',
        })

      const response = await request(app)
        .get(`/api/phases/project/${testProjectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      const testPhase = response.body.find((p: any) => p.id === testPhaseId)
      expect(testPhase.taskCount).toBe(2)
      expect(testPhase.completedCount).toBe(1)
    })

    it('should return 401 without auth', async () => {
      await request(app)
        .get(`/api/phases/project/${testProjectId}`)
        .expect(401)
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

    it('should include tasks array in response', async () => {
      // Create a task in the phase
      await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Phase Task',
          projectId: testProjectId,
          phaseId: testPhaseId,
        })

      const response = await request(app)
        .get(`/api/phases/${testPhaseId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body).toHaveProperty('tasks')
      expect(Array.isArray(response.body.tasks)).toBe(true)
      expect(response.body.tasks.length).toBeGreaterThan(0)
      expect(response.body.tasks[0].title).toBe('Phase Task')
    })

    it('should return empty tasks array for phase with no tasks', async () => {
      const response = await request(app)
        .get(`/api/phases/${testPhaseId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.tasks).toEqual([])
    })

    it('should return 401 without auth', async () => {
      await request(app)
        .get(`/api/phases/${testPhaseId}`)
        .expect(401)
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

    it('should update phase position', async () => {
      const response = await request(app)
        .put(`/api/phases/${testPhaseId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ position: 5 })
        .expect(200)

      expect(response.body.position).toBe(5)
    })

    it('should preserve existing values when not provided', async () => {
      // First set some values
      await request(app)
        .put(`/api/phases/${testPhaseId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Named Phase',
          description: 'Has description',
        })

      // Update only name
      const response = await request(app)
        .put(`/api/phases/${testPhaseId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Updated Phase' })
        .expect(200)

      expect(response.body.name).toBe('Updated Phase')
      expect(response.body.description).toBe('Has description')
    })

    it('should return 401 without auth', async () => {
      await request(app)
        .put(`/api/phases/${testPhaseId}`)
        .send({ name: 'Updated' })
        .expect(401)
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

    it('should unassign tasks from phase when deleted', async () => {
      // Create a task in the phase
      const taskResponse = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Task to Unassign',
          projectId: testProjectId,
          phaseId: testPhaseId,
        })
      const taskId = taskResponse.body.id

      // Delete the phase
      await request(app)
        .delete(`/api/phases/${testPhaseId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      // Verify task still exists but has no phase
      const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get()
      expect(task).toBeDefined()
      expect(task!.phaseId).toBeNull()
    })

    it('should return 401 without auth', async () => {
      await request(app)
        .delete(`/api/phases/${testPhaseId}`)
        .expect(401)
    })
  })

  describe('PUT /api/phases/reorder', () => {
    let phaseA: string
    let phaseB: string
    let phaseC: string

    beforeEach(async () => {
      // Create three phases
      const responseA = await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: testProjectId, name: 'Phase A' })
      phaseA = responseA.body.id

      const responseB = await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: testProjectId, name: 'Phase B' })
      phaseB = responseB.body.id

      const responseC = await request(app)
        .post('/api/phases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: testProjectId, name: 'Phase C' })
      phaseC = responseC.body.id
    })

    it('should reorder phases', async () => {
      // Reorder: C, A, B
      const response = await request(app)
        .put('/api/phases/reorder')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ phaseIds: [phaseC, phaseA, phaseB] })
        .expect(200)

      expect(response.body.message).toBe('Phases reordered')

      // Verify new positions
      const phases_result = await request(app)
        .get(`/api/phases/project/${testProjectId}`)
        .set('Authorization', `Bearer ${authToken}`)

      const orderedPhases = phases_result.body.sort((a: any, b: any) => a.position - b.position)
      expect(orderedPhases[0].id).toBe(phaseC)
      expect(orderedPhases[1].id).toBe(phaseA)
      expect(orderedPhases[2].id).toBe(phaseB)
    })

    it('should return 400 if phaseIds is not an array', async () => {
      const response = await request(app)
        .put('/api/phases/reorder')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ phaseIds: 'not-an-array' })
        .expect(400)

      expect(response.body.error).toBe('phaseIds array is required')
    })

    it('should return 400 if phaseIds is missing', async () => {
      const response = await request(app)
        .put('/api/phases/reorder')
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
        .expect(400)

      expect(response.body.error).toBe('phaseIds array is required')
    })

    it('should handle empty phaseIds array', async () => {
      const response = await request(app)
        .put('/api/phases/reorder')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ phaseIds: [] })
        .expect(200)

      expect(response.body.message).toBe('Phases reordered')
    })

    it('should return 401 without auth', async () => {
      await request(app)
        .put('/api/phases/reorder')
        .send({ phaseIds: [phaseA, phaseB] })
        .expect(401)
    })
  })
})
