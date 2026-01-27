import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import express from 'express'
import { db, initializeDatabase, sqlite } from '../../server/db/index.js'
import { tasks, tags, taskTags } from '../../server/db/schema.js'
import labelsRouter from '../../server/routes/labels.js'
import { signToken } from '../../server/utils/jwt.js'
import { v4 as uuid } from 'uuid'
import { eq } from 'drizzle-orm'

// Unique prefix for this test file to avoid conflicts with other integration tests
const TEST_PREFIX = 'labels-test-'
const NAME_PREFIX = '[LabelsTest] '

describe('Labels Routes', () => {
  let app: express.Express
  let token: string
  let testTaskId: string
  let testTaskId2: string

  beforeAll(() => {
    initializeDatabase()
    
    app = express()
    app.use(express.json())
    app.use('/api/labels', labelsRouter)
    
    token = signToken({ userId: `${TEST_PREFIX}user`, email: 'labelstest@test.com', role: 'admin' })
  })

  beforeEach(() => {
    // Clean up in correct order (respect foreign keys) - ONLY our prefixed data
    sqlite.exec(`DELETE FROM task_tags WHERE task_id LIKE '${TEST_PREFIX}%'`)
    sqlite.exec(`DELETE FROM subtasks WHERE task_id LIKE '${TEST_PREFIX}%'`)
    sqlite.exec(`DELETE FROM task_dependencies WHERE task_id LIKE '${TEST_PREFIX}%' OR depends_on_task_id LIKE '${TEST_PREFIX}%'`)
    sqlite.exec(`DELETE FROM task_references WHERE task_id LIKE '${TEST_PREFIX}%'`)
    sqlite.exec(`DELETE FROM tasks WHERE id LIKE '${TEST_PREFIX}%'`)
    sqlite.exec(`DELETE FROM tags WHERE name LIKE '${NAME_PREFIX}%'`)
    
    // Create test tasks with our prefix
    testTaskId = `${TEST_PREFIX}${uuid()}`
    testTaskId2 = `${TEST_PREFIX}${uuid()}`
    
    db.insert(tasks).values({
      id: testTaskId,
      title: `${NAME_PREFIX}Task1`,
      status: 'todo',
      priority: 'medium',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }).run()
    
    db.insert(tasks).values({
      id: testTaskId2,
      title: `${NAME_PREFIX}Task2`,
      status: 'in-progress',
      priority: 'high',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }).run()
  })

  afterAll(() => {
    // Clean up in correct order (respect foreign keys) - ONLY our prefixed data
    sqlite.exec(`DELETE FROM task_tags WHERE task_id LIKE '${TEST_PREFIX}%'`)
    sqlite.exec(`DELETE FROM subtasks WHERE task_id LIKE '${TEST_PREFIX}%'`)
    sqlite.exec(`DELETE FROM task_dependencies WHERE task_id LIKE '${TEST_PREFIX}%' OR depends_on_task_id LIKE '${TEST_PREFIX}%'`)
    sqlite.exec(`DELETE FROM task_references WHERE task_id LIKE '${TEST_PREFIX}%'`)
    sqlite.exec(`DELETE FROM tasks WHERE id LIKE '${TEST_PREFIX}%'`)
    sqlite.exec(`DELETE FROM tags WHERE name LIKE '${NAME_PREFIX}%'`)
  })

  // ====================
  // GET /api/labels
  // ====================
  describe('GET /api/labels', () => {
    it('should return all labels', async () => {
      const res = await request(app)
        .get('/api/labels')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(Array.isArray(res.body)).toBe(true)
    })

    it('should return 401 without auth token', async () => {
      const res = await request(app)
        .get('/api/labels')
      
      expect(res.status).toBe(401)
    })

    it('should return 401 with invalid token', async () => {
      const res = await request(app)
        .get('/api/labels')
        .set('Authorization', 'Bearer invalid-token')
      
      expect(res.status).toBe(401)
    })

    it('should include newly created labels', async () => {
      // Create a label first
      await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}ListLabel` })
      
      const res = await request(app)
        .get('/api/labels')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      const found = res.body.find((l: any) => l.name === `${NAME_PREFIX}ListLabel`)
      expect(found).toBeDefined()
    })
  })

  // ====================
  // POST /api/labels
  // ====================
  describe('POST /api/labels', () => {
    it('should create a new label with name and color', async () => {
      const res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}Label`, color: '#ff0000' })
      
      expect(res.status).toBe(201)
      expect(res.body.name).toBe(`${NAME_PREFIX}Label`)
      expect(res.body.color).toBe('#ff0000')
      expect(res.body.id).toBeDefined()
    })

    it('should use default color if not provided', async () => {
      const res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}DefaultColor` })
      
      expect(res.status).toBe(201)
      expect(res.body.name).toBe(`${NAME_PREFIX}DefaultColor`)
      expect(res.body.color).toBe('#6366f1') // Default indigo
    })

    it('should return 400 if name is missing', async () => {
      const res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ color: '#ff0000' })
      
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('name is required')
    })

    it('should return 400 if name is empty string', async () => {
      const res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: '', color: '#ff0000' })
      
      expect(res.status).toBe(400)
    })

    it('should return 409 for duplicate name', async () => {
      await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}Duplicate` })

      const res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}Duplicate` })
      
      expect(res.status).toBe(409)
      expect(res.body.error).toBe('Label with this name already exists')
    })

    it('should return 401 without auth token', async () => {
      const res = await request(app)
        .post('/api/labels')
        .send({ name: `${NAME_PREFIX}Unauth` })
      
      expect(res.status).toBe(401)
    })
  })

  // ====================
  // PUT /api/labels/:id
  // ====================
  describe('PUT /api/labels/:id', () => {
    it('should update label name', async () => {
      // Create label first
      const createRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}UpdateName`, color: '#ff0000' })
      
      const labelId = createRes.body.id

      const res = await request(app)
        .put(`/api/labels/${labelId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}UpdatedName` })
      
      expect(res.status).toBe(200)
      expect(res.body.name).toBe(`${NAME_PREFIX}UpdatedName`)
      expect(res.body.color).toBe('#ff0000') // Color unchanged
    })

    it('should update label color', async () => {
      const createRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}UpdateColor`, color: '#ff0000' })
      
      const labelId = createRes.body.id

      const res = await request(app)
        .put(`/api/labels/${labelId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ color: '#00ff00' })
      
      expect(res.status).toBe(200)
      expect(res.body.name).toBe(`${NAME_PREFIX}UpdateColor`) // Name unchanged
      expect(res.body.color).toBe('#00ff00')
    })

    it('should update both name and color', async () => {
      const createRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}UpdateBoth`, color: '#ff0000' })
      
      const labelId = createRes.body.id

      const res = await request(app)
        .put(`/api/labels/${labelId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}BothUpdated`, color: '#0000ff' })
      
      expect(res.status).toBe(200)
      expect(res.body.name).toBe(`${NAME_PREFIX}BothUpdated`)
      expect(res.body.color).toBe('#0000ff')
    })

    it('should return 404 for non-existent label', async () => {
      const fakeId = uuid()
      const res = await request(app)
        .put(`/api/labels/${fakeId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}NotFound` })
      
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Label not found')
    })

    it('should return 409 when updating to existing name', async () => {
      // Create two labels
      await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}ExistingName` })
      
      const createRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}ToRename` })
      
      const labelId = createRes.body.id

      const res = await request(app)
        .put(`/api/labels/${labelId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}ExistingName` })
      
      expect(res.status).toBe(409)
      expect(res.body.error).toBe('Label with this name already exists')
    })

    it('should allow keeping same name (no conflict)', async () => {
      const createRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}SameName`, color: '#ff0000' })
      
      const labelId = createRes.body.id

      const res = await request(app)
        .put(`/api/labels/${labelId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}SameName`, color: '#00ff00' })
      
      expect(res.status).toBe(200)
      expect(res.body.name).toBe(`${NAME_PREFIX}SameName`)
      expect(res.body.color).toBe('#00ff00')
    })

    it('should return 401 without auth token', async () => {
      const res = await request(app)
        .put('/api/labels/some-id')
        .send({ name: `${NAME_PREFIX}Unauth` })
      
      expect(res.status).toBe(401)
    })
  })

  // ====================
  // DELETE /api/labels/:id
  // ====================
  describe('DELETE /api/labels/:id', () => {
    it('should delete a label', async () => {
      const labelRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}DeleteLabel` })
      
      const labelId = labelRes.body.id

      const res = await request(app)
        .delete(`/api/labels/${labelId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.success).toBe(true)
      
      // Verify it's gone
      const getRes = await request(app)
        .get('/api/labels')
        .set('Authorization', `Bearer ${token}`)
      
      const found = getRes.body.find((l: any) => l.id === labelId)
      expect(found).toBeUndefined()
    })

    it('should return 404 for non-existent label', async () => {
      const fakeId = uuid()
      const res = await request(app)
        .delete(`/api/labels/${fakeId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Label not found')
    })

    it('should delete label and remove task associations', async () => {
      // Create label
      const labelRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}DeleteCascade` })
      
      const labelId = labelRes.body.id

      // Add to task
      await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId })

      // Delete label
      const res = await request(app)
        .delete(`/api/labels/${labelId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      
      // Verify task no longer has the label
      const taskLabelsRes = await request(app)
        .get(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
      
      const found = taskLabelsRes.body.find((l: any) => l.id === labelId)
      expect(found).toBeUndefined()
    })

    it('should return 401 without auth token', async () => {
      const res = await request(app)
        .delete('/api/labels/some-id')
      
      expect(res.status).toBe(401)
    })
  })

  // ====================
  // GET /api/labels/task/:taskId
  // ====================
  describe('GET /api/labels/task/:taskId', () => {
    it('should return empty array for task with no labels', async () => {
      const res = await request(app)
        .get(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body).toEqual([])
    })

    it('should return labels for a task', async () => {
      // Create label
      const labelRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}GetTaskLabel`, color: '#123456' })
      
      const labelId = labelRes.body.id

      // Add to task
      await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId })

      // Get task labels
      const res = await request(app)
        .get(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(1)
      expect(res.body[0].id).toBe(labelId)
      expect(res.body[0].name).toBe(`${NAME_PREFIX}GetTaskLabel`)
      expect(res.body[0].color).toBe('#123456')
    })

    it('should return multiple labels for a task', async () => {
      // Create two labels
      const label1Res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}MultiLabel1` })
      
      const label2Res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}MultiLabel2` })
      
      // Add both to task
      await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId: label1Res.body.id })

      await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId: label2Res.body.id })

      const res = await request(app)
        .get(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(2)
    })

    it('should return empty for non-existent task', async () => {
      const fakeTaskId = uuid()
      const res = await request(app)
        .get(`/api/labels/task/${fakeTaskId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body).toEqual([])
    })

    it('should return 401 without auth token', async () => {
      const res = await request(app)
        .get(`/api/labels/task/${testTaskId}`)
      
      expect(res.status).toBe(401)
    })
  })

  // ====================
  // POST /api/labels/task/:taskId
  // ====================
  describe('POST /api/labels/task/:taskId', () => {
    it('should add label to task', async () => {
      // Create label
      const labelRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}TaskLabel` })
      
      const labelId = labelRes.body.id

      // Add to task
      const res = await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId })
      
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(1)
      expect(res.body[0].name).toBe(`${NAME_PREFIX}TaskLabel`)
    })

    it('should return 400 if labelId is missing', async () => {
      const res = await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({})
      
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('labelId is required')
    })

    it('should return 404 if task does not exist', async () => {
      // Create label
      const labelRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}OrphanLabel` })
      
      const fakeTaskId = uuid()
      const res = await request(app)
        .post(`/api/labels/task/${fakeTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId: labelRes.body.id })
      
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Task not found')
    })

    it('should return 404 if label does not exist', async () => {
      const fakeLabelId = uuid()
      const res = await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId: fakeLabelId })
      
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Label not found')
    })

    it('should return 409 if label already added to task', async () => {
      // Create label
      const labelRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}DuplicateTaskLabel` })
      
      const labelId = labelRes.body.id

      // Add to task once
      await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId })

      // Try to add again
      const res = await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId })
      
      expect(res.status).toBe(409)
      expect(res.body.error).toBe('Label already added to task')
    })

    it('should allow same label on different tasks', async () => {
      // Create label
      const labelRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}SharedLabel` })
      
      const labelId = labelRes.body.id

      // Add to first task
      const res1 = await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId })
      
      expect(res1.status).toBe(200)

      // Add to second task
      const res2 = await request(app)
        .post(`/api/labels/task/${testTaskId2}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId })
      
      expect(res2.status).toBe(200)
    })

    it('should return 401 without auth token', async () => {
      const res = await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .send({ labelId: 'some-id' })
      
      expect(res.status).toBe(401)
    })
  })

  // ====================
  // DELETE /api/labels/task/:taskId/:labelId
  // ====================
  describe('DELETE /api/labels/task/:taskId/:labelId', () => {
    it('should remove label from task', async () => {
      // Create label
      const labelRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}RemoveLabel` })
      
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

    it('should return 404 if label not associated with task', async () => {
      // Create label but don't add to task
      const labelRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}UnassociatedLabel` })
      
      const labelId = labelRes.body.id

      const res = await request(app)
        .delete(`/api/labels/task/${testTaskId}/${labelId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Label not associated with task')
    })

    it('should only remove specified label, keeping others', async () => {
      // Create two labels
      const label1Res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}KeepLabel` })
      
      const label2Res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}DeleteLabel2` })
      
      // Add both to task
      await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId: label1Res.body.id })

      await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId: label2Res.body.id })

      // Remove second label
      const res = await request(app)
        .delete(`/api/labels/task/${testTaskId}/${label2Res.body.id}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(1)
      expect(res.body[0].id).toBe(label1Res.body.id)
    })

    it('should not affect other tasks when removing label', async () => {
      // Create label
      const labelRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}MultiTaskRemoval` })
      
      const labelId = labelRes.body.id

      // Add to both tasks
      await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId })

      await request(app)
        .post(`/api/labels/task/${testTaskId2}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId })

      // Remove from first task only
      await request(app)
        .delete(`/api/labels/task/${testTaskId}/${labelId}`)
        .set('Authorization', `Bearer ${token}`)

      // Verify second task still has it
      const res = await request(app)
        .get(`/api/labels/task/${testTaskId2}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.body).toHaveLength(1)
      expect(res.body[0].id).toBe(labelId)
    })

    it('should return 401 without auth token', async () => {
      const res = await request(app)
        .delete(`/api/labels/task/${testTaskId}/some-label`)
      
      expect(res.status).toBe(401)
    })
  })

  // ====================
  // PUT /api/labels/task/:taskId
  // ====================
  describe('PUT /api/labels/task/:taskId', () => {
    it('should set labels for a task (replace all)', async () => {
      // Create labels
      const label1Res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}SetLabel1` })
      
      const label2Res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}SetLabel2` })

      // Set labels
      const res = await request(app)
        .put(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelIds: [label1Res.body.id, label2Res.body.id] })
      
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(2)
    })

    it('should replace existing labels', async () => {
      // Create labels
      const label1Res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}OldLabel` })
      
      const label2Res = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}NewLabel` })

      // Add first label
      await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId: label1Res.body.id })

      // Replace with second label
      const res = await request(app)
        .put(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelIds: [label2Res.body.id] })
      
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(1)
      expect(res.body[0].id).toBe(label2Res.body.id)
    })

    it('should clear all labels with empty array', async () => {
      // Create label and add to task
      const labelRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}ClearLabel` })
      
      await request(app)
        .post(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelId: labelRes.body.id })

      // Clear all labels
      const res = await request(app)
        .put(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelIds: [] })
      
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(0)
    })

    it('should skip non-existent label IDs silently', async () => {
      // Create one valid label
      const labelRes = await request(app)
        .post('/api/labels')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: `${NAME_PREFIX}ValidLabel` })
      
      const fakeId = uuid()

      // Set with one valid and one fake ID
      const res = await request(app)
        .put(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelIds: [labelRes.body.id, fakeId] })
      
      expect(res.status).toBe(200)
      expect(res.body).toHaveLength(1)
      expect(res.body[0].id).toBe(labelRes.body.id)
    })

    it('should return 400 if labelIds is not an array', async () => {
      const res = await request(app)
        .put(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelIds: 'not-an-array' })
      
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('labelIds array required')
    })

    it('should return 400 if labelIds is missing', async () => {
      const res = await request(app)
        .put(`/api/labels/task/${testTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({})
      
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('labelIds array required')
    })

    it('should return 404 if task does not exist', async () => {
      const fakeTaskId = uuid()
      const res = await request(app)
        .put(`/api/labels/task/${fakeTaskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ labelIds: [] })
      
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Task not found')
    })

    it('should return 401 without auth token', async () => {
      const res = await request(app)
        .put(`/api/labels/task/${testTaskId}`)
        .send({ labelIds: [] })
      
      expect(res.status).toBe(401)
    })
  })
})
