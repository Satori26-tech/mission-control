import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { Request, Response, NextFunction } from 'express'
import { authMiddleware, optionalAuth, AuthRequest } from '../../server/middleware/auth.js'

// Mock the jwt utils
vi.mock('../../server/utils/jwt.js', () => ({
  verifyToken: vi.fn(),
}))

import { verifyToken } from '../../server/utils/jwt.js'

const mockVerifyToken = vi.mocked(verifyToken)

describe('Auth Middleware', () => {
  let mockReq: Partial<AuthRequest>
  let mockRes: Partial<Response>
  let mockNext: NextFunction
  let jsonMock: ReturnType<typeof vi.fn>
  let statusMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    mockReq = {
      headers: {},
    }
    
    jsonMock = vi.fn()
    statusMock = vi.fn().mockReturnValue({ json: jsonMock })
    
    mockRes = {
      status: statusMock,
      json: jsonMock,
    }
    
    mockNext = vi.fn()
    
    // Reset mocks
    vi.clearAllMocks()
  })

  describe('authMiddleware', () => {
    it('returns 401 when Authorization header is missing', () => {
      mockReq.headers = {}
      
      authMiddleware(mockReq as AuthRequest, mockRes as Response, mockNext)
      
      expect(statusMock).toHaveBeenCalledWith(401)
      expect(jsonMock).toHaveBeenCalledWith({ error: 'No token provided' })
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('returns 401 when Authorization header is empty', () => {
      mockReq.headers = { authorization: '' }
      
      authMiddleware(mockReq as AuthRequest, mockRes as Response, mockNext)
      
      expect(statusMock).toHaveBeenCalledWith(401)
      expect(jsonMock).toHaveBeenCalledWith({ error: 'No token provided' })
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('returns 401 when token format is invalid (not Bearer)', () => {
      mockReq.headers = { authorization: 'Basic dXNlcjpwYXNz' }
      
      authMiddleware(mockReq as AuthRequest, mockRes as Response, mockNext)
      
      expect(statusMock).toHaveBeenCalledWith(401)
      expect(jsonMock).toHaveBeenCalledWith({ error: 'No token provided' })
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('returns 401 when token format is "Bearer" without actual token', () => {
      mockReq.headers = { authorization: 'Bearer ' }
      
      mockVerifyToken.mockReturnValue(null)
      
      authMiddleware(mockReq as AuthRequest, mockRes as Response, mockNext)
      
      expect(statusMock).toHaveBeenCalledWith(401)
      expect(jsonMock).toHaveBeenCalledWith({ error: 'Invalid or expired token' })
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('returns 401 when token is expired/invalid', () => {
      mockReq.headers = { authorization: 'Bearer expired.token.here' }
      
      mockVerifyToken.mockReturnValue(null)
      
      authMiddleware(mockReq as AuthRequest, mockRes as Response, mockNext)
      
      expect(statusMock).toHaveBeenCalledWith(401)
      expect(jsonMock).toHaveBeenCalledWith({ error: 'Invalid or expired token' })
      expect(mockVerifyToken).toHaveBeenCalledWith('expired.token.here')
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('passes through with valid token and sets req.user', () => {
      const validPayload = {
        userId: 'user-123',
        email: 'test@example.com',
        role: 'admin',
      }
      
      mockReq.headers = { authorization: 'Bearer valid.token.here' }
      mockVerifyToken.mockReturnValue(validPayload)
      
      authMiddleware(mockReq as AuthRequest, mockRes as Response, mockNext)
      
      expect(mockVerifyToken).toHaveBeenCalledWith('valid.token.here')
      expect(mockReq.user).toEqual(validPayload)
      expect(mockNext).toHaveBeenCalled()
      expect(statusMock).not.toHaveBeenCalled()
    })

    it('correctly extracts token from "Bearer xxx" format', () => {
      const tokenWithSpaces = 'token.with.special.chars'
      mockReq.headers = { authorization: `Bearer ${tokenWithSpaces}` }
      
      mockVerifyToken.mockReturnValue({
        userId: 'user-123',
        email: 'test@example.com',
        role: 'user',
      })
      
      authMiddleware(mockReq as AuthRequest, mockRes as Response, mockNext)
      
      expect(mockVerifyToken).toHaveBeenCalledWith(tokenWithSpaces)
    })

    it('handles case where authorization starts with "bearer " (lowercase)', () => {
      // The middleware checks for 'Bearer ' (capital B), so lowercase should fail
      mockReq.headers = { authorization: 'bearer valid.token.here' }
      
      authMiddleware(mockReq as AuthRequest, mockRes as Response, mockNext)
      
      expect(statusMock).toHaveBeenCalledWith(401)
      expect(jsonMock).toHaveBeenCalledWith({ error: 'No token provided' })
      expect(mockNext).not.toHaveBeenCalled()
    })
  })

  describe('optionalAuth', () => {
    it('calls next without setting user when no Authorization header', () => {
      mockReq.headers = {}
      
      optionalAuth(mockReq as AuthRequest, mockRes as Response, mockNext)
      
      expect(mockNext).toHaveBeenCalled()
      expect(mockReq.user).toBeUndefined()
      expect(statusMock).not.toHaveBeenCalled()
    })

    it('calls next without setting user when invalid token format', () => {
      mockReq.headers = { authorization: 'Basic invalid' }
      
      optionalAuth(mockReq as AuthRequest, mockRes as Response, mockNext)
      
      expect(mockNext).toHaveBeenCalled()
      expect(mockReq.user).toBeUndefined()
      expect(mockVerifyToken).not.toHaveBeenCalled()
    })

    it('calls next without setting user when token is invalid', () => {
      mockReq.headers = { authorization: 'Bearer invalid.token' }
      mockVerifyToken.mockReturnValue(null)
      
      optionalAuth(mockReq as AuthRequest, mockRes as Response, mockNext)
      
      expect(mockNext).toHaveBeenCalled()
      expect(mockReq.user).toBeUndefined()
      expect(mockVerifyToken).toHaveBeenCalledWith('invalid.token')
    })

    it('sets req.user when valid token provided', () => {
      const validPayload = {
        userId: 'user-456',
        email: 'optional@example.com',
        role: 'user',
      }
      
      mockReq.headers = { authorization: 'Bearer valid.token' }
      mockVerifyToken.mockReturnValue(validPayload)
      
      optionalAuth(mockReq as AuthRequest, mockRes as Response, mockNext)
      
      expect(mockNext).toHaveBeenCalled()
      expect(mockReq.user).toEqual(validPayload)
      expect(statusMock).not.toHaveBeenCalled()
    })

    it('always calls next regardless of auth status', () => {
      // Test multiple scenarios
      const scenarios = [
        { headers: {} },
        { headers: { authorization: 'Bearer invalid' } },
        { headers: { authorization: 'Bearer valid' } },
      ]
      
      mockVerifyToken.mockReturnValueOnce(null)
      mockVerifyToken.mockReturnValueOnce({ userId: '1', email: 'a@b.c', role: 'user' })
      
      scenarios.forEach((req, index) => {
        const localNext = vi.fn()
        optionalAuth({ headers: req.headers } as AuthRequest, mockRes as Response, localNext)
        expect(localNext).toHaveBeenCalled()
      })
    })
  })
})
