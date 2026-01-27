import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import express from 'express'
import { db, initializeDatabase, sqlite } from '../../server/db/index.js'
import { knowledgeBase, projects } from '../../server/db/schema.js'
import knowledgeRouter from '../../server/routes/knowledge.js'
import { signToken } from '../../server/utils/jwt.js'
import { v4 as uuid } from 'uuid'
import { eq } from 'drizzle-orm'

// Unique prefix for this test file to avoid conflicts with other integration tests
const TEST_PREFIX = 'knowledge-test-'
const TITLE_PREFIX = '[KnowledgeTest] '

describe('Knowledge Base Routes', () => {
  let app: express.Express
  let token: string
  let testProjectId: string

  beforeAll(() => {
    initializeDatabase()
    
    app = express()
    app.use(express.json())
    app.use('/api/knowledge', knowledgeRouter)
    
    token = signToken({ userId: `${TEST_PREFIX}user`, email: 'knowledgetest@test.com', role: 'admin' })
  })

  beforeEach(() => {
    // Clean up - ONLY our prefixed data
    sqlite.exec(`DELETE FROM knowledge_base WHERE title LIKE '${TITLE_PREFIX}%'`)
    sqlite.exec(`DELETE FROM projects WHERE id LIKE '${TEST_PREFIX}%'`)
    
    testProjectId = `${TEST_PREFIX}${uuid()}`
    db.insert(projects).values({
      id: testProjectId,
      name: `${TITLE_PREFIX}Project`,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }).run()
  })

  afterAll(() => {
    sqlite.exec(`DELETE FROM knowledge_base WHERE title LIKE '${TITLE_PREFIX}%'`)
    sqlite.exec(`DELETE FROM projects WHERE id LIKE '${TEST_PREFIX}%'`)
  })

  describe('Authentication', () => {
    it('should return 401 without auth token', async () => {
      const res = await request(app).get('/api/knowledge')
      expect(res.status).toBe(401)
    })

    it('should return 401 with invalid token', async () => {
      const res = await request(app)
        .get('/api/knowledge')
        .set('Authorization', 'Bearer invalid-token')
      expect(res.status).toBe(401)
    })
  })

  describe('GET /api/knowledge', () => {
    it('should return all knowledge entries', async () => {
      const res = await request(app)
        .get('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(Array.isArray(res.body)).toBe(true)
    })

    it('should filter by projectId', async () => {
      // Create entry with project
      await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}ProjectEntry`,
          content: 'Content',
          projectId: testProjectId,
        })

      const res = await request(app)
        .get(`/api/knowledge?projectId=${testProjectId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.every((e: any) => e.projectId === testProjectId)).toBe(true)
    })

    it('should filter by projectId=global for entries without project', async () => {
      // Create global entry (no project)
      await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}GlobalEntry`,
          content: 'Global content',
        })

      // Create project-specific entry
      await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}ProjectSpecific`,
          content: 'Project content',
          projectId: testProjectId,
        })

      const res = await request(app)
        .get('/api/knowledge?projectId=global')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.every((e: any) => !e.projectId)).toBe(true)
      expect(res.body.some((e: any) => e.title === `${TITLE_PREFIX}GlobalEntry`)).toBe(true)
    })

    it('should filter by category', async () => {
      // Create entries with different categories
      await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}ArchitectureEntry`,
          content: 'Architecture content',
          category: 'architecture',
        })

      await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}DecisionsEntry`,
          content: 'Decisions content',
          category: 'decisions',
        })

      const res = await request(app)
        .get('/api/knowledge?category=architecture')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.every((e: any) => e.category === 'architecture')).toBe(true)
    })

    it('should search by title', async () => {
      await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}SearchableEntry`,
          content: 'Unique content here',
        })

      const res = await request(app)
        .get(`/api/knowledge?search=${TITLE_PREFIX}Searchable`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.some((e: any) => e.title === `${TITLE_PREFIX}SearchableEntry`)).toBe(true)
    })

    it('should search by content', async () => {
      await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}Entry`,
          content: 'KnowledgeTestUniqueContent123',
        })

      const res = await request(app)
        .get('/api/knowledge?search=KnowledgeTestUniqueContent123')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.some((e: any) => e.content === 'KnowledgeTestUniqueContent123')).toBe(true)
    })

    it('should search by tags', async () => {
      await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}TaggedEntry`,
          content: 'Some content',
          tags: 'knowledgetestuniquetag123,anothertag',
        })

      const res = await request(app)
        .get('/api/knowledge?search=knowledgetestuniquetag123')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.some((e: any) => e.title === `${TITLE_PREFIX}TaggedEntry`)).toBe(true)
    })

    it('should include project info in response', async () => {
      await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}WithProject`,
          content: 'Content',
          projectId: testProjectId,
        })

      const res = await request(app)
        .get('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      const entry = res.body.find((e: any) => e.title === `${TITLE_PREFIX}WithProject`)
      expect(entry).toBeDefined()
      expect(entry.project).toBeDefined()
      expect(entry.project.id).toBe(testProjectId)
    })

    it('should return null project for global entries', async () => {
      await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}WithoutProject`,
          content: 'Content',
        })

      const res = await request(app)
        .get('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      const entry = res.body.find((e: any) => e.title === `${TITLE_PREFIX}WithoutProject`)
      expect(entry).toBeDefined()
      expect(entry.project).toBeNull()
    })
  })

  describe('GET /api/knowledge/:id', () => {
    it('should return a single knowledge entry', async () => {
      const createRes = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}SingleEntry`,
          content: 'Single entry content',
          category: 'reference',
        })
      
      const entryId = createRes.body.id

      const res = await request(app)
        .get(`/api/knowledge/${entryId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.id).toBe(entryId)
      expect(res.body.title).toBe(`${TITLE_PREFIX}SingleEntry`)
      expect(res.body.content).toBe('Single entry content')
    })

    it('should return 404 for non-existent entry', async () => {
      const res = await request(app)
        .get('/api/knowledge/non-existent-id')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Knowledge base entry not found')
    })

    it('should include project info for project-specific entry', async () => {
      const createRes = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}SingleWithProject`,
          content: 'Content',
          projectId: testProjectId,
        })
      
      const entryId = createRes.body.id

      const res = await request(app)
        .get(`/api/knowledge/${entryId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.project).toBeDefined()
      expect(res.body.project.id).toBe(testProjectId)
    })

    it('should return null project for global entry', async () => {
      const createRes = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}SingleGlobal`,
          content: 'Content',
        })
      
      const entryId = createRes.body.id

      const res = await request(app)
        .get(`/api/knowledge/${entryId}`)
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(res.body.project).toBeNull()
    })
  })

  describe('POST /api/knowledge', () => {
    it('should create a new knowledge entry', async () => {
      const res = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}Entry`,
          content: '# Test Content\n\nSome markdown',
          category: 'architecture',
          tags: ['test', 'example'],
        })
      
      expect(res.status).toBe(201)
      expect(res.body.title).toBe(`${TITLE_PREFIX}Entry`)
      expect(res.body.category).toBe('architecture')
      expect(res.body.tags).toBe('["test","example"]')
    })

    it('should create entry with default category if not provided', async () => {
      const res = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}DefaultCategory`,
          content: 'Content without category',
        })
      
      expect(res.status).toBe(201)
      expect(res.body.category).toBe('general')
    })

    it('should create entry with projectId', async () => {
      const res = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}WithProjectCreate`,
          content: 'Project-specific content',
          projectId: testProjectId,
        })
      
      expect(res.status).toBe(201)
      expect(res.body.projectId).toBe(testProjectId)
    })

    it('should return 404 for non-existent projectId', async () => {
      const res = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}InvalidProject`,
          content: 'Content',
          projectId: 'non-existent-project-id',
        })
      
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Project not found')
    })

    it('should return 400 if title missing', async () => {
      const res = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ content: 'Missing title' })
      
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('title and content are required')
    })

    it('should return 400 if content missing', async () => {
      const res = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: `${TITLE_PREFIX}MissingContent` })
      
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('title and content are required')
    })

    it('should handle tags as string', async () => {
      const res = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}StringTags`,
          content: 'Content',
          tags: 'tag1,tag2,tag3',
        })
      
      expect(res.status).toBe(201)
      expect(res.body.tags).toBe('tag1,tag2,tag3')
    })
  })

  describe('PUT /api/knowledge/:id', () => {
    it('should update a knowledge entry', async () => {
      const createRes = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}UpdateEntry`,
          content: 'Original content',
        })
      
      const entryId = createRes.body.id

      const res = await request(app)
        .put(`/api/knowledge/${entryId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}UpdatedEntry`,
          content: 'Updated content',
        })
      
      expect(res.status).toBe(200)
      expect(res.body.title).toBe(`${TITLE_PREFIX}UpdatedEntry`)
      expect(res.body.content).toBe('Updated content')
    })

    it('should return 404 for non-existent entry', async () => {
      const res = await request(app)
        .put('/api/knowledge/non-existent-id')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}Update`,
          content: 'Content',
        })
      
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Knowledge base entry not found')
    })

    it('should update projectId', async () => {
      const createRes = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}UpdateProjectId`,
          content: 'Content',
        })
      
      const entryId = createRes.body.id

      const res = await request(app)
        .put(`/api/knowledge/${entryId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          projectId: testProjectId,
        })
      
      expect(res.status).toBe(200)
      expect(res.body.projectId).toBe(testProjectId)
    })

    it('should clear projectId when set to empty string', async () => {
      const createRes = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}ClearProjectId`,
          content: 'Content',
          projectId: testProjectId,
        })
      
      const entryId = createRes.body.id

      const res = await request(app)
        .put(`/api/knowledge/${entryId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          projectId: '',
        })
      
      expect(res.status).toBe(200)
      expect(res.body.projectId).toBeNull()
    })

    it('should return 404 for non-existent projectId', async () => {
      const createRes = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}UpdateInvalidProject`,
          content: 'Content',
        })
      
      const entryId = createRes.body.id

      const res = await request(app)
        .put(`/api/knowledge/${entryId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          projectId: 'non-existent-project-id',
        })
      
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Project not found')
    })

    it('should update category', async () => {
      const createRes = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}UpdateCategory`,
          content: 'Content',
          category: 'general',
        })
      
      const entryId = createRes.body.id

      const res = await request(app)
        .put(`/api/knowledge/${entryId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          category: 'architecture',
        })
      
      expect(res.status).toBe(200)
      expect(res.body.category).toBe('architecture')
    })

    it('should update tags as array', async () => {
      const createRes = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}UpdateTagsArray`,
          content: 'Content',
        })
      
      const entryId = createRes.body.id

      const res = await request(app)
        .put(`/api/knowledge/${entryId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          tags: ['newtag1', 'newtag2'],
        })
      
      expect(res.status).toBe(200)
      expect(res.body.tags).toBe('["newtag1","newtag2"]')
    })

    it('should update tags as string', async () => {
      const createRes = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}UpdateTagsString`,
          content: 'Content',
        })
      
      const entryId = createRes.body.id

      const res = await request(app)
        .put(`/api/knowledge/${entryId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          tags: 'string,tags,here',
        })
      
      expect(res.status).toBe(200)
      expect(res.body.tags).toBe('string,tags,here')
    })

    it('should only update provided fields', async () => {
      const createRes = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}PartialUpdate`,
          content: 'Original content',
          category: 'general',
        })
      
      const entryId = createRes.body.id

      const res = await request(app)
        .put(`/api/knowledge/${entryId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}PartialUpdateChanged`,
        })
      
      expect(res.status).toBe(200)
      expect(res.body.title).toBe(`${TITLE_PREFIX}PartialUpdateChanged`)
      expect(res.body.content).toBe('Original content')
      expect(res.body.category).toBe('general')
    })
  })

  describe('DELETE /api/knowledge/:id', () => {
    it('should delete a knowledge entry', async () => {
      const createRes = await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}DeleteEntry`,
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

    it('should return 404 for non-existent entry', async () => {
      const res = await request(app)
        .delete('/api/knowledge/non-existent-id')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(404)
      expect(res.body.error).toBe('Knowledge base entry not found')
    })
  })

  describe('GET /api/knowledge/meta/categories', () => {
    it('should return unique categories from entries', async () => {
      // Create entries with different categories
      await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}Category1`,
          content: 'Content',
          category: 'architecture',
        })

      await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}Category2`,
          content: 'Content',
          category: 'decisions',
        })

      await request(app)
        .post('/api/knowledge')
        .set('Authorization', `Bearer ${token}`)
        .send({ 
          title: `${TITLE_PREFIX}Category3`,
          content: 'Content',
          category: 'architecture', // duplicate
        })

      const res = await request(app)
        .get('/api/knowledge/meta/categories')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      expect(Array.isArray(res.body)).toBe(true)
      expect(res.body.includes('architecture')).toBe(true)
      expect(res.body.includes('decisions')).toBe(true)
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
      expect(res.body.some((c: any) => c.value === 'decisions')).toBe(true)
      expect(res.body.some((c: any) => c.value === 'how-to')).toBe(true)
      expect(res.body.some((c: any) => c.value === 'reference')).toBe(true)
      expect(res.body.some((c: any) => c.value === 'troubleshooting')).toBe(true)
      expect(res.body.some((c: any) => c.value === 'best-practices')).toBe(true)
      expect(res.body.some((c: any) => c.value === 'general')).toBe(true)
    })

    it('should return options with label and description', async () => {
      const res = await request(app)
        .get('/api/knowledge/meta/category-options')
        .set('Authorization', `Bearer ${token}`)
      
      expect(res.status).toBe(200)
      const architectureOption = res.body.find((c: any) => c.value === 'architecture')
      expect(architectureOption.label).toBe('Architecture')
      expect(architectureOption.description).toBe('System design and structure')
    })
  })
})
