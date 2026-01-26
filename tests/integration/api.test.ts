import { describe, it, expect, beforeEach, vi } from 'vitest'
import { auth, projects, tasks, agent } from '@/lib/api'

describe('API Client', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.getItem = vi.fn().mockReturnValue('test-token')
  })

  describe('auth.login', () => {
    it('sends correct login request', async () => {
      const mockResponse = {
        token: 'test-token',
        user: { id: '1', email: 'test@test.com', name: 'Test', role: 'user' }
      }
      
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      })

      const result = await auth.login('test@test.com', 'password')
      
      expect(fetch).toHaveBeenCalledWith('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token'
        },
        body: JSON.stringify({ email: 'test@test.com', password: 'password' })
      })
      expect(result).toEqual(mockResponse)
    })

    it('throws error on failed login', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({ error: 'Invalid credentials' })
      })

      await expect(auth.login('test@test.com', 'wrong')).rejects.toThrow('Invalid credentials')
    })
  })

  describe('projects.list', () => {
    it('fetches all projects', async () => {
      const mockProjects = [
        { id: '1', name: 'Project 1', status: 'active' },
        { id: '2', name: 'Project 2', status: 'completed' }
      ]
      
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockProjects)
      })

      const result = await projects.list()
      
      expect(fetch).toHaveBeenCalledWith('/api/projects', expect.any(Object))
      expect(result).toEqual(mockProjects)
    })
  })

  describe('projects.create', () => {
    it('creates a new project', async () => {
      const newProject = { name: 'New Project', description: 'Test' }
      const mockResponse = { id: '1', ...newProject, status: 'active' }
      
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      })

      const result = await projects.create(newProject)
      
      expect(fetch).toHaveBeenCalledWith('/api/projects', {
        method: 'POST',
        headers: expect.any(Object),
        body: JSON.stringify(newProject)
      })
      expect(result).toEqual(mockResponse)
    })
  })

  describe('tasks.list', () => {
    it('fetches all tasks', async () => {
      const mockTasks = [
        { id: '1', title: 'Task 1', status: 'todo' },
        { id: '2', title: 'Task 2', status: 'completed' }
      ]
      
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockTasks)
      })

      const result = await tasks.list()
      
      expect(fetch).toHaveBeenCalledWith('/api/tasks', expect.any(Object))
      expect(result).toEqual(mockTasks)
    })

    it('applies filters to task list', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([])
      })

      await tasks.list({ status: 'todo', priority: 'high' })
      
      expect(fetch).toHaveBeenCalledWith('/api/tasks?status=todo&priority=high', expect.any(Object))
    })
  })

  describe('tasks.create', () => {
    it('creates a new task', async () => {
      const newTask = { title: 'New Task', status: 'todo', priority: 'medium' }
      const mockResponse = { id: '1', ...newTask }
      
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      })

      const result = await tasks.create(newTask)
      
      expect(result).toEqual(mockResponse)
    })
  })

  describe('tasks.update', () => {
    it('updates a task', async () => {
      const updates = { status: 'completed' }
      const mockResponse = { id: '1', title: 'Task', ...updates }
      
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      })

      const result = await tasks.update('1', updates)
      
      expect(fetch).toHaveBeenCalledWith('/api/tasks/1', {
        method: 'PUT',
        headers: expect.any(Object),
        body: JSON.stringify(updates)
      })
      expect(result).toEqual(mockResponse)
    })
  })

  describe('agent.getStatus', () => {
    it('fetches agent status', async () => {
      const mockStatus = { status: 'idle', statusMessage: null, currentTask: null }
      
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockStatus)
      })

      const result = await agent.getStatus()
      
      expect(fetch).toHaveBeenCalledWith('/api/agent/status', expect.any(Object))
      expect(result).toEqual(mockStatus)
    })
  })

  describe('agent.updateStatus', () => {
    it('updates agent status', async () => {
      const newStatus = { status: 'working', currentTaskId: '1' }
      
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ message: 'Status updated' })
      })

      await agent.updateStatus(newStatus)
      
      expect(fetch).toHaveBeenCalledWith('/api/agent/status', {
        method: 'PUT',
        headers: expect.any(Object),
        body: JSON.stringify(newStatus)
      })
    })
  })
})
