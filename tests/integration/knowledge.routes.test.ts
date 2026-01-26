import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import express from 'express'
import { db, initializeDatabase, sqlite } from '../../server/db/index.js'
import { knowledgeBase, projects } from '../../server/db/schema.js'
import knowledgeRouter from '../../server/routes/knowledge.js'
import { signToken } from '../../server/utils/jwt.js'
import { v4 as uuid } from 'uuid'
import { eq } from 'drizzle-orm'

describe('Knowledge Base Routes', () => {
  let app: express.Express
  let token: string
  let testProjectId: string

  beforeAll(() => {
    initializeDatabase()
    
    app = express()
    app.use(express.json())
    app.use('/api/knowledge', knowledgeRouter)
    
    token = signToken({ userId: 'test-user', email: 'test@test.com', role: 'admin' })
  })

  beforeEach(() => {
    // Clean up
    sqlite.exec("DELETE FROM knowledge_base WHERE title LIKE 'Test%'")
    sqlite.exec("DELETE FROM projects WHERE id LIKE 'test-%'")
    
    testProjectId = `test-${uuid()}`
    db.insert(projects).values({
      id: testProjectId,
      name: 'Test Project',
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }).run()
  })

  afterAll(() => {
    sqlite.exec("DELETE FROM knowledge_base WHERE title LIKE 'Test%'")
    sqlite.exec("DELETE FROM projects WHERE id LIKE 'test-%'")
  })

  describe('GET /api/knowledge', () => {
    it('should return all knowledge entries', async () => {
      const res = await request(app)
        .get('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(Array.isArray(res.body)).toBe(true)
    })

    it('should filter by project', async () => {
      // Create entry
      await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: 'Test Project Entry',
          content: 'Content',
          projectId: testProjectId,
        })

      const res = await request(app)
        .get(`/api/knowledge?projectId=${testProjectId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.every((e: any) => e.projectId === testProjectId)).toBe(true)
    })

    it('should search by title and content', async () => {
      await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: 'Test Searchable Entry',
          content: 'Unique content here',
        })

      const res = await request(app)
        .get('/api/knowledge?search=Searchable')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.some((e: any) => e.title === 'Test Searchable Entry')).toBe(true)
    })
  })

  describe('POST /api/knowledge', () => {
    it('should create a new knowledge entry', async () => {
      const res = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: 'Test Entry',
          content: '# Test Content\n\nSome markdown',
          category: 'architecture',
          tags: ['test', 'example'],
        })
      
      expect(res.status).toBe(201)
      expect(res.body.title).toBe('Test Entry')
      expect(res.body.category).toBe('architecture')
    })

    it('should return 400 if title or content missing', async () => {
      const res = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Missing Content' })
      
      expect(res.status).toBe(400)
    })
  })

  describe('PUT /api/knowledge/:id', () => {
    it('should update a knowledge entry', async () => {
      const createRes = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: 'Test Update Entry',
          content: 'Original content',
        })
      
      const entryId = createRes.body.id

      const res = await request(app)
        .put(`/api/knowledge/${entryId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: 'Test Updated Entry',
          content: 'Updated content',
        })
      
      expect(res.status).toBe(200)
      expect(res.body.title).toBe('Test Updated Entry')
      expect(res.body.content).toBe('Updated content')
    })
  })

  describe('DELETE /api/knowledge/:id', () => {
    it('should delete a knowledge entry', async () => {
      const createRes = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: 'Test Delete Entry',
          content: 'To be deleted',
        })
      
      const entryId = createRes.body.id

      const res = await request(app)
        .delete(`/api/knowledge/${entryId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.success).toBe(true)

      // Verify deleted
      const entry = db.select().from(knowledgeBase).where(eq(knowledgeBase.id, entryId)).get()
      expect(entry).toBeUndefined()
    })
  })

  describe('GET /api/knowledge/meta/category-options', () => {
    it('should return category options', async () => {
      const res = await request(app)
        .get('/api/knowledge/meta/category-options')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(Array.isArray(res.body)).toBe(true)
      expect(res.body.some((c: any) => c.value === 'architecture')).toBe(true)
    })
  })
})
