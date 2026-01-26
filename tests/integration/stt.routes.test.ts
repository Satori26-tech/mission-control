import { describe, it, expect, beforeAll } from 'vitest'
import request from 'supertest'
import express from 'express'
import { initializeDatabase, db } from '../../server/db/index.js'
import { users } from '../../server/db/schema.js'
import authRoutes from '../../server/routes/auth.js'
import sttRoutes from '../../server/routes/stt.js'
import bcrypt from 'bcryptjs'
import { v4 as uuidv4 } from 'uuid'
import { eq } from 'drizzle-orm'

describe('STT Routes', () => {
  let app: express.Application
  let authToken: string
  let testUserId: string

  beforeAll(async () => {
    initializeDatabase()

    // Clean up test user
    try {
      db.delete(users).where(eq(users.email, 'stttest@example.com')).run()
    } catch (e) {}

    // Create test user
    testUserId = uuidv4()
    const passwordHash = await bcrypt.hash('testpassword', 10)
    db.insert(users).values({
      id: testUserId,
      email: 'stttest@example.com',
      passwordHash,
      name: 'STT Test User',
      role: 'user',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }).run()

    // Create test app
    app = express()
    app.use(express.json())
    app.use('/api/auth', authRoutes)
    app.use('/api/stt', sttRoutes)

    // Get auth token
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'stttest@example.com', password: 'testpassword' })
    
    authToken = loginRes.body.token
  })

  describe('GET /api/stt/status', () => {
    it('returns STT availability status', async () => {
      const res = await request(app)
        .get('/api/stt/status')
        .set('Authorization', `Bearer ${authToken}`)
      
      expect(res.status).toBe(200)
      expect(res.body).toHaveProperty('enabled')
      expect(typeof res.body.enabled).toBe('boolean')
      
      if (res.body.enabled) {
        expect(res.body).toHaveProperty('model')
        expect(res.body).toHaveProperty('script')
      }
    })

    it('requires authentication', async () => {
      const res = await request(app).get('/api/stt/status')
      expect(res.status).toBe(401)
    })
  })

  describe('POST /api/stt/transcribe', () => {
    it('requires authentication', async () => {
      const res = await request(app)
        .post('/api/stt/transcribe')
        .send({ audio: 'dGVzdA==' })
      
      expect(res.status).toBe(401)
    })

    it('returns 400 when no audio data provided', async () => {
      const res = await request(app)
        .post('/api/stt/transcribe')
        .set('Authorization', `Bearer ${authToken}`)
        .send({})
      
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('No audio data provided')
    })

    // Note: Full transcription test requires actual audio file and whisper
    // This test verifies the endpoint validates input properly
  })
})
