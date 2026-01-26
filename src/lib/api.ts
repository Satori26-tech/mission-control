import type { 
  User, Project, Task, TaskNote, ActivityLogEntry, 
  EmmaStatusResponse, AuthResponse, Phase 
} from '@/types'

const API_URL = '/api'

// Get auth token from localStorage
function getToken(): string | null {
  return localStorage.getItem('token')
}

// Generic fetch wrapper
async function fetchApi<T>(
  endpoint: string, 
  options: RequestInit = {}
): Promise<T> {
  const token = getToken()
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...options.headers as Record<string, string>,
  }
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  })
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }))
    throw new Error(error.error || 'Request failed')
  }
  
  return response.json()
}

// Auth API
export const auth = {
  login: (email: string, password: string) =>
    fetchApi<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  
  me: () => fetchApi<User>('/auth/me'),
  
  changePassword: (currentPassword: string, newPassword: string) =>
    fetchApi<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
}

// Projects API
export const projects = {
  list: () => fetchApi<Project[]>('/projects'),
  
  get: (id: string) => fetchApi<Project & { tasks: Task[] }>(`/projects/${id}`),
  
  create: (data: Partial<Project>) =>
    fetchApi<Project>('/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  
  update: (id: string, data: Partial<Project>) =>
    fetchApi<Project>(`/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  
  delete: (id: string) =>
    fetchApi<{ message: string }>(`/projects/${id}`, {
      method: 'DELETE',
    }),
}

// Phases API
export const phasesApi = {
  listByProject: (projectId: string) => 
    fetchApi<Phase[]>(`/phases/project/${projectId}`),
  
  get: (id: string) => fetchApi<Phase & { tasks: Task[] }>(`/phases/${id}`),
  
  create: (data: { projectId: string; name: string; description?: string }) =>
    fetchApi<Phase>('/phases', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  
  update: (id: string, data: Partial<Phase>) =>
    fetchApi<Phase>(`/phases/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  
  delete: (id: string) =>
    fetchApi<{ message: string }>(`/phases/${id}`, {
      method: 'DELETE',
    }),
  
  reorder: (phaseIds: string[]) =>
    fetchApi<{ message: string }>('/phases/reorder', {
      method: 'PUT',
      body: JSON.stringify({ phaseIds }),
    }),
}

// Tasks API
export const tasks = {
  list: (filters?: { status?: string; priority?: string; projectId?: string; phaseId?: string; assignee?: string }) => {
    const params = new URLSearchParams()
    if (filters?.status) params.set('status', filters.status)
    if (filters?.priority) params.set('priority', filters.priority)
    if (filters?.projectId) params.set('projectId', filters.projectId)
    if (filters?.phaseId) params.set('phaseId', filters.phaseId)
    if (filters?.assignee) params.set('assignee', filters.assignee)
    const query = params.toString()
    return fetchApi<Task[]>(`/tasks${query ? `?${query}` : ''}`)
  },
  
  get: (id: string) => fetchApi<Task>(`/tasks/${id}`),
  
  create: (data: Partial<Task>) =>
    fetchApi<Task>('/tasks', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  
  update: (id: string, data: Partial<Task>) =>
    fetchApi<Task>(`/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  
  delete: (id: string) =>
    fetchApi<{ message: string }>(`/tasks/${id}`, {
      method: 'DELETE',
    }),
  
  addNote: (taskId: string, content: string, author: string = 'human') =>
    fetchApi<TaskNote>(`/tasks/${taskId}/notes`, {
      method: 'POST',
      body: JSON.stringify({ content, author }),
    }),
  
  reorder: (taskIds: string[]) =>
    fetchApi<{ message: string }>('/tasks/reorder', {
      method: 'PUT',
      body: JSON.stringify({ taskIds }),
    }),
}

// Agent API (for AI assistant status)
export const agent = {
  getStatus: () => fetchApi<EmmaStatusResponse>('/agent/status'),
  
  updateStatus: (data: { status?: string; statusMessage?: string; currentTaskId?: string }) =>
    fetchApi<{ message: string; updatedAt: string }>('/agent/status', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  
  getTasks: () => fetchApi<{
    todo: Task[]
    inProgress: Task[]
    blocked: Task[]
    backlog: Task[]
  }>('/agent/tasks'),
}

// Claude Usage API
export const claude = {
  getUsage: () => fetchApi<{
    daily: {
      inputTokens: number
      outputTokens: number
      inputLimit: number
      outputLimit: number
      resetAt: string
    }
    session: {
      inputTokens: number
      outputTokens: number
      cost: number | null
    }
    model: string
    status: 'ok' | 'warning' | 'limit_reached'
    lastUpdated: string
  }>('/claude/usage'),
}

// Activity API
export const activity = {
  list: (limit: number = 50) => 
    fetchApi<ActivityLogEntry[]>(`/activity?limit=${limit}`),
  
  forEntity: (entityType: string, entityId: string) =>
    fetchApi<ActivityLogEntry[]>(`/activity?entityType=${entityType}&entityId=${entityId}`),
}

// Health check
export const health = {
  check: () => fetchApi<{ status: string; timestamp: string }>('/health'),
}
