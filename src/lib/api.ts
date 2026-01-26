import type { 
  User, Project, Task, TaskNote, ActivityLogEntry, 
  EmmaStatusResponse, AuthResponse, Phase, Subtask, Label,
  TaskDependency, KnowledgeBaseEntry, TaskReference, TaskContext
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

// Subtasks API
export const subtasks = {
  listByTask: (taskId: string) => 
    fetchApi<Subtask[]>(`/subtasks/task/${taskId}`),
  
  create: (data: { taskId: string; title: string; position?: number }) =>
    fetchApi<Subtask>('/subtasks', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  
  update: (id: string, data: Partial<Subtask>) =>
    fetchApi<Subtask>(`/subtasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  
  toggle: (id: string) =>
    fetchApi<Subtask>(`/subtasks/${id}/toggle`, {
      method: 'POST',
    }),
  
  delete: (id: string) =>
    fetchApi<{ success: boolean }>(`/subtasks/${id}`, {
      method: 'DELETE',
    }),
  
  reorder: (taskId: string, subtaskIds: string[]) =>
    fetchApi<Subtask[]>(`/subtasks/task/${taskId}/reorder`, {
      method: 'POST',
      body: JSON.stringify({ subtaskIds }),
    }),
}

// Labels API
export const labels = {
  list: () => fetchApi<Label[]>('/labels'),
  
  create: (data: { name: string; color?: string }) =>
    fetchApi<Label>('/labels', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  
  update: (id: string, data: Partial<Label>) =>
    fetchApi<Label>(`/labels/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  
  delete: (id: string) =>
    fetchApi<{ success: boolean }>(`/labels/${id}`, {
      method: 'DELETE',
    }),
  
  getForTask: (taskId: string) =>
    fetchApi<Label[]>(`/labels/task/${taskId}`),
  
  addToTask: (taskId: string, labelId: string) =>
    fetchApi<Label[]>(`/labels/task/${taskId}`, {
      method: 'POST',
      body: JSON.stringify({ labelId }),
    }),
  
  removeFromTask: (taskId: string, labelId: string) =>
    fetchApi<Label[]>(`/labels/task/${taskId}/${labelId}`, {
      method: 'DELETE',
    }),
  
  setForTask: (taskId: string, labelIds: string[]) =>
    fetchApi<Label[]>(`/labels/task/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify({ labelIds }),
    }),
}

// Dependencies API
export const dependencies = {
  getForTask: (taskId: string) =>
    fetchApi<{
      blockedBy: Array<{ dependencyId: string; task: Task }>
      blocking: Array<{ dependencyId: string; task: Task }>
    }>(`/dependencies/task/${taskId}`),
  
  add: (taskId: string, dependsOnTaskId: string) =>
    fetchApi<TaskDependency>('/dependencies', {
      method: 'POST',
      body: JSON.stringify({ taskId, dependsOnTaskId }),
    }),
  
  remove: (dependencyId: string) =>
    fetchApi<{ success: boolean }>(`/dependencies/${dependencyId}`, {
      method: 'DELETE',
    }),
  
  getReady: () => fetchApi<Task[]>('/dependencies/ready'),
  
  getBlocked: () => fetchApi<Array<Task & { blockedBy: Task[] }>>('/dependencies/blocked'),
}

// Knowledge Base API
export const knowledge = {
  list: (filters?: { projectId?: string; category?: string; search?: string }) => {
    const params = new URLSearchParams()
    if (filters?.projectId) params.set('projectId', filters.projectId)
    if (filters?.category) params.set('category', filters.category)
    if (filters?.search) params.set('search', filters.search)
    const query = params.toString()
    return fetchApi<KnowledgeBaseEntry[]>(`/knowledge${query ? `?${query}` : ''}`)
  },
  
  get: (id: string) => fetchApi<KnowledgeBaseEntry>(`/knowledge/${id}`),
  
  create: (data: { projectId?: string; title: string; content: string; category?: string; tags?: string[] }) =>
    fetchApi<KnowledgeBaseEntry>('/knowledge', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  
  update: (id: string, data: Partial<KnowledgeBaseEntry>) =>
    fetchApi<KnowledgeBaseEntry>(`/knowledge/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  
  delete: (id: string) =>
    fetchApi<{ success: boolean }>(`/knowledge/${id}`, {
      method: 'DELETE',
    }),
  
  getCategories: () => fetchApi<string[]>('/knowledge/meta/categories'),
  
  getCategoryOptions: () => fetchApi<Array<{ value: string; label: string; description: string }>>('/knowledge/meta/category-options'),
}

// Task References API
export const references = {
  getForTask: (taskId: string) =>
    fetchApi<TaskReference[]>(`/references/task/${taskId}`),
  
  add: (data: { taskId: string; filePath: string; description?: string }) =>
    fetchApi<TaskReference>('/references', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  
  update: (id: string, data: Partial<TaskReference>) =>
    fetchApi<TaskReference>(`/references/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  
  delete: (id: string) =>
    fetchApi<{ success: boolean }>(`/references/${id}`, {
      method: 'DELETE',
    }),
  
  getContext: (taskId: string) =>
    fetchApi<TaskContext>(`/references/task/${taskId}/context`),
  
  getSuggestions: (projectId: string) =>
    fetchApi<Array<{ path: string; exists: boolean; description: string }>>(`/references/suggestions/${projectId}`),
}
