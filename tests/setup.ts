import '@testing-library/jest-dom'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

// Set required environment variables for tests
process.env.JWT_SECRET = 'test-jwt-secret-for-integration-tests-minimum-32-chars'
process.env.NODE_ENV = 'test'

// Cleanup after each test
afterEach(() => {
  cleanup()
})

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
}
global.localStorage = localStorageMock as unknown as Storage

// Mock fetch
global.fetch = vi.fn()
