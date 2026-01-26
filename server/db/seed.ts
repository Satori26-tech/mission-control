import { db, initializeDatabase } from './index.js'
import { users, projects, tasks, phases, emmaStatus } from './schema.js'
import bcrypt from 'bcryptjs'
import { v4 as uuid } from 'uuid'

async function seed() {
  console.log('🌱 Seeding database...')
  
  // Initialize tables
  initializeDatabase()
  
  // Create admin user
  const passwordHash = await bcrypt.hash('admin', 10)
  const adminId = uuid()
  
  try {
    db.insert(users).values({
      id: adminId,
      email: 'admin@local',
      passwordHash,
      name: 'Admin',
      role: 'admin',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }).run()
    console.log('✅ Created admin user: admin@local')
  } catch (e: unknown) {
    const error = e as Error
    if (error.message?.includes('UNIQUE constraint')) {
      console.log('ℹ️ Admin user already exists')
    } else {
      throw e
    }
  }
  
  // Create sample project: Mission Control
  const missionControlId = uuid()
  
  try {
    db.insert(projects).values({
      id: missionControlId,
      name: 'Mission Control',
      description: 'Task and project management for AI-human collaboration',
      status: 'active',
      color: '#10b981',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }).run()
    console.log('✅ Created project: Mission Control')
  } catch (e: unknown) {
    const error = e as Error
    if (error.message?.includes('UNIQUE constraint')) {
      console.log('ℹ️ Project already exists')
    }
  }
  
  // Create sample phases
  const phase1Id = uuid()
  const phase2Id = uuid()
  const phase3Id = uuid()
  
  const samplePhases = [
    {
      id: phase1Id,
      projectId: missionControlId,
      name: 'Phase 1: Foundation',
      description: 'Core setup and MVP features',
      position: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: phase2Id,
      projectId: missionControlId,
      name: 'Phase 2: Enhanced UI',
      description: 'Kanban, drag-drop, and polish',
      position: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: phase3Id,
      projectId: missionControlId,
      name: 'Phase 3: Testing',
      description: 'Unit tests, integration tests, E2E',
      position: 2,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ]
  
  for (const phase of samplePhases) {
    try {
      db.insert(phases).values(phase).run()
      console.log(`✅ Created phase: ${phase.name}`)
    } catch (e) {
      console.log(`ℹ️ Phase may already exist`)
    }
  }
  
  // Create sample tasks
  const sampleTasks = [
    {
      id: uuid(),
      title: 'Set up project structure',
      description: 'Initialize React + Vite + Tailwind project with Express backend',
      status: 'completed',
      priority: 'high',
      projectId: missionControlId,
      phaseId: phase1Id,
      assignee: 'agent',
      position: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: uuid(),
      title: 'Create database schema',
      description: 'Design and implement SQLite schema with Drizzle ORM',
      status: 'completed',
      priority: 'high',
      projectId: missionControlId,
      phaseId: phase1Id,
      assignee: 'agent',
      position: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: uuid(),
      title: 'Implement Kanban board',
      description: 'Add drag-and-drop Kanban view with status columns',
      status: 'in-progress',
      priority: 'high',
      projectId: missionControlId,
      phaseId: phase2Id,
      assignee: 'agent',
      position: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: uuid(),
      title: 'Add dark/light theme toggle',
      description: 'Allow users to switch between dark and light themes',
      status: 'todo',
      priority: 'medium',
      projectId: missionControlId,
      phaseId: phase2Id,
      assignee: 'agent',
      position: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: uuid(),
      title: 'Write unit tests',
      description: 'Add comprehensive unit tests for all components',
      status: 'todo',
      priority: 'high',
      projectId: missionControlId,
      phaseId: phase3Id,
      assignee: 'agent',
      position: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: uuid(),
      title: 'Write E2E tests',
      description: 'Add Playwright E2E tests for critical user flows',
      status: 'backlog',
      priority: 'medium',
      projectId: missionControlId,
      phaseId: phase3Id,
      assignee: 'agent',
      position: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ]
  
  for (const task of sampleTasks) {
    try {
      db.insert(tasks).values(task).run()
      console.log(`✅ Created task: ${task.title}`)
    } catch (e) {
      console.log(`ℹ️ Task may already exist`)
    }
  }
  
  // Initialize agent status
  try {
    db.insert(emmaStatus).values({
      id: 1,
      status: 'idle',
      statusMessage: 'Ready for work',
      updatedAt: new Date().toISOString(),
    }).run()
    console.log('✅ Initialized agent status')
  } catch (e) {
    console.log('ℹ️ Agent status already initialized')
  }
  
  console.log('🎉 Seeding complete!')
}

seed().catch(console.error)
