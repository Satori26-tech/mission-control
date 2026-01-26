import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').unique().notNull(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  role: text('role').default('user'),
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
  updatedAt: text('updated_at').default('CURRENT_TIMESTAMP'),
})

export const projects = sqliteTable('projects', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  goal: text('goal'), // GISMO: 2-3 sentence goal statement
  idea: text('idea'), // GISMO: 2-3 paragraph context/vision
  status: text('status').default('active'), // active, on-hold, completed, archived
  color: text('color'),
  dueDate: text('due_date'),
  codebasePath: text('codebase_path'), // Path to the project's codebase (e.g., ~/Code/smartshot)
  contextFiles: text('context_files'), // JSON array of key files to read for context (e.g., ["ARCHITECTURE.md", "README.md"])
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
  updatedAt: text('updated_at').default('CURRENT_TIMESTAMP'),
})

export const phases = sqliteTable('phases', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id).notNull(),
  name: text('name').notNull(),
  description: text('description'),
  goal: text('goal'), // GISMO: 2-3 sentence goal for this phase
  idea: text('idea'), // GISMO: 2-3 paragraph context for this phase
  position: integer('position').default(0),
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
  updatedAt: text('updated_at').default('CURRENT_TIMESTAMP'),
})

export const tasks = sqliteTable('tasks', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description'),
  workingNotes: text('working_notes'), // Persistent context for AI - findings, approaches tried, etc.
  status: text('status').default('backlog'), // backlog, todo, in-progress, in-review, blocked, completed
  priority: text('priority').default('medium'), // low, medium, high, urgent
  projectId: text('project_id').references(() => projects.id),
  phaseId: text('phase_id').references(() => phases.id),
  assignee: text('assignee').default('emma'), // emma, human, sub-agent
  dueDate: text('due_date'),
  position: integer('position').default(0),
  subAgentSession: text('sub_agent_session'),
  estimatedMinutes: integer('estimated_minutes'), // Time estimate
  actualMinutes: integer('actual_minutes'), // Actual time spent
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
  updatedAt: text('updated_at').default('CURRENT_TIMESTAMP'),
})

export const tags = sqliteTable('tags', {
  id: text('id').primaryKey(),
  name: text('name').unique().notNull(),
  color: text('color'),
})

export const taskTags = sqliteTable('task_tags', {
  taskId: text('task_id').references(() => tasks.id).notNull(),
  tagId: text('tag_id').references(() => tags.id).notNull(),
})

export const taskNotes = sqliteTable('task_notes', {
  id: text('id').primaryKey(),
  taskId: text('task_id').references(() => tasks.id).notNull(),
  content: text('content').notNull(),
  author: text('author').notNull(), // emma, human, system
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
})

// Subtasks - checkable items within a task
export const subtasks = sqliteTable('subtasks', {
  id: text('id').primaryKey(),
  taskId: text('task_id').references(() => tasks.id).notNull(),
  title: text('title').notNull(),
  completed: integer('completed', { mode: 'boolean' }).default(false),
  position: integer('position').default(0),
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
})

// Task dependencies - which tasks block other tasks
export const taskDependencies = sqliteTable('task_dependencies', {
  id: text('id').primaryKey(),
  taskId: text('task_id').references(() => tasks.id).notNull(), // The task that is blocked
  dependsOnTaskId: text('depends_on_task_id').references(() => tasks.id).notNull(), // The blocking task
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
})

// Knowledge base - accumulated project wisdom
export const knowledgeBase = sqliteTable('knowledge_base', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id), // Optional - can be global
  title: text('title').notNull(),
  content: text('content').notNull(), // Markdown content
  category: text('category'), // architecture, decisions, how-to, reference, etc.
  tags: text('tags'), // JSON array of tags for searching
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
  updatedAt: text('updated_at').default('CURRENT_TIMESTAMP'),
})

// Task references - key files to read for context when working on a task
export const taskReferences = sqliteTable('task_references', {
  id: text('id').primaryKey(),
  taskId: text('task_id').references(() => tasks.id).notNull(),
  filePath: text('file_path').notNull(), // Relative path from codebase root
  description: text('description'), // Why this file is relevant
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
})

export const activityLog = sqliteTable('activity_log', {
  id: text('id').primaryKey(),
  entityType: text('entity_type').notNull(), // task, project
  entityId: text('entity_id').notNull(),
  action: text('action').notNull(), // created, updated, deleted, status_changed
  actor: text('actor').notNull(), // emma, human, system
  details: text('details'), // JSON
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
})

export const emmaStatus = sqliteTable('emma_status', {
  id: integer('id').primaryKey(),
  currentTaskId: text('current_task_id').references(() => tasks.id),
  status: text('status').default('idle'), // idle, working, waiting, offline
  statusMessage: text('status_message'),
  updatedAt: text('updated_at').default('CURRENT_TIMESTAMP'),
})

// Alias for generic agent reference
export const agentStatus = emmaStatus

export const chatMessages = sqliteTable('chat_messages', {
  id: text('id').primaryKey(),
  sessionId: text('session_id').notNull(), // Group messages by session
  content: text('content').notNull(),
  sender: text('sender').notNull(), // user, agent, system
  status: text('status'), // sending, sent, error
  metadata: text('metadata'), // JSON - for tool calls, etc.
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
})

// Types
export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
export type Project = typeof projects.$inferSelect
export type NewProject = typeof projects.$inferInsert
export type Phase = typeof phases.$inferSelect
export type NewPhase = typeof phases.$inferInsert
export type Task = typeof tasks.$inferSelect
export type NewTask = typeof tasks.$inferInsert
export type Tag = typeof tags.$inferSelect
export type NewTag = typeof tags.$inferInsert
export type TaskNote = typeof taskNotes.$inferSelect
export type NewTaskNote = typeof taskNotes.$inferInsert
export type Subtask = typeof subtasks.$inferSelect
export type NewSubtask = typeof subtasks.$inferInsert
export type TaskDependency = typeof taskDependencies.$inferSelect
export type NewTaskDependency = typeof taskDependencies.$inferInsert
export type KnowledgeBaseEntry = typeof knowledgeBase.$inferSelect
export type NewKnowledgeBaseEntry = typeof knowledgeBase.$inferInsert
export type TaskReference = typeof taskReferences.$inferSelect
export type NewTaskReference = typeof taskReferences.$inferInsert
export type ActivityLogEntry = typeof activityLog.$inferSelect
export type EmmaStatusRecord = typeof emmaStatus.$inferSelect
export type ChatMessage = typeof chatMessages.$inferSelect
export type NewChatMessage = typeof chatMessages.$inferInsert
