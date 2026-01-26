import { db, initializeDatabase } from './index.js'
import { users, projects, tasks } from './schema.js'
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
      name: 'Sir Tater',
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
  
  // Create sample projects
  const blockIndexId = uuid()
  const shotReconId = uuid()
  const emmaId = uuid()
  
  const sampleProjects = [
    {
      id: blockIndexId,
      name: 'Block Index',
      description: 'World\'s first decentralized rankings index for crypto',
      status: 'active',
      color: '#3b82f6',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: shotReconId,
      name: 'Shot Recon',
      description: 'Real-time bullet hole detection system',
      status: 'active',
      color: '#ef4444',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: emmaId,
      name: 'Emma Improvements',
      description: 'Tasks and features for Emma AI assistant',
      status: 'active',
      color: '#8b5cf6',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ]
  
  for (const project of sampleProjects) {
    try {
      db.insert(projects).values(project).run()
      console.log(`✅ Created project: ${project.name}`)
    } catch (e: unknown) {
      const error = e as Error
      if (error.message?.includes('UNIQUE constraint')) {
        console.log(`ℹ️ Project ${project.name} already exists`)
      }
    }
  }
  
  // Create sample tasks
  const sampleTasks = [
    {
      id: uuid(),
      title: 'Review and merge latest PRs',
      description: 'Check the open pull requests on Block Index and merge any that are ready.',
      status: 'todo',
      priority: 'high',
      projectId: blockIndexId,
      assignee: 'emma',
      position: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: uuid(),
      title: 'Update marketing website copy',
      description: 'Refresh the landing page with updated value propositions.',
      status: 'backlog',
      priority: 'medium',
      projectId: blockIndexId,
      assignee: 'emma',
      position: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: uuid(),
      title: 'Test bullet detection algorithm',
      description: 'Run the latest detection model against the test dataset.',
      status: 'in-progress',
      priority: 'high',
      projectId: shotReconId,
      assignee: 'emma',
      position: 0,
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
  
  console.log('🎉 Seeding complete!')
}

seed().catch(console.error)
