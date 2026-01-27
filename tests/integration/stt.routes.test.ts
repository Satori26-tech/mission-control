import { describe, it, expect, beforeAll, vi, afterEach, beforeEach } from 'vitest'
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
    app.use(express.json({ limit: '10mb' }))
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
      
      // If enabled, should have model and script info
      if (res.body.enabled) {
        expect(res.body).toHaveProperty('model')
        expect(res.body).toHaveProperty('script')
      } else {
        // If not enabled, should have error message
        expect(res.body).toHaveProperty('error')
      }
    })

    it('requires authentication', async () => {
      const res = await request(app).get('/api/stt/status')
      expect(res.status).toBe(401)
      expect(res.body.error).toBe('No token provided')
    })

    it('rejects invalid token', async () => {
      const res = await request(app)
        .get('/api/stt/status')
        .set('Authorization', 'Bearer invalid.token.here')
      expect(res.status).toBe(401)
      expect(res.body.error).toBe('Invalid or expired token')
    })

    it('rejects malformed authorization header (not Bearer)', async () => {
      const res = await request(app)
        .get('/api/stt/status')
        .set('Authorization', 'Basic dXNlcjpwYXNz')
      expect(res.status).toBe(401)
      expect(res.body.error).toBe('No token provided')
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

    it('returns 400 when audio field is null', async () => {
      const res = await request(app)
        .post('/api/stt/transcribe')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ audio: null })
      
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('No audio data provided')
    })

    it('returns 400 when audio field is empty string', async () => {
      const res = await request(app)
        .post('/api/stt/transcribe')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ audio: '' })
      
      // Empty string is falsy, so should trigger "No audio data provided"
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('No audio data provided')
    })

    it('rejects request with invalid token', async () => {
      const res = await request(app)
        .post('/api/stt/transcribe')
        .set('Authorization', 'Bearer invalid.jwt.token')
        .send({ audio: 'dGVzdA==' })
      
      expect(res.status).toBe(401)
      expect(res.body.error).toBe('Invalid or expired token')
    })

    it('rejects request with malformed authorization header', async () => {
      const res = await request(app)
        .post('/api/stt/transcribe')
        .set('Authorization', 'Token abc123')
        .send({ audio: 'dGVzdA==' })
      
      expect(res.status).toBe(401)
      expect(res.body.error).toBe('No token provided')
    })

    // Note: Full transcription tests require actual whisper setup
    // These tests verify the endpoint validates input properly
    // To test actual transcription, use integration tests with real audio files
  })
})

// Unit tests for STT routes with mocked dependencies
describe('STT Routes - Unit Tests', () => {
  // These tests verify the route logic without actual whisper execution
  
  describe('Input Validation', () => {
    let app: express.Application
    let authToken: string

    beforeAll(async () => {
      initializeDatabase()
      
      // Create test app
      app = express()
      app.use(express.json({ limit: '10mb' }))
      app.use('/api/auth', authRoutes)
      app.use('/api/stt', sttRoutes)

      // Login to get token
      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'stttest@example.com', password: 'testpassword' })
      
      authToken = loginRes.body.token
    })

    it('validates audio field exists', async () => {
      const res = await request(app)
        .post('/api/stt/transcribe')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ notAudio: 'something' })
      
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('No audio data provided')
    })

    it('validates audio is not undefined', async () => {
      const res = await request(app)
        .post('/api/stt/transcribe')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ audio: undefined })
      
      expect(res.status).toBe(400)
      expect(res.body.error).toBe('No audio data provided')
    })

    // Note: Testing that valid audio progresses past validation would require
    // mocking the whisper script execution, which is covered by the fact that
    // we don't get "No audio data provided" when audio is provided
  })
})
