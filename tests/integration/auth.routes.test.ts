import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import express from 'express'
import { initializeDatabase, db } from '../../server/db/index.js'
import { users } from '../../server/db/schema.js'
import authRoutes from '../../server/routes/auth.js'
import bcrypt from 'bcryptjs'
import { v4 as uuidv4 } from 'uuid'
import { eq } from 'drizzle-orm'

describe('Auth Routes', () => {
  let app: express.Application
  let testUserId: string

  beforeAll(async () => {
    // Initialize test database
    initializeDatabase()

    // Delete existing test user if exists
    try {
      db.delete(users).where(eq(users.email, 'test@example.com')).run()
    } catch (e) {
      // Ignore errors
    }

    // Create test user
    testUserId = uuidv4()
    const passwordHash = await bcrypt.hash('testpassword', 10)
    
    db.insert(users).values({
      id: testUserId,
      email: 'test@example.com',
      passwordHash,
      name: 'Test User',
      role: 'user',
    }).run()

    // Setup express app
    app = express()
    app.use(express.json())
    app.use('/api/auth', authRoutes)
  })

  afterAll(() => {
    // Clean up test user
    try {
      db.delete(users).where(eq(users.id, testUserId)).run()
    } catch (e) {
      // Ignore cleanup errors
    }
  })

  describe('POST /api/auth/login', () => {
    it('should return token and user on successful login', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'testpassword',
        })
        .expect(200)

      expect(response.body).toHaveProperty('token')
      expect(response.body).toHaveProperty('user')
      expect(response.body.user.email).toBe('test@example.com')
      expect(response.body.user.name).toBe('Test User')
      expect(response.body.user).not.toHaveProperty('passwordHash')
    })

    it('should return 401 on invalid email', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'wrong@example.com',
          password: 'testpassword',
        })
        .expect(401)

      expect(response.body.error).toBe('Invalid credentials')
    })

    it('should return 401 on invalid password', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'wrongpassword',
        })
        .expect(401)

      expect(response.body.error).toBe('Invalid credentials')
    })

    it('should return 400 on missing email', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          password: 'testpassword',
        })
        .expect(400)

      expect(response.body.error).toBe('Email and password required')
    })

    it('should return 400 on missing password', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
        })
        .expect(400)

      expect(response.body.error).toBe('Email and password required')
    })
  })

  describe('GET /api/auth/me', () => {
    let authToken: string

    beforeAll(async () => {
      // Get auth token
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'testpassword',
        })
      authToken = response.body.token
    })

    it('should return current user when authenticated', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.email).toBe('test@example.com')
      expect(response.body.name).toBe('Test User')
      expect(response.body).not.toHaveProperty('passwordHash')
    })

    it('should return 401 without token', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .expect(401)

      expect(response.body.error).toBe('No token provided')
    })

    it('should return 401 with invalid token', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalidtoken')
        .expect(401)

      expect(response.body.error).toBe('Invalid or expired token')
    })
  })

  describe('POST /api/auth/change-password', () => {
    let authToken: string

    beforeAll(async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'testpassword',
        })
      authToken = response.body.token
    })

    it('should change password successfully', async () => {
      const response = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          currentPassword: 'testpassword',
          newPassword: 'newpassword123',
        })
        .expect(200)

      expect(response.body.message).toBe('Password updated successfully')

      // Verify can login with new password
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'newpassword123',
        })
        .expect(200)

      expect(loginResponse.body).toHaveProperty('token')

      // Reset password for other tests
      await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${loginResponse.body.token}`)
        .send({
          currentPassword: 'newpassword123',
          newPassword: 'testpassword',
        })
    })

    it('should return 401 with wrong current password', async () => {
      const response = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          currentPassword: 'wrongpassword',
          newPassword: 'newpassword123',
        })
        .expect(401)

      expect(response.body.error).toBe('Current password is incorrect')
    })

    it('should return 400 with missing fields', async () => {
      const response = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          currentPassword: 'testpassword',
        })
        .expect(400)

      expect(response.body.error).toBe('Current and new password required')
    })

    it('should return 400 with missing currentPassword', async () => {
      const response = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          newPassword: 'newpassword',
        })
        .expect(400)

      expect(response.body.error).toBe('Current and new password required')
    })

    it('should require authentication', async () => {
      const response = await request(app)
        .post('/api/auth/change-password')
        .send({
          currentPassword: 'old',
          newPassword: 'new',
        })
        .expect(401)

      expect(response.body.error).toBe('No token provided')
    })
  })
})
