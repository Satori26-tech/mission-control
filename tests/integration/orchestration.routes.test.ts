import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import express from 'express'
import { db, initializeDatabase } from '../../server/db/index.js'
import { users, projects, phases, tasks, taskDependencies } from '../../server/db/schema.js'
import { eq } from 'drizzle-orm'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import authRoutes from '../../server/routes/auth.js'
import orchestrationRoutes from '../../server/routes/orchestration.js'

const JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key-for-testing-only'
const TEST_PREFIX = 'orch-test-'

describe('Orchestration Routes', () => {
  let app: express.Application
  let token: string
  let projectId: string
  let phaseId: string
  let taskId: string
  let userId: string

  beforeAll(async () => {
    // Create express app for testing
    app = express()
    app.use(express.json())
    app.use('/api/auth', authRoutes)
    app.use('/api', orchestrationRoutes)
    
    await initializeDatabase()

    // Create test user
    const passwordHash = await bcrypt.hash('password123', 10)
    userId = `${TEST_PREFIX}user-${crypto.randomUUID()}`
    db.insert(users).values({
      id: userId,
      email: `${TEST_PREFIX}orchestration@example.com`,
      passwordHash,
      name: 'Orchestration Tester',
      role: 'admin'
    }).run()

    token = jwt.sign({ userId, email: `${TEST_PREFIX}orchestration@example.com` }, JWT_SECRET)

    // Create test project
    projectId = `${TEST_PREFIX}project-${crypto.randomUUID()}`
    db.insert(projects).values({
      id: projectId,
      name: `${TEST_PREFIX}Orchestration Test Project`,
      description: 'Testing sub-agent orchestration',
      goal: 'Test the orchestration system',
      idea: 'We need to verify sub-agent spawning works',
      status: 'active',
      codebasePath: '~/Code/test',
      contextFiles: JSON.stringify(['README.md'])
    }).run()

    // Create test phase
    phaseId = `${TEST_PREFIX}phase-${crypto.randomUUID()}`
    db.insert(phases).values({
      id: phaseId,
      projectId,
      name: `${TEST_PREFIX}Test Phase`,
      description: 'Testing phase',
      goal: 'Complete testing',
      idea: 'Run all the tests',
      position: 1
    }).run()

    // Create test task
    taskId = `${TEST_PREFIX}task-${crypto.randomUUID()}`
    db.insert(tasks).values({
      id: taskId,
      title: `${TEST_PREFIX}Orchestration Test Task`,
      description: 'A task for testing orchestration',
      projectId,
      phaseId,
      status: 'todo',
      priority: 'high',
      assignee: 'emma',
      workingNotes: 'Initial notes from previous work',
      position: 1
    }).run()
  })

  afterAll(() => {
    // Cleanup test data
    db.delete(tasks).where(eq(tasks.id, taskId)).run()
    db.delete(phases).where(eq(phases.id, phaseId)).run()
    db.delete(projects).where(eq(projects.id, projectId)).run()
    db.delete(users).where(eq(users.id, userId)).run()
  })

  describe('POST /api/tasks/:id/spawn', () => {
    it('should return 401 without auth', async () => {
      const res = await request(app)
        .post(`/api/tasks/${taskId}/spawn`)
        .send({})

      expect(res.status).toBe(401)
    })

    it('should return 404 for non-existent task', async () => {
      const res = await request(app)
        .post('/api/tasks/non-existent-id/spawn')
        .set('Authorization', `Bearer ${token}`)
        .send({})

      expect(res.status).toBe(404)
    })

    it('should return spawn configuration for valid task', async () => {
      const res = await request(app)
        .post(`/api/tasks/${taskId}/spawn`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          model: 'claude-sonnet-4',
          thinking: 'low',
          includeProjectContext: true,
          includeDependencyNotes: true
        })

      expect(res.status).toBe(200)
      expect(res.body).toHaveProperty('taskId', taskId)
      expect(res.body).toHaveProperty('prompt')
      expect(res.body.prompt).toContain('Task Assignment')
      expect(res.body.prompt).toContain(TEST_PREFIX)
    })
  })

  describe('GET /api/tasks/:id/spawn-prompt', () => {
    it('should generate spawn prompt for task', async () => {
      const res = await request(app)
        .get(`/api/tasks/${taskId}/spawn-prompt`)
        .set('Authorization', `Bearer ${token}`)

      expect(res.status).toBe(200)
      expect(res.body).toHaveProperty('prompt')
      expect(res.body.prompt).toContain(`${TEST_PREFIX}Orchestration Test Task`)
      expect(res.body.prompt).toContain(`${TEST_PREFIX}Orchestration Test Project`)
      expect(res.body.prompt).toContain('Initial notes from previous work')
    })

    it('should include task details in response', async () => {
      const res = await request(app)
        .get(`/api/tasks/${taskId}/spawn-prompt`)
        .set('Authorization', `Bearer ${token}`)

      expect(res.status).toBe(200)
      expect(res.body.task).toHaveProperty('id', taskId)
      expect(res.body.task).toHaveProperty('title')
      expect(res.body.project).toHaveProperty('name')
      expect(res.body.phase).toHaveProperty('name')
    })
  })

  describe('PUT /api/tasks/:id/subagent-status', () => {
    it('should update sub-agent session', async () => {
      const res = await request(app)
        .put(`/api/tasks/${taskId}/subagent-status`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          sessionKey: 'agent:main:subagent:test123',
          status: 'running'
        })

      expect(res.status).toBe(200)
      expect(res.body).toHaveProperty('subAgentSession', 'agent:main:subagent:test123')
    })

    it('should update working notes on completion', async () => {
      const res = await request(app)
        .put(`/api/tasks/${taskId}/subagent-status`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          status: 'completed',
          workingNotes: 'Final notes: Task completed successfully'
        })

      expect(res.status).toBe(200)
      expect(res.body.workingNotes).toContain('Final notes')
      expect(res.body.status).toBe('completed')
    })
  })
})
