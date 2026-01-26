import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { useAuthStore } from '../../src/stores/authStore'

// Mock the api module
vi.mock('../../src/lib/api', () => ({
  auth: {
    login: vi.fn(),
    me: vi.fn(),
  },
}))

import { auth } from '../../src/lib/api'

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value }),
    removeItem: vi.fn((key: string) => { delete store[key] }),
    clear: () => { store = {} },
  }
})()

Object.defineProperty(global, 'localStorage', { value: localStorageMock })

describe('Auth Store', () => {
  beforeEach(() => {
    // Reset store state
    useAuthStore.setState({
      token: null,
      user: null,
      isLoading: false,
      error: null,
    })
    localStorageMock.clear()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('Initial State', () => {
    it('starts with no authentication', () => {
      const state = useAuthStore.getState()
      expect(state.token).toBeNull()
      expect(state.user).toBeNull()
      expect(state.isLoading).toBe(false)
      expect(state.error).toBeNull()
    })
  })

  describe('login', () => {
    it('stores token and user on successful login', async () => {
      const mockUser = { id: '1', email: 'test@test.com', name: 'Test User' }
      const mockToken = 'test-token-123'

      vi.mocked(auth.login).mockResolvedValueOnce({ token: mockToken, user: mockUser })

      await useAuthStore.getState().login('test@test.com', 'password')

      expect(useAuthStore.getState().token).toBe(mockToken)
      expect(useAuthStore.getState().user).toEqual(mockUser)
      expect(localStorageMock.setItem).toHaveBeenCalledWith('token', mockToken)
    })

    it('sets loading state during login', async () => {
      vi.mocked(auth.login).mockImplementation(() => 
        new Promise(resolve => setTimeout(() => resolve({ token: 'token', user: { id: '1', email: 'test@test.com', name: 'Test' } }), 100))
      )

      const loginPromise = useAuthStore.getState().login('test@test.com', 'password')
      expect(useAuthStore.getState().isLoading).toBe(true)

      await loginPromise
      expect(useAuthStore.getState().isLoading).toBe(false)
    })

    it('sets error on failed login', async () => {
      vi.mocked(auth.login).mockRejectedValueOnce(new Error('Invalid credentials'))

      await expect(useAuthStore.getState().login('test@test.com', 'wrong')).rejects.toThrow('Invalid credentials')

      expect(useAuthStore.getState().error).toBe('Invalid credentials')
      expect(useAuthStore.getState().user).toBeNull()
    })

    it('clears error before attempting login', async () => {
      useAuthStore.setState({ error: 'Previous error' })
      vi.mocked(auth.login).mockResolvedValueOnce({ token: 'token', user: { id: '1', email: 'test@test.com', name: 'Test' } })

      await useAuthStore.getState().login('test@test.com', 'password')

      expect(useAuthStore.getState().error).toBeNull()
    })
  })

  describe('logout', () => {
    it('clears token and user on logout', () => {
      // Set initial authenticated state
      useAuthStore.setState({
        token: 'test-token',
        user: { id: '1', email: 'test@test.com', name: 'Test' },
      })

      useAuthStore.getState().logout()

      expect(useAuthStore.getState().token).toBeNull()
      expect(useAuthStore.getState().user).toBeNull()
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('token')
    })
  })

  describe('checkAuth', () => {
    it('validates token and sets user on success', async () => {
      const mockUser = { id: '1', email: 'test@test.com', name: 'Test User' }
      localStorageMock.setItem('token', 'valid-token')

      vi.mocked(auth.me).mockResolvedValueOnce(mockUser)

      await useAuthStore.getState().checkAuth()

      expect(useAuthStore.getState().user).toEqual(mockUser)
      expect(useAuthStore.getState().token).toBe('valid-token')
    })

    it('clears auth on invalid token', async () => {
      localStorageMock.setItem('token', 'invalid-token')
      useAuthStore.setState({ token: 'invalid-token' })

      vi.mocked(auth.me).mockRejectedValueOnce(new Error('Invalid token'))

      await useAuthStore.getState().checkAuth()

      expect(useAuthStore.getState().token).toBeNull()
      expect(useAuthStore.getState().user).toBeNull()
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('token')
    })

    it('does nothing if no token exists', async () => {
      await useAuthStore.getState().checkAuth()

      expect(auth.me).not.toHaveBeenCalled()
      expect(useAuthStore.getState().user).toBeNull()
    })
  })

  describe('clearError', () => {
    it('clears the error state', () => {
      useAuthStore.setState({ error: 'Some error' })

      useAuthStore.getState().clearError()

      expect(useAuthStore.getState().error).toBeNull()
    })
  })

  describe('State Management', () => {
    it('allows direct state updates via setState', () => {
      useAuthStore.setState({ 
        token: 'direct-token',
        user: { id: '2', email: 'direct@test.com', name: 'Direct' }
      })

      expect(useAuthStore.getState().token).toBe('direct-token')
      expect(useAuthStore.getState().user?.email).toBe('direct@test.com')
    })

    it('preserves other state when updating partial state', () => {
      useAuthStore.setState({ 
        token: 'token',
        user: { id: '1', email: 'test@test.com', name: 'Test' },
        isLoading: false,
        error: null
      })

      useAuthStore.setState({ isLoading: true })

      expect(useAuthStore.getState().token).toBe('token')
      expect(useAuthStore.getState().isLoading).toBe(true)
    })
  })
})
