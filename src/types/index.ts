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
  codebasePath?: string  // Path to project codebase (e.g., ~/Code/smartshot)
  contextFiles?: string  // JSON array of key files to read for context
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
  workingNotes?: string  // Persistent context for AI - findings, approaches tried
  status: TaskStatus
  priority: TaskPriority
  projectId?: string
  phaseId?: string
  assignee: Assignee
  dueDate?: string
  position: number
  subAgentSession?: string
  estimatedMinutes?: number
  actualMinutes?: number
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
  subtasks?: Subtask[]
  labels?: Label[]
  dependencies?: TaskDependency[]
  references?: TaskReference[]
}

export interface TaskNote {
  id: string
  taskId: string
  content: string
  author: string
  createdAt: string
}

export interface Subtask {
  id: string
  taskId: string
  title: string
  completed: boolean
  position: number
  createdAt: string
}

export interface Label {
  id: string
  name: string
  color?: string
}

export interface TaskDependency {
  id: string
  taskId: string
  dependsOnTaskId: string
  createdAt: string
  dependsOnTask?: Task
}

export interface KnowledgeBaseEntry {
  id: string
  projectId?: string
  title: string
  content: string
  category?: string
  tags?: string  // JSON array
  createdAt: string
  updatedAt: string
  project?: Project
}

export interface TaskReference {
  id: string
  taskId: string
  filePath: string
  description?: string
  createdAt: string
}

export interface TaskContext {
  task: Task
  project: Project | null
  codebasePath: string
  files: Array<{
    path: string
    description: string | null
    content: string | null
    error: string | null
    source: 'task' | 'project'
  }>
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
