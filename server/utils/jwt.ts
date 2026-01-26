import jwt from 'jsonwebtoken'

// Require JWT_SECRET to be set - no weak defaults
// Allow test environment to use a test secret
const isTest = process.env.NODE_ENV === 'test' || process.env.VITEST
const JWT_SECRET = process.env.JWT_SECRET || (isTest ? 'test-jwt-secret-minimum-32-characters-long' : '')

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('❌ SECURITY: JWT_SECRET must be set in .env and be at least 32 characters')
  console.error('   Generate one with: openssl rand -hex 32')
  process.exit(1)
}

const JWT_EXPIRES_IN = '7d'

export interface JwtPayload {
  userId: string
  email: string
  role: string
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN })
}

export function verifyToken(token: string): JwtPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JwtPayload
  } catch {
    return null
  }
}
