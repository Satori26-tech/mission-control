import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import Database from 'better-sqlite3'
import { v4 as uuidv4 } from 'uuid'
import bcrypt from 'bcryptjs'
import path from 'path'
import fs from 'fs'
import os from 'os'

describe('Database Schema', () => {
  let db: Database.Database
  let testDbPath: string

  beforeAll(() => {
    // Create a test database
    testDbPath = path.join(os.tmpdir(), `mission-control-test-${Date.now()}.db`)
    db = new Database(testDbPath)
    
    // Initialize schema
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        name TEXT NOT NULL,
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
        updatedAt TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        color TEXT DEFAULT '#6366f1',
        status TEXT DEFAULT 'active' CHECK(status IN ('active', 'completed', 'archived')),
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
        updatedAt TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS phases (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        projectId TEXT NOT NULL,
        position INTEGER DEFAULT 0,
        status TEXT DEFAULT 'active' CHECK(status IN ('active', 'completed')),
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
        updatedAt TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        status TEXT DEFAULT 'backlog' CHECK(status IN ('backlog', 'todo', 'in-progress', 'in-review', 'blocked', 'completed', 'done')),
        priority TEXT DEFAULT 'medium' CHECK(priority IN ('low', 'medium', 'high', 'urgent')),
        projectId TEXT,
        phaseId TEXT,
        assignee TEXT,
        dueDate TEXT,
        position INTEGER DEFAULT 0,
        subAgentSession TEXT,
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
        updatedAt TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE SET NULL,
        FOREIGN KEY (phaseId) REFERENCES phases(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS task_notes (
        id TEXT PRIMARY KEY,
        taskId TEXT NOT NULL,
        content TEXT NOT NULL,
        author TEXT DEFAULT 'user',
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (taskId) REFERENCES tasks(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS activity_log (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        actor TEXT NOT NULL,
        entityType TEXT NOT NULL,
        entityId TEXT,
        entityTitle TEXT,
        details TEXT,
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS agent_status (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        status TEXT DEFAULT 'idle' CHECK(status IN ('idle', 'working', 'waiting', 'error')),
        statusMessage TEXT,
        currentTaskId TEXT,
        updatedAt TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (currentTaskId) REFERENCES tasks(id) ON DELETE SET NULL
      );

      INSERT OR IGNORE INTO agent_status (id) VALUES (1);
    `)
  })

  afterAll(() => {
    db.close()
    // Clean up test database
    try {
      fs.unlinkSync(testDbPath)
    } catch {
      // Ignore errors
    }
  })

  beforeEach(() => {
    // Clear tables in correct order to respect foreign keys
    db.exec('DELETE FROM task_notes')
    db.exec('DELETE FROM activity_log')
    db.exec('DELETE FROM tasks')
    db.exec('DELETE FROM phases')
    db.exec('DELETE FROM projects')
    db.exec('DELETE FROM users')
  })

  describe('Users Table', () => {
    it('creates a user with all required fields', () => {
      const userId = uuidv4()
      const hashedPassword = bcrypt.hashSync('password123', 10)

      const stmt = db.prepare('INSERT INTO users (id, email, password, name) VALUES (?, ?, ?, ?)')
      const result = stmt.run(userId, 'test@example.com', hashedPassword, 'Test User')

      expect(result.changes).toBe(1)

      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>
      expect(user).toBeDefined()
      expect(user.email).toBe('test@example.com')
      expect(user.name).toBe('Test User')
    })

    it('enforces unique email constraint', () => {
      const stmt = db.prepare('INSERT INTO users (id, email, password, name) VALUES (?, ?, ?, ?)')
      stmt.run(uuidv4(), 'test@example.com', 'hash1', 'User 1')

      expect(() => {
        stmt.run(uuidv4(), 'test@example.com', 'hash2', 'User 2')
      }).toThrow()
    })

    it('requires email field', () => {
      expect(() => {
        db.prepare('INSERT INTO users (id, password, name) VALUES (?, ?, ?)').run(uuidv4(), 'hash', 'Test')
      }).toThrow()
    })
  })

  describe('Projects Table', () => {
    it('creates a project with defaults', () => {
      const projectId = uuidv4()
      db.prepare('INSERT INTO projects (id, name) VALUES (?, ?)').run(projectId, 'Test Project')

      const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as Record<string, unknown>
      expect(project.name).toBe('Test Project')
      expect(project.status).toBe('active')
      expect(project.color).toBe('#6366f1')
    })

    it('validates status enum', () => {
      expect(() => {
        db.prepare('INSERT INTO projects (id, name, status) VALUES (?, ?, ?)').run(uuidv4(), 'Test', 'invalid')
      }).toThrow()
    })

    it('allows valid status values', () => {
      const statuses = ['active', 'completed', 'archived']
      statuses.forEach(status => {
        const id = uuidv4()
        db.prepare('INSERT INTO projects (id, name, status) VALUES (?, ?, ?)').run(id, `Project ${status}`, status)
        const project = db.prepare('SELECT status FROM projects WHERE id = ?').get(id) as Record<string, unknown>
        expect(project.status).toBe(status)
      })
    })
  })

  describe('Tasks Table', () => {
    it('creates a task with all fields', () => {
      const projectId = uuidv4()
      db.prepare('INSERT INTO projects (id, name) VALUES (?, ?)').run(projectId, 'Project')

      const taskId = uuidv4()
      db.prepare(`
        INSERT INTO tasks (id, title, description, status, priority, projectId, assignee, dueDate)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(taskId, 'Test Task', 'Description', 'todo', 'high', projectId, 'emma', '2024-12-31')

      const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId) as Record<string, unknown>
      expect(task.title).toBe('Test Task')
      expect(task.status).toBe('todo')
      expect(task.priority).toBe('high')
      expect(task.projectId).toBe(projectId)
    })

    it('validates status enum', () => {
      expect(() => {
        db.prepare('INSERT INTO tasks (id, title, status) VALUES (?, ?, ?)').run(uuidv4(), 'Task', 'invalid-status')
      }).toThrow()
    })

    it('validates priority enum', () => {
      expect(() => {
        db.prepare('INSERT INTO tasks (id, title, priority) VALUES (?, ?, ?)').run(uuidv4(), 'Task', 'invalid-priority')
      }).toThrow()
    })

    it('allows all valid status values', () => {
      const statuses = ['backlog', 'todo', 'in-progress', 'in-review', 'blocked', 'completed', 'done']
      statuses.forEach(status => {
        const id = uuidv4()
        db.prepare('INSERT INTO tasks (id, title, status) VALUES (?, ?, ?)').run(id, `Task ${status}`, status)
        const task = db.prepare('SELECT status FROM tasks WHERE id = ?').get(id) as Record<string, unknown>
        expect(task.status).toBe(status)
      })
    })

    it('allows all valid priority values', () => {
      const priorities = ['low', 'medium', 'high', 'urgent']
      priorities.forEach(priority => {
        const id = uuidv4()
        db.prepare('INSERT INTO tasks (id, title, priority) VALUES (?, ?, ?)').run(id, `Task ${priority}`, priority)
        const task = db.prepare('SELECT priority FROM tasks WHERE id = ?').get(id) as Record<string, unknown>
        expect(task.priority).toBe(priority)
      })
    })

    it('sets projectId to NULL when project is deleted', () => {
      const projectId = uuidv4()
      db.prepare('INSERT INTO projects (id, name) VALUES (?, ?)').run(projectId, 'Project')

      const taskId = uuidv4()
      db.prepare('INSERT INTO tasks (id, title, projectId) VALUES (?, ?, ?)').run(taskId, 'Task', projectId)

      db.prepare('DELETE FROM projects WHERE id = ?').run(projectId)

      const task = db.prepare('SELECT projectId FROM tasks WHERE id = ?').get(taskId) as Record<string, unknown>
      expect(task.projectId).toBeNull()
    })
  })

  describe('Task Notes Table', () => {
    it('creates a task note', () => {
      const taskId = uuidv4()
      db.prepare('INSERT INTO tasks (id, title) VALUES (?, ?)').run(taskId, 'Task')

      const noteId = uuidv4()
      db.prepare('INSERT INTO task_notes (id, taskId, content, author) VALUES (?, ?, ?, ?)')
        .run(noteId, taskId, 'Test note content', 'user')

      const note = db.prepare('SELECT * FROM task_notes WHERE id = ?').get(noteId) as Record<string, unknown>
      expect(note.content).toBe('Test note content')
      expect(note.author).toBe('user')
    })

    it('cascades delete when task is deleted', () => {
      const taskId = uuidv4()
      db.prepare('INSERT INTO tasks (id, title) VALUES (?, ?)').run(taskId, 'Task')

      const noteId = uuidv4()
      db.prepare('INSERT INTO task_notes (id, taskId, content) VALUES (?, ?, ?)').run(noteId, taskId, 'Note')

      db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId)

      const note = db.prepare('SELECT * FROM task_notes WHERE id = ?').get(noteId)
      expect(note).toBeUndefined()
    })
  })

  describe('Activity Log Table', () => {
    it('creates an activity log entry', () => {
      const activityId = uuidv4()
      db.prepare(`
        INSERT INTO activity_log (id, type, actor, entityType, entityId, entityTitle, details)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(activityId, 'task_created', 'human', 'task', 'task-123', 'Test Task', '{"field":"value"}')

      const activity = db.prepare('SELECT * FROM activity_log WHERE id = ?').get(activityId) as Record<string, unknown>
      expect(activity.type).toBe('task_created')
      expect(activity.actor).toBe('human')
      expect(activity.entityType).toBe('task')
    })

    it('allows JSON details field', () => {
      const activityId = uuidv4()
      const details = JSON.stringify({ oldStatus: 'todo', newStatus: 'done' })
      db.prepare('INSERT INTO activity_log (id, type, actor, entityType, details) VALUES (?, ?, ?, ?, ?)')
        .run(activityId, 'task_updated', 'agent', 'task', details)

      const activity = db.prepare('SELECT details FROM activity_log WHERE id = ?').get(activityId) as Record<string, unknown>
      expect(JSON.parse(activity.details as string)).toEqual({ oldStatus: 'todo', newStatus: 'done' })
    })
  })

  describe('Agent Status Table', () => {
    it('has singleton constraint (only id=1 allowed)', () => {
      // There should already be one row from initialization
      const count = db.prepare('SELECT COUNT(*) as count FROM agent_status').get() as { count: number }
      expect(count.count).toBe(1)

      // Trying to insert another row should fail
      expect(() => {
        db.prepare('INSERT INTO agent_status (id, status) VALUES (?, ?)').run(2, 'idle')
      }).toThrow()
    })

    it('validates status enum', () => {
      expect(() => {
        db.prepare('UPDATE agent_status SET status = ? WHERE id = 1').run('invalid')
      }).toThrow()
    })

    it('allows all valid status values', () => {
      const statuses = ['idle', 'working', 'waiting', 'error']
      statuses.forEach(status => {
        db.prepare('UPDATE agent_status SET status = ? WHERE id = 1').run(status)
        const result = db.prepare('SELECT status FROM agent_status WHERE id = 1').get() as Record<string, unknown>
        expect(result.status).toBe(status)
      })
    })
  })

  describe('Phases Table', () => {
    it('creates a phase linked to project', () => {
      const projectId = uuidv4()
      db.prepare('INSERT INTO projects (id, name) VALUES (?, ?)').run(projectId, 'Project')

      const phaseId = uuidv4()
      db.prepare('INSERT INTO phases (id, name, projectId, position) VALUES (?, ?, ?, ?)')
        .run(phaseId, 'Phase 1', projectId, 0)

      const phase = db.prepare('SELECT * FROM phases WHERE id = ?').get(phaseId) as Record<string, unknown>
      expect(phase.name).toBe('Phase 1')
      expect(phase.projectId).toBe(projectId)
      expect(phase.position).toBe(0)
    })

    it('cascades delete when project is deleted', () => {
      const projectId = uuidv4()
      db.prepare('INSERT INTO projects (id, name) VALUES (?, ?)').run(projectId, 'Project')

      const phaseId = uuidv4()
      db.prepare('INSERT INTO phases (id, name, projectId) VALUES (?, ?, ?)').run(phaseId, 'Phase', projectId)

      db.prepare('DELETE FROM projects WHERE id = ?').run(projectId)

      const phase = db.prepare('SELECT * FROM phases WHERE id = ?').get(phaseId)
      expect(phase).toBeUndefined()
    })
  })

  describe('Foreign Key Constraints', () => {
    it('enforces task-project relationship', () => {
      expect(() => {
        db.prepare('INSERT INTO tasks (id, title, projectId) VALUES (?, ?, ?)')
          .run(uuidv4(), 'Task', 'non-existent-project')
      }).toThrow()
    })

    it('enforces phase-project relationship', () => {
      expect(() => {
        db.prepare('INSERT INTO phases (id, name, projectId) VALUES (?, ?, ?)')
          .run(uuidv4(), 'Phase', 'non-existent-project')
      }).toThrow()
    })

    it('enforces task_notes-task relationship', () => {
      expect(() => {
        db.prepare('INSERT INTO task_notes (id, taskId, content) VALUES (?, ?, ?)')
          .run(uuidv4(), 'non-existent-task', 'Note')
      }).toThrow()
    })
  })
})
