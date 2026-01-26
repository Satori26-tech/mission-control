export type TaskStatus = 'backlog' | 'todo' | 'in-progress' | 'in-review' | 'blocked' | 'completed'
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'
export type Assignee = 'agent' | 'human' | 'sub-agent'
export type ProjectStatus = 'active' | 'on-hold' | 'completed' | 'archived'
export type AgentStatusType = 'idle' | 'working' | 'waiting' | 'offline'

// Legacy alias
export type EmmaStatus = AgentStatusType

export interface User {
  id: string
  email: string
  name: string
  role: string
}

export interface Project {
  id: string
  name: string
  description?: string
  goal?: string  // GISMO: 2-3 sentence goal
  idea?: string  // GISMO: 2-3 paragraph context
  status: ProjectStatus
  color?: string
  dueDate?: string
  createdAt: string
  updatedAt: string
  taskCount?: number
  completedCount?: number
  progress?: number
  phases?: Phase[]
}

export interface Phase {
  id: string
  projectId: string
  name: string
  description?: string
  goal?: string  // GISMO: 2-3 sentence goal for this phase
  idea?: string  // GISMO: 2-3 paragraph context for this phase
  position: number
  createdAt: string
  updatedAt: string
  taskCount?: number
  completedCount?: number
}

export interface Task {
  id: string
  title: string
  description?: string
  status: TaskStatus
  priority: TaskPriority
  projectId?: string
  phaseId?: string
  assignee: Assignee
  dueDate?: string
  position: number
  subAgentSession?: string
  createdAt: string
  updatedAt: string
  project?: {
    name: string
    color?: string
  }
  phase?: {
    name: string
    position: number
  }
  notes?: TaskNote[]
}

export interface TaskNote {
  id: string
  taskId: string
  content: string
  author: string
  createdAt: string
}

export interface ActivityLogEntry {
  id: string
  entityType: 'task' | 'project'
  entityId: string
  action: 'created' | 'updated' | 'deleted' | 'status_changed'
  actor: string
  details?: Record<string, unknown>
  createdAt: string
}

export interface EmmaStatusResponse {
  status: EmmaStatus
  statusMessage?: string
  currentTask?: {
    id: string
    title: string
  }
  updatedAt?: string
}

export interface AuthResponse {
  token: string
  user: User
}

// API Response types
export interface ApiError {
  error: string
}
