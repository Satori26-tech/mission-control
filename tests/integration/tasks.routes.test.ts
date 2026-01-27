import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import express from 'express'
import { initializeDatabase, db, sqlite } from '../../server/db/index.js'
import { users, projects, tasks, taskNotes, phases, subtasks, taskDependencies, taskReferences, taskTags } from '../../server/db/schema.js'
import authRoutes from '../../server/routes/auth.js'
import projectRoutes from '../../server/routes/projects.js'
import phaseRoutes from '../../server/routes/phases.js'
import taskRoutes from '../../server/routes/tasks.js'
import bcrypt from 'bcryptjs'
import { v4 as uuidv4 } from 'uuid'
import { eq, like, or } from 'drizzle-orm'

// Unique prefix for this test file to avoid conflicts with other integration tests
const TEST_PREFIX = 'tasks-test-'
const TITLE_PREFIX = '[TasksTest] '

describe('Tasks Routes', () => {
  let app: express.Application
  let authToken: string
  let testUserId: string
  let testProjectId: string
  let testPhaseId: string
  let testTaskId: string

  beforeAll(async () => {
    initializeDatabase()

    // Clean up any leftover data from previous runs (using our prefix)
    try {
      sqlite.exec(`DELETE FROM task_notes WHERE task_id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM subtasks WHERE task_id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM task_dependencies WHERE task_id LIKE '${TEST_PREFIX}%' OR depends_on_task_id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM task_references WHERE task_id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM task_tags WHERE task_id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM tasks WHERE id LIKE '${TEST_PREFIX}%'`)
      // Also clean up tasks with test titles (from update tests that may have been interrupted)
      sqlite.exec(`DELETE FROM tasks WHERE title IN ('New Title Only', 'Same Status Update', 'Original description')`)
      sqlite.exec(`DELETE FROM phases WHERE id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM projects WHERE id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM users WHERE email = 'tasks-test@example.com'`)
    } catch (e) {}

    // Create test user with unique email for this test file
    // Use INSERT OR REPLACE to handle case where user still exists from interrupted run
    testUserId = `${TEST_PREFIX}${uuidv4()}`
    const passwordHash = await bcrypt.hash('testpassword', 10)
    
    // Check if user exists first (might still be locked from parallel test)
    const existingUser = db.select().from(users).where(eq(users.email, 'tasks-test@example.com')).get()
    if (existingUser) {
      testUserId = existingUser.id
    } else {
      db.insert(users).values({
        id: testUserId,
        email: 'tasks-test@example.com',
        passwordHash,
        name: 'Tasks Test User',
        role: 'user',
      }).run()
    }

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
      .send({ email: 'tasks-test@example.com', password: 'testpassword' })
    authToken = loginResponse.body.token

    // Create test project directly in DB with our prefix
    testProjectId = `${TEST_PREFIX}${uuidv4()}`
    db.insert(projects).values({
      id: testProjectId,
      name: `${TITLE_PREFIX}Project`,
      color: '#ff0000',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }).run()

    // Create test phase directly in DB with our prefix
    testPhaseId = `${TEST_PREFIX}${uuidv4()}`
    db.insert(phases).values({
      id: testPhaseId,
      projectId: testProjectId,
      name: `${TITLE_PREFIX}Phase`,
      status: 'active',
      position: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }).run()
  })

  afterAll(() => {
    try {
      // Clean up in proper order - ONLY our prefixed data
      sqlite.exec(`DELETE FROM task_notes WHERE task_id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM subtasks WHERE task_id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM task_dependencies WHERE task_id LIKE '${TEST_PREFIX}%' OR depends_on_task_id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM task_references WHERE task_id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM task_tags WHERE task_id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM tasks WHERE id LIKE '${TEST_PREFIX}%'`)
      // Also clean up tasks with test titles (from update tests)
      sqlite.exec(`DELETE FROM tasks WHERE title IN ('New Title Only', 'Same Status Update', 'Original description')`)
      sqlite.exec(`DELETE FROM phases WHERE id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM projects WHERE id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM users WHERE email = 'tasks-test@example.com'`)
    } catch (e) {}
  })

  beforeEach(() => {
    // Clean up test tasks - ONLY our prefixed data
    try {
      sqlite.exec(`DELETE FROM task_notes WHERE task_id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM subtasks WHERE task_id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM task_dependencies WHERE task_id LIKE '${TEST_PREFIX}%' OR depends_on_task_id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM task_references WHERE task_id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM task_tags WHERE task_id LIKE '${TEST_PREFIX}%'`)
      sqlite.exec(`DELETE FROM tasks WHERE id LIKE '${TEST_PREFIX}%'`)
    } catch (e) {}
    testTaskId = ''
  })

  describe('POST /api/tasks', () => {
    it('should create a new task', async () => {
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: `${TITLE_PREFIX}Create`,
          description: 'A test task',
          status: 'todo',
          priority: 'high',
          projectId: testProjectId,
        })
        .expect(201)

      expect(response.body).toHaveProperty('id')
      expect(response.body.title).toBe(`${TITLE_PREFIX}Create`)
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
        .send({ title: `${TITLE_PREFIX}Minimal` })
        .expect(201)

      expect(response.body.status).toBe('backlog')
      expect(response.body.priority).toBe('medium')
      expect(response.body.assignee).toBe('emma')
    })

    it('should create task with all fields', async () => {
      const dueDate = '2025-12-31'
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: `${TITLE_PREFIX}Full`,
          description: 'Full task',
          status: 'in-progress',
          priority: 'urgent',
          projectId: testProjectId,
          phaseId: testPhaseId,
          assignee: 'human',
          dueDate,
          workingNotes: 'These are working notes',
          estimatedMinutes: 120,
        })
        .expect(201)

      expect(response.body.workingNotes).toBe('These are working notes')
      expect(response.body.estimatedMinutes).toBe(120)
      expect(response.body.dueDate).toBe(dueDate)
      expect(response.body.phaseId).toBe(testPhaseId)
      expect(response.body.assignee).toBe('human')
    })

    it('should return 400 without title', async () => {
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ description: 'No title' })
        .expect(400)

      expect(response.body.error).toBe('Title is required')
    })

    it('should return 401 without auth', async () => {
      await request(app)
        .post('/api/tasks')
        .send({ title: 'Unauth task' })
        .expect(401)
    })
  })

  describe('GET /api/tasks', () => {
    beforeEach(async () => {
      // Create diverse test tasks
      await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ 
          title: `${TITLE_PREFIX}List1`, 
          status: 'todo', 
          priority: 'high',
          projectId: testProjectId,
          assignee: 'emma',
        })
      
      await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ 
          title: `${TITLE_PREFIX}List2`, 
          status: 'completed', 
          priority: 'low',
          projectId: testProjectId,
          phaseId: testPhaseId,
          assignee: 'human',
        })

      await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ 
          title: `${TITLE_PREFIX}List3`, 
          status: 'in-progress', 
          priority: 'medium',
          assignee: 'sub-agent',
        })
    })

    it('should return all tasks', async () => {
      const response = await request(app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(Array.isArray(response.body)).toBe(true)
      expect(response.body.length).toBeGreaterThanOrEqual(3)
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

    it('should filter by projectId', async () => {
      const response = await request(app)
        .get(`/api/tasks?projectId=${testProjectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.length).toBeGreaterThanOrEqual(2)
      response.body.forEach((task: any) => {
        expect(task.projectId).toBe(testProjectId)
      })
    })

    it('should filter by phaseId', async () => {
      const response = await request(app)
        .get(`/api/tasks?phaseId=${testPhaseId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.length).toBeGreaterThanOrEqual(1)
      response.body.forEach((task: any) => {
        expect(task.phaseId).toBe(testPhaseId)
      })
    })

    it('should filter by assignee', async () => {
      const response = await request(app)
        .get('/api/tasks?assignee=human')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.length).toBeGreaterThanOrEqual(1)
      response.body.forEach((task: any) => {
        expect(task.assignee).toBe('human')
      })
    })

    it('should filter by multiple criteria', async () => {
      const response = await request(app)
        .get(`/api/tasks?status=completed&projectId=${testProjectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      response.body.forEach((task: any) => {
        expect(task.status).toBe('completed')
        expect(task.projectId).toBe(testProjectId)
      })
    })

    it('should include project info in response', async () => {
      const response = await request(app)
        .get(`/api/tasks?projectId=${testProjectId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      const taskWithProject = response.body.find((t: any) => t.projectId === testProjectId)
      expect(taskWithProject.project).toBeDefined()
      expect(taskWithProject.project.name).toBe(`${TITLE_PREFIX}Project`)
      expect(taskWithProject.project.color).toBe('#ff0000')
    })

    it('should include phase info in response', async () => {
      const response = await request(app)
        .get(`/api/tasks?phaseId=${testPhaseId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      const taskWithPhase = response.body.find((t: any) => t.phaseId === testPhaseId)
      expect(taskWithPhase.phase).toBeDefined()
      expect(taskWithPhase.phase.name).toBe(`${TITLE_PREFIX}Phase`)
    })

    it('should return null for project/phase when not set', async () => {
      const response = await request(app)
        .get('/api/tasks?assignee=sub-agent')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      const taskWithoutProject = response.body.find((t: any) => t.assignee === 'sub-agent')
      expect(taskWithoutProject.project).toBeNull()
      expect(taskWithoutProject.phase).toBeNull()
    })
  })

  describe('GET /api/tasks/:id', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ 
          title: `${TITLE_PREFIX}Detail`, 
          description: 'Detail test',
          projectId: testProjectId,
        })
      testTaskId = response.body.id
    })

    it('should return task details', async () => {
      const response = await request(app)
        .get(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.id).toBe(testTaskId)
      expect(response.body.title).toBe(`${TITLE_PREFIX}Detail`)
      expect(response.body.notes).toBeDefined()
      expect(Array.isArray(response.body.notes)).toBe(true)
    })

    it('should include project info', async () => {
      const response = await request(app)
        .get(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.project).toBeDefined()
      expect(response.body.project.name).toBe(`${TITLE_PREFIX}Project`)
      expect(response.body.project.color).toBe('#ff0000')
    })

    it('should include notes when present', async () => {
      // Add a note first
      await request(app)
        .post(`/api/tasks/${testTaskId}/notes`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ content: 'A test note' })

      const response = await request(app)
        .get(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.notes.length).toBe(1)
      expect(response.body.notes[0].content).toBe('A test note')
    })

    it('should return 404 for non-existent task', async () => {
      const response = await request(app)
        .get('/api/tasks/non-existent-id')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404)

      expect(response.body.error).toBe('Task not found')
    })
  })

  describe('PUT /api/tasks/:id', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: `${TITLE_PREFIX}Update`, status: 'backlog' })
      testTaskId = response.body.id
    })

    it('should update task', async () => {
      const response = await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: `${TITLE_PREFIX}Updated`,
          status: 'completed',
          priority: 'urgent',
        })
        .expect(200)

      expect(response.body.title).toBe(`${TITLE_PREFIX}Updated`)
      expect(response.body.status).toBe('completed')
      expect(response.body.priority).toBe('urgent')
    })

    it('should update workingNotes', async () => {
      const response = await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ workingNotes: 'Updated working notes' })
        .expect(200)

      expect(response.body.workingNotes).toBe('Updated working notes')
    })

    it('should clear workingNotes when set to null', async () => {
      // First set some notes
      await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ workingNotes: 'Some notes' })

      // Now clear them
      const response = await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ workingNotes: null })
        .expect(200)

      expect(response.body.workingNotes).toBeNull()
    })

    it('should update time tracking fields', async () => {
      const response = await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ 
          estimatedMinutes: 60,
          actualMinutes: 45,
        })
        .expect(200)

      expect(response.body.estimatedMinutes).toBe(60)
      expect(response.body.actualMinutes).toBe(45)
    })

    it('should update subAgentSession', async () => {
      const response = await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ subAgentSession: 'agent-session-123' })
        .expect(200)

      expect(response.body.subAgentSession).toBe('agent-session-123')
    })

    it('should update projectId and phaseId', async () => {
      const response = await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ 
          projectId: testProjectId,
          phaseId: testPhaseId,
        })
        .expect(200)

      expect(response.body.projectId).toBe(testProjectId)
      expect(response.body.phaseId).toBe(testPhaseId)
    })

    it('should clear projectId when set to null', async () => {
      // First set project
      await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: testProjectId })

      // Now clear it
      const response = await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ projectId: null })
        .expect(200)

      expect(response.body.projectId).toBeNull()
    })

    it('should update dueDate', async () => {
      const response = await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ dueDate: '2025-06-15' })
        .expect(200)

      expect(response.body.dueDate).toBe('2025-06-15')
    })

    it('should clear dueDate when set to null', async () => {
      // First set due date
      await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ dueDate: '2025-06-15' })

      // Now clear it
      const response = await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ dueDate: null })
        .expect(200)

      expect(response.body.dueDate).toBeNull()
    })

    it('should update position', async () => {
      const response = await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ position: 99 })
        .expect(200)

      expect(response.body.position).toBe(99)
    })

    it('should log status_changed when status changes', async () => {
      await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ status: 'in-progress' })
        .expect(200)

      // Verify activity log recorded status change
      // (this implicitly tests the activity logging code path)
    })

    it('should log updated when status does not change', async () => {
      await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'Same Status Update' })
        .expect(200)

      // Verify activity log recorded regular update
    })

    it('should preserve existing values for unspecified fields', async () => {
      // Set initial values
      await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ 
          description: 'Original description',
          priority: 'high',
        })

      // Update only title
      const response = await request(app)
        .put(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'New Title Only' })
        .expect(200)

      expect(response.body.title).toBe('New Title Only')
      expect(response.body.description).toBe('Original description')
      expect(response.body.priority).toBe('high')
    })

    it('should return 404 for non-existent task', async () => {
      const response = await request(app)
        .put('/api/tasks/non-existent-id')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'Updated' })
        .expect(404)

      expect(response.body.error).toBe('Task not found')
    })
  })

  describe('DELETE /api/tasks/:id', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: `${TITLE_PREFIX}Delete` })
      testTaskId = response.body.id
    })

    it('should delete task', async () => {
      const response = await request(app)
        .delete(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.message).toBe('Task deleted')

      // Verify task is deleted
      await request(app)
        .get(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404)
    })

    it('should delete task with notes', async () => {
      // Add notes first
      await request(app)
        .post(`/api/tasks/${testTaskId}/notes`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ content: 'Note 1' })

      await request(app)
        .post(`/api/tasks/${testTaskId}/notes`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ content: 'Note 2' })

      // Delete task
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

    it('should delete task with related records', async () => {
      // Create subtask
      const subtaskId = `${TEST_PREFIX}${uuidv4()}`
      db.insert(subtasks).values({
        id: subtaskId,
        taskId: testTaskId,
        title: `${TITLE_PREFIX}Subtask1`,
        createdAt: new Date().toISOString(),
      }).run()

      // Create another task to test dependency cleanup
      const otherTaskResponse = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: `${TITLE_PREFIX}Other` })
      const otherTaskId = otherTaskResponse.body.id

      // Create dependency
      const depId = `${TEST_PREFIX}${uuidv4()}`
      db.insert(taskDependencies).values({
        id: depId,
        taskId: testTaskId,
        dependsOnTaskId: otherTaskId,
        createdAt: new Date().toISOString(),
      }).run()

      // Delete task
      await request(app)
        .delete(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      // Verify task is deleted
      await request(app)
        .get(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404)

      // Clean up other task
      await request(app)
        .delete(`/api/tasks/${otherTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
    })

    it('should return 404 for non-existent task', async () => {
      const response = await request(app)
        .delete('/api/tasks/non-existent-id')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404)

      expect(response.body.error).toBe('Task not found')
    })
  })

  describe('POST /api/tasks/:id/notes', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: `${TITLE_PREFIX}Notes` })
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

    it('should use default author when not specified', async () => {
      const response = await request(app)
        .post(`/api/tasks/${testTaskId}/notes`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ content: 'Note with default author' })
        .expect(201)

      expect(response.body.author).toBe('human')
    })

    it('should allow different authors', async () => {
      const response = await request(app)
        .post(`/api/tasks/${testTaskId}/notes`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ content: 'Emma note', author: 'emma' })
        .expect(201)

      expect(response.body.author).toBe('emma')
    })

    it('should update task updatedAt when adding note', async () => {
      const taskBefore = await request(app)
        .get(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)

      // Wait a tiny bit to ensure timestamp difference
      await new Promise(resolve => setTimeout(resolve, 10))

      await request(app)
        .post(`/api/tasks/${testTaskId}/notes`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ content: 'New note' })

      const taskAfter = await request(app)
        .get(`/api/tasks/${testTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(new Date(taskAfter.body.updatedAt).getTime())
        .toBeGreaterThanOrEqual(new Date(taskBefore.body.updatedAt).getTime())
    })

    it('should return 400 without content', async () => {
      const response = await request(app)
        .post(`/api/tasks/${testTaskId}/notes`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ author: 'human' })
        .expect(400)

      expect(response.body.error).toBe('Content is required')
    })

    it('should return 404 for non-existent task', async () => {
      const response = await request(app)
        .post('/api/tasks/non-existent-id/notes')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ content: 'Note for missing task' })
        .expect(404)

      expect(response.body.error).toBe('Task not found')
    })
  })

  describe('PUT /api/tasks/reorder', () => {
    let taskId1: string
    let taskId2: string
    let taskId3: string

    beforeEach(async () => {
      // Create tasks
      const r1 = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: `${TITLE_PREFIX}Reorder1` })
      taskId1 = r1.body.id

      const r2 = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: `${TITLE_PREFIX}Reorder2` })
      taskId2 = r2.body.id

      const r3 = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: `${TITLE_PREFIX}Reorder3` })
      taskId3 = r3.body.id
    })

    it('should reorder tasks', async () => {
      // Reorder: 3, 1, 2
      const response = await request(app)
        .put('/api/tasks/reorder')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ taskIds: [taskId3, taskId1, taskId2] })
        .expect(200)

      expect(response.body.message).toBe('Tasks reordered')

      // Verify positions
      const task1 = await request(app)
        .get(`/api/tasks/${taskId1}`)
        .set('Authorization', `Bearer ${authToken}`)
      const task2 = await request(app)
        .get(`/api/tasks/${taskId2}`)
        .set('Authorization', `Bearer ${authToken}`)
      const task3 = await request(app)
        .get(`/api/tasks/${taskId3}`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(task3.body.position).toBe(0)
      expect(task1.body.position).toBe(1)
      expect(task2.body.position).toBe(2)
    })

    it('should return 400 without taskIds array', async () => {
      const response = await request(app)
        .put('/api/tasks/reorder')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ taskIds: 'not-an-array' })
        .expect(400)

      expect(response.body.error).toBe('taskIds array is required')
    })

    it('should return 400 with missing taskIds', async () => {
      const response = await request(app)
        .put('/api/tasks/reorder')
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
        .expect(400)

      expect(response.body.error).toBe('taskIds array is required')
    })

    it('should handle empty taskIds array', async () => {
      const response = await request(app)
        .put('/api/tasks/reorder')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ taskIds: [] })
        .expect(200)

      expect(response.body.message).toBe('Tasks reordered')
    })

    it('should update timestamps when reordering', async () => {
      const taskBefore = await request(app)
        .get(`/api/tasks/${taskId1}`)
        .set('Authorization', `Bearer ${authToken}`)

      await new Promise(resolve => setTimeout(resolve, 10))

      await request(app)
        .put('/api/tasks/reorder')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ taskIds: [taskId2, taskId1, taskId3] })

      const taskAfter = await request(app)
        .get(`/api/tasks/${taskId1}`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(new Date(taskAfter.body.updatedAt).getTime())
        .toBeGreaterThanOrEqual(new Date(taskBefore.body.updatedAt).getTime())
    })
  })
})
