import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import * as schema from './schema.js'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dbPath = process.env.DATABASE_URL || path.join(__dirname, '../../data/mission-control.db')

// Ensure data directory exists
const dataDir = path.dirname(dbPath)
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

const sqlite = new Database(dbPath)
export const db = drizzle(sqlite, { schema })

// Initialize database with tables
export function initializeDatabase() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      status TEXT DEFAULT 'active',
      color TEXT,
      due_date TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS phases (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      name TEXT NOT NULL,
      description TEXT,
      position INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT DEFAULT 'backlog',
      priority TEXT DEFAULT 'medium',
      project_id TEXT REFERENCES projects(id),
      phase_id TEXT REFERENCES phases(id),
      assignee TEXT DEFAULT 'emma',
      due_date TEXT,
      position INTEGER DEFAULT 0,
      sub_agent_session TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      color TEXT
    );

    CREATE TABLE IF NOT EXISTS task_tags (
      task_id TEXT REFERENCES tasks(id) NOT NULL,
      tag_id TEXT REFERENCES tags(id) NOT NULL,
      PRIMARY KEY (task_id, tag_id)
    );

    CREATE TABLE IF NOT EXISTS task_notes (
      id TEXT PRIMARY KEY,
      task_id TEXT REFERENCES tasks(id) NOT NULL,
      content TEXT NOT NULL,
      author TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS activity_log (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      action TEXT NOT NULL,
      actor TEXT NOT NULL,
      details TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS emma_status (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      current_task_id TEXT REFERENCES tasks(id),
      status TEXT DEFAULT 'idle',
      status_message TEXT,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    -- Initialize emma_status singleton if not exists
    INSERT OR IGNORE INTO emma_status (id, status) VALUES (1, 'idle');

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      content TEXT NOT NULL,
      sender TEXT NOT NULL,
      status TEXT,
      metadata TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id);

    -- Subtasks table
    CREATE TABLE IF NOT EXISTS subtasks (
      id TEXT PRIMARY KEY,
      task_id TEXT REFERENCES tasks(id) NOT NULL,
      title TEXT NOT NULL,
      completed INTEGER DEFAULT 0,
      position INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_subtasks_task ON subtasks(task_id);

    -- Task dependencies table
    CREATE TABLE IF NOT EXISTS task_dependencies (
      id TEXT PRIMARY KEY,
      task_id TEXT REFERENCES tasks(id) NOT NULL,
      depends_on_task_id TEXT REFERENCES tasks(id) NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_task_deps_task ON task_dependencies(task_id);
    CREATE INDEX IF NOT EXISTS idx_task_deps_depends ON task_dependencies(depends_on_task_id);

    -- Knowledge base table
    CREATE TABLE IF NOT EXISTS knowledge_base (
      id TEXT PRIMARY KEY,
      project_id TEXT REFERENCES projects(id),
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT,
      tags TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_kb_project ON knowledge_base(project_id);

    -- Task references table (key files to read for context)
    CREATE TABLE IF NOT EXISTS task_references (
      id TEXT PRIMARY KEY,
      task_id TEXT REFERENCES tasks(id) NOT NULL,
      file_path TEXT NOT NULL,
      description TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_task_refs_task ON task_references(task_id);
  `)
  
  // Add goal/idea columns to projects table if missing
  const projectCols = sqlite.pragma('table_info(projects)') as { name: string }[]
  const projectColNames = projectCols.map(c => c.name)
  if (!projectColNames.includes('goal')) {
    sqlite.exec('ALTER TABLE projects ADD COLUMN goal TEXT')
  }
  if (!projectColNames.includes('idea')) {
    sqlite.exec('ALTER TABLE projects ADD COLUMN idea TEXT')
  }
  if (!projectColNames.includes('codebase_path')) {
    sqlite.exec('ALTER TABLE projects ADD COLUMN codebase_path TEXT')
  }
  if (!projectColNames.includes('context_files')) {
    sqlite.exec('ALTER TABLE projects ADD COLUMN context_files TEXT')
  }
  
  // Add goal/idea columns to phases table if missing
  const phaseCols = sqlite.pragma('table_info(phases)') as { name: string }[]
  const phaseColNames = phaseCols.map(c => c.name)
  if (!phaseColNames.includes('goal')) {
    sqlite.exec('ALTER TABLE phases ADD COLUMN goal TEXT')
  }
  if (!phaseColNames.includes('idea')) {
    sqlite.exec('ALTER TABLE phases ADD COLUMN idea TEXT')
  }
  
  // Add new columns to tasks table if missing
  const taskCols = sqlite.pragma('table_info(tasks)') as { name: string }[]
  const taskColNames = taskCols.map(c => c.name)
  if (!taskColNames.includes('working_notes')) {
    sqlite.exec('ALTER TABLE tasks ADD COLUMN working_notes TEXT')
  }
  if (!taskColNames.includes('estimated_minutes')) {
    sqlite.exec('ALTER TABLE tasks ADD COLUMN estimated_minutes INTEGER')
  }
  if (!taskColNames.includes('actual_minutes')) {
    sqlite.exec('ALTER TABLE tasks ADD COLUMN actual_minutes INTEGER')
  }
  
  console.log('✅ Database initialized')
}

export { sqlite }
