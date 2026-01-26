import { describe, it, expect, beforeEach, vi } from 'vitest'
import { phasesApi } from '@/lib/api'

describe('Phases API Client', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.getItem = vi.fn().mockReturnValue('test-token')
  })

  describe('phasesApi.listByProject', () => {
    it('fetches phases for a project', async () => {
      const mockPhases = [
        { id: '1', projectId: 'p1', name: 'Phase 1', position: 0 },
        { id: '2', projectId: 'p1', name: 'Phase 2', position: 1 },
      ]
      
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockPhases)
      })

      const result = await phasesApi.listByProject('p1')
      
      expect(fetch).toHaveBeenCalledWith('/api/phases/project/p1', expect.any(Object))
      expect(result).toEqual(mockPhases)
    })
  })

  describe('phasesApi.create', () => {
    it('creates a new phase', async () => {
      const newPhase = { projectId: 'p1', name: 'Phase 1' }
      const mockResponse = { id: '1', ...newPhase, position: 0 }
      
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      })

      const result = await phasesApi.create(newPhase)
      
      expect(fetch).toHaveBeenCalledWith('/api/phases', {
        method: 'POST',
        headers: expect.any(Object),
        body: JSON.stringify(newPhase)
      })
      expect(result).toEqual(mockResponse)
    })
  })

  describe('phasesApi.update', () => {
    it('updates a phase', async () => {
      const updates = { name: 'Updated Phase' }
      const mockResponse = { id: '1', projectId: 'p1', name: 'Updated Phase', position: 0 }
      
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      })

      const result = await phasesApi.update('1', updates)
      
      expect(fetch).toHaveBeenCalledWith('/api/phases/1', {
        method: 'PUT',
        headers: expect.any(Object),
        body: JSON.stringify(updates)
      })
      expect(result).toEqual(mockResponse)
    })
  })

  describe('phasesApi.delete', () => {
    it('deletes a phase', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ message: 'Phase deleted' })
      })

      const result = await phasesApi.delete('1')
      
      expect(fetch).toHaveBeenCalledWith('/api/phases/1', {
        method: 'DELETE',
        headers: expect.any(Object),
      })
      expect(result.message).toBe('Phase deleted')
    })
  })

  describe('phasesApi.reorder', () => {
    it('reorders phases', async () => {
      const phaseIds = ['2', '1', '3']
      
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ message: 'Phases reordered' })
      })

      const result = await phasesApi.reorder(phaseIds)
      
      expect(fetch).toHaveBeenCalledWith('/api/phases/reorder', {
        method: 'PUT',
        headers: expect.any(Object),
        body: JSON.stringify({ phaseIds })
      })
      expect(result.message).toBe('Phases reordered')
    })
  })
})

describe('Tasks with Phases', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.getItem = vi.fn().mockReturnValue('test-token')
  })

  it('task list includes phase information', async () => {
    const { tasks } = await import('@/lib/api')
    
    const mockTasks = [
      { 
        id: '1', 
        title: 'Task 1', 
        status: 'todo',
        phase: { name: 'Phase 1', position: 0 }
      },
    ]
    
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockTasks)
    })

    const result = await tasks.list()
    
    expect(result[0].phase).toEqual({ name: 'Phase 1', position: 0 })
  })

  it('can filter tasks by phase', async () => {
    const { tasks } = await import('@/lib/api')
    
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve([])
    })

    await tasks.list({ phaseId: 'phase-1' })
    
    expect(fetch).toHaveBeenCalledWith('/api/tasks?phaseId=phase-1', expect.any(Object))
  })
})
