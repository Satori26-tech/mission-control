import { describe, it, expect, vi, beforeEach, afterEach, Mock } from 'vitest'
import {
  auth,
  projects,
  phasesApi,
  tasks,
  agent,
  claude,
  activity,
  health,
  subtasks,
  labels,
  dependencies,
  knowledge,
  references,
} from '@/lib/api'

// Helper to create mock responses
function mockFetchResponse<T>(data: T, ok = true, status = 200) {
  return Promise.resolve({
    ok,
    status,
    json: () => Promise.resolve(data),
  } as Response)
}

function mockFetchError(errorMessage: string, status = 400) {
  return Promise.resolve({
    ok: false,
    status,
    json: () => Promise.resolve({ error: errorMessage }),
  } as Response)
}

function mockFetchJsonError(status = 500) {
  return Promise.resolve({
    ok: false,
    status,
    json: () => Promise.reject(new Error('Invalid JSON')),
  } as Response)
}

describe('API Client', () => {
  const mockFetch = global.fetch as Mock
  const mockLocalStorage = global.localStorage as unknown as {
    getItem: Mock
    setItem: Mock
    removeItem: Mock
    clear: Mock
  }

  beforeEach(() => {
    vi.clearAllMocks()
    mockLocalStorage.getItem.mockReturnValue(null)
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  describe('fetchApi wrapper', () => {
    it('adds Content-Type header by default', async () => {
      mockFetch.mockImplementation(() => mockFetchResponse({ status: 'ok' }))
      
      await health.check()
      
      expect(mockFetch).toHaveBeenCalledWith('/api/health', {
        headers: {
          'Content-Type': 'application/json',
        },
      })
    })

    it('adds Authorization header when token exists', async () => {
      mockLocalStorage.getItem.mockReturnValue('test-token-123')
      mockFetch.mockImplementation(() => mockFetchResponse({ status: 'ok' }))
      
      await health.check()
      
      expect(mockFetch).toHaveBeenCalledWith('/api/health', {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token-123',
        },
      })
    })

    it('does not add Authorization header when no token', async () => {
      mockLocalStorage.getItem.mockReturnValue(null)
      mockFetch.mockImplementation(() => mockFetchResponse({ status: 'ok' }))
      
      await health.check()
      
      const callArgs = mockFetch.mock.calls[0]
      expect(callArgs[1].headers['Authorization']).toBeUndefined()
    })

    it('throws error when response is not ok', async () => {
      mockFetch.mockImplementation(() => mockFetchError('Unauthorized', 401))
      
      await expect(health.check()).rejects.toThrow('Unauthorized')
    })

    it('throws generic error when JSON parsing fails', async () => {
      mockFetch.mockImplementation(() => mockFetchJsonError(500))
      
      await expect(health.check()).rejects.toThrow('Request failed')
    })

    it('uses error message from response body', async () => {
      mockFetch.mockImplementation(() => mockFetchError('Custom error message'))
      
      await expect(health.check()).rejects.toThrow('Custom error message')
    })
  })

  describe('auth', () => {
    describe('login', () => {
      it('sends credentials and returns auth response', async () => {
        const authResponse = { token: 'jwt-token', user: { id: '1', email: 'test@example.com' } }
        mockFetch.mockImplementation(() => mockFetchResponse(authResponse))
        
        const result = await auth.login('test@example.com', 'password123')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/auth/login', {
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
          }),
          body: JSON.stringify({ email: 'test@example.com', password: 'password123' }),
        })
        expect(result).toEqual(authResponse)
      })

      it('throws error on invalid credentials', async () => {
        mockFetch.mockImplementation(() => mockFetchError('Invalid credentials', 401))
        
        await expect(auth.login('bad@example.com', 'wrong')).rejects.toThrow('Invalid credentials')
      })
    })

    describe('me', () => {
      it('fetches current user', async () => {
        const user = { id: '1', email: 'user@example.com', name: 'Test User' }
        mockLocalStorage.getItem.mockReturnValue('valid-token')
        mockFetch.mockImplementation(() => mockFetchResponse(user))
        
        const result = await auth.me()
        
        expect(mockFetch).toHaveBeenCalledWith('/api/auth/me', expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer valid-token',
          }),
        }))
        expect(result).toEqual(user)
      })
    })

    describe('changePassword', () => {
      it('sends password change request', async () => {
        mockLocalStorage.getItem.mockReturnValue('valid-token')
        mockFetch.mockImplementation(() => mockFetchResponse({ message: 'Password changed' }))
        
        const result = await auth.changePassword('old-password', 'new-password')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/auth/change-password', {
          method: 'POST',
          headers: expect.any(Object),
          body: JSON.stringify({ currentPassword: 'old-password', newPassword: 'new-password' }),
        })
        expect(result.message).toBe('Password changed')
      })
    })
  })

  describe('projects', () => {
    describe('list', () => {
      it('fetches all projects', async () => {
        const projectList = [
          { id: '1', name: 'Project 1' },
          { id: '2', name: 'Project 2' },
        ]
        mockFetch.mockImplementation(() => mockFetchResponse(projectList))
        
        const result = await projects.list()
        
        expect(mockFetch).toHaveBeenCalledWith('/api/projects', expect.any(Object))
        expect(result).toEqual(projectList)
      })
    })

    describe('get', () => {
      it('fetches a single project with tasks', async () => {
        const project = { id: '1', name: 'Project 1', tasks: [] }
        mockFetch.mockImplementation(() => mockFetchResponse(project))
        
        const result = await projects.get('1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/projects/1', expect.any(Object))
        expect(result).toEqual(project)
      })
    })

    describe('create', () => {
      it('creates a new project', async () => {
        const newProject = { id: '3', name: 'New Project', description: 'Test' }
        mockFetch.mockImplementation(() => mockFetchResponse(newProject))
        
        const result = await projects.create({ name: 'New Project', description: 'Test' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/projects', {
          method: 'POST',
          headers: expect.any(Object),
          body: JSON.stringify({ name: 'New Project', description: 'Test' }),
        })
        expect(result).toEqual(newProject)
      })
    })

    describe('update', () => {
      it('updates an existing project', async () => {
        const updatedProject = { id: '1', name: 'Updated Name' }
        mockFetch.mockImplementation(() => mockFetchResponse(updatedProject))
        
        const result = await projects.update('1', { name: 'Updated Name' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/projects/1', {
          method: 'PUT',
          headers: expect.any(Object),
          body: JSON.stringify({ name: 'Updated Name' }),
        })
        expect(result).toEqual(updatedProject)
      })
    })

    describe('delete', () => {
      it('deletes a project', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ message: 'Project deleted' }))
        
        const result = await projects.delete('1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/projects/1', {
          method: 'DELETE',
          headers: expect.any(Object),
        })
        expect(result.message).toBe('Project deleted')
      })
    })
  })

  describe('phasesApi', () => {
    describe('listByProject', () => {
      it('fetches phases for a project', async () => {
        const phases = [{ id: 'p1', name: 'Phase 1', projectId: 'proj1' }]
        mockFetch.mockImplementation(() => mockFetchResponse(phases))
        
        const result = await phasesApi.listByProject('proj1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/phases/project/proj1', expect.any(Object))
        expect(result).toEqual(phases)
      })
    })

    describe('get', () => {
      it('fetches a single phase with tasks', async () => {
        const phase = { id: 'p1', name: 'Phase 1', tasks: [] }
        mockFetch.mockImplementation(() => mockFetchResponse(phase))
        
        const result = await phasesApi.get('p1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/phases/p1', expect.any(Object))
        expect(result).toEqual(phase)
      })
    })

    describe('create', () => {
      it('creates a new phase', async () => {
        const newPhase = { id: 'p2', name: 'New Phase', projectId: 'proj1' }
        mockFetch.mockImplementation(() => mockFetchResponse(newPhase))
        
        const result = await phasesApi.create({ projectId: 'proj1', name: 'New Phase' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/phases', {
          method: 'POST',
          headers: expect.any(Object),
          body: JSON.stringify({ projectId: 'proj1', name: 'New Phase' }),
        })
        expect(result).toEqual(newPhase)
      })

      it('creates a phase with description', async () => {
        const newPhase = { id: 'p2', name: 'New Phase', projectId: 'proj1', description: 'Test description' }
        mockFetch.mockImplementation(() => mockFetchResponse(newPhase))
        
        await phasesApi.create({ projectId: 'proj1', name: 'New Phase', description: 'Test description' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/phases', expect.objectContaining({
          body: JSON.stringify({ projectId: 'proj1', name: 'New Phase', description: 'Test description' }),
        }))
      })
    })

    describe('update', () => {
      it('updates a phase', async () => {
        const updatedPhase = { id: 'p1', name: 'Updated Phase' }
        mockFetch.mockImplementation(() => mockFetchResponse(updatedPhase))
        
        const result = await phasesApi.update('p1', { name: 'Updated Phase' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/phases/p1', {
          method: 'PUT',
          headers: expect.any(Object),
          body: JSON.stringify({ name: 'Updated Phase' }),
        })
        expect(result).toEqual(updatedPhase)
      })
    })

    describe('delete', () => {
      it('deletes a phase', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ message: 'Phase deleted' }))
        
        const result = await phasesApi.delete('p1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/phases/p1', {
          method: 'DELETE',
          headers: expect.any(Object),
        })
        expect(result.message).toBe('Phase deleted')
      })
    })

    describe('reorder', () => {
      it('reorders phases', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ message: 'Phases reordered' }))
        
        const result = await phasesApi.reorder(['p2', 'p1', 'p3'])
        
        expect(mockFetch).toHaveBeenCalledWith('/api/phases/reorder', {
          method: 'PUT',
          headers: expect.any(Object),
          body: JSON.stringify({ phaseIds: ['p2', 'p1', 'p3'] }),
        })
        expect(result.message).toBe('Phases reordered')
      })
    })
  })

  describe('tasks', () => {
    describe('list', () => {
      it('fetches all tasks without filters', async () => {
        const taskList = [{ id: 't1', title: 'Task 1' }]
        mockFetch.mockImplementation(() => mockFetchResponse(taskList))
        
        const result = await tasks.list()
        
        expect(mockFetch).toHaveBeenCalledWith('/api/tasks', expect.any(Object))
        expect(result).toEqual(taskList)
      })

      it('fetches tasks with status filter', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse([]))
        
        await tasks.list({ status: 'in-progress' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/tasks?status=in-progress', expect.any(Object))
      })

      it('fetches tasks with priority filter', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse([]))
        
        await tasks.list({ priority: 'high' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/tasks?priority=high', expect.any(Object))
      })

      it('fetches tasks with projectId filter', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse([]))
        
        await tasks.list({ projectId: 'proj1' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/tasks?projectId=proj1', expect.any(Object))
      })

      it('fetches tasks with phaseId filter', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse([]))
        
        await tasks.list({ phaseId: 'phase1' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/tasks?phaseId=phase1', expect.any(Object))
      })

      it('fetches tasks with assignee filter', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse([]))
        
        await tasks.list({ assignee: 'user1' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/tasks?assignee=user1', expect.any(Object))
      })

      it('fetches tasks with multiple filters', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse([]))
        
        await tasks.list({ status: 'todo', priority: 'high', projectId: 'proj1' })
        
        expect(mockFetch).toHaveBeenCalledWith(
          '/api/tasks?status=todo&priority=high&projectId=proj1',
          expect.any(Object)
        )
      })

      it('fetches tasks with empty filters object', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse([]))
        
        await tasks.list({})
        
        expect(mockFetch).toHaveBeenCalledWith('/api/tasks', expect.any(Object))
      })
    })

    describe('get', () => {
      it('fetches a single task', async () => {
        const task = { id: 't1', title: 'Task 1' }
        mockFetch.mockImplementation(() => mockFetchResponse(task))
        
        const result = await tasks.get('t1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/tasks/t1', expect.any(Object))
        expect(result).toEqual(task)
      })
    })

    describe('create', () => {
      it('creates a new task', async () => {
        const newTask = { id: 't2', title: 'New Task', status: 'todo', priority: 'medium' }
        mockFetch.mockImplementation(() => mockFetchResponse(newTask))
        
        const result = await tasks.create({ title: 'New Task', projectId: 'proj1' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/tasks', {
          method: 'POST',
          headers: expect.any(Object),
          body: JSON.stringify({ title: 'New Task', projectId: 'proj1' }),
        })
        expect(result).toEqual(newTask)
      })

      it('creates a task with all fields', async () => {
        const taskData = {
          title: 'Full Task',
          description: 'Description',
          projectId: 'proj1',
          phaseId: 'phase1',
          status: 'in-progress',
          priority: 'high',
          workingNotes: 'Some notes',
        }
        mockFetch.mockImplementation(() => mockFetchResponse({ id: 't3', ...taskData }))
        
        await tasks.create(taskData)
        
        expect(mockFetch).toHaveBeenCalledWith('/api/tasks', expect.objectContaining({
          body: JSON.stringify(taskData),
        }))
      })
    })

    describe('update', () => {
      it('updates a task', async () => {
        const updatedTask = { id: 't1', title: 'Updated', status: 'completed' }
        mockFetch.mockImplementation(() => mockFetchResponse(updatedTask))
        
        const result = await tasks.update('t1', { status: 'completed' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/tasks/t1', {
          method: 'PUT',
          headers: expect.any(Object),
          body: JSON.stringify({ status: 'completed' }),
        })
        expect(result).toEqual(updatedTask)
      })
    })

    describe('delete', () => {
      it('deletes a task', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ message: 'Task deleted' }))
        
        const result = await tasks.delete('t1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/tasks/t1', {
          method: 'DELETE',
          headers: expect.any(Object),
        })
        expect(result.message).toBe('Task deleted')
      })
    })

    describe('addNote', () => {
      it('adds a note to a task with default author', async () => {
        const note = { id: 'n1', content: 'Test note', author: 'human', taskId: 't1' }
        mockFetch.mockImplementation(() => mockFetchResponse(note))
        
        const result = await tasks.addNote('t1', 'Test note')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/tasks/t1/notes', {
          method: 'POST',
          headers: expect.any(Object),
          body: JSON.stringify({ content: 'Test note', author: 'human' }),
        })
        expect(result).toEqual(note)
      })

      it('adds a note with custom author', async () => {
        const note = { id: 'n2', content: 'AI note', author: 'emma', taskId: 't1' }
        mockFetch.mockImplementation(() => mockFetchResponse(note))
        
        const result = await tasks.addNote('t1', 'AI note', 'emma')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/tasks/t1/notes', expect.objectContaining({
          body: JSON.stringify({ content: 'AI note', author: 'emma' }),
        }))
        expect(result).toEqual(note)
      })
    })

    describe('reorder', () => {
      it('reorders tasks', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ message: 'Tasks reordered' }))
        
        const result = await tasks.reorder(['t3', 't1', 't2'])
        
        expect(mockFetch).toHaveBeenCalledWith('/api/tasks/reorder', {
          method: 'PUT',
          headers: expect.any(Object),
          body: JSON.stringify({ taskIds: ['t3', 't1', 't2'] }),
        })
        expect(result.message).toBe('Tasks reordered')
      })
    })
  })

  describe('agent', () => {
    describe('getStatus', () => {
      it('fetches agent status', async () => {
        const status = { status: 'working', statusMessage: 'Processing tasks', currentTaskId: 't1' }
        mockFetch.mockImplementation(() => mockFetchResponse(status))
        
        const result = await agent.getStatus()
        
        expect(mockFetch).toHaveBeenCalledWith('/api/agent/status', expect.any(Object))
        expect(result).toEqual(status)
      })
    })

    describe('updateStatus', () => {
      it('updates agent status', async () => {
        const response = { message: 'Status updated', updatedAt: '2024-01-01T00:00:00Z' }
        mockFetch.mockImplementation(() => mockFetchResponse(response))
        
        const result = await agent.updateStatus({ status: 'idle', statusMessage: 'Ready' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/agent/status', {
          method: 'PUT',
          headers: expect.any(Object),
          body: JSON.stringify({ status: 'idle', statusMessage: 'Ready' }),
        })
        expect(result).toEqual(response)
      })

      it('updates agent current task', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ message: 'Updated', updatedAt: '2024-01-01' }))
        
        await agent.updateStatus({ currentTaskId: 't5' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/agent/status', expect.objectContaining({
          body: JSON.stringify({ currentTaskId: 't5' }),
        }))
      })
    })

    describe('getTasks', () => {
      it('fetches agent tasks grouped by status', async () => {
        const tasksResponse = {
          todo: [{ id: 't1', title: 'Todo task' }],
          inProgress: [{ id: 't2', title: 'In progress' }],
          blocked: [],
          backlog: [{ id: 't3', title: 'Backlog task' }],
        }
        mockFetch.mockImplementation(() => mockFetchResponse(tasksResponse))
        
        const result = await agent.getTasks()
        
        expect(mockFetch).toHaveBeenCalledWith('/api/agent/tasks', expect.any(Object))
        expect(result).toEqual(tasksResponse)
      })
    })
  })

  describe('claude', () => {
    describe('getUsage', () => {
      it('fetches Claude usage statistics', async () => {
        const usage = {
          daily: {
            inputTokens: 1000,
            outputTokens: 500,
            inputLimit: 100000,
            outputLimit: 50000,
            resetAt: '2024-01-02T00:00:00Z',
          },
          session: {
            inputTokens: 100,
            outputTokens: 50,
            cost: 0.05,
          },
          model: 'claude-3-sonnet',
          status: 'ok',
          lastUpdated: '2024-01-01T12:00:00Z',
        }
        mockFetch.mockImplementation(() => mockFetchResponse(usage))
        
        const result = await claude.getUsage()
        
        expect(mockFetch).toHaveBeenCalledWith('/api/claude/usage', expect.any(Object))
        expect(result).toEqual(usage)
      })
    })
  })

  describe('activity', () => {
    describe('list', () => {
      it('fetches activity with default limit', async () => {
        const activities = [{ id: 'a1', action: 'created', entityType: 'task' }]
        mockFetch.mockImplementation(() => mockFetchResponse(activities))
        
        const result = await activity.list()
        
        expect(mockFetch).toHaveBeenCalledWith('/api/activity?limit=50', expect.any(Object))
        expect(result).toEqual(activities)
      })

      it('fetches activity with custom limit', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse([]))
        
        await activity.list(100)
        
        expect(mockFetch).toHaveBeenCalledWith('/api/activity?limit=100', expect.any(Object))
      })
    })

    describe('forEntity', () => {
      it('fetches activity for a specific entity', async () => {
        const activities = [{ id: 'a2', action: 'updated', entityType: 'task', entityId: 't1' }]
        mockFetch.mockImplementation(() => mockFetchResponse(activities))
        
        const result = await activity.forEntity('task', 't1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/activity?entityType=task&entityId=t1', expect.any(Object))
        expect(result).toEqual(activities)
      })
    })
  })

  describe('health', () => {
    describe('check', () => {
      it('performs health check', async () => {
        const healthResponse = { status: 'ok', timestamp: '2024-01-01T00:00:00Z' }
        mockFetch.mockImplementation(() => mockFetchResponse(healthResponse))
        
        const result = await health.check()
        
        expect(mockFetch).toHaveBeenCalledWith('/api/health', expect.any(Object))
        expect(result).toEqual(healthResponse)
      })
    })
  })

  describe('subtasks', () => {
    describe('listByTask', () => {
      it('fetches subtasks for a task', async () => {
        const subtaskList = [{ id: 's1', title: 'Subtask 1', taskId: 't1' }]
        mockFetch.mockImplementation(() => mockFetchResponse(subtaskList))
        
        const result = await subtasks.listByTask('t1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/subtasks/task/t1', expect.any(Object))
        expect(result).toEqual(subtaskList)
      })
    })

    describe('create', () => {
      it('creates a subtask', async () => {
        const newSubtask = { id: 's2', title: 'New Subtask', taskId: 't1', position: 0 }
        mockFetch.mockImplementation(() => mockFetchResponse(newSubtask))
        
        const result = await subtasks.create({ taskId: 't1', title: 'New Subtask' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/subtasks', {
          method: 'POST',
          headers: expect.any(Object),
          body: JSON.stringify({ taskId: 't1', title: 'New Subtask' }),
        })
        expect(result).toEqual(newSubtask)
      })

      it('creates a subtask with position', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ id: 's3', title: 'Subtask', taskId: 't1', position: 2 }))
        
        await subtasks.create({ taskId: 't1', title: 'Subtask', position: 2 })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/subtasks', expect.objectContaining({
          body: JSON.stringify({ taskId: 't1', title: 'Subtask', position: 2 }),
        }))
      })
    })

    describe('update', () => {
      it('updates a subtask', async () => {
        const updatedSubtask = { id: 's1', title: 'Updated Subtask', completed: true }
        mockFetch.mockImplementation(() => mockFetchResponse(updatedSubtask))
        
        const result = await subtasks.update('s1', { title: 'Updated Subtask' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/subtasks/s1', {
          method: 'PUT',
          headers: expect.any(Object),
          body: JSON.stringify({ title: 'Updated Subtask' }),
        })
        expect(result).toEqual(updatedSubtask)
      })
    })

    describe('toggle', () => {
      it('toggles subtask completion', async () => {
        const toggledSubtask = { id: 's1', title: 'Subtask', completed: true }
        mockFetch.mockImplementation(() => mockFetchResponse(toggledSubtask))
        
        const result = await subtasks.toggle('s1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/subtasks/s1/toggle', {
          method: 'POST',
          headers: expect.any(Object),
        })
        expect(result).toEqual(toggledSubtask)
      })
    })

    describe('delete', () => {
      it('deletes a subtask', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ success: true }))
        
        const result = await subtasks.delete('s1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/subtasks/s1', {
          method: 'DELETE',
          headers: expect.any(Object),
        })
        expect(result.success).toBe(true)
      })
    })

    describe('reorder', () => {
      it('reorders subtasks within a task', async () => {
        const reorderedSubtasks = [
          { id: 's2', position: 0 },
          { id: 's1', position: 1 },
        ]
        mockFetch.mockImplementation(() => mockFetchResponse(reorderedSubtasks))
        
        const result = await subtasks.reorder('t1', ['s2', 's1'])
        
        expect(mockFetch).toHaveBeenCalledWith('/api/subtasks/task/t1/reorder', {
          method: 'POST',
          headers: expect.any(Object),
          body: JSON.stringify({ subtaskIds: ['s2', 's1'] }),
        })
        expect(result).toEqual(reorderedSubtasks)
      })
    })
  })

  describe('labels', () => {
    describe('list', () => {
      it('fetches all labels', async () => {
        const labelList = [{ id: 'l1', name: 'Bug', color: 'red' }]
        mockFetch.mockImplementation(() => mockFetchResponse(labelList))
        
        const result = await labels.list()
        
        expect(mockFetch).toHaveBeenCalledWith('/api/labels', expect.any(Object))
        expect(result).toEqual(labelList)
      })
    })

    describe('create', () => {
      it('creates a label with just name', async () => {
        const newLabel = { id: 'l2', name: 'Feature', color: '#000' }
        mockFetch.mockImplementation(() => mockFetchResponse(newLabel))
        
        const result = await labels.create({ name: 'Feature' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/labels', {
          method: 'POST',
          headers: expect.any(Object),
          body: JSON.stringify({ name: 'Feature' }),
        })
        expect(result).toEqual(newLabel)
      })

      it('creates a label with color', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ id: 'l3', name: 'Urgent', color: '#ff0000' }))
        
        await labels.create({ name: 'Urgent', color: '#ff0000' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/labels', expect.objectContaining({
          body: JSON.stringify({ name: 'Urgent', color: '#ff0000' }),
        }))
      })
    })

    describe('update', () => {
      it('updates a label', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ id: 'l1', name: 'Critical', color: '#ff0000' }))
        
        const result = await labels.update('l1', { name: 'Critical' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/labels/l1', {
          method: 'PUT',
          headers: expect.any(Object),
          body: JSON.stringify({ name: 'Critical' }),
        })
        expect(result.name).toBe('Critical')
      })
    })

    describe('delete', () => {
      it('deletes a label', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ success: true }))
        
        const result = await labels.delete('l1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/labels/l1', {
          method: 'DELETE',
          headers: expect.any(Object),
        })
        expect(result.success).toBe(true)
      })
    })

    describe('getForTask', () => {
      it('fetches labels for a task', async () => {
        const taskLabels = [{ id: 'l1', name: 'Bug' }]
        mockFetch.mockImplementation(() => mockFetchResponse(taskLabels))
        
        const result = await labels.getForTask('t1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/labels/task/t1', expect.any(Object))
        expect(result).toEqual(taskLabels)
      })
    })

    describe('addToTask', () => {
      it('adds a label to a task', async () => {
        const updatedLabels = [{ id: 'l1', name: 'Bug' }, { id: 'l2', name: 'Feature' }]
        mockFetch.mockImplementation(() => mockFetchResponse(updatedLabels))
        
        const result = await labels.addToTask('t1', 'l2')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/labels/task/t1', {
          method: 'POST',
          headers: expect.any(Object),
          body: JSON.stringify({ labelId: 'l2' }),
        })
        expect(result).toEqual(updatedLabels)
      })
    })

    describe('removeFromTask', () => {
      it('removes a label from a task', async () => {
        const remainingLabels = [{ id: 'l1', name: 'Bug' }]
        mockFetch.mockImplementation(() => mockFetchResponse(remainingLabels))
        
        const result = await labels.removeFromTask('t1', 'l2')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/labels/task/t1/l2', {
          method: 'DELETE',
          headers: expect.any(Object),
        })
        expect(result).toEqual(remainingLabels)
      })
    })

    describe('setForTask', () => {
      it('sets all labels for a task', async () => {
        const newLabels = [{ id: 'l3', name: 'New' }]
        mockFetch.mockImplementation(() => mockFetchResponse(newLabels))
        
        const result = await labels.setForTask('t1', ['l3'])
        
        expect(mockFetch).toHaveBeenCalledWith('/api/labels/task/t1', {
          method: 'PUT',
          headers: expect.any(Object),
          body: JSON.stringify({ labelIds: ['l3'] }),
        })
        expect(result).toEqual(newLabels)
      })
    })
  })

  describe('dependencies', () => {
    describe('getForTask', () => {
      it('fetches dependencies for a task', async () => {
        const deps = {
          blockedBy: [{ dependencyId: 'd1', task: { id: 't2', title: 'Blocker' } }],
          blocking: [{ dependencyId: 'd2', task: { id: 't3', title: 'Blocked' } }],
        }
        mockFetch.mockImplementation(() => mockFetchResponse(deps))
        
        const result = await dependencies.getForTask('t1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/dependencies/task/t1', expect.any(Object))
        expect(result).toEqual(deps)
      })
    })

    describe('add', () => {
      it('adds a dependency', async () => {
        const newDep = { id: 'd3', taskId: 't1', dependsOnTaskId: 't2' }
        mockFetch.mockImplementation(() => mockFetchResponse(newDep))
        
        const result = await dependencies.add('t1', 't2')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/dependencies', {
          method: 'POST',
          headers: expect.any(Object),
          body: JSON.stringify({ taskId: 't1', dependsOnTaskId: 't2' }),
        })
        expect(result).toEqual(newDep)
      })
    })

    describe('remove', () => {
      it('removes a dependency', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ success: true }))
        
        const result = await dependencies.remove('d1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/dependencies/d1', {
          method: 'DELETE',
          headers: expect.any(Object),
        })
        expect(result.success).toBe(true)
      })
    })

    describe('getReady', () => {
      it('fetches tasks with all dependencies resolved', async () => {
        const readyTasks = [{ id: 't1', title: 'Ready Task' }]
        mockFetch.mockImplementation(() => mockFetchResponse(readyTasks))
        
        const result = await dependencies.getReady()
        
        expect(mockFetch).toHaveBeenCalledWith('/api/dependencies/ready', expect.any(Object))
        expect(result).toEqual(readyTasks)
      })
    })

    describe('getBlocked', () => {
      it('fetches blocked tasks with their blockers', async () => {
        const blockedTasks = [
          { id: 't1', title: 'Blocked', blockedBy: [{ id: 't2', title: 'Blocker' }] },
        ]
        mockFetch.mockImplementation(() => mockFetchResponse(blockedTasks))
        
        const result = await dependencies.getBlocked()
        
        expect(mockFetch).toHaveBeenCalledWith('/api/dependencies/blocked', expect.any(Object))
        expect(result).toEqual(blockedTasks)
      })
    })
  })

  describe('knowledge', () => {
    describe('list', () => {
      it('fetches all knowledge entries without filters', async () => {
        const entries = [{ id: 'k1', title: 'Entry 1', content: 'Content' }]
        mockFetch.mockImplementation(() => mockFetchResponse(entries))
        
        const result = await knowledge.list()
        
        expect(mockFetch).toHaveBeenCalledWith('/api/knowledge', expect.any(Object))
        expect(result).toEqual(entries)
      })

      it('fetches knowledge with projectId filter', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse([]))
        
        await knowledge.list({ projectId: 'proj1' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/knowledge?projectId=proj1', expect.any(Object))
      })

      it('fetches knowledge with category filter', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse([]))
        
        await knowledge.list({ category: 'architecture' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/knowledge?category=architecture', expect.any(Object))
      })

      it('fetches knowledge with search filter', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse([]))
        
        await knowledge.list({ search: 'database' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/knowledge?search=database', expect.any(Object))
      })

      it('fetches knowledge with multiple filters', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse([]))
        
        await knowledge.list({ projectId: 'proj1', category: 'api', search: 'auth' })
        
        expect(mockFetch).toHaveBeenCalledWith(
          '/api/knowledge?projectId=proj1&category=api&search=auth',
          expect.any(Object)
        )
      })
    })

    describe('get', () => {
      it('fetches a single knowledge entry', async () => {
        const entry = { id: 'k1', title: 'Entry', content: 'Content' }
        mockFetch.mockImplementation(() => mockFetchResponse(entry))
        
        const result = await knowledge.get('k1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/knowledge/k1', expect.any(Object))
        expect(result).toEqual(entry)
      })
    })

    describe('create', () => {
      it('creates a knowledge entry', async () => {
        const newEntry = { id: 'k2', title: 'New Entry', content: 'New content' }
        mockFetch.mockImplementation(() => mockFetchResponse(newEntry))
        
        const result = await knowledge.create({ title: 'New Entry', content: 'New content' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/knowledge', {
          method: 'POST',
          headers: expect.any(Object),
          body: JSON.stringify({ title: 'New Entry', content: 'New content' }),
        })
        expect(result).toEqual(newEntry)
      })

      it('creates a knowledge entry with all fields', async () => {
        const data = {
          title: 'Full Entry',
          content: 'Content',
          projectId: 'proj1',
          category: 'decisions',
          tags: ['api', 'auth'],
        }
        mockFetch.mockImplementation(() => mockFetchResponse({ id: 'k3', ...data }))
        
        await knowledge.create(data)
        
        expect(mockFetch).toHaveBeenCalledWith('/api/knowledge', expect.objectContaining({
          body: JSON.stringify(data),
        }))
      })
    })

    describe('update', () => {
      it('updates a knowledge entry', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ id: 'k1', title: 'Updated' }))
        
        const result = await knowledge.update('k1', { title: 'Updated' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/knowledge/k1', {
          method: 'PUT',
          headers: expect.any(Object),
          body: JSON.stringify({ title: 'Updated' }),
        })
        expect(result.title).toBe('Updated')
      })
    })

    describe('delete', () => {
      it('deletes a knowledge entry', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ success: true }))
        
        const result = await knowledge.delete('k1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/knowledge/k1', {
          method: 'DELETE',
          headers: expect.any(Object),
        })
        expect(result.success).toBe(true)
      })
    })

    describe('getCategories', () => {
      it('fetches available categories', async () => {
        const categories = ['architecture', 'decisions', 'api']
        mockFetch.mockImplementation(() => mockFetchResponse(categories))
        
        const result = await knowledge.getCategories()
        
        expect(mockFetch).toHaveBeenCalledWith('/api/knowledge/meta/categories', expect.any(Object))
        expect(result).toEqual(categories)
      })
    })

    describe('getCategoryOptions', () => {
      it('fetches category options with metadata', async () => {
        const options = [
          { value: 'architecture', label: 'Architecture', description: 'System architecture decisions' },
        ]
        mockFetch.mockImplementation(() => mockFetchResponse(options))
        
        const result = await knowledge.getCategoryOptions()
        
        expect(mockFetch).toHaveBeenCalledWith('/api/knowledge/meta/category-options', expect.any(Object))
        expect(result).toEqual(options)
      })
    })
  })

  describe('references', () => {
    describe('getForTask', () => {
      it('fetches references for a task', async () => {
        const refs = [{ id: 'r1', taskId: 't1', filePath: '/src/file.ts' }]
        mockFetch.mockImplementation(() => mockFetchResponse(refs))
        
        const result = await references.getForTask('t1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/references/task/t1', expect.any(Object))
        expect(result).toEqual(refs)
      })
    })

    describe('add', () => {
      it('adds a reference', async () => {
        const newRef = { id: 'r2', taskId: 't1', filePath: '/src/new.ts' }
        mockFetch.mockImplementation(() => mockFetchResponse(newRef))
        
        const result = await references.add({ taskId: 't1', filePath: '/src/new.ts' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/references', {
          method: 'POST',
          headers: expect.any(Object),
          body: JSON.stringify({ taskId: 't1', filePath: '/src/new.ts' }),
        })
        expect(result).toEqual(newRef)
      })

      it('adds a reference with description', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ id: 'r3' }))
        
        await references.add({ taskId: 't1', filePath: '/src/api.ts', description: 'API module' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/references', expect.objectContaining({
          body: JSON.stringify({ taskId: 't1', filePath: '/src/api.ts', description: 'API module' }),
        }))
      })
    })

    describe('update', () => {
      it('updates a reference', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ id: 'r1', description: 'Updated desc' }))
        
        const result = await references.update('r1', { description: 'Updated desc' })
        
        expect(mockFetch).toHaveBeenCalledWith('/api/references/r1', {
          method: 'PUT',
          headers: expect.any(Object),
          body: JSON.stringify({ description: 'Updated desc' }),
        })
        expect(result.description).toBe('Updated desc')
      })
    })

    describe('delete', () => {
      it('deletes a reference', async () => {
        mockFetch.mockImplementation(() => mockFetchResponse({ success: true }))
        
        const result = await references.delete('r1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/references/r1', {
          method: 'DELETE',
          headers: expect.any(Object),
        })
        expect(result.success).toBe(true)
      })
    })

    describe('getContext', () => {
      it('fetches task context with file contents', async () => {
        const context = {
          taskId: 't1',
          files: [{ path: '/src/file.ts', content: 'code here', exists: true }],
        }
        mockFetch.mockImplementation(() => mockFetchResponse(context))
        
        const result = await references.getContext('t1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/references/task/t1/context', expect.any(Object))
        expect(result).toEqual(context)
      })
    })

    describe('getSuggestions', () => {
      it('fetches file path suggestions for a project', async () => {
        const suggestions = [
          { path: '/README.md', exists: true, description: 'Project readme' },
          { path: '/src/index.ts', exists: true, description: 'Entry point' },
        ]
        mockFetch.mockImplementation(() => mockFetchResponse(suggestions))
        
        const result = await references.getSuggestions('proj1')
        
        expect(mockFetch).toHaveBeenCalledWith('/api/references/suggestions/proj1', expect.any(Object))
        expect(result).toEqual(suggestions)
      })
    })
  })

  describe('Edge cases and error handling', () => {
    it('handles network errors', async () => {
      mockFetch.mockImplementation(() => Promise.reject(new Error('Network error')))
      
      await expect(health.check()).rejects.toThrow('Network error')
    })

    it('handles empty response body error gracefully', async () => {
      mockFetch.mockImplementation(() => Promise.resolve({
        ok: false,
        status: 500,
        json: () => Promise.resolve({}),
      } as Response))
      
      await expect(health.check()).rejects.toThrow('Request failed')
    })

    it('correctly retrieves token from localStorage', async () => {
      mockLocalStorage.getItem.mockReturnValue('my-secure-token')
      mockFetch.mockImplementation(() => mockFetchResponse({ status: 'ok' }))
      
      await health.check()
      
      expect(mockLocalStorage.getItem).toHaveBeenCalledWith('token')
    })

    it('handles 404 errors', async () => {
      mockFetch.mockImplementation(() => mockFetchError('Not found', 404))
      
      await expect(tasks.get('nonexistent')).rejects.toThrow('Not found')
    })

    it('handles 403 forbidden errors', async () => {
      mockFetch.mockImplementation(() => mockFetchError('Forbidden', 403))
      
      await expect(projects.delete('protected-project')).rejects.toThrow('Forbidden')
    })
  })
})
